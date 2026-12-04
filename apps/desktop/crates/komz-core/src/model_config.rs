use crate::catalog::ModelPack;
use crate::error::{KomzError, KomzResult};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

pub const ENCODER_FILENAME: &str = "encoder.int8.onnx";
pub const DECODER_FILENAME: &str = "decoder.int8.onnx";
pub const JOINER_FILENAME: &str = "joiner.int8.onnx";
pub const TOKENS_FILENAME: &str = "tokens.txt";
pub const CONFIG_FILENAME: &str = "config.json";

pub const REQUIRED_MODEL_FILES: [&str; 4] = [
    ENCODER_FILENAME,
    DECODER_FILENAME,
    JOINER_FILENAME,
    TOKENS_FILENAME,
];

pub const DEFAULT_FEATURE_DIM: i32 = 80;
pub const DEFAULT_SAMPLE_RATE: i32 = 16000;
pub const DEFAULT_MODEL_TYPE: &str = "nemo_transducer";
pub const DEFAULT_DESKTOP_NUM_THREADS: i32 = 4;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ModelConfig {
    #[serde(default = "default_id")]
    pub id: String,
    #[serde(default = "default_name")]
    pub name: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub names: Option<BTreeMap<String, String>>,
    #[serde(default = "default_language")]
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub num_threads: Option<i32>,
}

fn default_id() -> String {
    "custom-model".to_string()
}

fn default_name() -> String {
    "Custom model".to_string()
}

fn default_language() -> String {
    "br".to_string()
}

fn default_feature_dim() -> i32 {
    DEFAULT_FEATURE_DIM
}

fn default_sample_rate() -> i32 {
    DEFAULT_SAMPLE_RATE
}

fn default_model_type() -> String {
    DEFAULT_MODEL_TYPE.to_string()
}

impl Default for ModelConfig {
    fn default() -> Self {
        Self {
            id: default_id(),
            name: default_name(),
            names: None,
            language: default_language(),
            tier: None,
            version: None,
            feature_dim: DEFAULT_FEATURE_DIM,
            sample_rate: DEFAULT_SAMPLE_RATE,
            model_type: DEFAULT_MODEL_TYPE.to_string(),
            num_threads: Some(DEFAULT_DESKTOP_NUM_THREADS),
        }
    }
}

impl ModelConfig {
    pub fn from_pack(pack: &ModelPack) -> Self {
        Self {
            id: pack.id.clone(),
            name: pack.name.clone(),
            names: pack.names.clone(),
            language: pack.language.clone(),
            tier: pack.tier.clone(),
            version: pack.version.clone(),
            feature_dim: pack.feature_dim,
            sample_rate: pack.sample_rate,
            model_type: pack.model_type.clone(),
            num_threads: Some(DEFAULT_DESKTOP_NUM_THREADS),
        }
    }

    /// Load `config.json` from `model_dir`, falling back to spec defaults if absent
    /// or if individual keys are missing.
    pub fn load_from_dir(model_dir: &Path) -> KomzResult<Self> {
        let config_path = model_dir.join(CONFIG_FILENAME);
        if !config_path.is_file() {
            let folder_id = model_dir
                .file_name()
                .and_then(|n| n.to_str())
                .filter(|s| !s.is_empty())
                .unwrap_or("custom-model")
                .to_string();
            return Ok(Self {
                id: folder_id.clone(),
                name: folder_id,
                ..Self::default()
            });
        }
        let raw = fs::read_to_string(&config_path)?;
        let mut cfg: ModelConfig = serde_json::from_str(&raw)?;
        if cfg.id.trim().is_empty() {
            cfg.id = model_dir
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("custom-model")
                .to_string();
        }
        if cfg.name.trim().is_empty() {
            cfg.name = cfg.id.clone();
        }
        if cfg.feature_dim <= 0 {
            cfg.feature_dim = DEFAULT_FEATURE_DIM;
        }
        if cfg.sample_rate <= 0 {
            cfg.sample_rate = DEFAULT_SAMPLE_RATE;
        }
        if cfg.model_type.trim().is_empty() {
            cfg.model_type = DEFAULT_MODEL_TYPE.to_string();
        }
        Ok(cfg)
    }

