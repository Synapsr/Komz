use crate::storage::{AppSettings, AudioSource};
use serde::{Deserialize, Serialize};
use std::time::Duration;

/// Short connection timeout so telemetry never lingers on flaky networks.
pub const TELEMETRY_CONNECT_TIMEOUT: Duration = Duration::from_secs(3);

/// Short overall request timeout (~6s) for fire-and-forget telemetry probes.
pub const TELEMETRY_REQUEST_TIMEOUT: Duration = Duration::from_secs(6);

/// Return the normalized desktop OS platform identifier required by `/v1/telemetry`.
pub fn current_platform() -> &'static str {
    match std::env::consts::OS {
        "macos" => "macos",
        "windows" => "windows",
        _ => "linux",
    }
}

/// Return the desktop application version from `CARGO_PKG_VERSION`.
pub fn current_app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// 100% anonymous usage telemetry event sent to `POST ${feedbackUrl}/v1/telemetry`.
///
/// Strictly excludes audio, transcript text, `clientId`, machine/device identifiers,
/// filenames, and any other personal data.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "event", rename_all = "snake_case")]
pub enum TelemetryEvent {
    #[serde(rename_all = "camelCase")]
    ModelDownload {
        model_id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        model_version: Option<String>,
        platform: String,
        app_version: String,
        success: bool,
        duration_ms: u64,
    },
    #[serde(rename_all = "camelCase")]
    Transcription {
        model_id: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        model_version: Option<String>,
        platform: String,
        app_version: String,
        source: AudioSource,
        audio_duration_ms: u64,
        inference_duration_ms: u64,
    },
}

impl TelemetryEvent {
    pub fn model_download(
        model_id: impl Into<String>,
        model_version: Option<String>,
        success: bool,
        duration_ms: u64,
    ) -> Self {
        Self::ModelDownload {
            model_id: model_id.into(),
            model_version: normalize_optional_version(model_version),
            platform: current_platform().to_string(),
            app_version: current_app_version().to_string(),
            success,
            duration_ms,
        }
    }

    pub fn transcription(
        model_id: impl Into<String>,
        model_version: Option<String>,
        source: AudioSource,
        audio_duration_ms: u64,
        inference_duration_ms: u64,
    ) -> Self {
        Self::Transcription {
            model_id: model_id.into(),
            model_version: normalize_optional_version(model_version),
            platform: current_platform().to_string(),
            app_version: current_app_version().to_string(),
            source,
            audio_duration_ms,
            inference_duration_ms,
        }
    }
}

