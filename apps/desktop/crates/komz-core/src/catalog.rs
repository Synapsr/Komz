use crate::error::{KomzError, KomzResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;
use std::time::Duration;

/// Primary remote catalog URL used for automatic OTA updates.
pub const DEFAULT_CATALOG_URL: &str = "https://komz.synapsr.io/catalog.json";

/// Silent fallback mirror URL tried before falling back to the embedded catalog.
pub const FALLBACK_CATALOG_URL: &str =
    "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json";

/// Default Breton model pack ID selected out of the box.
pub const DEFAULT_PACK_ID: &str = "komz-mini-v3";

/// Legacy temporary French pack IDs from pre-v3 builds (used for gentle migration).
pub const LEGACY_FRENCH_PACK_IDS: [&str; 2] = [
    "fr-fastconformer-115m-int8",
    "fr-parakeet-tdt-0.6b-v3-int8",
];

/// Returns true if `pack_id` corresponds to a legacy temporary French model pack.
pub fn is_legacy_french_pack_id(pack_id: &str) -> bool {
    LEGACY_FRENCH_PACK_IDS.contains(&pack_id)
}

/// Embedded default model catalog matching `models/catalog.json`.
pub const EMBEDDED_CATALOG_JSON: &str = r#"{
  "version": 1,
  "vad": {
    "name": "silero_vad.onnx",
    "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
    "size": 643854
  },
  "packs": [
    {
      "id": "komz-mini-v3",
      "name": "Komz Mini v3 — Breton (Recommended)",
      "names": {
        "fr": "Komz Mini v3 — Breton (Recommandé)",
        "en": "Komz Mini v3 — Breton (Recommended)",
        "br": "Komz Mini v3 — Brezhoneg (Erbedet)"
      },
      "language": "br",
      "tier": "mini",
      "version": "3.0",
      "featureDim": 80,
      "downloadSize": 136487451,
      "recommendedFor": [
        "mobile",
        "desktop"
      ],
      "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v3",
      "files": [
        {
          "name": "encoder.int8.onnx",
          "size": 131113622,
          "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/encoder.int8.onnx",
          "sha256": "db2fe49d91228b1b2fbc74cd83b9890f552f6b5b760d28c87aacef43636a834e"
        },
        {
          "name": "decoder.int8.onnx",
          "size": 3955864,
          "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/decoder.int8.onnx",
          "sha256": "7bf0da2796888dcc1d1d0b394be0c3833067e1c1c5f1f9e14d9935226ca63989"
        },
        {
          "name": "joiner.int8.onnx",
          "size": 1408182,
          "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/joiner.int8.onnx",
          "sha256": "38ed712a8a2d10bf7447853f13c09a3e2e1b1a6e82c5bbfcf739dff2f1491c56"
        },
        {
          "name": "tokens.txt",
          "size": 9783,
          "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/tokens.txt",
          "sha256": "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad"
        }
      ]
    },
    {
      "id": "komz-pro-v3",
      "name": "Komz Pro v3 — Breton (Parakeet-TDT)",
      "names": {
        "fr": "Komz Pro v3 — Breton (Parakeet-TDT)",
        "en": "Komz Pro v3 — Breton (Parakeet-TDT)",
        "br": "Komz Pro v3 — Brezhoneg (Parakeet-TDT)"
      },
      "language": "br",
      "tier": "pro",
      "version": "3.0",
      "featureDim": 128,
      "downloadSize": 670576822,
      "recommendedFor": [
        "desktop"
      ],
      "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v3",
      "files": [
        {
          "name": "encoder.int8.onnx",
          "size": 652282332,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/encoder.int8.onnx",
          "sha256": "9d1d4f8489a5a0833f44ac836139ed807cc17b7c91fd817ec0fcf16078781fba"
        },
        {
          "name": "decoder.int8.onnx",
          "size": 11845274,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/decoder.int8.onnx",
          "sha256": "1f2b4634ff79c5f03a77a53061500bbe2f2e6ba2f96e594bd12c52736210476f"
        },
        {
          "name": "joiner.int8.onnx",
          "size": 6355277,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/joiner.int8.onnx",
          "sha256": "5fddd2c048474dfd30ce39ea5743d0f682249815bc00f01b3f20b4a08b8b4814"
        },
        {
          "name": "tokens.txt",
          "size": 93939,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/tokens.txt",
          "sha256": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tier: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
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
    pub huggingface_url: Option<String>,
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

    /// Return the default pack (`komz-mini-v3`, falling back to tier `"mini"` or first pack).
    pub fn default_pack(&self) -> Option<&ModelPack> {
        self.find_pack(DEFAULT_PACK_ID)
            .or_else(|| self.packs.iter().find(|p| p.tier.as_deref() == Some("mini")))
            .or_else(|| self.packs.first())
    }

    /// Fetch a remote catalog JSON from `url`.
    pub async fn fetch_remote(url: &str) -> KomzResult<Self> {
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(15))
            .user_agent(format!("Komz/{}", env!("CARGO_PKG_VERSION")))
            .build()?;
        let resp = client.get(url).send().await?.error_for_status()?;
        let body = resp.text().await?;
        Self::parse_str(&body)
    }

    /// Try each candidate URL in order and fall back silently to the embedded catalog.
    pub async fn load_from_urls_or_embedded(urls: &[&str]) -> (Self, bool) {
        for raw_url in urls {
            let url = raw_url.trim();
            if url.is_empty() {
                continue;
            }
            match Self::fetch_remote(url).await {
                Ok(cat) => return (cat, true),
                Err(err) => {
                    tracing::warn!("Failed to fetch remote catalog from {url}: {err}");
                }
            }
        }
        (Self::embedded(), false)
    }

    /// Load remote catalog automatically via `DEFAULT_CATALOG_URL` + silent `FALLBACK_CATALOG_URL`
    /// mirror when `remote_url` is omitted/empty, or from the explicit `remote_url` override when
    /// provided (e.g. CLI scripts), falling back to the embedded catalog offline.
    pub async fn load_or_embedded(remote_url: Option<&str>) -> (Self, bool) {
        if let Some(url) = remote_url.map(str::trim).filter(|u| !u.is_empty()) {
            return Self::load_from_urls_or_embedded(&[url]).await;
        }
        Self::load_from_urls_or_embedded(&[DEFAULT_CATALOG_URL, FALLBACK_CATALOG_URL]).await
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
    use std::path::PathBuf;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[test]
    fn default_catalog_urls_match_spec() {
        assert_eq!(DEFAULT_CATALOG_URL, "https://komz.synapsr.io/catalog.json");
        assert_eq!(
            FALLBACK_CATALOG_URL,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        );
        assert_eq!(DEFAULT_PACK_ID, "komz-mini-v3");
        assert!(is_legacy_french_pack_id("fr-fastconformer-115m-int8"));
        assert!(is_legacy_french_pack_id("fr-parakeet-tdt-0.6b-v3-int8"));
        assert!(!is_legacy_french_pack_id("komz-mini-v3"));
    }

    #[test]
    fn embedded_catalog_parses_and_validates() {
        let cat = Catalog::embedded();
        cat.validate().expect("embedded catalog should validate");
        assert_eq!(cat.version, 1);
        assert_eq!(cat.vad.name, "silero_vad.onnx");
        assert_eq!(cat.vad.size, 643_854);
        assert_eq!(cat.packs.len(), 2);

        let mini = cat.find_pack("komz-mini-v3").unwrap();
        assert_eq!(mini.language, "br");
        assert_eq!(mini.tier.as_deref(), Some("mini"));
        assert_eq!(mini.version.as_deref(), Some("3.0"));
        assert_eq!(mini.feature_dim, 80);
        assert_eq!(mini.sample_rate, 16000);
        assert_eq!(mini.model_type, "nemo_transducer");
        assert_eq!(mini.download_size, 136_487_451);
        assert_eq!(
            mini.huggingface_url.as_deref(),
            Some("https://huggingface.co/Synapsr/komz-mini-v3")
        );
        assert!(mini.recommended_for.contains(&"mobile".to_string()));
        assert!(mini.recommended_for.contains(&"desktop".to_string()));
        assert_eq!(
            mini.localized_name("fr"),
            "Komz Mini v3 — Breton (Recommandé)"
        );
        assert_eq!(
            mini.localized_name("en"),
            "Komz Mini v3 — Breton (Recommended)"
        );
        assert_eq!(
            mini.localized_name("br"),
            "Komz Mini v3 — Brezhoneg (Erbedet)"
        );
        assert!(mini.archive.is_none());
        let mini_files = mini.files.as_ref().unwrap();
        assert_eq!(mini_files.len(), 4);
        assert!(mini_files
            .iter()
            .all(|f| f.sha256.as_deref().is_some_and(|h| h.len() == 64)));

        let pro = cat.find_pack("komz-pro-v3").unwrap();
        assert_eq!(pro.language, "br");
        assert_eq!(pro.tier.as_deref(), Some("pro"));
        assert_eq!(pro.version.as_deref(), Some("3.0"));
        assert_eq!(pro.feature_dim, 128);
        assert_eq!(pro.sample_rate, 16000);
        assert_eq!(pro.model_type, "nemo_transducer");
        assert_eq!(pro.download_size, 670_576_822);
        assert_eq!(
            pro.huggingface_url.as_deref(),
            Some("https://huggingface.co/Synapsr/komz-pro-v3")
        );
        assert!(pro.recommended_for.contains(&"desktop".to_string()));
        let pro_files = pro.files.as_ref().unwrap();
        assert_eq!(pro_files.len(), 4);
        assert!(pro_files
            .iter()
            .all(|f| f.sha256.as_deref().is_some_and(|h| h.len() == 64)));

        assert_eq!(cat.default_pack().unwrap().id, "komz-mini-v3");
    }

    #[test]
    fn embedded_catalog_matches_root_models_catalog_json_exactly() {
        let root_catalog_path =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../../models/catalog.json");
        let root_raw = std::fs::read_to_string(&root_catalog_path).unwrap_or_else(|e| {
            panic!(
                "failed to read root catalog at {}: {e}",
                root_catalog_path.display()
            )
        });
        let root_catalog = Catalog::parse_str(&root_raw).expect("root catalog must be valid");
        let embedded = Catalog::embedded();
        assert_eq!(
            embedded, root_catalog,
            "EMBEDDED_CATALOG_JSON in catalog.rs must stay in exact sync with models/catalog.json"
        );
    }

    #[tokio::test]
    async fn load_from_urls_falls_back_to_mirror_then_embedded() {
        let mirror_json = r#"{
          "version": 1,
          "vad": { "name": "silero_vad.onnx", "url": "https://example.com/vad.onnx", "size": 643854 },
          "packs": [
            {
              "id": "komz-mini-v4",
              "name": "Komz Mini v4 — Breton",
              "language": "br",
              "tier": "mini",
              "version": "4.0",
              "featureDim": 80,
              "downloadSize": 140000000,
              "recommendedFor": ["mobile", "desktop"],
              "files": [
                { "name": "encoder.int8.onnx", "size": 10, "url": "https://hf.co/e", "sha256": "deadbeef" },
                { "name": "decoder.int8.onnx", "size": 10, "url": "https://hf.co/d" },
                { "name": "joiner.int8.onnx", "size": 10, "url": "https://hf.co/j" },
                { "name": "tokens.txt", "size": 10, "url": "https://hf.co/t" }
              ]
            }
          ]
        }"#;

        // Primary returns 503, mirror returns 200 with v4 catalog.
        let primary = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let primary_addr = primary.local_addr().unwrap();
        let mirror = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let mirror_addr = mirror.local_addr().unwrap();

        let p_task = tokio::spawn(async move {
            let (mut sock, _) = primary.accept().await.unwrap();
            let mut buf = [0u8; 2048];
            let _ = sock.read(&mut buf).await;
            let resp = "HTTP/1.1 503 Service Unavailable\r\nContent-Length: 4\r\nConnection: close\r\n\r\ndown";
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let m_body = mirror_json.to_string();
        let m_task = tokio::spawn(async move {
            let (mut sock, _) = mirror.accept().await.unwrap();
            let mut buf = [0u8; 2048];
            let _ = sock.read(&mut buf).await;
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                m_body.len(),
                m_body
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let primary_url = format!("http://{primary_addr}/catalog.json");
        let mirror_url = format!("http://{mirror_addr}/catalog.json");

        let (cat, from_remote) =
            Catalog::load_from_urls_or_embedded(&[&primary_url, &mirror_url]).await;
        p_task.await.unwrap();
        m_task.await.unwrap();

        assert!(from_remote);
        assert_eq!(cat.packs[0].id, "komz-mini-v4");

        // When all candidate URLs fail, falls back silently to embedded v3 catalog.
        let (fallback, from_remote_2) =
            Catalog::load_from_urls_or_embedded(&["http://127.0.0.1:1/unreachable.json"]).await;
        assert!(!from_remote_2);
        assert_eq!(fallback, Catalog::embedded());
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
              "id": "komz-pro-v4",
              "name": "Komz Pro v4 — Breton",
              "language": "br",
              "tier": "pro",
              "version": "4.0",
              "featureDim": 128,
              "downloadSize": 500000000,
              "recommendedFor": ["desktop"],
              "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v4",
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
        let pack = cat.find_pack("komz-pro-v4").unwrap();
        assert_eq!(pack.language, "br");
        assert_eq!(pack.tier.as_deref(), Some("pro"));
        assert_eq!(pack.feature_dim, 128);
        assert_eq!(
            pack.files.as_ref().unwrap()[0].sha256.as_deref(),
            Some("deadbeef")
        );
    }

    #[test]
    fn available_disk_space_returns_nonzero() {
        let space = available_disk_space(Path::new(".")).expect("disk space query");
        assert!(space > 0);
    }
}
