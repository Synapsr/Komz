use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{SampleFormat, StreamConfig};
use komz_core::audio::{compute_rms_level, downmix_to_mono, StreamingResampler, TARGET_SAMPLE_RATE};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceInfo {
    pub name: String,
    pub is_default: bool,
}

/// Enumerate available microphone input devices without failing on headless machines.
pub fn list_input_devices() -> Vec<AudioDeviceInfo> {
    let host = cpal::default_host();
    let default_name = host
        .default_input_device()
        .and_then(|d| d.name().ok());

    let Ok(devices) = host.input_devices() else {
        return Vec::new();
    };

    let mut out = Vec::new();
    for dev in devices {
        if let Ok(name) = dev.name() {
            let is_default = default_name.as_deref() == Some(name.as_str());
            out.push(AudioDeviceInfo { name, is_default });
        }
    }
    // Put default device first for convenience.
    out.sort_by(|a, b| b.is_default.cmp(&a.is_default).then_with(|| a.name.cmp(&b.name)));
    out
}

pub struct MicCaptureHandle {
    stop_flag: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
}

impl MicCaptureHandle {
    pub fn stop(&mut self) {
        self.stop_flag.store(true, Ordering::SeqCst);
        if let Some(handle) = self.thread.take() {
            let _ = handle.join();
        }
    }
}

impl Drop for MicCaptureHandle {
    fn drop(&mut self) {
        self.stop();
    }
}

/// Start capturing microphone audio on a dedicated OS thread, downmixing and resampling
/// to 16 kHz mono float32 before sending chunks to `sample_tx`.
pub fn start_mic_capture<F>(
    preferred_device: Option<String>,
    sample_tx: Sender<Vec<f32>>,
    on_level: F,
) -> Result<MicCaptureHandle, String>
where
    F: Fn(f32) + Send + Sync + 'static,
{
    let stop_flag = Arc::new(AtomicBool::new(false));
    let stop_clone = stop_flag.clone();
    let (ready_tx, ready_rx) = mpsc::channel::<Result<(), String>>();

    let thread = thread::Builder::new()
        .name("komz-mic-capture".to_string())
        .spawn(move || {
            let host = cpal::default_host();
            let device = match preferred_device.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                Some(wanted) => host
                    .input_devices()
                    .ok()
                    .and_then(|mut devs| devs.find(|d| d.name().ok().as_deref() == Some(wanted)))
                    .or_else(|| host.default_input_device()),
                None => host.default_input_device(),
            };

            let Some(device) = device else {
                let _ = ready_tx.send(Err(
                    "No microphone input device found on this computer.".to_string(),
                ));
                return;
            };

            let supported_config = match device.default_input_config() {
                Ok(c) => c,
                Err(err) => {
                    let _ = ready_tx.send(Err(format!(
                        "Failed to read default microphone configuration: {err}"
                    )));
                    return;
                }
            };

            let sample_format = supported_config.sample_format();
            let config: StreamConfig = supported_config.into();
            let channels = config.channels as usize;
            let input_rate = config.sample_rate.0;

            let resampler = match StreamingResampler::new(input_rate, TARGET_SAMPLE_RATE) {
                Ok(r) => Arc::new(Mutex::new(r)),
                Err(err) => {
                    let _ = ready_tx.send(Err(format!("Failed to initialize resampler: {err}")));
                    return;
                }
            };

            let last_level_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_millis(100)));
            let on_level = Arc::new(on_level);

            let make_processor = || {
                let resampler = resampler.clone();
                let sample_tx = sample_tx.clone();
                let last_level_emit = last_level_emit.clone();
                let on_level = on_level.clone();

                move |interleaved_f32: Vec<f32>| {
                    let mono = downmix_to_mono(&interleaved_f32, channels);
                    if mono.is_empty() {
                        return;
                    }
                    let should_emit = if let Ok(mut last) = last_level_emit.try_lock() {
                        if last.elapsed() >= Duration::from_millis(40) {
                            *last = Instant::now();
                            true
                        } else {
                            false
                        }
                    } else {
                        false
                    };
                    if should_emit {
                        let level = compute_rms_level(&mono);
                        on_level(level);
                    }
                    if let Ok(mut rs) = resampler.lock() {
                        if let Ok(resampled) = rs.process(&mono) {
                            if !resampled.is_empty() {
                                let _ = sample_tx.send(resampled);
                            }
                        }
                    }
                }
            };

            let err_fn = |err| {
                tracing::error!("Microphone input stream error: {err}");
            };

            let stream_res = match sample_format {
                SampleFormat::F32 => {
                    let proc = make_processor();
                    device.build_input_stream(
                        &config,
                        move |data: &[f32], _| proc(data.to_vec()),
                        err_fn,
                        None,
                    )
                }
                SampleFormat::I16 => {
                    let proc = make_processor();
                    device.build_input_stream(
                        &config,
                        move |data: &[i16], _| {
                            let converted: Vec<f32> =
                                data.iter().map(|&s| s as f32 / 32768.0).collect();
                            proc(converted);
                        },
                        err_fn,
                        None,
                    )
                }
                SampleFormat::U16 => {
                    let proc = make_processor();
                    device.build_input_stream(
                        &config,
                        move |data: &[u16], _| {
                            let converted: Vec<f32> = data
                                .iter()
                                .map(|&s| (s as f32 - 32768.0) / 32768.0)
                                .collect();
                            proc(converted);
                        },
                        err_fn,
                        None,
                    )
                }
                other => {
                    let _ = ready_tx.send(Err(format!(
                        "Unsupported microphone sample format: {other:?}"
                    )));
                    return;
                }
            };

            let stream = match stream_res {
                Ok(s) => s,
                Err(err) => {
                    let _ = ready_tx.send(Err(format!("Failed to open microphone stream: {err}")));
                    return;
                }
            };

            if let Err(err) = stream.play() {
                let _ = ready_tx.send(Err(format!("Failed to start microphone stream: {err}")));
                return;
            }

            let _ = ready_tx.send(Ok(()));

            while !stop_clone.load(Ordering::Relaxed) {
                thread::sleep(Duration::from_millis(25));
                let emit_heartbeat = if let Ok(mut last) = last_level_emit.try_lock() {
                    if last.elapsed() >= Duration::from_millis(150) {
                        *last = Instant::now();
                        true
                    } else {
                        false
                    }
                } else {
                    false
                };
                if emit_heartbeat {
                    on_level(0.0);
                }
            }

            drop(stream);

            // Flush any remaining resampled tail after stopping the mic.
            if let Ok(mut rs) = resampler.lock() {
                if let Ok(tail) = rs.flush() {
                    if !tail.is_empty() {
                        let _ = sample_tx.send(tail);
                    }
                }
            };
        })
        .map_err(|e| format!("failed to spawn microphone thread: {e}"))?;

    match ready_rx.recv() {
        Ok(Ok(())) => Ok(MicCaptureHandle {
            stop_flag,
            thread: Some(thread),
        }),
        Ok(Err(err)) => {
            let _ = thread.join();
            Err(err)
        }
        Err(_) => {
            let _ = thread.join();
            Err("Microphone capture thread exited unexpectedly.".to_string())
        }
    }
}
