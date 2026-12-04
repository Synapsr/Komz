use crate::audio::{encode_wav_16k_mono_pcm16, MAX_FEEDBACK_WAV_BYTES};
use crate::error::{KomzError, KomzResult};
use crate::storage::{
    write_json_atomic, AudioSource, FeedbackRating, FeedbackStatus, DEFAULT_CONSENT_VERSION,
};
use chrono::{DateTime, Duration, Utc};
use reqwest::multipart::{Form, Part};
use reqwest::StatusCode;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex as StdMutex};
use tokio::sync::Mutex as AsyncMutex;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub platform: String,
    pub version: String,
}

impl AppInfo {
    pub fn current() -> Self {
        let platform = match std::env::consts::OS {
            "macos" => "macos",
            "windows" => "windows",
            _ => "linux",
        };
        Self {
            platform: platform.to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ConsentRecord {
    pub accepted: bool,
    pub version: String,
    pub accepted_at: String,
}

/// Exact JSON metadata payload required by `POST {FEEDBACK_URL}/v1/feedback`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FeedbackMetadata {
    pub client_id: String,
    pub rating: FeedbackRating,
    pub transcript: String,
    pub corrected_text: Option<String>,
    pub model_id: String,
    pub model_version: Option<String>,
    pub source: AudioSource,
    pub duration_ms: u64,
    pub locale: String,
    pub app: AppInfo,
    pub consent: ConsentRecord,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueuedFeedback {
    pub id: String,
    pub history_id: String,
    pub idempotency_key: String,
    pub audio_path: String,
    pub metadata: FeedbackMetadata,
    #[serde(default)]
    pub revision: u64,
    pub attempts: u32,
    pub next_retry_at: String,
    pub last_error: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueFlushReport {
    pub sent: Vec<String>,
    pub failed_permanently: Vec<String>,
    pub remaining: usize,
    pub unconfigured: bool,
}

#[derive(Debug, Clone)]
pub struct FeedbackQueue {
    dir: PathBuf,
    io_lock: Arc<StdMutex<()>>,
    flush_lock: Arc<AsyncMutex<()>>,
}

impl FeedbackQueue {
    pub fn new(dir: PathBuf) -> KomzResult<Self> {
        fs::create_dir_all(dir.join("audio"))?;
        Ok(Self {
            dir,
            io_lock: Arc::new(StdMutex::new(())),
            flush_lock: Arc::new(AsyncMutex::new(())),
        })
    }

    fn queue_file(&self) -> PathBuf {
        self.dir.join("queue.json")
    }

    fn audio_dir(&self) -> PathBuf {
        self.dir.join("audio")
    }

    fn list_unlocked(&self) -> KomzResult<Vec<QueuedFeedback>> {
        let p = self.queue_file();
        if !p.is_file() {
            return Ok(Vec::new());
        }
        let raw = fs::read_to_string(&p)?;
        let items: Vec<QueuedFeedback> = serde_json::from_str(&raw)?;
        Ok(items)
    }

    pub fn list(&self) -> KomzResult<Vec<QueuedFeedback>> {
        let _guard = self.io_lock.lock().unwrap();
        self.list_unlocked()
    }

    /// Purge all pending queued feedback items and delete their local WAV files.
    /// Used when the user revokes feedback sharing consent in Settings so no pending
    /// recordings can leave the device later.
    pub fn clear(&self) -> KomzResult<Vec<String>> {
        let (cleared_history_ids, audio_paths) = {
            let _guard = self.io_lock.lock().unwrap();
            let current = self.list_unlocked()?;
            let history_ids: Vec<String> = current.iter().map(|i| i.history_id.clone()).collect();
            let paths: Vec<String> = current.iter().map(|i| i.audio_path.clone()).collect();
            self.save_unlocked(&[])?;
            (history_ids, paths)
        };
        for path in audio_paths {
            let _ = fs::remove_file(path);
        }
        Ok(cleared_history_ids)
    }

    fn save_unlocked(&self, items: &[QueuedFeedback]) -> KomzResult<()> {
        write_json_atomic(&self.queue_file(), items)
    }

    fn append_entry(&self, entry: QueuedFeedback) -> KomzResult<QueuedFeedback> {
        let _guard = self.io_lock.lock().unwrap();
        let mut items = self.list_unlocked()?;
        items.push(entry.clone());
        self.save_unlocked(&items)?;
        Ok(entry)
    }

    /// Enqueue a consented feedback submission along with its 16 kHz mono 16-bit PCM WAV.
    /// Strictly refuses if `metadata.consent.accepted` is false or WAV exceeds 25 MB.
    pub fn enqueue(
        &self,
        history_id: String,
        samples_16k: &[f32],
        metadata: FeedbackMetadata,
    ) -> KomzResult<QueuedFeedback> {
        if !metadata.consent.accepted {
            return Err(KomzError::Feedback(
                "consent must be explicitly accepted before queueing feedback".into(),
            ));
        }

        let wav_bytes = encode_wav_16k_mono_pcm16(samples_16k)?;
        if wav_bytes.len() > MAX_FEEDBACK_WAV_BYTES {
            return Err(KomzError::Feedback(format!(
                "audio recording is too large for feedback upload ({} bytes > {} bytes max)",
                wav_bytes.len(),
                MAX_FEEDBACK_WAV_BYTES
            )));
        }

        fs::create_dir_all(self.audio_dir())?;
        let id = Uuid::new_v4().to_string();
        let idempotency_key = Uuid::new_v4().to_string();
        let audio_path = self.audio_dir().join(format!("{id}.wav"));
        fs::write(&audio_path, wav_bytes)?;

        let now = Utc::now().to_rfc3339();
        let entry = QueuedFeedback {
            id,
            history_id,
            idempotency_key,
            audio_path: audio_path.to_string_lossy().into_owned(),
            metadata,
            revision: 0,
            attempts: 0,
            next_retry_at: now.clone(),
            last_error: None,
            created_at: now,
        };

        self.append_entry(entry)
    }

    /// Enqueue using a pre-written 16 kHz mono 16-bit PCM WAV file on disk.
    /// If an unsent entry for the same `history_id` is already queued (e.g. an optional
    /// text correction added right after an instant 👎), updates it in-place with a bumped
    /// revision and fresh idempotency key so an in-flight flush of the older revision cannot
    /// discard the correction.
    pub fn enqueue_wav_file(
        &self,
        history_id: String,
        source_wav_path: &Path,
        metadata: FeedbackMetadata,
    ) -> KomzResult<QueuedFeedback> {
        if !metadata.consent.accepted {
            return Err(KomzError::Feedback(
                "consent must be explicitly accepted before queueing feedback".into(),
            ));
        }

        let now = Utc::now().to_rfc3339();
        {
            let _guard = self.io_lock.lock().unwrap();
            let mut items = self.list_unlocked()?;
            if let Some(existing) = items.iter_mut().find(|item| item.history_id == history_id) {
                existing.metadata = metadata;
                existing.revision = existing.revision.saturating_add(1);
                existing.idempotency_key = Uuid::new_v4().to_string();
                existing.attempts = 0;
                existing.last_error = None;
                existing.next_retry_at = now;
                let updated = existing.clone();
                self.save_unlocked(&items)?;
                return Ok(updated);
            }
        }

        let wav_bytes = fs::read(source_wav_path)?;
        if wav_bytes.len() > MAX_FEEDBACK_WAV_BYTES {
            return Err(KomzError::Feedback(format!(
                "audio recording is too large for feedback upload ({} bytes > {} bytes max)",
                wav_bytes.len(),
                MAX_FEEDBACK_WAV_BYTES
            )));
        }
        fs::create_dir_all(self.audio_dir())?;
        let id = Uuid::new_v4().to_string();
        let idempotency_key = Uuid::new_v4().to_string();
        let audio_path = self.audio_dir().join(format!("{id}.wav"));
        fs::write(&audio_path, wav_bytes)?;

        let entry = QueuedFeedback {
            id,
            history_id,
            idempotency_key,
            audio_path: audio_path.to_string_lossy().into_owned(),
            metadata,
            revision: 0,
            attempts: 0,
            next_retry_at: now.clone(),
            last_error: None,
            created_at: now,
        };

        self.append_entry(entry)
    }

    /// Attempt to upload all due items in the persistent queue.
    /// Serializes concurrent flushes and reconciles upload outcomes against the
    /// latest queue on disk so items enqueued while uploads are in flight are never lost.
    pub async fn flush(&self, feedback_base_url: &str, force: bool) -> KomzResult<QueueFlushReport> {
        let _flush_guard = self.flush_lock.lock().await;

        let base_url = feedback_base_url.trim().trim_end_matches('/');
        let snapshot = self.list()?;

        if base_url.is_empty() {
            return Ok(QueueFlushReport {
                sent: Vec::new(),
                failed_permanently: Vec::new(),
                remaining: snapshot.len(),
                unconfigured: true,
            });
        }

        if snapshot.is_empty() {
            return Ok(QueueFlushReport {
                sent: Vec::new(),
                failed_permanently: Vec::new(),
                remaining: 0,
                unconfigured: false,
            });
        }

        let client = reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(5))
            .timeout(std::time::Duration::from_secs(30))
            .user_agent(format!("Komz/{}", env!("CARGO_PKG_VERSION")))
            .build()?;

        let endpoint = format!("{base_url}/v1/feedback");
        let now = Utc::now();
        let mut sent_history_ids = Vec::new();
        let mut failed_history_ids = Vec::new();
        // Map entry ID -> revision that finished uploading so newer in-place updates
        // (e.g. an optional text correction submitted while an older flush is in flight)
        // are never discarded during reconciliation.
        let mut removed_revisions: HashMap<String, (u64, String, bool)> = HashMap::new();
        let mut retried_updates: HashMap<String, (u64, u32, String, Option<String>)> =
            HashMap::new();

        for mut item in snapshot {
            if !force {
                if let Ok(due) = DateTime::parse_from_rfc3339(&item.next_retry_at) {
                    if due.with_timezone(&Utc) > now {
                        continue;
                    }
                }
            }

            match upload_one(&client, &endpoint, &item).await {
                UploadOutcome::Success => {
                    removed_revisions.insert(item.id, (item.revision, item.history_id, true));
                }
                UploadOutcome::PermanentFailure(reason) => {
                    tracing::warn!(
                        "Dropping feedback {} due to non-retryable error: {}",
                        item.id,
                        reason
                    );
                    removed_revisions.insert(item.id, (item.revision, item.history_id, false));
                }
                UploadOutcome::RetryAfter { delay_secs, reason } => {
                    item.attempts = item.attempts.saturating_add(1);
                    item.last_error = Some(reason);
                    let next = Utc::now() + Duration::seconds(delay_secs as i64);
                    item.next_retry_at = next.to_rfc3339();
                    retried_updates.insert(
                        item.id,
                        (
                            item.revision,
                            item.attempts,
                            item.next_retry_at,
                            item.last_error,
                        ),
                    );
                }
            }
        }

        // Reconcile against the latest queue under `io_lock` so any items enqueued
        // or updated to a newer revision concurrently during HTTP uploads are preserved.
        let (remaining, audio_paths_to_delete) = {
            let _guard = self.io_lock.lock().unwrap();
            let current = self.list_unlocked()?;
            let mut reconciled = Vec::with_capacity(current.len());
            let mut to_delete = Vec::new();
            for mut entry in current {
                if let Some((uploaded_rev, history_id, is_success)) =
                    removed_revisions.get(&entry.id)
                {
                    if entry.revision == *uploaded_rev {
                        to_delete.push(entry.audio_path.clone());
                        if *is_success {
                            sent_history_ids.push(history_id.clone());
                        } else {
                            failed_history_ids.push(history_id.clone());
                        }
                        continue;
                    }
                    // Entry was updated in-place to a newer revision while the older upload
                    // was in flight: keep it queued (and keep its WAV on disk) for the next upload.
                }
                if let Some((uploaded_rev, attempts, next_retry_at, last_error)) =
                    retried_updates.remove(&entry.id)
                {
                    if entry.revision == uploaded_rev {
                        entry.attempts = attempts;
                        entry.next_retry_at = next_retry_at;
                        entry.last_error = last_error;
                    }
                }
                reconciled.push(entry);
            }
            self.save_unlocked(&reconciled)?;
            (reconciled.len(), to_delete)
        };

        for path in audio_paths_to_delete {
            let _ = fs::remove_file(path);
        }

        Ok(QueueFlushReport {
            sent: sent_history_ids,
            failed_permanently: failed_history_ids,
            remaining,
            unconfigured: false,
        })
    }
}

enum UploadOutcome {
    Success,
    PermanentFailure(String),
    RetryAfter { delay_secs: u64, reason: String },
}

fn exponential_backoff_secs(attempts: u32) -> u64 {
    // 5s, 15s, 45s, 135s, 405s, 1215s, capped at 1800s (30 min)
    let factor = 3u64.saturating_pow(attempts.min(6));
    5u64.saturating_mul(factor).min(1800)
}

async fn upload_one(
    client: &reqwest::Client,
    endpoint: &str,
    item: &QueuedFeedback,
) -> UploadOutcome {
    if !item.metadata.consent.accepted {
        return UploadOutcome::PermanentFailure("consent not accepted".into());
    }

    let wav_bytes = match fs::read(&item.audio_path) {
        Ok(b) => b,
        Err(e) => {
            return UploadOutcome::PermanentFailure(format!(
                "missing queued audio file {}: {e}",
                item.audio_path
            ));
        }
    };

    if wav_bytes.len() > MAX_FEEDBACK_WAV_BYTES {
        return UploadOutcome::PermanentFailure("audio exceeds 25 MB limit".into());
    }

    let metadata_json = match serde_json::to_string(&item.metadata) {
        Ok(j) => j,
        Err(e) => return UploadOutcome::PermanentFailure(format!("invalid metadata JSON: {e}")),
    };

    let audio_part = match Part::bytes(wav_bytes)
        .file_name("recording.wav")
        .mime_str("audio/wav")
    {
        Ok(p) => p,
        Err(e) => return UploadOutcome::PermanentFailure(e.to_string()),
    };

    let form = Form::new()
        .part("audio", audio_part)
        .text("metadata", metadata_json);

    let resp = match client
        .post(endpoint)
        .header("Idempotency-Key", &item.idempotency_key)
        .multipart(form)
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return UploadOutcome::RetryAfter {
                delay_secs: exponential_backoff_secs(item.attempts),
                reason: format!("network error: {e}"),
            };
        }
    };

    let status = resp.status();
    if status == StatusCode::CREATED || status == StatusCode::OK {
        return UploadOutcome::Success;
    }
    if status == StatusCode::BAD_REQUEST || status == StatusCode::PAYLOAD_TOO_LARGE {
        let body = resp.text().await.unwrap_or_default();
        return UploadOutcome::PermanentFailure(format!("HTTP {status}: {body}"));
    }
    if status == StatusCode::TOO_MANY_REQUESTS {
        let retry_after = resp
            .headers()
            .get(reqwest::header::RETRY_AFTER)
            .and_then(|h| h.to_str().ok())
            .and_then(|s| s.trim().parse::<u64>().ok())
            .unwrap_or_else(|| exponential_backoff_secs(item.attempts))
            .max(1);
        return UploadOutcome::RetryAfter {
            delay_secs: retry_after,
            reason: format!("rate limited (HTTP 429), retry after {retry_after}s"),
        };
    }

    // 5xx and any other transient error -> exponential backoff retry.
    let body = resp.text().await.unwrap_or_default();
    UploadOutcome::RetryAfter {
        delay_secs: exponential_backoff_secs(item.attempts),
        reason: format!("HTTP {status}: {body}"),
    }
}

/// Check `GET {FEEDBACK_URL}/v1/health` -> expects 200 `{"ok": true}`.
pub async fn check_health(feedback_base_url: &str) -> KomzResult<bool> {
    let base = feedback_base_url.trim().trim_end_matches('/');
    if base.is_empty() {
        return Ok(false);
    }
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent(format!("Komz/{}", env!("CARGO_PKG_VERSION")))
        .build()?;
    let url = format!("{base}/v1/health");
    let resp = client.get(&url).send().await?;
    if !resp.status().is_success() {
        return Ok(false);
    }
    #[derive(Deserialize)]
    struct HealthResp {
        ok: bool,
    }
    let parsed: HealthResp = resp.json().await?;
    Ok(parsed.ok)
}

/// Build a consented `FeedbackMetadata` payload ready for submission.
#[allow(clippy::too_many_arguments)]
pub fn build_feedback_metadata(
    client_id: String,
    rating: FeedbackRating,
    transcript: String,
    corrected_text: Option<String>,
    model_id: String,
    model_version: Option<String>,
    source: AudioSource,
    duration_ms: u64,
    locale: String,
    consent_accepted: bool,
) -> FeedbackMetadata {
    FeedbackMetadata {
        client_id,
        rating,
        transcript,
        corrected_text,
        model_id,
        model_version,
        source,
        duration_ms,
        locale,
        app: AppInfo::current(),
        consent: ConsentRecord {
            accepted: consent_accepted,
            version: DEFAULT_CONSENT_VERSION.to_string(),
            accepted_at: Utc::now().to_rfc3339(),
        },
    }
}

/// Compute the initial status returned immediately after attempting feedback submission.
pub fn initial_status_after_flush(
    history_id: &str,
    report: &QueueFlushReport,
) -> FeedbackStatus {
    if report.sent.iter().any(|id| id == history_id) {
        FeedbackStatus::Sent
    } else if report.failed_permanently.iter().any(|id| id == history_id) {
        FeedbackStatus::Failed
    } else if report.unconfigured {
        FeedbackStatus::Unconfigured
    } else {
        FeedbackStatus::Queued
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Arc, Mutex};
    use tempfile::tempdir;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    fn sample_metadata(consent_accepted: bool) -> FeedbackMetadata {
        build_feedback_metadata(
            "11111111-2222-3333-4444-555555555555".into(),
            FeedbackRating::Bad,
            "Demat d'an holl".into(),
            Some("Demat d'an holl !".into()),
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            1500,
            "fr-FR".into(),
            consent_accepted,
        )
    }

    #[test]
    fn metadata_serializes_exact_contract_fields() {
        let meta = sample_metadata(true);
        let v: serde_json::Value = serde_json::to_value(&meta).unwrap();
        assert_eq!(v["clientId"], "11111111-2222-3333-4444-555555555555");
        assert_eq!(v["rating"], "bad");
        assert_eq!(v["transcript"], "Demat d'an holl");
        assert_eq!(v["correctedText"], "Demat d'an holl !");
        assert_eq!(v["modelId"], "komz-mini-v3");
        assert_eq!(v["modelVersion"], "3.0");
        assert_eq!(v["source"], "mic");
        assert_eq!(v["durationMs"], 1500);
        assert_eq!(v["locale"], "fr-FR");
        assert!(matches!(
            v["app"]["platform"].as_str(),
            Some("linux" | "macos" | "windows")
        ));
        assert_eq!(v["consent"]["accepted"], true);
        assert_eq!(v["consent"]["version"], DEFAULT_CONSENT_VERSION);
        assert!(v["consent"]["acceptedAt"].as_str().unwrap().contains('T'));
    }

    #[test]
    fn enqueue_wav_file_updates_existing_queued_item_with_optional_correction() {
        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().join("queue")).unwrap();
        let wav = tmp.path().join("sample.wav");
        crate::audio::write_wav_16k_mono_pcm16(&wav, &[0.05f32; 1600]).unwrap();

        let initial = build_feedback_metadata(
            "client-1".into(),
            FeedbackRating::Bad,
            "Demat d'an hol".into(),
            None,
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            1000,
            "fr-FR".into(),
            true,
        );
        let q1 = queue
            .enqueue_wav_file("hist-42".into(), &wav, initial)
            .unwrap();
        assert_eq!(queue.list().unwrap().len(), 1);
        assert!(q1.metadata.corrected_text.is_none());

        // Optional follow-up correction updates the queued entry without duplicating it.
        let corrected = build_feedback_metadata(
            "client-1".into(),
            FeedbackRating::Bad,
            "Demat d'an hol".into(),
            Some("Demat d'an holl !".into()),
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            1000,
            "fr-FR".into(),
            true,
        );
        let q2 = queue
            .enqueue_wav_file("hist-42".into(), &wav, corrected)
            .unwrap();
        let list = queue.list().unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(q2.id, q1.id);
        assert_eq!(
            list[0].metadata.corrected_text.as_deref(),
            Some("Demat d'an holl !")
        );
    }

