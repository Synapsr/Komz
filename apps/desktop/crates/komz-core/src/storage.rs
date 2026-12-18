use crate::catalog::Catalog;
use crate::error::KomzResult;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use uuid::Uuid;

pub const DEFAULT_CONSENT_VERSION: &str = "2026-12-01";
pub const DEFAULT_FEEDBACK_URL: &str = "https://feedback.komz.bzh";
const LEGACY_FEEDBACK_URL: &str = "https://feedback.komz.synapsr.io";
pub const MAX_HISTORY_ITEMS: usize = 500;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum FeedbackRating {
    Good,
    Bad,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AudioSource {
    Mic,
    Import,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum FeedbackStatus {
    #[default]
    None,
    LocalOnly,
    Queued,
    Unconfigured,
    Sent,
    Failed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default)]
    pub active_pack_id: Option<String>,
    #[serde(default = "default_ui_language")]
    pub ui_language: String,
    #[serde(default)]
    pub ui_language_explicit: bool,
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default)]
    pub input_device: Option<String>,
    #[serde(default = "default_feedback_url")]
    pub feedback_url: String,
    #[serde(default)]
    pub catalog_url: String,
    #[serde(default)]
    pub onboarding_completed: bool,
    #[serde(default)]
    pub feedback_consent_accepted: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub feedback_consent_accepted_at: Option<String>,
    #[serde(default = "default_true")]
    pub telemetry_enabled: bool,
    #[serde(default = "generate_client_id")]
    pub client_id: String,
}

fn default_true() -> bool {
    true
}

fn default_ui_language() -> String {
    "fr".to_string()
}

/// Normalizes a persisted UI language code to one of Komz's supported locales (`"fr"` or `"en"`).
/// Legacy `"br"` values are silently migrated to `"fr"`.
pub fn normalize_ui_language(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "en" => "en".to_string(),
        _ => "fr".to_string(),
    }
}

/// Validates and normalizes an incoming UI language patch.
/// Accepts `"fr"`, `"en"`, and legacy `"br"` (migrated to `"fr"`).
pub fn parse_ui_language_patch(raw: &str) -> Option<&'static str> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "fr" | "br" => Some("fr"),
        "en" => Some("en"),
        _ => None,
    }
}

fn default_theme() -> String {
    "system".to_string()
}

fn resolve_feedback_url(override_url: Option<&str>) -> String {
    override_url
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(DEFAULT_FEEDBACK_URL)
        .trim_end_matches('/')
        .to_string()
}

pub fn default_feedback_url() -> String {
    resolve_feedback_url(option_env!("KOMZ_FEEDBACK_URL"))
}

fn generate_client_id() -> String {
    Uuid::new_v4().to_string()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            active_pack_id: None,
            ui_language: default_ui_language(),
            ui_language_explicit: false,
            theme: default_theme(),
            input_device: None,
            feedback_url: default_feedback_url(),
            catalog_url: String::new(),
            onboarding_completed: false,
            feedback_consent_accepted: false,
            feedback_consent_accepted_at: None,
            telemetry_enabled: true,
            client_id: generate_client_id(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    pub id: String,
    pub created_at: String,
    pub transcript: String,
    #[serde(default)]
    pub corrected_text: Option<String>,
    #[serde(default)]
    pub rating: Option<FeedbackRating>,
    #[serde(default)]
    pub feedback_status: FeedbackStatus,
    pub model_id: String,
    #[serde(default)]
    pub model_version: Option<String>,
    pub source: AudioSource,
    pub duration_ms: u64,
    #[serde(default)]
    pub source_filename: Option<String>,
}

impl HistoryItem {
    pub fn new(
        transcript: String,
        model_id: String,
        model_version: Option<String>,
        source: AudioSource,
        duration_ms: u64,
        source_filename: Option<String>,
    ) -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            created_at: Utc::now().to_rfc3339(),
            transcript,
            corrected_text: None,
            rating: None,
            feedback_status: FeedbackStatus::None,
            model_id,
            model_version,
            source,
            duration_ms,
            source_filename,
        }
    }
}

/// Persistent file-backed store for Komz settings and transcription history.
#[derive(Debug, Clone)]
pub struct LocalStore {
    root: PathBuf,
    settings_lock: Arc<Mutex<()>>,
    history_lock: Arc<Mutex<()>>,
}

