use crate::error::{KomzError, KomzResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;
use std::time::Duration;

/// Embedded default model catalog matching the Komz shared specification.
pub const EMBEDDED_CATALOG_JSON: &str = r#"{
  "version": 1,
  "vad": {
    "name": "silero_vad.onnx",
    "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
    "size": 643854
  },
  "packs": [
    {
      "id": "fr-fastconformer-115m-int8",
      "name": "Light — temporary French model",
      "names": {
        "fr": "Léger — modèle français temporaire",
        "en": "Light — temporary French model"
      },
      "language": "fr",
      "featureDim": 80,
      "downloadSize": 106902947,
      "recommendedFor": ["mobile"],
      "archive": {
        "format": "tar.bz2",
        "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-fast-conformer-transducer-en-de-es-fr-14288-int8.tar.bz2"
      }
    },
    {
      "id": "fr-parakeet-tdt-0.6b-v3-int8",
      "name": "Pro — temporary French model",
      "names": {
        "fr": "Pro — modèle français temporaire",
        "en": "Pro — temporary French model"
      },
      "language": "fr",
      "featureDim": 128,
      "downloadSize": 670576784,
      "recommendedFor": ["desktop"],
      "files": [
        {
          "name": "encoder.int8.onnx",
          "size": 652282294,
          "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/encoder.int8.onnx"
        },
        {
          "name": "decoder.int8.onnx",
          "size": 11845274,
          "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/decoder.int8.onnx"
        },
        {
          "name": "joiner.int8.onnx",
          "size": 6355277,
          "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/joiner.int8.onnx"
        },
        {
          "name": "tokens.txt",
          "size": 93939,
          "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/tokens.txt"
        }
      ]
    }
  ]
}"#;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Catalog {
    pub version: u32,
    pub vad: VadEntry,
    pub packs: Vec<ModelPack>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VadEntry {
    pub name: String,
    pub url: String,
    pub size: u64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModelPack {
    pub id: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub names: Option<BTreeMap<String, String>>,
    pub language: String,
    #[serde(default)]
    pub version: Option<String>,
    #[serde(default = "default_feature_dim")]
    pub feature_dim: i32,
    #[serde(default = "default_sample_rate")]
    pub sample_rate: i32,
    #[serde(default = "default_model_type")]
    pub model_type: String,
    pub download_size: u64,
    #[serde(default)]
    pub recommended_for: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub archive: Option<ArchiveSource>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub files: Option<Vec<FileSource>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveSource {
    pub format: String,
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileSource {
    pub name: String,
    pub size: u64,
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
}

fn default_feature_dim() -> i32 {
    80
}

fn default_sample_rate() -> i32 {
    16000
}

fn default_model_type() -> String {
    "nemo_transducer".to_string()
}

impl Catalog {
    pub fn embedded() -> Self {
        serde_json::from_str(EMBEDDED_CATALOG_JSON)
            .expect("embedded catalog JSON must be valid")
    }

    pub fn parse_str(json: &str) -> KomzResult<Self> {
        let catalog: Self = serde_json::from_str(json)?;
        catalog.validate()?;
        Ok(catalog)
    }

    pub fn validate(&self) -> KomzResult<()> {
        if self.version == 0 {
            return Err(KomzError::InvalidCatalog(
                "catalog version must be >= 1".into(),
            ));
        }
        if self.packs.is_empty() {
            return Err(KomzError::InvalidCatalog(
                "catalog must contain at least one pack".into(),
            ));
        }
        for pack in &self.packs {
            if pack.id.trim().is_empty() {
                return Err(KomzError::InvalidCatalog("pack id cannot be empty".into()));
            }
            let has_archive = pack.archive.is_some();
            let has_files = pack.files.as_ref().is_some_and(|f| !f.is_empty());
            if has_archive == has_files {
                return Err(KomzError::InvalidCatalog(format!(
                    "pack '{}' must define exactly one of 'archive' or non-empty 'files'",
                    pack.id
                )));
            }
            if let Some(arch) = &pack.archive {
                if arch.format != "tar.bz2" {
                    return Err(KomzError::InvalidCatalog(format!(
                        "pack '{}' has unsupported archive format '{}'",
                        pack.id, arch.format
                    )));
                }
            }
        }
        Ok(())
    }

    pub fn find_pack(&self, id: &str) -> Option<&ModelPack> {
        self.packs.iter().find(|p| p.id == id)
    }

    /// Fetch a remote catalog JSON from `url`.
    pub async fn fetch_remote(url: &str) -> KomzResult<Self> {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(20))
            .user_agent(format!("Komz/{}", env!("CARGO_PKG_VERSION")))
            .build()?;
        let resp = client.get(url).send().await?.error_for_status()?;
        let body = resp.text().await?;
        Self::parse_str(&body)
    }

    /// Load remote catalog if URL is non-empty and reachable; otherwise fall back to embedded.
    pub async fn load_or_embedded(remote_url: Option<&str>) -> (Self, bool) {
        if let Some(url) = remote_url.map(str::trim).filter(|u| !u.is_empty()) {
            match Self::fetch_remote(url).await {
                Ok(cat) => return (cat, true),
                Err(err) => {
                    tracing::warn!("Failed to fetch remote catalog from {url}: {err}; using embedded");
                }
            }
        }
        (Self::embedded(), false)
    }
}

impl ModelPack {
    /// Return the localized pack display name for `lang`, falling back to `name`.
    pub fn localized_name(&self, lang: &str) -> &str {
        self.names
            .as_ref()
            .and_then(|map| map.get(lang))
            .map(String::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&self.name)
    }

    /// Estimate disk space required to safely download + extract + install this pack.
    pub fn required_disk_bytes(&self) -> u64 {
        // Archive needs space for compressed tarball + extracted ONNX files (~2.2x);
        // per-file needs ~1.2x for staging + safety margin.
        let base = self.download_size.max(50 * 1024 * 1024);
        if self.archive.is_some() {
            base.saturating_mul(25) / 10
        } else {
            base.saturating_mul(12) / 10
        }
    }
}

/// Return available disk space in bytes at `path` (creates parent if needed for stat).
pub fn available_disk_space(path: &Path) -> KomzResult<u64> {
    let probe = if path.exists() {
        path.to_path_buf()
    } else {
        path.ancestors()
            .find(|p| p.exists())
            .map(Path::to_path_buf)
            .unwrap_or_else(|| Path::new(".").to_path_buf())
    };
    Ok(fs4::available_space(&probe)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_catalog_parses_and_validates() {
        let cat = Catalog::embedded();
        cat.validate().expect("embedded catalog should validate");
        assert_eq!(cat.version, 1);
        assert_eq!(cat.vad.name, "silero_vad.onnx");
        assert_eq!(cat.vad.size, 643_854);
        assert_eq!(cat.packs.len(), 2);

        let light = cat.find_pack("fr-fastconformer-115m-int8").unwrap();
        assert_eq!(light.feature_dim, 80);
        assert_eq!(light.sample_rate, 16000);
        assert_eq!(light.model_type, "nemo_transducer");
        assert_eq!(
            light.localized_name("fr"),
            "Léger — modèle français temporaire"
        );
        assert_eq!(light.localized_name("en"), "Light — temporary French model");
        assert_eq!(light.localized_name("br"), "Light — temporary French model");
        assert!(light.archive.is_some());
        assert!(light.files.is_none());

        let pro = cat.find_pack("fr-parakeet-tdt-0.6b-v3-int8").unwrap();
        assert_eq!(pro.feature_dim, 128);
        assert_eq!(pro.localized_name("fr"), "Pro — modèle français temporaire");
        assert_eq!(pro.files.as_ref().unwrap().len(), 4);
        assert!(pro.recommended_for.contains(&"desktop".to_string()));
    }

    #[test]
    fn rejects_invalid_catalog_pack_without_source() {
        let bad = r#"{
          "version": 1,
          "vad": { "name": "silero_vad.onnx", "url": "https://example.com/v", "size": 1 },
          "packs": [
            { "id": "broken", "name": "Broken", "language": "br", "downloadSize": 100 }
          ]
        }"#;
        let err = Catalog::parse_str(bad).unwrap_err();
        assert!(matches!(err, KomzError::InvalidCatalog(_)));
    }

    #[test]
    fn supports_future_breton_per_file_pack_with_sha256() {
        let json = r#"{
          "version": 1,
          "vad": { "name": "silero_vad.onnx", "url": "https://example.com/vad.onnx", "size": 643854 },
          "packs": [
            {
              "id": "br-parakeet-v1",
              "name": "Breton Pro",
              "language": "br",
              "version": "1.0.0",
              "featureDim": 128,
              "downloadSize": 500000000,
              "recommendedFor": ["desktop"],
              "files": [
                { "name": "encoder.int8.onnx", "size": 10, "url": "https://hf.co/e", "sha256": "deadbeef" },
                { "name": "decoder.int8.onnx", "size": 10, "url": "https://hf.co/d" },
                { "name": "joiner.int8.onnx", "size": 10, "url": "https://hf.co/j" },
                { "name": "tokens.txt", "size": 10, "url": "https://hf.co/t" }
              ]
            }
          ]
        }"#;
        let cat = Catalog::parse_str(json).expect("valid Breton catalog");
        let pack = cat.find_pack("br-parakeet-v1").unwrap();
        assert_eq!(pack.language, "br");
        assert_eq!(pack.feature_dim, 128);
        assert_eq!(pack.files.as_ref().unwrap()[0].sha256.as_deref(), Some("deadbeef"));
    }

    #[test]
    fn available_disk_space_returns_nonzero() {
        let space = available_disk_space(Path::new(".")).expect("disk space query");
        assert!(space > 0);
    }
}
