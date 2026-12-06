use crate::audio_capture::MicCaptureHandle;
use komz_core::asr::AsrEngine;
use komz_core::audio::write_wav_16k_mono_pcm16;
use komz_core::catalog::{Catalog, DEFAULT_PACK_ID};
use komz_core::feedback::FeedbackQueue;
use komz_core::installer::{list_installed_packs, pack_dir_for, InstalledPack};
use komz_core::live::LiveAsrPipeline;
use komz_core::storage::{AppSettings, HistoryItem, LocalStore};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tokio_util::sync::CancellationToken;

pub struct RecordingOutcome {
    pub history_item: HistoryItem,
    pub samples_16k: Vec<f32>,
    pub inference_duration_ms: u64,
}

pub struct ActiveRecording {
    pub mic: MicCaptureHandle,
    pub pipeline: Option<LiveAsrPipeline>,
    pub engine: Arc<AsrEngine>,
}

pub enum RecordingState {
    Idle,
    Starting,
    Active(ActiveRecording),
}

impl RecordingState {
    pub fn is_busy(&self) -> bool {
        !matches!(self, RecordingState::Idle)
    }

    pub fn is_active(&self) -> bool {
        matches!(self, RecordingState::Active(_))
    }
}

pub struct AppState {
    pub store: LocalStore,
    pub feedback_queue: FeedbackQueue,
    pub vad_path: PathBuf,
    loaded_engine: Mutex<Option<(String, Arc<AsrEngine>)>>,
    pub recording_state: Mutex<RecordingState>,
    pub active_downloads: Mutex<HashMap<String, CancellationToken>>,
    /// Keeps ONLY the latest transcription's 16 kHz mono WAV temporarily for optional feedback submission.
    last_audio: Mutex<Option<(String, PathBuf)>>,
}

impl AppState {
    pub fn new(app_data_dir: PathBuf, vad_path: PathBuf) -> Result<Self, String> {
        let store = LocalStore::new(app_data_dir).map_err(|e| e.to_string())?;
        let feedback_queue =
            FeedbackQueue::new(store.feedback_dir()).map_err(|e| e.to_string())?;
        // Clean up any stale temporary audio files from previous runs.
        let temp_dir = store.temp_audio_dir();
        if temp_dir.exists() {
            let _ = fs::remove_dir_all(&temp_dir);
        }
        let _ = fs::create_dir_all(&temp_dir);

        Ok(Self {
            store,
            feedback_queue,
            vad_path,
            loaded_engine: Mutex::new(None),
            recording_state: Mutex::new(RecordingState::Idle),
            active_downloads: Mutex::new(HashMap::new()),
            last_audio: Mutex::new(None),
        })
    }

    /// Pick the best installed pack ID, preferring `komz-mini-v4`, then any Breton pack.
    fn preferred_installed_pack_id(installed: &[InstalledPack]) -> Option<String> {
        installed
            .iter()
            .find(|p| p.id == DEFAULT_PACK_ID)
            .or_else(|| installed.iter().find(|p| p.language == "br"))
            .or_else(|| installed.first())
            .map(|p| p.id.clone())
    }

    /// Gently migrate settings away from unknown legacy packs absent from the active catalog when appropriate.
    pub fn load_migrated_settings(&self) -> Result<(AppSettings, Vec<InstalledPack>), String> {
        let mut settings = self.store.load_settings().map_err(|e| e.to_string())?;
        let installed =
            list_installed_packs(&self.store.models_dir()).map_err(|e| e.to_string())?;
        let catalog = self.latest_known_catalog();
        let mut changed = false;

        if let Some(active) = settings.active_pack_id.clone() {
            let active_installed = installed.iter().any(|p| p.id == active);
            if !active_installed {
                settings.active_pack_id = Self::preferred_installed_pack_id(&installed);
                changed = true;
            } else if catalog.find_pack(&active).is_none() {
                // If an active catalog pack is already installed alongside an unknown legacy pack, migrate automatically.
                if let Some(preferred) = installed
                    .iter()
                    .find(|p| p.id == DEFAULT_PACK_ID)
                    .or_else(|| installed.iter().find(|p| catalog.find_pack(&p.id).is_some()))
                {
                    settings.active_pack_id = Some(preferred.id.clone());
                    changed = true;
                }
            }
        } else if !installed.is_empty() {
            settings.active_pack_id = Self::preferred_installed_pack_id(&installed);
            changed = true;
        }

        if changed {
            let _ = self.store.save_settings(&settings);
        }

        Ok((settings, installed))
    }

    /// Return the latest locally cached OTA catalog if valid and containing Breton packs, else embedded.
    pub fn latest_known_catalog(&self) -> Catalog {
        self.store
            .load_cached_catalog()
            .filter(|cat| cat.packs.iter().any(|p| p.language == "br"))
            .unwrap_or_else(Catalog::embedded)
    }

