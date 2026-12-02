mod audio_capture;
mod commands;
mod state;

use komz_core::storage::FeedbackStatus;
use state::AppState;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tauri::{Emitter, Manager};

fn resolve_vad_path(app: &tauri::App) -> PathBuf {
    // 1. Tauri bundled resource path (production bundles on macOS/Windows/Linux).
    if let Ok(p) = app
        .path()
        .resolve("resources/silero_vad.onnx", tauri::path::BaseDirectory::Resource)
    {
        if p.is_file() {
            return p;
        }
    }
    if let Ok(p) = app
        .path()
        .resolve("silero_vad.onnx", tauri::path::BaseDirectory::Resource)
    {
        if p.is_file() {
            return p;
        }
    }

    // 2. Development checkout fallback.
    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources/silero_vad.onnx");
    if dev_path.is_file() {
        return dev_path;
    }

    PathBuf::from("silero_vad.onnx")
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let _ = tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .try_init();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve Tauri app data dir");
            let vad_path = resolve_vad_path(app);
            let app_state = Arc::new(
                AppState::new(app_data_dir, vad_path)
                    .expect("failed to initialize Komz application state"),
            );

            // Background task: periodically flush consented feedback queue while online.
            let bg_state = app_state.clone();
            let bg_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                // Short initial delay before first retry pass on startup.
                tokio::time::sleep(Duration::from_secs(5)).await;
                loop {
                    if let Ok(settings) = bg_state.store.load_settings() {
                        if !settings.feedback_url.is_empty() {
                            if let Ok(report) =
                                bg_state.feedback_queue.flush(&settings.feedback_url, false).await
                            {
                                for id in &report.sent {
                                    let _ = bg_state
                                        .store
                                        .update_history_feedback_status(id, FeedbackStatus::Sent);
                                }
                                for id in &report.failed_permanently {
                                    let _ = bg_state
                                        .store
                                        .update_history_feedback_status(id, FeedbackStatus::Failed);
                                }
                                if !report.sent.is_empty() || !report.failed_permanently.is_empty()
                                {
                                    let _ = bg_handle.emit(
                                        "feedback:queue_updated",
                                        commands::FeedbackQueueEvent {
                                            pending_count: report.remaining,
                                        },
                                    );
                                }
                            }
                        }
                    }
                    tokio::time::sleep(Duration::from_secs(60)).await;
                }
            });

            app.manage(app_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_state,
            commands::refresh_catalog,
            commands::check_disk_space,
            commands::list_input_devices,
            commands::download_pack,
            commands::cancel_download,
            commands::delete_pack,
            commands::set_active_pack,
            commands::import_model_folder,
            commands::start_recording,
            commands::stop_recording,
            commands::import_audio_file,
            commands::submit_feedback,
            commands::retry_feedback_queue,
            commands::check_feedback_health,
            commands::get_history,
            commands::delete_history_item,
            commands::clear_history,
            commands::update_settings,
            commands::export_transcript_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Komz desktop application");
}
