use crate::catalog::{available_disk_space, ModelPack};
use crate::error::{KomzError, KomzResult};
use crate::model_config::{
    ModelConfig, ModelFiles, DECODER_FILENAME, ENCODER_FILENAME, JOINER_FILENAME,
    REQUIRED_MODEL_FILES, TOKENS_FILENAME,
};
use bzip2::read::BzDecoder;
use futures_util::StreamExt;
use reqwest::header::{HeaderValue, RANGE};
use reqwest::StatusCode;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, HashSet};
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use tar::Archive;
use tokio::io::AsyncWriteExt;
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum InstallPhase {
    Downloading,
    Verifying,
    Extracting,
    Finalizing,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    pub pack_id: String,
    pub phase: InstallPhase,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub current_file: String,
    pub percent: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledPack {
    pub id: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub names: Option<BTreeMap<String, String>>,
    pub language: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tier: Option<String>,
    pub version: Option<String>,
    pub feature_dim: i32,
    pub sample_rate: i32,
    pub model_type: String,
    pub size_bytes: u64,
    pub path: String,
}

pub fn staging_dir_for(models_root: &Path, pack_id: &str) -> PathBuf {
    models_root.join(".staging").join(pack_id)
}

pub fn pack_dir_for(models_root: &Path, pack_id: &str) -> PathBuf {
    models_root.join(pack_id)
}

/// List all valid installed model packs inside `models_root`.
pub fn list_installed_packs(models_root: &Path) -> KomzResult<Vec<InstalledPack>> {
    if !models_root.is_dir() {
        return Ok(Vec::new());
    }
    let mut packs = Vec::new();
    for entry in fs::read_dir(models_root)? {
        let entry = entry?;
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if name.starts_with('.') {
            continue;
        }
        if let Ok(files) = ModelFiles::validate_dir(&path) {
            packs.push(InstalledPack {
                id: files.config.id.clone(),
                name: files.config.name.clone(),
                names: files.config.names.clone(),
                language: files.config.language.clone(),
                tier: files.config.tier.clone(),
                version: files.config.version.clone(),
                feature_dim: files.config.feature_dim,
                sample_rate: files.config.sample_rate,
                model_type: files.config.model_type.clone(),
                size_bytes: files.total_size_bytes(),
                path: path.to_string_lossy().into_owned(),
            });
        }
    }
    packs.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(packs)
}

/// Delete an installed model pack and any leftover staging files for it.
pub fn delete_pack(models_root: &Path, pack_id: &str) -> KomzResult<()> {
    let dir = pack_dir_for(models_root, pack_id);
    if dir.exists() {
        fs::remove_dir_all(&dir)?;
    }
    let staging = staging_dir_for(models_root, pack_id);
    if staging.exists() {
        let _ = fs::remove_dir_all(&staging);
    }
    Ok(())
}

/// Download, verify, extract (if archive), write `config.json`, and atomically install `pack`.
/// Supports HTTP Range resume across retries and cooperative cancellation.
pub async fn install_pack<F>(
    models_root: &Path,
    pack: &ModelPack,
    cancel: CancellationToken,
    mut on_progress: F,
) -> KomzResult<InstalledPack>
where
    F: FnMut(DownloadProgress) + Send,
{
    fs::create_dir_all(models_root)?;

    let required = pack.required_disk_bytes();
    let available = available_disk_space(models_root)?;
    if available < required {
        return Err(KomzError::InsufficientDiskSpace {
            required_bytes: required,
            available_bytes: available,
        });
    }

    let staging_dir = staging_dir_for(models_root, &pack.id);
    fs::create_dir_all(&staging_dir)?;

    let client = reqwest::Client::builder()
        .user_agent(format!("Komz/{}", env!("CARGO_PKG_VERSION")))
        .build()?;

    let final_staging = staging_dir.join("extracted");
    if final_staging.exists() {
        fs::remove_dir_all(&final_staging)?;
    }
    fs::create_dir_all(&final_staging)?;

    if let Some(archive) = &pack.archive {
        let archive_path = staging_dir.join(format!("{}.tar.bz2.part", pack.id));
        download_file_resumable(
            &client,
            &archive.url,
            &archive_path,
            pack.download_size,
            0,
            pack.download_size,
            &pack.id,
            &format!("{}.tar.bz2", pack.id),
            &cancel,
            &mut on_progress,
        )
        .await?;

        if cancel.is_cancelled() {
            return Err(KomzError::Cancelled);
        }

        on_progress(DownloadProgress {
            pack_id: pack.id.clone(),
            phase: InstallPhase::Verifying,
            downloaded_bytes: pack.download_size,
            total_bytes: pack.download_size,
            current_file: format!("{}.tar.bz2", pack.id),
            percent: 100.0,
        });
        if let Err(err) = verify_file(&archive_path, pack.download_size, archive.sha256.as_deref()) {
            let _ = fs::remove_file(&archive_path);
            return Err(err);
        }

        on_progress(DownloadProgress {
            pack_id: pack.id.clone(),
            phase: InstallPhase::Extracting,
            downloaded_bytes: pack.download_size,
            total_bytes: pack.download_size,
            current_file: format!("{}.tar.bz2", pack.id),
            percent: 100.0,
        });

        let archive_clone = archive_path.clone();
        let dest_clone = final_staging.clone();
        tokio::task::spawn_blocking(move || extract_tar_bz2_model_files(&archive_clone, &dest_clone))
            .await
            .map_err(|e| KomzError::Io(io::Error::new(io::ErrorKind::Other, e.to_string())))??;

        let _ = fs::remove_file(&archive_path);
    } else if let Some(files) = &pack.files {
        let total_bytes: u64 = files
            .iter()
            .map(|f| f.size)
            .sum::<u64>()
            .max(pack.download_size);
        let mut completed_before: u64 = 0;

        for file in files {
            if cancel.is_cancelled() {
                return Err(KomzError::Cancelled);
            }
            let part_path = staging_dir.join(format!("{}.part", file.name));
            download_file_resumable(
                &client,
                &file.url,
                &part_path,
                file.size,
                completed_before,
                total_bytes,
                &pack.id,
                &file.name,
                &cancel,
                &mut on_progress,
            )
            .await?;

            on_progress(DownloadProgress {
                pack_id: pack.id.clone(),
                phase: InstallPhase::Verifying,
                downloaded_bytes: (completed_before + file.size).min(total_bytes),
                total_bytes,
                current_file: file.name.clone(),
                percent: ((completed_before + file.size) as f32 / total_bytes.max(1) as f32 * 100.0)
                    .min(100.0),
            });
            if let Err(err) = verify_file(&part_path, file.size, file.sha256.as_deref()) {
                let _ = fs::remove_file(&part_path);
                return Err(err);
            }

            let target_name = map_model_filename(&file.name).unwrap_or(file.name.as_str());
            let dest = final_staging.join(target_name);
            fs::rename(&part_path, &dest)?;
            completed_before += file.size;
        }
    } else {
        return Err(KomzError::InvalidCatalog(format!(
            "pack '{}' has neither archive nor files",
            pack.id
        )));
    }

    on_progress(DownloadProgress {
        pack_id: pack.id.clone(),
        phase: InstallPhase::Finalizing,
        downloaded_bytes: pack.download_size,
        total_bytes: pack.download_size,
        current_file: "config.json".to_string(),
        percent: 100.0,
    });

    let model_cfg = ModelConfig::from_pack(pack);
    model_cfg.save_to_dir(&final_staging)?;

    // Validate before committing atomically into place.
    ModelFiles::validate_dir(&final_staging)?;

    let final_dir = pack_dir_for(models_root, &pack.id);
    commit_dir_atomically(&final_staging, &final_dir)?;
    let _ = fs::remove_dir_all(&staging_dir);

    let installed = ModelFiles::validate_dir(&final_dir)?;
    Ok(InstalledPack {
        id: installed.config.id.clone(),
        name: installed.config.name.clone(),
        names: installed.config.names.clone(),
        language: installed.config.language.clone(),
        tier: installed.config.tier.clone(),
        version: installed.config.version.clone(),
        feature_dim: installed.config.feature_dim,
        sample_rate: installed.config.sample_rate,
        model_type: installed.config.model_type.clone(),
        size_bytes: installed.total_size_bytes(),
        path: final_dir.to_string_lossy().into_owned(),
    })
}

/// Import a user-supplied local model folder that follows the Komz contract.
/// Copies files into `models_root/<id>` atomically so the original folder is untouched.
pub fn import_local_model_folder(
    models_root: &Path,
    source_dir: &Path,
) -> KomzResult<InstalledPack> {
    let validated = ModelFiles::validate_dir(source_dir)?;
    fs::create_dir_all(models_root)?;

    let safe_id = sanitize_pack_id(&validated.config.id);
    let staging = staging_dir_for(models_root, &format!("import-{safe_id}"));
    if staging.exists() {
        fs::remove_dir_all(&staging)?;
    }
    fs::create_dir_all(&staging)?;

    for filename in REQUIRED_MODEL_FILES {
        fs::copy(source_dir.join(filename), staging.join(filename))?;
    }

    let mut cfg = validated.config.clone();
    cfg.id = safe_id.clone();
    cfg.save_to_dir(&staging)?;
    ModelFiles::validate_dir(&staging)?;

    let final_dir = pack_dir_for(models_root, &safe_id);
    commit_dir_atomically(&staging, &final_dir)?;

    let installed = ModelFiles::validate_dir(&final_dir)?;
    Ok(InstalledPack {
        id: installed.config.id.clone(),
        name: installed.config.name.clone(),
        names: installed.config.names.clone(),
        language: installed.config.language.clone(),
        tier: installed.config.tier.clone(),
        version: installed.config.version.clone(),
        feature_dim: installed.config.feature_dim,
        sample_rate: installed.config.sample_rate,
        model_type: installed.config.model_type.clone(),
        size_bytes: installed.total_size_bytes(),
        path: final_dir.to_string_lossy().into_owned(),
    })
}

fn sanitize_pack_id(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.' {
                c
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches(|c| c == '.' || c == '-');
    if trimmed.is_empty() {
        "custom-model".to_string()
    } else {
        trimmed.to_string()
    }
}

fn commit_dir_atomically(staged: &Path, target: &Path) -> KomzResult<()> {
    let backup = target.with_extension("old-backup");
    if backup.exists() {
        fs::remove_dir_all(&backup)?;
    }
    let had_existing = target.exists();
    if had_existing {
        fs::rename(target, &backup)?;
    }
    match fs::rename(staged, target) {
        Ok(()) => {
            if had_existing {
                let _ = fs::remove_dir_all(&backup);
            }
            Ok(())
        }
        Err(err) => {
            if had_existing && backup.exists() {
                let _ = fs::rename(&backup, target);
            }
            Err(err.into())
        }
    }
}

#[allow(clippy::too_many_arguments)]
async fn download_file_resumable<F>(
    client: &reqwest::Client,
    url: &str,
    dest_part: &Path,
    expected_file_size: u64,
    completed_before: u64,
    total_pack_bytes: u64,
    pack_id: &str,
    display_name: &str,
    cancel: &CancellationToken,
    on_progress: &mut F,
) -> KomzResult<()>
where
    F: FnMut(DownloadProgress) + Send,
{
    let existing_len = fs::metadata(dest_part).map(|m| m.len()).unwrap_or(0);

    // If the partial file already matches expected size, skip network transfer!
    if expected_file_size > 0 && existing_len == expected_file_size {
        let downloaded = (completed_before + existing_len).min(total_pack_bytes.max(1));
        on_progress(DownloadProgress {
            pack_id: pack_id.to_string(),
            phase: InstallPhase::Downloading,
            downloaded_bytes: downloaded,
            total_bytes: total_pack_bytes,
            current_file: display_name.to_string(),
            percent: (downloaded as f32 / total_pack_bytes.max(1) as f32 * 100.0).min(100.0),
        });
        return Ok(());
    }

    let mut req = client.get(url);
    let mut resume_from = 0u64;
    if existing_len > 0 && (expected_file_size == 0 || existing_len < expected_file_size) {
        if let Ok(val) = HeaderValue::from_str(&format!("bytes={existing_len}-")) {
            req = req.header(RANGE, val);
            resume_from = existing_len;
        }
    }

    let resp = req.send().await?;
    let status = resp.status();

    if status == StatusCode::RANGE_NOT_SATISFIABLE && existing_len > 0 {
        // Server says we already have >= full file; verify or restart cleanly.
        if expected_file_size == 0 || existing_len == expected_file_size {
            return Ok(());
        }
        let _ = fs::remove_file(dest_part);
        return Box::pin(download_file_resumable(
            client,
            url,
            dest_part,
            expected_file_size,
            completed_before,
            total_pack_bytes,
            pack_id,
            display_name,
            cancel,
            on_progress,
        ))
        .await;
    }

    if !status.is_success() {
        return Err(KomzError::VerificationFailed(format!(
            "download failed with HTTP {status} for {url}"
        )));
    }

    let (mut file, mut file_downloaded) = if status == StatusCode::PARTIAL_CONTENT && resume_from > 0 {
        let f = tokio::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(dest_part)
            .await?;
        (f, resume_from)
    } else {
        let f = tokio::fs::File::create(dest_part).await?;
        (f, 0u64)
    };

    let effective_total = total_pack_bytes.max(
        completed_before
            + resp
                .content_length()
                .map(|c| c + file_downloaded)
                .unwrap_or(expected_file_size),
    );

    let mut stream = resp.bytes_stream();
    let mut last_reported = 0u64;

    while let Some(chunk_res) = stream.next().await {
        if cancel.is_cancelled() {
            file.flush().await?;
            return Err(KomzError::Cancelled);
        }
        let chunk = chunk_res?;
        file.write_all(&chunk).await?;
        file_downloaded += chunk.len() as u64;

        let total_done = completed_before + file_downloaded;
        if total_done.saturating_sub(last_reported) >= 256 * 1024
            || total_done >= effective_total
        {
            last_reported = total_done;
            let pct = if effective_total > 0 {
                (total_done as f32 / effective_total as f32 * 100.0).min(100.0)
            } else {
                0.0
            };
            on_progress(DownloadProgress {
                pack_id: pack_id.to_string(),
                phase: InstallPhase::Downloading,
                downloaded_bytes: total_done,
                total_bytes: effective_total,
                current_file: display_name.to_string(),
                percent: pct,
            });
        }
    }

    file.flush().await?;
    Ok(())
}

/// Verify a downloaded file using SHA-256 when provided, otherwise exact byte size.
pub fn verify_file(path: &Path, expected_size: u64, expected_sha256: Option<&str>) -> KomzResult<()> {
    let meta = fs::metadata(path)?;
    if expected_size > 0 && meta.len() != expected_size {
        return Err(KomzError::VerificationFailed(format!(
            "size mismatch for {}: expected {} bytes, got {} bytes",
            path.display(),
            expected_size,
            meta.len()
        )));
    }
    if let Some(expected_hex) = expected_sha256.map(str::trim).filter(|s| !s.is_empty()) {
        let actual = sha256_file_hex(path)?;
        if !actual.eq_ignore_ascii_case(expected_hex) {
            return Err(KomzError::VerificationFailed(format!(
                "SHA-256 mismatch for {}: expected {}, got {}",
                path.display(),
                expected_hex,
                actual
            )));
        }
    }
    Ok(())
}

pub fn sha256_file_hex(path: &Path) -> KomzResult<String> {
    let mut file = File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

/// Map an archive/catalog filename to the strict Komz contract filename.
pub fn map_model_filename(file_name: &str) -> Option<&'static str> {
    let lower = file_name.to_ascii_lowercase();
    if lower == ENCODER_FILENAME || (lower.starts_with("encoder") && lower.ends_with(".onnx")) {
        return Some(ENCODER_FILENAME);
    }
    if lower == DECODER_FILENAME || (lower.starts_with("decoder") && lower.ends_with(".onnx")) {
        return Some(DECODER_FILENAME);
    }
    if lower == JOINER_FILENAME || (lower.starts_with("joiner") && lower.ends_with(".onnx")) {
        return Some(JOINER_FILENAME);
    }
    if lower == TOKENS_FILENAME {
        return Some(TOKENS_FILENAME);
    }
    None
}

/// Extract encoder/decoder/joiner/tokens from a tar.bz2 archive flat into `dest_dir`
/// using strict Komz contract filenames.
pub fn extract_tar_bz2_model_files(archive_path: &Path, dest_dir: &Path) -> KomzResult<()> {
    fs::create_dir_all(dest_dir)?;
    let file = File::open(archive_path)?;
    let bz = BzDecoder::new(file);
    let mut archive = Archive::new(bz);

    let mut extracted: HashSet<&'static str> = HashSet::new();

    for entry_res in archive.entries()? {
        let mut entry = entry_res?;
        if !entry.header().entry_type().is_file() {
            continue;
        }
        let path = entry.path()?;
        let Some(fname) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        let Some(contract_name) = map_model_filename(fname) else {
            continue;
        };
        // Prefer exact `.int8.onnx` match over a non-int8 variant if both appear.
        let is_exact = fname.eq_ignore_ascii_case(contract_name);
        if extracted.contains(contract_name) && !is_exact {
            continue;
        }

        let target = dest_dir.join(contract_name);
        let mut out = File::create(&target)?;
        io::copy(&mut entry, &mut out)?;
        out.flush()?;
        extracted.insert(contract_name);
    }

    for required in REQUIRED_MODEL_FILES {
        if !extracted.contains(required) {
            return Err(KomzError::InvalidModelDir(format!(
                "archive {} did not contain required model file '{}'",
                archive_path.display(),
                required
            )));
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use bzip2::write::BzEncoder;
    use bzip2::Compression;
    use tempfile::tempdir;

    fn make_test_tar_bz2(path: &Path) {
        let file = File::create(path).unwrap();
        let bz = BzEncoder::new(file, Compression::fast());
        let mut builder = tar::Builder::new(bz);

        let entries = [
            ("nested-model/encoder.int8.onnx", b"ENC_BYTES".as_slice()),
            ("nested-model/decoder.int8.onnx", b"DEC_BYTES".as_slice()),
            ("nested-model/joiner.int8.onnx", b"JNR_BYTES".as_slice()),
            ("nested-model/tokens.txt", b"<blk> 0\na 1\n".as_slice()),
            ("nested-model/test_wavs/fr.wav", b"IGNORED".as_slice()),
        ];

        for (rel, data) in entries {
            let mut header = tar::Header::new_gnu();
            header.set_size(data.len() as u64);
            header.set_mode(0o644);
            header.set_cksum();
            builder.append_data(&mut header, rel, data).unwrap();
        }
        builder.into_inner().unwrap().finish().unwrap();
    }

    #[test]
    fn extract_tar_bz2_flattens_and_filters_contract_files() {
        let tmp = tempdir().unwrap();
        let archive = tmp.path().join("model.tar.bz2");
        let dest = tmp.path().join("out");
        make_test_tar_bz2(&archive);

        extract_tar_bz2_model_files(&archive, &dest).unwrap();

        assert_eq!(fs::read(dest.join(ENCODER_FILENAME)).unwrap(), b"ENC_BYTES");
        assert_eq!(fs::read(dest.join(DECODER_FILENAME)).unwrap(), b"DEC_BYTES");
        assert_eq!(fs::read(dest.join(JOINER_FILENAME)).unwrap(), b"JNR_BYTES");
        assert_eq!(fs::read(dest.join(TOKENS_FILENAME)).unwrap(), b"<blk> 0\na 1\n");
        assert!(!dest.join("fr.wav").exists());
    }

    #[test]
    fn model_config_from_embedded_v3_packs_matches_asr_contract() {
        let cat = crate::catalog::Catalog::embedded();

        let mini = cat.find_pack("komz-mini-v3").unwrap();
        let mini_cfg = ModelConfig::from_pack(mini);
        assert_eq!(mini_cfg.model_type, "nemo_transducer");
        assert_eq!(mini_cfg.sample_rate, 16000);
        assert_eq!(mini_cfg.feature_dim, 80);
        assert_eq!(mini_cfg.language, "br");
        assert_eq!(mini_cfg.tier.as_deref(), Some("mini"));
        assert_eq!(mini_cfg.version.as_deref(), Some("3.0"));

        let pro = cat.find_pack("komz-pro-v3").unwrap();
        let pro_cfg = ModelConfig::from_pack(pro);
        assert_eq!(pro_cfg.model_type, "nemo_transducer");
        assert_eq!(pro_cfg.sample_rate, 16000);
        assert_eq!(pro_cfg.feature_dim, 128);
        assert_eq!(pro_cfg.language, "br");
        assert_eq!(pro_cfg.tier.as_deref(), Some("pro"));
        assert_eq!(pro_cfg.version.as_deref(), Some("3.0"));
    }

    #[test]
    fn verify_file_checks_size_and_sha256() {
        let tmp = tempdir().unwrap();
        let p = tmp.path().join("sample.bin");
        fs::write(&p, b"komz-breton").unwrap();

        let hash = sha256_file_hex(&p).unwrap();
        verify_file(&p, 11, Some(&hash)).unwrap();
        verify_file(&p, 11, None).unwrap();

        assert!(verify_file(&p, 12, None).is_err());
        assert!(verify_file(&p, 11, Some("0000")).is_err());
    }

    #[test]
    fn import_local_folder_and_list_and_delete() {
        let tmp = tempdir().unwrap();
        let src = tmp.path().join("my-custom-breton");
        fs::create_dir_all(&src).unwrap();
        for f in REQUIRED_MODEL_FILES {
            fs::write(src.join(f), b"payload").unwrap();
        }
        fs::write(
            src.join("config.json"),
            r#"{"id":"br-dev","name":"Breton Dev","language":"br","featureDim":128}"#,
        )
        .unwrap();

        let models_root = tmp.path().join("models");
        let installed = import_local_model_folder(&models_root, &src).unwrap();
        assert_eq!(installed.id, "br-dev");
        assert_eq!(installed.feature_dim, 128);
        assert_eq!(installed.language, "br");

        let list = list_installed_packs(&models_root).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].id, "br-dev");

        delete_pack(&models_root, "br-dev").unwrap();
        assert!(list_installed_packs(&models_root).unwrap().is_empty());
    }

    #[tokio::test]
    async fn download_resumes_via_http_range_header() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        use tokio::net::TcpListener;

        let full_payload = b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".to_vec();
        let expected_payload = full_payload.clone();

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 4096];
            let n = sock.read(&mut buf).await.unwrap();
            let req = String::from_utf8_lossy(&buf[..n]);
            assert!(
                req.to_ascii_lowercase().contains("range: bytes=10-"),
                "expected Range header, got:\n{req}"
            );
            let slice = &expected_payload[10..];
            let resp = format!(
                "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 10-{}/{}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                expected_payload.len() - 1,
                expected_payload.len(),
                slice.len()
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.write_all(slice).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let tmp = tempdir().unwrap();
        let part_path = tmp.path().join("model.part");
        // Seed first 10 bytes as if a prior download was interrupted.
        fs::write(&part_path, &full_payload[..10]).unwrap();

        let client = reqwest::Client::new();
        let cancel = CancellationToken::new();
        let mut progress_cb = |_p: DownloadProgress| {};
        download_file_resumable(
            &client,
            &format!("http://{addr}/model.bin"),
            &part_path,
            full_payload.len() as u64,
            0,
            full_payload.len() as u64,
            "test-pack",
            "model.bin",
            &cancel,
            &mut progress_cb,
        )
        .await
        .unwrap();

        server.await.unwrap();
        assert_eq!(fs::read(&part_path).unwrap(), full_payload);
    }
}