impl LocalStore {
    pub fn new(root: PathBuf) -> KomzResult<Self> {
        fs::create_dir_all(&root)?;
        Ok(Self {
            root,
            settings_lock: Arc::new(Mutex::new(())),
            history_lock: Arc::new(Mutex::new(())),
        })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    pub fn models_dir(&self) -> PathBuf {
        self.root.join("models")
    }

    pub fn feedback_dir(&self) -> PathBuf {
        self.root.join("feedback_queue")
    }

    pub fn temp_audio_dir(&self) -> PathBuf {
        self.root.join("temp_audio")
    }

    fn settings_path(&self) -> PathBuf {
        self.root.join("settings.json")
    }

    fn history_path(&self) -> PathBuf {
        self.root.join("history.json")
    }

    fn catalog_cache_path(&self) -> PathBuf {
        self.root.join("catalog_cache.json")
    }

    /// Return the last cached remote catalog if valid, otherwise `None`.
    pub fn load_cached_catalog(&self) -> Option<Catalog> {
        let p = self.catalog_cache_path();
        let raw = fs::read_to_string(&p).ok()?;
        Catalog::parse_str(&raw).ok()
    }

    /// Persist a validated remote catalog so subsequent startups are instant offline.
    pub fn save_cached_catalog(&self, catalog: &Catalog) -> KomzResult<()> {
        write_json_atomic(&self.catalog_cache_path(), catalog)
    }

    pub fn load_settings(&self) -> KomzResult<AppSettings> {
        let _guard = self.settings_lock.lock().unwrap();
        let p = self.settings_path();
        if !p.is_file() {
            let settings = AppSettings::default();
            write_json_atomic(&p, &settings)?;
            return Ok(settings);
        }
        let raw = fs::read_to_string(&p)?;
        let mut settings: AppSettings = serde_json::from_str(&raw)?;
        let mut changed = false;
        if settings.client_id.trim().is_empty() {
            settings.client_id = generate_client_id();
            changed = true;
        }
        let trimmed_feedback_url = settings.feedback_url.trim().trim_end_matches('/');
        if trimmed_feedback_url.is_empty() || trimmed_feedback_url == LEGACY_FEEDBACK_URL {
            settings.feedback_url = default_feedback_url();
            changed = true;
        }
        let normalized_lang = normalize_ui_language(&settings.ui_language);
        if settings.ui_language != normalized_lang {
            settings.ui_language = normalized_lang;
            changed = true;
        }
        if changed {
            write_json_atomic(&p, &settings)?;
        }
        Ok(settings)
    }

    pub fn save_settings(&self, settings: &AppSettings) -> KomzResult<()> {
        let _guard = self.settings_lock.lock().unwrap();
        let mut normalized = settings.clone();
        normalized.ui_language = normalize_ui_language(&normalized.ui_language);
        write_json_atomic(&self.settings_path(), &normalized)
    }

    fn load_history_unlocked(&self) -> KomzResult<Vec<HistoryItem>> {
        let p = self.history_path();
        if !p.is_file() {
            return Ok(Vec::new());
        }
        let raw = fs::read_to_string(&p)?;
        let items: Vec<HistoryItem> = serde_json::from_str(&raw)?;
        Ok(items)
    }

    pub fn load_history(&self) -> KomzResult<Vec<HistoryItem>> {
        let _guard = self.history_lock.lock().unwrap();
        self.load_history_unlocked()
    }

    pub fn save_history(&self, items: &[HistoryItem]) -> KomzResult<()> {
        let _guard = self.history_lock.lock().unwrap();
        write_json_atomic(&self.history_path(), items)
    }

    pub fn add_history_item(&self, item: HistoryItem) -> KomzResult<Vec<HistoryItem>> {
        let _guard = self.history_lock.lock().unwrap();
        let mut items = self.load_history_unlocked()?;
        items.insert(0, item);
        items.truncate(MAX_HISTORY_ITEMS);
        write_json_atomic(&self.history_path(), &items)?;
        Ok(items)
    }

    pub fn update_history_feedback(
        &self,
        id: &str,
        rating: FeedbackRating,
        corrected_text: Option<String>,
        status: FeedbackStatus,
    ) -> KomzResult<Option<HistoryItem>> {
        let _guard = self.history_lock.lock().unwrap();
        let mut items = self.load_history_unlocked()?;
        let mut updated = None;
        for item in &mut items {
            if item.id == id {
                item.rating = Some(rating);
                item.corrected_text = corrected_text;
                item.feedback_status = status;
                updated = Some(item.clone());
                break;
            }
        }
        if updated.is_some() {
            write_json_atomic(&self.history_path(), &items)?;
        }
        Ok(updated)
    }

    pub fn update_history_feedback_status(
        &self,
        id: &str,
        status: FeedbackStatus,
    ) -> KomzResult<()> {
        let _guard = self.history_lock.lock().unwrap();
        let mut items = self.load_history_unlocked()?;
        let mut changed = false;
        for item in &mut items {
            if item.id == id {
                item.feedback_status = status;
                changed = true;
                break;
            }
        }
        if changed {
            write_json_atomic(&self.history_path(), &items)?;
        }
        Ok(())
    }

    pub fn delete_history_item(&self, id: &str) -> KomzResult<Vec<HistoryItem>> {
        let _guard = self.history_lock.lock().unwrap();
        let mut items = self.load_history_unlocked()?;
        items.retain(|i| i.id != id);
        write_json_atomic(&self.history_path(), &items)?;
        Ok(items)
    }

    pub fn clear_history(&self) -> KomzResult<()> {
        let _guard = self.history_lock.lock().unwrap();
        write_json_atomic(&self.history_path(), &Vec::<HistoryItem>::new())
    }
}

pub(crate) fn write_json_atomic<T: Serialize + ?Sized>(path: &Path, value: &T) -> KomzResult<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("store.json");
    let tmp = path.with_file_name(format!("{file_name}.{}.tmp", Uuid::new_v4()));
    let data = serde_json::to_string_pretty(value)?;
    fs::write(&tmp, data)?;
    fs::rename(&tmp, path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn default_feedback_url_is_production_komz_server() {
        assert_eq!(DEFAULT_FEEDBACK_URL, "https://feedback.komz.bzh");
        assert_eq!(resolve_feedback_url(None), "https://feedback.komz.bzh");
        assert_eq!(
            resolve_feedback_url(Some("   ")),
            "https://feedback.komz.bzh"
        );
        assert_eq!(
            resolve_feedback_url(Some(" https://staging.example.org/ ")),
            "https://staging.example.org"
        );

        let expected = resolve_feedback_url(option_env!("KOMZ_FEEDBACK_URL"));
        assert_eq!(default_feedback_url(), expected);
        assert_eq!(AppSettings::default().feedback_url, expected);
        assert!(AppSettings::default().telemetry_enabled);
        if option_env!("KOMZ_FEEDBACK_URL")
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .is_none()
        {
            assert_eq!(default_feedback_url(), "https://feedback.komz.bzh");
        }
    }

    #[test]
    fn legacy_settings_json_migrates_empty_or_old_feedback_url_to_default() {
        let tmp = tempdir().unwrap();
        let legacy_json = r#"{
          "activePackId": "komz-mini-v3",
          "uiLanguage": "fr",
          "theme": "system",
          "feedbackUrl": "",
          "onboardingCompleted": true,
          "clientId": "legacy-id"
        }"#;
        fs::write(tmp.path().join("settings.json"), legacy_json).unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let loaded = store.load_settings().unwrap();
        assert_eq!(loaded.feedback_url, default_feedback_url());
        assert!(loaded.telemetry_enabled);

        let old_domain_json = r#"{
          "activePackId": "komz-mini-v4",
          "uiLanguage": "br",
          "theme": "system",
          "feedbackUrl": "https://feedback.komz.synapsr.io",
          "onboardingCompleted": true,
          "clientId": "legacy-id"
        }"#;
        fs::write(tmp.path().join("settings.json"), old_domain_json).unwrap();
        let migrated = store.load_settings().unwrap();
        assert_eq!(migrated.feedback_url, default_feedback_url());
        assert_eq!(migrated.ui_language, "fr");
        assert!(migrated.telemetry_enabled);
    }

    #[test]
    fn settings_persists_anonymous_client_id_and_feedback_consent() {
        let tmp = tempdir().unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let mut s1 = store.load_settings().unwrap();
        assert!(!s1.client_id.is_empty());
        assert_eq!(s1.ui_language, "fr");
        assert!(!s1.feedback_consent_accepted);
        assert!(s1.feedback_consent_accepted_at.is_none());

        s1.feedback_consent_accepted = true;
        s1.feedback_consent_accepted_at = Some("2026-12-04T12:00:00Z".into());
        store.save_settings(&s1).unwrap();

        let s2 = store.load_settings().unwrap();
        assert_eq!(s1.client_id, s2.client_id);
        assert!(s2.feedback_consent_accepted);
        assert_eq!(
            s2.feedback_consent_accepted_at.as_deref(),
            Some("2026-12-04T12:00:00Z")
        );
    }

    #[test]
    fn legacy_settings_json_defaults_feedback_consent_to_false() {
        let tmp = tempdir().unwrap();
        let legacy_json = r#"{
          "activePackId": "komz-mini-v3",
          "uiLanguage": "fr",
          "theme": "system",
          "onboardingCompleted": true,
          "clientId": "legacy-id"
        }"#;
        fs::write(tmp.path().join("settings.json"), legacy_json).unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let loaded = store.load_settings().unwrap();
        assert_eq!(loaded.client_id, "legacy-id");
        assert!(!loaded.ui_language_explicit);
        assert!(!loaded.feedback_consent_accepted);
        assert!(loaded.feedback_consent_accepted_at.is_none());
        assert!(loaded.telemetry_enabled);
    }

    #[test]
    fn settings_persists_telemetry_opt_out_as_camel_case() {
        let tmp = tempdir().unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let mut s = store.load_settings().unwrap();
        assert!(s.telemetry_enabled);

        s.telemetry_enabled = false;
        store.save_settings(&s).unwrap();

        let raw = fs::read_to_string(tmp.path().join("settings.json")).unwrap();
        let json: serde_json::Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(json["telemetryEnabled"], false);

        let reloaded = store.load_settings().unwrap();
        assert!(!reloaded.telemetry_enabled);
    }

    #[test]
    fn settings_persists_supported_ui_language_and_migrates_legacy_br_to_fr() {
        let tmp = tempdir().unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let mut s = store.load_settings().unwrap();
        assert!(!s.ui_language_explicit);

        s.ui_language = "en".into();
        s.ui_language_explicit = true;
        store.save_settings(&s).unwrap();

        let reloaded = store.load_settings().unwrap();
        assert_eq!(reloaded.ui_language, "en");
        assert!(reloaded.ui_language_explicit);

        // Saving legacy "br" migrates silently to "fr"
        let mut legacy = reloaded;
        legacy.ui_language = "br".into();
        store.save_settings(&legacy).unwrap();
        let migrated = store.load_settings().unwrap();
        assert_eq!(migrated.ui_language, "fr");
    }

    #[test]
    fn catalog_cache_round_trips() {
        let tmp = tempdir().unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        assert!(store.load_cached_catalog().is_none());
        let embedded = Catalog::embedded();
        store.save_cached_catalog(&embedded).unwrap();
        assert_eq!(store.load_cached_catalog().unwrap(), embedded);
    }

    #[test]
    fn history_crud_and_feedback_update() {
        let tmp = tempdir().unwrap();
        let store = LocalStore::new(tmp.path().to_path_buf()).unwrap();
        let item = HistoryItem::new(
            "Demat d'an holl".into(),
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            2400,
            None,
        );
        let id = item.id.clone();
        store.add_history_item(item).unwrap();

        let updated = store
            .update_history_feedback(
                &id,
                FeedbackRating::Bad,
                Some("Demat d'an holl !".into()),
                FeedbackStatus::LocalOnly,
            )
            .unwrap()
            .unwrap();
        assert_eq!(updated.rating, Some(FeedbackRating::Bad));
        assert_eq!(updated.corrected_text.as_deref(), Some("Demat d'an holl !"));
        assert_eq!(updated.feedback_status, FeedbackStatus::LocalOnly);

        let after_del = store.delete_history_item(&id).unwrap();
        assert!(after_del.is_empty());
    }
}