fn normalize_optional_version(version: Option<String>) -> Option<String> {
    version
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

/// Send an anonymous telemetry event to `POST {feedback_base_url}/v1/telemetry`.
///
/// Respects opt-out (`enabled == false`) and empty URLs immediately without touching the network.
/// All network, timeout, and HTTP errors are silently ignored so offline usage, model downloads,
/// and transcriptions are never impacted. Returns `true` when the server responds with HTTP 2xx.
pub async fn send_telemetry_event(
    feedback_base_url: &str,
    enabled: bool,
    event: &TelemetryEvent,
) -> bool {
    if !enabled {
        return false;
    }

    let base = feedback_base_url.trim().trim_end_matches('/');
    if base.is_empty() {
        return false;
    }

    let client = match reqwest::Client::builder()
        .connect_timeout(TELEMETRY_CONNECT_TIMEOUT)
        .timeout(TELEMETRY_REQUEST_TIMEOUT)
        .user_agent(format!("Komz/{}", current_app_version()))
        .build()
    {
        Ok(c) => c,
        Err(err) => {
            tracing::debug!("Telemetry HTTP client init failed (ignored): {err}");
            return false;
        }
    };

    let endpoint = format!("{base}/v1/telemetry");
    match client.post(&endpoint).json(event).send().await {
        Ok(resp) => {
            let ok = resp.status().is_success();
            if !ok {
                tracing::debug!(
                    "Telemetry endpoint returned HTTP {} (ignored)",
                    resp.status()
                );
            }
            ok
        }
        Err(err) => {
            tracing::debug!("Telemetry delivery failed (ignored): {err}");
            false
        }
    }
}

/// Fire-and-forget helper that emits a telemetry event in the background when enabled.
///
/// Never blocks the caller and immediately does nothing if `settings.telemetry_enabled` is `false`
/// or `settings.feedback_url` is empty.
pub fn emit_telemetry_background(settings: &AppSettings, event: TelemetryEvent) {
    if !settings.telemetry_enabled {
        return;
    }
    let base_url = settings
        .feedback_url
        .trim()
        .trim_end_matches('/')
        .to_string();
    if base_url.is_empty() {
        return;
    }

    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        handle.spawn(async move {
            let _ = send_telemetry_event(&base_url, true, &event).await;
        });
    } else {
        let _ = std::thread::Builder::new()
            .name("komz-telemetry".to_string())
            .spawn(move || {
                if let Ok(rt) = tokio::runtime::Builder::new_current_thread()
                    .enable_all()
                    .build()
                {
                    rt.block_on(async move {
                        let _ = send_telemetry_event(&base_url, true, &event).await;
                    });
                }
            });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Arc, Mutex};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[test]
    fn model_download_serializes_exact_anonymous_camel_case_contract() {
        let event = TelemetryEvent::model_download("komz-mini-v4", Some("4.0".into()), true, 4200);
        let value = serde_json::to_value(&event).unwrap();
        let obj = value.as_object().unwrap();

        assert_eq!(obj.len(), 7);
        assert_eq!(value["event"], "model_download");
        assert_eq!(value["modelId"], "komz-mini-v4");
        assert_eq!(value["modelVersion"], "4.0");
        assert!(matches!(
            value["platform"].as_str(),
            Some("macos" | "windows" | "linux")
        ));
        assert_eq!(value["appVersion"], env!("CARGO_PKG_VERSION"));
        assert_eq!(value["success"], true);
        assert_eq!(value["durationMs"], 4200);

        // Strictly verify no personal/identifying or content fields exist.
        assert!(obj.get("clientId").is_none());
        assert!(obj.get("transcript").is_none());
        assert!(obj.get("audio").is_none());
        assert!(obj.get("correctedText").is_none());
        assert!(obj.get("deviceId").is_none());
    }

    #[test]
    fn transcription_serializes_exact_anonymous_camel_case_contract() {
        let event = TelemetryEvent::transcription(
            "komz-mini-v4",
            Some("4.0".into()),
            AudioSource::Mic,
            12450,
            310,
        );
        let value = serde_json::to_value(&event).unwrap();
        let obj = value.as_object().unwrap();

        assert_eq!(obj.len(), 8);
        assert_eq!(value["event"], "transcription");
        assert_eq!(value["modelId"], "komz-mini-v4");
        assert_eq!(value["modelVersion"], "4.0");
        assert!(matches!(
            value["platform"].as_str(),
            Some("macos" | "windows" | "linux")
        ));
        assert_eq!(value["appVersion"], env!("CARGO_PKG_VERSION"));
        assert_eq!(value["source"], "mic");
        assert_eq!(value["audioDurationMs"], 12450);
        assert_eq!(value["inferenceDurationMs"], 310);

        // Strictly verify no personal/identifying or content fields exist.
        assert!(obj.get("clientId").is_none());
        assert!(obj.get("transcript").is_none());
        assert!(obj.get("audio").is_none());
        assert!(obj.get("sourceFilename").is_none());

        // Import source serializes as "import" and omits blank modelVersion.
        let import_event = TelemetryEvent::transcription(
            "komz-pro-v4",
            Some("   ".into()),
            AudioSource::Import,
            8000,
            450,
        );
        let import_val = serde_json::to_value(&import_event).unwrap();
        assert_eq!(import_val["source"], "import");
        assert!(import_val.as_object().unwrap().get("modelVersion").is_none());
    }

    #[tokio::test]
    async fn send_telemetry_posts_json_to_v1_telemetry_when_enabled() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let captured_request: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
        let captured_srv = captured_request.clone();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 16 * 1024];
            let mut total = 0usize;
            loop {
                let n = sock.read(&mut buf[total..]).await.unwrap();
                if n == 0 {
                    break;
                }
                total += n;
                let text = String::from_utf8_lossy(&buf[..total]);
                if let Some(hdr_end) = text.find("\r\n\r\n") {
                    let content_len: usize = text[..hdr_end]
                        .lines()
                        .find_map(|l| {
                            l.to_ascii_lowercase()
                                .strip_prefix("content-length:")
                                .and_then(|v| v.trim().parse().ok())
                        })
                        .unwrap_or(0);
                    if total >= hdr_end + 4 + content_len {
                        break;
                    }
                }
            }
            *captured_srv.lock().unwrap() =
                Some(String::from_utf8_lossy(&buf[..total]).into_owned());
            let resp = "HTTP/1.1 202 Accepted\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let event = TelemetryEvent::transcription(
            "komz-mini-v4",
            Some("4.0".into()),
            AudioSource::Import,
            5000,
            240,
        );
        let base_url = format!("http://{addr}/");
        let sent = send_telemetry_event(&base_url, true, &event).await;
        assert!(sent);
        server.await.unwrap();

        let raw = captured_request.lock().unwrap().clone().unwrap();
        assert!(raw.starts_with("POST /v1/telemetry HTTP/1.1"));
        assert!(raw
            .to_ascii_lowercase()
            .contains("content-type: application/json"));
        let (_, body) = raw.split_once("\r\n\r\n").unwrap();
        let parsed: serde_json::Value = serde_json::from_str(body).unwrap();
        assert_eq!(parsed["event"], "transcription");
        assert_eq!(parsed["modelId"], "komz-mini-v4");
        assert_eq!(parsed["modelVersion"], "4.0");
        assert_eq!(parsed["source"], "import");
        assert_eq!(parsed["audioDurationMs"], 5000);
        assert_eq!(parsed["inferenceDurationMs"], 240);
        assert!(parsed.get("clientId").is_none());
    }

    #[tokio::test]
    async fn opt_out_prevents_any_telemetry_request() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let hits = Arc::new(AtomicUsize::new(0));
        let hits_srv = hits.clone();

        let server = tokio::spawn(async move {
            let _ = tokio::time::timeout(Duration::from_millis(200), async {
                if let Ok((_sock, _)) = listener.accept().await {
                    hits_srv.fetch_add(1, Ordering::SeqCst);
                }
            })
            .await;
        });

        let event = TelemetryEvent::model_download("komz-mini-v4", Some("4.0".into()), true, 1200);
        let base_url = format!("http://{addr}");

        let sent = send_telemetry_event(&base_url, false, &event).await;
        assert!(!sent);

        let mut settings = AppSettings::default();
        settings.feedback_url = base_url;
        settings.telemetry_enabled = false;
        emit_telemetry_background(&settings, event);

        server.await.unwrap();
        assert_eq!(hits.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn network_and_server_errors_are_silently_tolerated() {
        let event = TelemetryEvent::model_download("komz-mini-v4", Some("4.0".into()), false, 800);

        // Unreachable port: never panics or errors, returns false.
        assert!(!send_telemetry_event("http://127.0.0.1:1", true, &event).await);

        // Empty base URL: immediately returns false.
        assert!(!send_telemetry_event("   ", true, &event).await);

        // HTTP 500 from server: silently tolerated, returns false.
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = [0u8; 2048];
            let _ = sock.read(&mut buf).await;
            let resp = "HTTP/1.1 500 Internal Server Error\r\nContent-Length: 4\r\nConnection: close\r\n\r\nfail";
            sock.write_all(resp.as_bytes()).await.unwrap();
            sock.shutdown().await.unwrap();
        });

        let sent = send_telemetry_event(&format!("http://{addr}"), true, &event).await;
        assert!(!sent);
        server.await.unwrap();
    }
}
