use crate::audio_capture::{list_input_devices as enumerate_devices, start_mic_capture, AudioDeviceInfo};
use crate::state::{ActiveRecording, AppState, RecordingOutcome, RecordingState};
use komz_core::asr::{
    transcribe_samples_with_vad, TranscriptSegment, VadSegmenter, VadSettings,
};
use komz_core::audio::decode_audio_file_to_16k;
use komz_core::catalog::{available_disk_space, Catalog};
use komz_core::error::KomzError;
use komz_core::feedback::{build_feedback_metadata, QueueFlushReport};
use komz_core::installer::{
    delete_pack as core_delete_pack, install_pack, list_installed_packs, InstalledPack,
};
use komz_core::live::{LiveAsrPipeline, LivePreviewConfig};
use komz_core::storage::{
    AppSettings, AudioSource, FeedbackRating, FeedbackStatus, HistoryItem,
};
use komz_core::telemetry::{emit_telemetry_background, TelemetryEvent};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc};
use std::time::Instant;
use tauri::{AppHandle, Emitter, State};
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppBootstrapState {
    pub settings: AppSettings,
    pub installed_packs: Vec<InstalledPack>,
    pub catalog: Catalog,
    pub history: Vec<HistoryItem>,
    pub pending_feedback_count: usize,
    pub available_disk_bytes: u64,
    pub platform: String,
    pub app_version: String,
    pub is_recording: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioLevelEvent {
    pub level: f32,
    pub elapsed_ms: u64,
    pub speech_detected: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SegmentEvent {
    pub segment: TranscriptSegment,
    pub full_text: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportProgressEvent {
    pub progress: f32,
    pub filename: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FeedbackQueueEvent {
    pub pending_count: usize,
}

fn deserialize_double_option<'de, T, D>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    T: Deserialize<'de>,
    D: serde::Deserializer<'de>,
{
    Deserialize::deserialize(deserializer).map(Some)
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsPatch {
    pub ui_language: Option<String>,
    pub theme: Option<String>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub input_device: Option<Option<String>>,
    pub feedback_url: Option<String>,
    pub catalog_url: Option<String>,
    pub onboarding_completed: Option<bool>,
    pub feedback_consent_accepted: Option<bool>,
    pub telemetry_enabled: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FeedbackSubmitResponse {
    pub history_item: HistoryItem,
    pub pending_count: usize,
    pub server_unconfigured: bool,
}

#[tauri::command]
pub async fn get_app_state(state: State<'_, Arc<AppState>>) -> Result<AppBootstrapState, String> {
    let (settings, installed_packs) = state.load_migrated_settings()?;
    let history = state.store.load_history().map_err(|e| e.to_string())?;
    let pending_feedback_count = state.feedback_queue.list().map(|q| q.len()).unwrap_or(0);
    let available_disk_bytes = available_disk_space(state.store.root()).unwrap_or(0);
    let is_recording = state.recording_state.lock().unwrap().is_active();

    // Return cached/embedded catalog immediately so startup never blocks offline;
    // the frontend runs a silent OTA refresh right after mount.
    let catalog = state.latest_known_catalog();

    let platform = match std::env::consts::OS {
        "macos" => "macos",
        "windows" => "windows",
        _ => "linux",
    }
    .to_string();

    Ok(AppBootstrapState {
        settings,
        installed_packs,
        catalog,
        history,
        pending_feedback_count,
        available_disk_bytes,
        platform,
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        is_recording,
    })
}

#[tauri::command]
pub async fn refresh_catalog(state: State<'_, Arc<AppState>>) -> Result<Catalog, String> {
    let settings = state.store.load_settings().map_err(|e| e.to_string())?;
    let (catalog, from_remote) = Catalog::load_or_embedded(if settings.catalog_url.is_empty() {
        None
    } else {
        Some(settings.catalog_url.as_str())
    })
    .await;
    if from_remote {
        let _ = state.store.save_cached_catalog(&catalog);
        Ok(catalog)
    } else {
        // Preserve any previously cached newer OTA catalog when offline/unreachable.
        Ok(state.latest_known_catalog())
    }
}

#[tauri::command]
pub fn check_disk_space(state: State<'_, Arc<AppState>>) -> Result<u64, String> {
    available_disk_space(state.store.root()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_input_devices() -> Vec<AudioDeviceInfo> {
    enumerate_devices()
}

#[tauri::command]
pub async fn download_pack(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    pack_id: String,
) -> Result<InstalledPack, String> {
    let settings = state.store.load_settings().map_err(|e| e.to_string())?;
    let cached_catalog = state.latest_known_catalog();
    let pack = if let Some(found) = cached_catalog.find_pack(&pack_id).cloned() {
        found
    } else {
        let (remote_catalog, from_remote) =
            Catalog::load_or_embedded(if settings.catalog_url.is_empty() {
                None
            } else {
                Some(settings.catalog_url.as_str())
            })
            .await;
        if from_remote {
            let _ = state.store.save_cached_catalog(&remote_catalog);
        }
        remote_catalog
            .find_pack(&pack_id)
            .cloned()
            .ok_or_else(|| format!("Model pack '{pack_id}' not found in catalog"))?
    };

    let token = CancellationToken::new();
    {
        let mut downloads = state.active_downloads.lock().unwrap();
        if let Some(prev) = downloads.insert(pack_id.clone(), token.clone()) {
            prev.cancel();
        }
    }

    let models_dir = state.store.models_dir();
    let app_clone = app.clone();
    let download_started = Instant::now();
    let res = install_pack(&models_dir, &pack, token, move |progress| {
        let _ = app_clone.emit("download:progress", &progress);
    })
    .await;
    let download_duration_ms = download_started.elapsed().as_millis() as u64;

    {
        let mut downloads = state.active_downloads.lock().unwrap();
        downloads.remove(&pack_id);
    }

    let installed = match res {
        Ok(installed) => installed,
        Err(err) => {
            if !matches!(err, KomzError::Cancelled) {
                let fresh_settings = state.store.load_settings().unwrap_or(settings);
                emit_telemetry_background(
                    &fresh_settings,
                    TelemetryEvent::model_download(
                        pack.id.clone(),
                        pack.version.clone(),
                        false,
                        download_duration_ms,
                    ),
                );
            }
            return Err(err.to_string());
        }
    };

    // Activate automatically on first install, migration from an unknown legacy pack,
    // or 1-click update of the active pack / tier.
    let installed_all = list_installed_packs(&models_dir).unwrap_or_default();
    let known_catalog = state.latest_known_catalog();
    let mut updated_settings = state.store.load_settings().map_err(|e| e.to_string())?;
    let current_active = updated_settings.active_pack_id.clone();
    let current_active_tier = current_active.as_deref().and_then(|aid| {
        installed_all
            .iter()
            .find(|p| p.id == aid)
            .and_then(|p| p.tier.clone())
    });

    let should_activate = match current_active.as_deref() {
        None => true,
        Some(active_id) if active_id == installed.id => true,
        Some(active_id)
            if known_catalog.find_pack(active_id).is_none()
                && current_active_tier.is_none()
                && installed.language == "br" =>
        {
            true
        }
        Some(_)
            if installed.tier.is_some()
                && current_active_tier.is_some()
                && installed.tier == current_active_tier =>
        {
            true
        }
        _ => false,
    };

    if should_activate {
        updated_settings.active_pack_id = Some(installed.id.clone());
        state.invalidate_engine();
    }
    updated_settings.onboarding_completed = true;
    state
        .store
        .save_settings(&updated_settings)
        .map_err(|e| e.to_string())?;

    emit_telemetry_background(
        &updated_settings,
        TelemetryEvent::model_download(
            installed.id.clone(),
            installed.version.clone(),
            true,
            download_duration_ms,
        ),
    );

    Ok(installed)
}

#[tauri::command]
pub fn cancel_download(state: State<'_, Arc<AppState>>, pack_id: String) {
    let mut downloads = state.active_downloads.lock().unwrap();
    if let Some(token) = downloads.remove(&pack_id) {
        token.cancel();
    }
}

#[tauri::command]
pub fn delete_pack(state: State<'_, Arc<AppState>>, pack_id: String) -> Result<Vec<InstalledPack>, String> {
    if state.recording_state.lock().unwrap().is_busy() {
        return Err("Stop recording before deleting a model pack.".to_string());
    }
    let mut settings = state.store.load_settings().map_err(|e| e.to_string())?;
    if settings.active_pack_id.as_deref() == Some(pack_id.as_str()) {
        state.invalidate_engine();
        settings.active_pack_id = None;
    }
    core_delete_pack(&state.store.models_dir(), &pack_id).map_err(|e| e.to_string())?;
    let remaining = list_installed_packs(&state.store.models_dir()).map_err(|e| e.to_string())?;
    if settings.active_pack_id.is_none() {
        settings.active_pack_id = remaining.first().map(|p| p.id.clone());
    }
    state.store.save_settings(&settings).map_err(|e| e.to_string())?;
    Ok(remaining)
}

#[tauri::command]
pub async fn set_active_pack(
    state: State<'_, Arc<AppState>>,
    pack_id: String,
) -> Result<AppSettings, String> {
    if state.recording_state.lock().unwrap().is_busy() {
        return Err("Stop recording before switching model packs.".to_string());
    }
    let installed = list_installed_packs(&state.store.models_dir()).map_err(|e| e.to_string())?;
    if !installed.iter().any(|p| p.id == pack_id) {
        return Err(format!("Model pack '{pack_id}' is not installed."));
    }
    let mut settings = state.store.load_settings().map_err(|e| e.to_string())?;
    settings.active_pack_id = Some(pack_id);
    settings.onboarding_completed = true;
    state.store.save_settings(&settings).map_err(|e| e.to_string())?;

    // Recreate recognizer off the UI thread so the next transcription is instant.
    state.invalidate_engine();
    let state_clone = state.inner().clone();
    tokio::task::spawn_blocking(move || state_clone.get_or_load_engine())
        .await
        .map_err(|e| e.to_string())??;

    Ok(settings)
}

struct StartingGuard<'a> {
    state: &'a AppState,
    armed: bool,
}

impl<'a> StartingGuard<'a> {
    fn new(state: &'a AppState) -> Self {
        Self { state, armed: true }
    }

    fn disarm(&mut self) {
        self.armed = false;
    }
}

impl Drop for StartingGuard<'_> {
    fn drop(&mut self) {
        if self.armed {
            let mut guard = self.state.recording_state.lock().unwrap();
            if matches!(*guard, RecordingState::Starting) {
                *guard = RecordingState::Idle;
            }
        }
    }
}

#[tauri::command]
pub async fn start_recording(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    {
        let mut guard = state.recording_state.lock().unwrap();
        if guard.is_busy() {
            return Err("Recording is already starting or in progress.".to_string());
        }
        *guard = RecordingState::Starting;
    }
    let mut starting_guard = StartingGuard::new(state.inner());

    // Load or reuse the ASR engine off the UI thread before opening the mic.
    let state_for_load = state.inner().clone();
    let engine = tokio::task::spawn_blocking(move || state_for_load.get_or_load_engine())
        .await
        .map_err(|e| e.to_string())??;

    let settings = state.store.load_settings().map_err(|e| e.to_string())?;
    let vad_path = state.vad_path.clone();

    // Initialize Silero VAD with responsive live dictation settings off the UI thread.
    let vad = tokio::task::spawn_blocking(move || VadSegmenter::new(&vad_path, VadSettings::live()))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;

    let (sample_tx, sample_rx) = mpsc::channel::<Vec<f32>>();
    let speech_detected = Arc::new(AtomicBool::new(false));
    let speech_for_mic = speech_detected.clone();
    let started_at = Instant::now();
    let app_for_level = app.clone();

    let mic = start_mic_capture(settings.input_device.clone(), sample_tx, move |level| {
        let _ = app_for_level.emit(
            "audio:level",
            AudioLevelEvent {
                level,
                elapsed_ms: started_at.elapsed().as_millis() as u64,
                speech_detected: speech_for_mic.load(Ordering::Relaxed),
            },
        );
    })?;

    // Emit an immediate initial level event so the UI enters an alive listening state at t=0.
    let _ = app.emit(
        "audio:level",
        AudioLevelEvent {
            level: 0.0,
            elapsed_ms: 0,
            speech_detected: false,
        },
    );

    let app_for_worker = app.clone();
    let pipeline = LiveAsrPipeline::start(
        engine.clone(),
        vad,
        sample_rx,
        speech_detected,
        LivePreviewConfig::default(),
        move |update| {
            let _ = app_for_worker.emit("transcription:live", &update);
        },
    )?;

    let mut guard = state.recording_state.lock().unwrap();
    *guard = RecordingState::Active(ActiveRecording {
        mic,
        pipeline: Some(pipeline),
        engine,
    });
    starting_guard.disarm();

    Ok(())
}

#[tauri::command]
pub async fn stop_recording(state: State<'_, Arc<AppState>>) -> Result<HistoryItem, String> {
    let active = {
        let mut guard = state.recording_state.lock().unwrap();
        match std::mem::replace(&mut *guard, RecordingState::Idle) {
            RecordingState::Active(active) => active,
            RecordingState::Starting => {
                *guard = RecordingState::Starting;
                return Err("Recording is still starting.".to_string());
            }
            RecordingState::Idle => {
                return Err("No active recording to stop.".to_string());
            }
        }
    };

    let state_clone = state.inner().clone();
    let outcome = tokio::task::spawn_blocking(move || -> Result<RecordingOutcome, String> {
        let mut active = active;
        // Cancel any pending provisional preview immediately before tearing down the mic.
        if let Some(pipeline) = active.pipeline.as_ref() {
            pipeline.request_stop();
        }
        // Stopping mic flushes the resampler tail and drops sample_tx, causing the VAD
        // coordinator to flush once and the ASR worker to decode any remaining segments once.
        active.mic.stop();
        let pipeline = active
            .pipeline
            .take()
            .ok_or_else(|| "Live ASR pipeline handle missing".to_string())?;
        let live_outcome = pipeline.finish()?;
        let cfg = active.engine.config();
        let item = HistoryItem::new(
            live_outcome.result.text,
            cfg.id.clone(),
            cfg.version.clone(),
            AudioSource::Mic,
            live_outcome.result.duration_ms,
            None,
        );
        Ok(RecordingOutcome {
            history_item: item,
            samples_16k: live_outcome.samples_16k,
            inference_duration_ms: live_outcome.inference_duration_ms,
        })
    })
    .await
    .map_err(|e| e.to_string())??;

    state_clone.store_temp_audio(&outcome.history_item.id, &outcome.samples_16k);
    state_clone
        .store
        .add_history_item(outcome.history_item.clone())
        .map_err(|e| e.to_string())?;

    if let Ok(settings) = state_clone.store.load_settings() {
        emit_telemetry_background(
            &settings,
            TelemetryEvent::transcription(
                outcome.history_item.model_id.clone(),
                outcome.history_item.model_version.clone(),
                AudioSource::Mic,
                outcome.history_item.duration_ms,
                outcome.inference_duration_ms,
            ),
        );
    }

    Ok(outcome.history_item)
}

#[tauri::command]
pub async fn import_audio_file(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    file_path: String,
) -> Result<HistoryItem, String> {
    if state.recording_state.lock().unwrap().is_busy() {
        return Err("Stop recording before importing an audio file.".to_string());
    }

    let path = PathBuf::from(&file_path);
    let filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("audio")
        .to_string();

    let state_clone = state.inner().clone();
    let app_clone = app.clone();
    let filename_clone = filename.clone();

    let (item, samples_16k, inference_duration_ms) =
        tokio::task::spawn_blocking(move || -> Result<(HistoryItem, Vec<f32>, u64), String> {
            let _ = app_clone.emit(
                "import:progress",
                ImportProgressEvent {
                    progress: 0.05,
                    filename: filename_clone.clone(),
                },
            );

            let engine = state_clone.get_or_load_engine()?;
            let decoded = decode_audio_file_to_16k(&path).map_err(|e| e.to_string())?;

            let _ = app_clone.emit(
                "import:progress",
                ImportProgressEvent {
                    progress: 0.15,
                    filename: filename_clone.clone(),
                },
            );

            let mut progressive_parts: Vec<String> = Vec::new();
            let inference_started = Instant::now();
            let result = transcribe_samples_with_vad(
                &engine,
                &state_clone.vad_path,
                &decoded.samples,
                VadSettings::default(),
                |p| {
                    let _ = app_clone.emit(
                        "import:progress",
                        ImportProgressEvent {
                            progress: 0.15 + p * 0.85,
                            filename: filename_clone.clone(),
                        },
                    );
                },
                |seg| {
                    progressive_parts.push(seg.text.clone());
                    let full_text = komz_core::asr::join_segments(&progressive_parts);
                    let _ = app_clone.emit(
                        "transcription:segment",
                        SegmentEvent {
                            segment: seg.clone(),
                            full_text,
                        },
                    );
                },
            )
            .map_err(|e| e.to_string())?;
            let inference_duration_ms = inference_started.elapsed().as_millis() as u64;

            let cfg = engine.config();
            let item = HistoryItem::new(
                result.text,
                cfg.id.clone(),
                cfg.version.clone(),
                AudioSource::Import,
                decoded.duration_ms,
                Some(filename_clone),
            );
            Ok((item, decoded.samples, inference_duration_ms))
        })
        .await
        .map_err(|e| e.to_string())??;

    state.store_temp_audio(&item.id, &samples_16k);
    state
        .store
        .add_history_item(item.clone())
        .map_err(|e| e.to_string())?;

    if let Ok(settings) = state.store.load_settings() {
        emit_telemetry_background(
            &settings,
            TelemetryEvent::transcription(
                item.model_id.clone(),
                item.model_version.clone(),
                AudioSource::Import,
                item.duration_ms,
                inference_duration_ms,
            ),
        );
    }

    Ok(item)
}

#[tauri::command]
pub async fn submit_feedback(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    history_id: String,
    rating: FeedbackRating,
    corrected_text: Option<String>,
    consent_accepted: bool,
    locale: String,
) -> Result<FeedbackSubmitResponse, String> {
    let settings = state.store.load_settings().map_err(|e| e.to_string())?;
    let history = state.store.load_history().map_err(|e| e.to_string())?;
    let target = history
        .into_iter()
        .find(|i| i.id == history_id)
        .ok_or_else(|| "Transcription item not found.".to_string())?;

    let normalized_correction = corrected_text
        .map(|s| s)
        .filter(|s| !s.is_empty() && s != &target.transcript);

    // STRICT privacy rule: without explicit consent, NOTHING leaves the device.
    if !consent_accepted {
        let updated = state
            .store
            .update_history_feedback(
                &history_id,
                rating,
                normalized_correction,
                FeedbackStatus::LocalOnly,
            )
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Transcription item not found.".to_string())?;
        let pending_count = state.feedback_queue.list().map(|q| q.len()).unwrap_or(0);
        return Ok(FeedbackSubmitResponse {
            history_item: updated,
            pending_count,
            server_unconfigured: false,
        });
    }

    let wav_path = state.temp_audio_for(&history_id).ok_or_else(|| {
        "Audio for this recording is no longer available locally to upload.".to_string()
    })?;

    let metadata = build_feedback_metadata(
        settings.client_id.clone(),
        rating,
        target.transcript.clone(),
        normalized_correction.clone(),
        target.model_id.clone(),
        target.model_version.clone(),
        target.source,
        target.duration_ms,
        locale,
        true,
    );

    state
        .feedback_queue
        .enqueue_wav_file(history_id.clone(), &wav_path, metadata)
        .map_err(|e| e.to_string())?;

    let pending_count = state.feedback_queue.list().map(|q| q.len()).unwrap_or(1);
    let server_unconfigured = settings.feedback_url.trim().is_empty();
    let initial_status = if server_unconfigured {
        FeedbackStatus::Unconfigured
    } else {
        FeedbackStatus::Queued
    };

    let updated = state
        .store
        .update_history_feedback(&history_id, rating, normalized_correction, initial_status)
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Transcription item not found.".to_string())?;

    let _ = app.emit(
        "feedback:queue_updated",
        FeedbackQueueEvent { pending_count },
    );

    // Flush in the background so offline/unreachable servers never block the UI.
    if !server_unconfigured {
        let bg_state = state.inner().clone();
        let bg_app = app.clone();
        tauri::async_runtime::spawn(async move {
            if let Ok(fresh_settings) = bg_state.store.load_settings() {
                if fresh_settings.feedback_consent_accepted
                    && !fresh_settings.feedback_url.trim().is_empty()
                {
                    if let Ok(report) = bg_state
                        .feedback_queue
                        .flush(&fresh_settings.feedback_url, true)
                        .await
                    {
                        for sent_id in &report.sent {
                            let _ = bg_state
                                .store
                                .update_history_feedback_status(sent_id, FeedbackStatus::Sent);
                        }
                        for failed_id in &report.failed_permanently {
                            let _ = bg_state
                                .store
                                .update_history_feedback_status(failed_id, FeedbackStatus::Failed);
                        }
                        let _ = bg_app.emit(
                            "feedback:queue_updated",
                            FeedbackQueueEvent {
                                pending_count: report.remaining,
                            },
                        );
                    }
                }
            }
        });
    }

    Ok(FeedbackSubmitResponse {
        history_item: updated,
        pending_count,
        server_unconfigured,
    })
}

#[tauri::command]
pub async fn retry_feedback_queue(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<QueueFlushReport, String> {
    let settings = state.store.load_settings().map_err(|e| e.to_string())?;
    if !settings.feedback_consent_accepted {
        let remaining = state.feedback_queue.list().map(|q| q.len()).unwrap_or(0);
        return Ok(QueueFlushReport {
            sent: Vec::new(),
            failed_permanently: Vec::new(),
            remaining,
            unconfigured: false,
        });
    }
    let report = state
        .feedback_queue
        .flush(&settings.feedback_url, true)
        .await
        .map_err(|e| e.to_string())?;

    for sent_id in &report.sent {
        let _ = state
            .store
            .update_history_feedback_status(sent_id, FeedbackStatus::Sent);
    }
    for failed_id in &report.failed_permanently {
        let _ = state
            .store
            .update_history_feedback_status(failed_id, FeedbackStatus::Failed);
    }

    let _ = app.emit(
        "feedback:queue_updated",
        FeedbackQueueEvent {
            pending_count: report.remaining,
        },
    );

    Ok(report)
}

#[tauri::command]
pub fn get_history(state: State<'_, Arc<AppState>>) -> Result<Vec<HistoryItem>, String> {
    state.store.load_history().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_history_item(
    state: State<'_, Arc<AppState>>,
    id: String,
) -> Result<Vec<HistoryItem>, String> {
    if state.temp_audio_for(&id).is_some() {
        state.clear_temp_audio();
    }
    state.store.delete_history_item(&id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn clear_history(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.clear_temp_audio();
    state.store.clear_history().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_settings(state: State<'_, Arc<AppState>>) -> Result<AppSettings, String> {
    state.store.load_settings().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_settings(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    patch: SettingsPatch,
) -> Result<AppSettings, String> {
    let mut settings = state.store.load_settings().map_err(|e| e.to_string())?;
    if let Some(lang) = patch.ui_language {
        if let Some(normalized) = komz_core::storage::parse_ui_language_patch(&lang) {
            settings.ui_language = normalized.to_string();
            settings.ui_language_explicit = true;
        }
    }
    if let Some(theme) = patch.theme {
        if matches!(theme.as_str(), "system" | "light" | "dark") {
            settings.theme = theme;
        }
    }
    if let Some(device_opt) = patch.input_device {
        settings.input_device = device_opt.filter(|s| !s.trim().is_empty());
    }
    if let Some(url) = patch.feedback_url {
        settings.feedback_url = url.trim().trim_end_matches('/').to_string();
    }
    if let Some(url) = patch.catalog_url {
        settings.catalog_url = url.trim().to_string();
    }
    if let Some(done) = patch.onboarding_completed {
        settings.onboarding_completed = done;
    }
    let mut consent_revoked = false;
    if let Some(accepted) = patch.feedback_consent_accepted {
        if accepted && !settings.feedback_consent_accepted {
            settings.feedback_consent_accepted_at = Some(chrono::Utc::now().to_rfc3339());
        } else if !accepted {
            settings.feedback_consent_accepted_at = None;
            consent_revoked = true;
        }
        settings.feedback_consent_accepted = accepted;
    }
    if let Some(enabled) = patch.telemetry_enabled {
        settings.telemetry_enabled = enabled;
    }
    state.store.save_settings(&settings).map_err(|e| e.to_string())?;

    // Strictly honor consent revocation: purge any pending queued recordings immediately
    // so nothing can ever leave the device after sharing is turned off.
    if consent_revoked {
        if let Ok(cleared_ids) = state.feedback_queue.clear() {
            for id in cleared_ids {
                let _ = state
                    .store
                    .update_history_feedback_status(&id, FeedbackStatus::LocalOnly);
            }
            let _ = app.emit(
                "feedback:queue_updated",
                FeedbackQueueEvent { pending_count: 0 },
            );
        }
    }

    Ok(settings)
}

#[tauri::command]
pub fn export_transcript_file(file_path: String, text: String) -> Result<(), String> {
    std::fs::write(&file_path, text.as_bytes())
        .map_err(|e| format!("Failed to save transcript to {file_path}: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settings_patch_distinguishes_omitted_and_explicit_null_input_device() {
        let omitted: SettingsPatch = serde_json::from_str(r#"{"theme":"dark"}"#).unwrap();
        assert_eq!(omitted.input_device, None);
        assert_eq!(omitted.feedback_consent_accepted, None);
        assert_eq!(omitted.telemetry_enabled, None);

        let reset: SettingsPatch = serde_json::from_str(r#"{"inputDevice":null}"#).unwrap();
        assert_eq!(reset.input_device, Some(None));

        let chosen: SettingsPatch = serde_json::from_str(
            r#"{"uiLanguage":"en","inputDevice":"USB Mic","feedbackConsentAccepted":true,"telemetryEnabled":false}"#,
        )
        .unwrap();
        assert_eq!(chosen.ui_language.as_deref(), Some("en"));
        assert_eq!(
            komz_core::storage::parse_ui_language_patch("fr"),
            Some("fr")
        );
        assert_eq!(
            komz_core::storage::parse_ui_language_patch("en"),
            Some("en")
        );
        assert_eq!(
            komz_core::storage::parse_ui_language_patch("br"),
            Some("fr")
        );
        assert_eq!(komz_core::storage::parse_ui_language_patch("de"), None);
        assert_eq!(chosen.input_device, Some(Some("USB Mic".to_string())));
        assert_eq!(chosen.feedback_consent_accepted, Some(true));
        assert_eq!(chosen.telemetry_enabled, Some(false));
    }
}