    #[test]
    fn enqueue_refuses_without_consent() {
        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        let err = queue
            .enqueue("h1".into(), &[0.0f32; 1600], sample_metadata(false))
            .unwrap_err();
        assert!(matches!(err, KomzError::Feedback(_)));
        assert!(queue.list().unwrap().is_empty());
    }

    #[tokio::test]
    async fn flush_keeps_queue_when_url_empty() {
        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        queue
            .enqueue("h1".into(), &[0.1f32; 1600], sample_metadata(true))
            .unwrap();
        let report = queue.flush("", true).await.unwrap();
        assert!(report.unconfigured);
        assert_eq!(report.remaining, 1);
        assert_eq!(queue.list().unwrap().len(), 1);
    }

    #[tokio::test]
    async fn flush_uploads_multipart_and_retries_on_500() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let calls = Arc::new(AtomicUsize::new(0));
        let seen_keys: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
        let seen_bodies: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));

        let calls_srv = calls.clone();
        let keys_srv = seen_keys.clone();
        let bodies_srv = seen_bodies.clone();

        let server = tokio::spawn(async move {
            for _ in 0..2 {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = vec![0u8; 64 * 1024];
                let mut total = 0usize;
                // Read headers + body (small payload)
                loop {
                    let n = sock.read(&mut buf[total..]).await.unwrap();
                    if n == 0 {
                        break;
                    }
                    total += n;
                    let text = String::from_utf8_lossy(&buf[..total]);
                    if let Some(hdr_end) = text.find("\r\n\r\n") {
                        let headers = &text[..hdr_end];
                        let content_len: usize = headers
                            .lines()
                            .find_map(|l| {
                                let lower = l.to_ascii_lowercase();
                                lower
                                    .strip_prefix("content-length:")
                                    .and_then(|v| v.trim().parse().ok())
                            })
                            .unwrap_or(0);
                        if total >= hdr_end + 4 + content_len {
                            break;
                        }
                    }
                }
                let raw = String::from_utf8_lossy(&buf[..total]).into_owned();
                if let Some(key_line) = raw
                    .lines()
                    .find(|l| l.to_ascii_lowercase().starts_with("idempotency-key:"))
                {
                    keys_srv
                        .lock()
                        .unwrap()
                        .push(key_line.split_once(':').unwrap().1.trim().to_string());
                }
                bodies_srv.lock().unwrap().push(raw);

                let attempt = calls_srv.fetch_add(1, Ordering::SeqCst);
                let resp = if attempt == 0 {
                    "HTTP/1.1 500 Internal Server Error\r\nContent-Length: 5\r\nConnection: close\r\n\r\nerror"
                } else {
                    "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: 14\r\nConnection: close\r\n\r\n{\"id\":\"fb-42\"}"
                };
                sock.write_all(resp.as_bytes()).await.unwrap();
                sock.shutdown().await.unwrap();
            }
        });

        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        let queued = queue
            .enqueue("hist-1".into(), &[0.05f32; 1600], sample_metadata(true))
            .unwrap();
        assert!(Path::new(&queued.audio_path).is_file());

        let base_url = format!("http://{addr}");

        // First flush hits 500 -> stays queued with attempts = 1
        let r1 = queue.flush(&base_url, true).await.unwrap();
        assert!(r1.sent.is_empty());
        assert_eq!(r1.remaining, 1);
        assert_eq!(queue.list().unwrap()[0].attempts, 1);

        // Second flush (forced) hits 201 -> succeeds, empties queue & deletes WAV
        let r2 = queue.flush(&base_url, true).await.unwrap();
        assert_eq!(r2.sent, vec!["hist-1".to_string()]);
        assert_eq!(r2.remaining, 0);
        assert!(queue.list().unwrap().is_empty());
        assert!(!Path::new(&queued.audio_path).exists());

        server.await.unwrap();

        // Both attempts must have used the EXACT same Idempotency-Key!
        let keys = seen_keys.lock().unwrap();
        assert_eq!(keys.len(), 2);
        assert_eq!(keys[0], keys[1]);
        assert_eq!(keys[0], queued.idempotency_key);

        // Verify multipart body contains both audio WAV RIFF header and metadata JSON
        let body = &seen_bodies.lock().unwrap()[1];
        assert!(body.contains("name=\"audio\""));
        assert!(body.contains("RIFF"));
        assert!(body.contains("name=\"metadata\""));
        assert!(body.contains("\"clientId\":\"11111111-2222-3333-4444-555555555555\""));
    }

    #[tokio::test]
    async fn flush_handles_429_retry_after_and_400_permanent_failure() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            for response in [
                "HTTP/1.1 429 Too Many Requests\r\nRetry-After: 42\r\nContent-Length: 4\r\nConnection: close\r\n\r\nslow",
                "HTTP/1.1 400 Bad Request\r\nContent-Length: 3\r\nConnection: close\r\n\r\nbad",
            ] {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = vec![0u8; 32 * 1024];
                let _ = sock.read(&mut buf).await;
                sock.write_all(response.as_bytes()).await.unwrap();
                sock.shutdown().await.unwrap();
            }
        });

        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        let q1 = queue
            .enqueue("h-429".into(), &[0.0f32; 800], sample_metadata(true))
            .unwrap();

        let base_url = format!("http://{addr}");

        // 429 keeps item queued with Retry-After delay
        let r1 = queue.flush(&base_url, true).await.unwrap();
        assert_eq!(r1.remaining, 1);
        let remaining = queue.list().unwrap();
        assert!(remaining[0].last_error.as_deref().unwrap().contains("429"));
        assert!(Path::new(&q1.audio_path).is_file());

        // 400 drops permanently and cleans up WAV
        let r2 = queue.flush(&base_url, true).await.unwrap();
        assert_eq!(r2.failed_permanently, vec!["h-429".to_string()]);
        assert_eq!(r2.remaining, 0);
        assert!(!Path::new(&q1.audio_path).exists());

        server.await.unwrap();
    }

    #[tokio::test]
    async fn concurrent_enqueue_during_inflight_flush_is_preserved() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let (in_upload_tx, in_upload_rx) = tokio::sync::oneshot::channel::<()>();
        let (release_tx, release_rx) = tokio::sync::oneshot::channel::<()>();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 32 * 1024];
            let _ = sock.read(&mut buf).await;
            let _ = in_upload_tx.send(());
            let _ = release_rx.await;
            let resp = "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: 13\r\nConnection: close\r\n\r\n{\"id\":\"fb-1\"}";
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        queue
            .enqueue("first".into(), &[0.0f32; 800], sample_metadata(true))
            .unwrap();

        let queue_for_flush = queue.clone();
        let base_url = format!("http://{addr}");
        let flush_task = tokio::spawn(async move { queue_for_flush.flush(&base_url, true).await });

        // Wait until first upload is actively in flight, then enqueue a second item.
        in_upload_rx.await.unwrap();
        let second = queue
            .enqueue("second".into(), &[0.0f32; 800], sample_metadata(true))
            .unwrap();
        let _ = release_tx.send(());

        let report = flush_task.await.unwrap().unwrap();
        server.await.unwrap();

        assert_eq!(report.sent, vec!["first".to_string()]);
        assert_eq!(report.remaining, 1);
        let remaining = queue.list().unwrap();
        assert_eq!(remaining.len(), 1);
        assert_eq!(remaining[0].id, second.id);
        assert_eq!(remaining[0].history_id, "second");
    }

    #[tokio::test]
    async fn inflight_flush_does_not_discard_concurrent_correction_update() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let (in_upload_tx, in_upload_rx) = tokio::sync::oneshot::channel::<()>();
        let (release_tx, release_rx) = tokio::sync::oneshot::channel::<()>();
        let seen_bodies: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
        let seen_bodies_srv = seen_bodies.clone();

        let server = tokio::spawn(async move {
            // Request 1: initial negative rating (held open until correction is written)
            let (mut sock1, _) = listener.accept().await.unwrap();
            let mut buf1 = vec![0u8; 64 * 1024];
            let n1 = sock1.read(&mut buf1).await.unwrap();
            seen_bodies_srv
                .lock()
                .unwrap()
                .push(String::from_utf8_lossy(&buf1[..n1]).into_owned());
            let _ = in_upload_tx.send(());
            let _ = release_rx.await;
            let resp1 = "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: 13\r\nConnection: close\r\n\r\n{\"id\":\"fb-1\"}";
            sock1.write_all(resp1.as_bytes()).await.unwrap();
            sock1.shutdown().await.unwrap();

            // Request 2: subsequent flush uploads the corrected revision
            let (mut sock2, _) = listener.accept().await.unwrap();
            let mut buf2 = vec![0u8; 64 * 1024];
            let n2 = sock2.read(&mut buf2).await.unwrap();
            seen_bodies_srv
                .lock()
                .unwrap()
                .push(String::from_utf8_lossy(&buf2[..n2]).into_owned());
            let resp2 = "HTTP/1.1 201 Created\r\nContent-Type: application/json\r\nContent-Length: 13\r\nConnection: close\r\n\r\n{\"id\":\"fb-2\"}";
            sock2.write_all(resp2.as_bytes()).await.unwrap();
            sock2.shutdown().await.unwrap();
        });

        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().join("queue")).unwrap();
        let wav = tmp.path().join("sample.wav");
        crate::audio::write_wav_16k_mono_pcm16(&wav, &[0.05f32; 800]).unwrap();

        let initial = build_feedback_metadata(
            "client-1".into(),
            FeedbackRating::Bad,
            "Demat d'an hol".into(),
            None,
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            1000,
            "fr-FR".into(),
            true,
        );
        let q1 = queue
            .enqueue_wav_file("hist-race".into(), &wav, initial)
            .unwrap();

        let queue_for_flush = queue.clone();
        let base_url = format!("http://{addr}");
        let base_url_clone = base_url.clone();
        let flush_task =
            tokio::spawn(async move { queue_for_flush.flush(&base_url_clone, true).await });

        // Wait until the first upload is in flight, then submit an optional text correction.
        in_upload_rx.await.unwrap();
        let corrected = build_feedback_metadata(
            "client-1".into(),
            FeedbackRating::Bad,
            "Demat d'an hol".into(),
            Some("Demat d'an holl !".into()),
            "komz-mini-v3".into(),
            Some("3.0".into()),
            AudioSource::Mic,
            1000,
            "fr-FR".into(),
            true,
        );
        let q2 = queue
            .enqueue_wav_file("hist-race".into(), &wav, corrected)
            .unwrap();
        assert_eq!(q2.id, q1.id);
        assert_eq!(q2.revision, 1);
        assert_ne!(q2.idempotency_key, q1.idempotency_key);
        let _ = release_tx.send(());

        // First flush completes, but MUST keep the newly corrected revision and its WAV on disk.
        let r1 = flush_task.await.unwrap().unwrap();
        assert_eq!(r1.remaining, 1);
        let still_queued = queue.list().unwrap();
        assert_eq!(still_queued.len(), 1);
        assert_eq!(still_queued[0].revision, 1);
        assert_eq!(
            still_queued[0].metadata.corrected_text.as_deref(),
            Some("Demat d'an holl !")
        );
        assert!(Path::new(&still_queued[0].audio_path).is_file());

        // Second flush uploads the corrected revision and removes the WAV file.
        let r2 = queue.flush(&base_url, true).await.unwrap();
        assert_eq!(r2.sent, vec!["hist-race".to_string()]);
        assert_eq!(r2.remaining, 0);
        assert!(queue.list().unwrap().is_empty());
        assert!(!Path::new(&still_queued[0].audio_path).exists());

        server.await.unwrap();
        let bodies = seen_bodies.lock().unwrap();
        assert_eq!(bodies.len(), 2);
        assert!(bodies[1].contains("Demat d'an holl !"));
    }

    #[tokio::test]
    async fn flush_keeps_item_queued_when_server_unreachable() {
        // Bind and immediately drop a loopback listener to obtain a guaranteed unreachable local port.
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let unreachable_addr = listener.local_addr().unwrap();
        drop(listener);

        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        let queued = queue
            .enqueue("h-offline".into(), &[0.05f32; 800], sample_metadata(true))
            .unwrap();
        assert!(Path::new(&queued.audio_path).is_file());

        let report = queue
            .flush(&format!("http://{unreachable_addr}"), true)
            .await
            .unwrap();
        assert!(!report.unconfigured);
        assert!(report.sent.is_empty());
        assert!(report.failed_permanently.is_empty());
        assert_eq!(report.remaining, 1);

        let remaining = queue.list().unwrap();
        assert_eq!(remaining.len(), 1);
        assert_eq!(remaining[0].attempts, 1);
        assert!(remaining[0].last_error.is_some());
        assert!(Path::new(&queued.audio_path).is_file());
    }

    #[test]
    fn clear_purges_queued_items_and_wav_files() {
        let tmp = tempdir().unwrap();
        let queue = FeedbackQueue::new(tmp.path().to_path_buf()).unwrap();
        let queued = queue
            .enqueue("h-clear".into(), &[0.05f32; 800], sample_metadata(true))
            .unwrap();
        assert!(Path::new(&queued.audio_path).is_file());

        let cleared = queue.clear().unwrap();
        assert_eq!(cleared, vec!["h-clear".to_string()]);
        assert!(queue.list().unwrap().is_empty());
        assert!(!Path::new(&queued.audio_path).exists());
    }
}