    pub fn save_to_dir(&self, model_dir: &Path) -> KomzResult<()> {
        let config_path = model_dir.join(CONFIG_FILENAME);
        let serialized = serde_json::to_string_pretty(self)?;
        fs::write(config_path, serialized)?;
        Ok(())
    }

    pub fn effective_num_threads(&self) -> i32 {
        self.num_threads
            .filter(|&n| n > 0)
            .unwrap_or(DEFAULT_DESKTOP_NUM_THREADS)
    }
}

/// Validated paths to all required model files inside a model directory.
#[derive(Debug, Clone)]
pub struct ModelFiles {
    pub dir: PathBuf,
    pub encoder: PathBuf,
    pub decoder: PathBuf,
    pub joiner: PathBuf,
    pub tokens: PathBuf,
    pub config: ModelConfig,
}

impl ModelFiles {
    /// Validate that `model_dir` adheres strictly to the Komz ASR model contract.
    pub fn validate_dir(model_dir: &Path) -> KomzResult<Self> {
        if !model_dir.is_dir() {
            return Err(KomzError::InvalidModelDir(format!(
                "path is not a directory: {}",
                model_dir.display()
            )));
        }

        for file in REQUIRED_MODEL_FILES {
            let p = model_dir.join(file);
            if !p.is_file() {
                return Err(KomzError::InvalidModelDir(format!(
                    "missing required file '{}' in {}",
                    file,
                    model_dir.display()
                )));
            }
            let meta = fs::metadata(&p)?;
            if meta.len() == 0 {
                return Err(KomzError::InvalidModelDir(format!(
                    "required file '{}' is empty in {}",
                    file,
                    model_dir.display()
                )));
            }
        }

        let config = ModelConfig::load_from_dir(model_dir)?;
        Ok(Self {
            dir: model_dir.to_path_buf(),
            encoder: model_dir.join(ENCODER_FILENAME),
            decoder: model_dir.join(DECODER_FILENAME),
            joiner: model_dir.join(JOINER_FILENAME),
            tokens: model_dir.join(TOKENS_FILENAME),
            config,
        })
    }

    pub fn total_size_bytes(&self) -> u64 {
        [&self.encoder, &self.decoder, &self.joiner, &self.tokens]
            .iter()
            .filter_map(|p| fs::metadata(p).ok().map(|m| m.len()))
            .sum()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    fn create_valid_dummy_dir(dir: &Path) {
        for f in REQUIRED_MODEL_FILES {
            fs::write(dir.join(f), b"dummy").unwrap();
        }
    }

    #[test]
    fn missing_config_uses_spec_defaults() {
        let tmp = tempdir().unwrap();
        create_valid_dummy_dir(tmp.path());

        let mf = ModelFiles::validate_dir(tmp.path()).unwrap();
        assert_eq!(mf.config.feature_dim, 80);
        assert_eq!(mf.config.sample_rate, 16000);
        assert_eq!(mf.config.model_type, "nemo_transducer");
        assert_eq!(mf.config.effective_num_threads(), 4);
    }

    #[test]
    fn partial_config_fills_missing_keys() {
        let tmp = tempdir().unwrap();
        create_valid_dummy_dir(tmp.path());
        fs::write(
            tmp.path().join(CONFIG_FILENAME),
            r#"{"id":"parakeet","name":"Parakeet","featureDim":128}"#,
        )
        .unwrap();

        let mf = ModelFiles::validate_dir(tmp.path()).unwrap();
        assert_eq!(mf.config.id, "parakeet");
        assert_eq!(mf.config.feature_dim, 128);
        assert_eq!(mf.config.sample_rate, 16000);
        assert_eq!(mf.config.model_type, "nemo_transducer");
    }

    #[test]
    fn invalid_dir_missing_file_fails() {
        let tmp = tempdir().unwrap();
        fs::write(tmp.path().join(ENCODER_FILENAME), b"x").unwrap();
        let err = ModelFiles::validate_dir(tmp.path()).unwrap_err();
        assert!(matches!(err, KomzError::InvalidModelDir(_)));
    }

    #[test]
    fn empty_file_fails_validation() {
        let tmp = tempdir().unwrap();
        create_valid_dummy_dir(tmp.path());
        fs::write(tmp.path().join(TOKENS_FILENAME), b"").unwrap();
        let err = ModelFiles::validate_dir(tmp.path()).unwrap_err();
        assert!(matches!(err, KomzError::InvalidModelDir(_)));
    }
}