    /// Resolve active pack ID from settings (or fall back to preferred installed pack).
    pub fn resolve_active_pack_id(&self) -> Result<String, String> {
        let (settings, installed) = self.load_migrated_settings()?;
        if installed.is_empty() {
            return Err("No model pack is installed yet.".to_string());
        }
        if let Some(active) = settings.active_pack_id {
            if installed.iter().any(|p| p.id == active) {
                return Ok(active);
            }
        }
        Self::preferred_installed_pack_id(&installed)
            .ok_or_else(|| "No model pack is installed yet.".to_string())
    }

    /// Return cached `AsrEngine` for the active pack, or load it off the UI thread.
    pub fn get_or_load_engine(&self) -> Result<Arc<AsrEngine>, String> {
        let pack_id = self.resolve_active_pack_id()?;
        {
            let guard = self.loaded_engine.lock().unwrap();
            if let Some((loaded_id, engine)) = guard.as_ref() {
                if loaded_id == &pack_id {
                    return Ok(engine.clone());
                }
            }
        }

        let model_dir = pack_dir_for(&self.store.models_dir(), &pack_id);
        let engine = Arc::new(
            AsrEngine::load(&model_dir, None)
                .map_err(|e| format!("Failed to load ASR model '{pack_id}': {e}"))?,
        );

        let mut guard = self.loaded_engine.lock().unwrap();
        *guard = Some((pack_id, engine.clone()));
        Ok(engine)
    }

    /// Evict cached recognizer (called when switching or deleting the active pack).
    pub fn invalidate_engine(&self) {
        let mut guard = self.loaded_engine.lock().unwrap();
        *guard = None;
    }

    /// Save the latest transcription's exact 16 kHz mono PCM16 WAV temporarily,
    /// deleting any previous temporary WAV so disk usage stays tiny.
    pub fn store_temp_audio(&self, history_id: &str, samples_16k: &[f32]) {
        let temp_dir = self.store.temp_audio_dir();
        let _ = fs::create_dir_all(&temp_dir);
        let new_path = temp_dir.join(format!("{history_id}.wav"));

        let mut guard = self.last_audio.lock().unwrap();
        if let Some((_, old_path)) = guard.take() {
            let _ = fs::remove_file(old_path);
        }
        if write_wav_16k_mono_pcm16(&new_path, samples_16k).is_ok() {
            *guard = Some((history_id.to_string(), new_path));
        }
    }

    pub fn temp_audio_for(&self, history_id: &str) -> Option<PathBuf> {
        let guard = self.last_audio.lock().unwrap();
        guard
            .as_ref()
            .filter(|(id, p)| id == history_id && p.is_file())
            .map(|(_, p)| p.clone())
    }

    pub fn clear_temp_audio(&self) {
        let mut guard = self.last_audio.lock().unwrap();
        if let Some((_, old_path)) = guard.take() {
            let _ = fs::remove_file(old_path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use komz_core::model_config::{ModelConfig, REQUIRED_MODEL_FILES};
    use std::path::Path;

    fn write_dummy_pack(models_root: &Path, id: &str, language: &str, tier: Option<&str>) {
        let dir = models_root.join(id);
        fs::create_dir_all(&dir).unwrap();
        for f in REQUIRED_MODEL_FILES {
            fs::write(dir.join(f), b"dummy").unwrap();
        }
        let cfg = ModelConfig {
            id: id.to_string(),
            name: id.to_string(),
            names: None,
            language: language.to_string(),
            tier: tier.map(String::from),
            version: Some("3.0".to_string()),
            feature_dim: 80,
            sample_rate: 16000,
            model_type: "nemo_transducer".to_string(),
            num_threads: Some(4),
        };
        cfg.save_to_dir(&dir).unwrap();
    }

    #[test]
    fn migrates_legacy_active_pack_to_komz_mini_v4_when_installed() {
        let tmp = std::env::temp_dir().join(format!("komz-state-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&tmp).unwrap();
        let state = AppState::new(tmp.clone(), tmp.join("silero_vad.onnx")).unwrap();

        write_dummy_pack(&state.store.models_dir(), "legacy-pack-v1", "br", None);
        write_dummy_pack(&state.store.models_dir(), "komz-mini-v4", "br", Some("mini"));

        let mut settings = state.store.load_settings().unwrap();
        settings.active_pack_id = Some("legacy-pack-v1".to_string());
        state.store.save_settings(&settings).unwrap();

        let (migrated, _) = state.load_migrated_settings().unwrap();
        assert_eq!(migrated.active_pack_id.as_deref(), Some("komz-mini-v4"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn clears_missing_legacy_pack_id_gently() {
        let tmp = std::env::temp_dir().join(format!("komz-state-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&tmp).unwrap();
        let state = AppState::new(tmp.clone(), tmp.join("silero_vad.onnx")).unwrap();

        let mut settings = state.store.load_settings().unwrap();
        settings.active_pack_id = Some("legacy-pack-v1".to_string());
        state.store.save_settings(&settings).unwrap();

        let (migrated, installed) = state.load_migrated_settings().unwrap();
        assert!(installed.is_empty());
        assert_eq!(migrated.active_pack_id, None);

        let _ = fs::remove_dir_all(&tmp);
    }
}
