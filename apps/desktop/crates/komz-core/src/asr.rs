use crate::audio::TARGET_SAMPLE_RATE;
use crate::error::{KomzError, KomzResult};
use crate::model_config::{ModelConfig, ModelFiles};
use serde::{Deserialize, Serialize};
use sherpa_onnx::{
    OfflineRecognizer, OfflineRecognizerConfig, OfflineTransducerModelConfig, SileroVadModelConfig,
    VadModelConfig, VoiceActivityDetector,
};
use std::path::Path;

pub const SILERO_WINDOW_SIZE: usize = 512;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VadSettings {
    pub threshold: f32,
    pub min_speech_duration: f32,
    pub min_silence_duration: f32,
    pub max_speech_duration: f32,
    pub window_size: i32,
    pub buffer_size_in_seconds: f32,
}

impl Default for VadSettings {
    fn default() -> Self {
        Self {
            threshold: 0.5,
            min_speech_duration: 0.25,
            min_silence_duration: 0.5,
            max_speech_duration: 20.0,
            window_size: SILERO_WINDOW_SIZE as i32,
            buffer_size_in_seconds: 60.0,
        }
    }
}

impl VadSettings {
    /// Responsive Silero VAD settings tuned for live microphone dictation:
    /// finalizes segments sooner on pauses (`0.4s`) and bounds continuous speech
    /// segments (`10.0s`) so live previews stay fast and bounded.
    pub fn live() -> Self {
        Self {
            threshold: 0.5,
            min_speech_duration: 0.25,
            min_silence_duration: 0.4,
            max_speech_duration: 10.0,
            window_size: SILERO_WINDOW_SIZE as i32,
            buffer_size_in_seconds: 60.0,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptSegment {
    pub index: usize,
    pub start_ms: u64,
    pub duration_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptionResult {
    pub text: String,
    pub segments: Vec<TranscriptSegment>,
    pub duration_ms: u64,
}

/// Join consecutive non-empty segment texts with a single space.
///
/// Strictly preserves exact UTF-8 model output: no lowercasing, no trimming of inner
/// characters, no normalization or filtering. Only strips boundary spaces if needed
/// to avoid double spaces when joining consecutive segments with a single space,
/// while leaving single-segment text verbatim.
pub fn join_segments(segments: &[String]) -> String {
    let mut out = String::new();
    for seg in segments {
        if seg.is_empty() || seg.chars().all(|c| c.is_whitespace()) {
            continue;
        }
        if !out.is_empty() {
            if !out.ends_with(' ') && !seg.starts_with(' ') {
                out.push(' ');
            }
        }
        out.push_str(seg);
    }
    out
}

/// Reusable sherpa-onnx `OfflineRecognizer` wrapper following the strict Komz ASR contract.
pub struct AsrEngine {
    recognizer: OfflineRecognizer,
    config: ModelConfig,
}

impl AsrEngine {
    pub fn load(model_dir: &Path, threads_override: Option<i32>) -> KomzResult<Self> {
        let files = ModelFiles::validate_dir(model_dir)?;
        let num_threads = threads_override
            .filter(|&n| n > 0)
            .unwrap_or_else(|| files.config.effective_num_threads());

        let mut cfg = OfflineRecognizerConfig::default();
        cfg.feat_config.sample_rate = files.config.sample_rate;
        cfg.feat_config.feature_dim = files.config.feature_dim;
        cfg.model_config.transducer = OfflineTransducerModelConfig {
            encoder: Some(files.encoder.to_string_lossy().into_owned()),
            decoder: Some(files.decoder.to_string_lossy().into_owned()),
            joiner: Some(files.joiner.to_string_lossy().into_owned()),
        };
        cfg.model_config.tokens = Some(files.tokens.to_string_lossy().into_owned());
        cfg.model_config.model_type = Some(files.config.model_type.clone());
        cfg.model_config.num_threads = num_threads;
        cfg.model_config.provider = Some("cpu".to_string());
        cfg.model_config.debug = false;
        cfg.decoding_method = Some("greedy_search".to_string());

        let recognizer = OfflineRecognizer::create(&cfg).ok_or_else(|| {
            KomzError::Asr(format!(
                "failed to create sherpa-onnx OfflineRecognizer from {} (featureDim={}, modelType={})",
                model_dir.display(),
                files.config.feature_dim,
                files.config.model_type
            ))
        })?;

        Ok(Self {
            recognizer,
            config: files.config,
        })
    }

    pub fn config(&self) -> &ModelConfig {
        &self.config
    }

    /// Transcribe a single speech segment (16 kHz mono float32 in [-1.0, 1.0]).
    /// Returns the exact UTF-8 string emitted by the model.
    pub fn transcribe_segment(&self, samples_16k: &[f32]) -> KomzResult<String> {
        if samples_16k.is_empty() {
            return Ok(String::new());
        }
        let stream = self.recognizer.create_stream();
        stream.accept_waveform(self.config.sample_rate, samples_16k);
        self.recognizer.decode(&stream);
        let result = stream
            .get_result()
            .ok_or_else(|| KomzError::Asr("recognizer returned null result".into()))?;
        // Some NeMo SentencePiece models prepend a leading space on standalone segments.
        // We preserve every character inside the text verbatim without lowercasing or filtering.
        Ok(result.text.strip_prefix(' ').unwrap_or(&result.text).to_string())
    }
}

/// Raw speech segment emitted by `VadSegmenter`.
#[derive(Debug, Clone)]
pub struct RawSpeechSegment {
    pub start_sample: i64,
    pub samples: Vec<f32>,
}

/// Windowed Silero VAD segmenter that accepts arbitrary chunk sizes at 16 kHz mono.
pub struct VadSegmenter {
    vad: VoiceActivityDetector,
    window_size: usize,
    pending: Vec<f32>,
}

impl VadSegmenter {
    pub fn new(vad_model_path: &Path, settings: VadSettings) -> KomzResult<Self> {
        if !vad_model_path.is_file() {
            return Err(KomzError::Vad(format!(
                "Silero VAD model file not found: {}",
                vad_model_path.display()
            )));
        }

        let vad_config = VadModelConfig {
            silero_vad: SileroVadModelConfig {
                model: Some(vad_model_path.to_string_lossy().into_owned()),
                threshold: settings.threshold,
                min_silence_duration: settings.min_silence_duration,
                min_speech_duration: settings.min_speech_duration,
                window_size: settings.window_size,
                max_speech_duration: settings.max_speech_duration,
            },
            sample_rate: TARGET_SAMPLE_RATE as i32,
            num_threads: 1,
            provider: Some("cpu".to_string()),
            debug: false,
            ..VadModelConfig::default()
        };

        let vad = VoiceActivityDetector::create(&vad_config, settings.buffer_size_in_seconds)
            .ok_or_else(|| {
                KomzError::Vad(format!(
                    "failed to initialize Silero VAD from {}",
                    vad_model_path.display()
                ))
            })?;

        Ok(Self {
            vad,
            window_size: settings.window_size.max(1) as usize,
            pending: Vec::with_capacity(SILERO_WINDOW_SIZE * 2),
        })
    }

    pub fn is_speech_detected(&self) -> bool {
        self.vad.detected()
    }

    /// Push 16 kHz mono samples and return any completed speech segments.
    pub fn push_samples(&mut self, samples_16k: &[f32]) -> Vec<RawSpeechSegment> {
        self.pending.extend_from_slice(samples_16k);
        while self.pending.len() >= self.window_size {
            let window: Vec<f32> = self.pending.drain(..self.window_size).collect();
            self.vad.accept_waveform(&window);
        }
        self.drain_segments()
    }

    /// Flush remaining buffered audio and drain any final speech segments.
    pub fn flush(&mut self) -> Vec<RawSpeechSegment> {
        if !self.pending.is_empty() {
            let mut last = std::mem::take(&mut self.pending);
            last.resize(self.window_size, 0.0);
            self.vad.accept_waveform(&last);
        }
        self.vad.flush();
        self.drain_segments()
    }

    pub fn reset(&mut self) {
        self.pending.clear();
        self.vad.reset();
    }

    fn drain_segments(&mut self) -> Vec<RawSpeechSegment> {
        let mut segments = Vec::new();
        while let Some(seg) = self.vad.front() {
            let start_sample = seg.start();
            let samples = seg.samples().to_vec();
            drop(seg);
            self.vad.pop();
            if !samples.is_empty() {
                segments.push(RawSpeechSegment {
                    start_sample,
                    samples,
                });
            }
        }
        segments
    }
}

/// Streaming VAD + ASR session for microphone capture or progressive file transcription.
pub struct StreamingTranscriber<'a> {
    engine: &'a AsrEngine,
    vad: VadSegmenter,
    segments: Vec<TranscriptSegment>,
    total_samples: usize,
}

impl<'a> StreamingTranscriber<'a> {
    pub fn new(
        engine: &'a AsrEngine,
        vad_model_path: &Path,
        settings: VadSettings,
    ) -> KomzResult<Self> {
        let vad = VadSegmenter::new(vad_model_path, settings)?;
        Ok(Self {
            engine,
            vad,
            segments: Vec::new(),
            total_samples: 0,
        })
    }

    pub fn push_samples(&mut self, samples_16k: &[f32]) -> KomzResult<Vec<TranscriptSegment>> {
        self.total_samples += samples_16k.len();
        let raw_segments = self.vad.push_samples(samples_16k);
        self.transcribe_raw_segments(raw_segments)
    }

    pub fn finish(&mut self) -> KomzResult<TranscriptionResult> {
        let raw_segments = self.vad.flush();
        self.transcribe_raw_segments(raw_segments)?;
        let texts: Vec<String> = self.segments.iter().map(|s| s.text.clone()).collect();
        let text = join_segments(&texts);
        let duration_ms =
            ((self.total_samples as f64 / TARGET_SAMPLE_RATE as f64) * 1000.0).round() as u64;
        Ok(TranscriptionResult {
            text,
            segments: self.segments.clone(),
            duration_ms,
        })
    }

    pub fn current_text(&self) -> String {
        let texts: Vec<String> = self.segments.iter().map(|s| s.text.clone()).collect();
        join_segments(&texts)
    }

    pub fn is_speech_detected(&self) -> bool {
        self.vad.is_speech_detected()
    }

    fn transcribe_raw_segments(
        &mut self,
        raw_segments: Vec<RawSpeechSegment>,
    ) -> KomzResult<Vec<TranscriptSegment>> {
        let mut emitted = Vec::new();
        for raw in raw_segments {
            let text = self.engine.transcribe_segment(&raw.samples)?;
            if text.is_empty() || text.chars().all(|c| c.is_whitespace()) {
                continue;
            }
            let start_ms = ((raw.start_sample.max(0) as f64 / TARGET_SAMPLE_RATE as f64) * 1000.0)
                .round() as u64;
            let duration_ms = ((raw.samples.len() as f64 / TARGET_SAMPLE_RATE as f64) * 1000.0)
                .round() as u64;
            let seg = TranscriptSegment {
                index: self.segments.len(),
                start_ms,
                duration_ms,
                text,
            };
            self.segments.push(seg.clone());
            emitted.push(seg);
        }
        Ok(emitted)
    }
}

/// Transcribe a full 16 kHz mono buffer through Silero VAD + OfflineRecognizer with progress & segment callbacks.
pub fn transcribe_samples_with_vad<FP, FS>(
    engine: &AsrEngine,
    vad_model_path: &Path,
    samples_16k: &[f32],
    settings: VadSettings,
    mut on_progress: FP,
    mut on_segment: FS,
) -> KomzResult<TranscriptionResult>
where
    FP: FnMut(f32),
    FS: FnMut(&TranscriptSegment),
{
    let mut session = StreamingTranscriber::new(engine, vad_model_path, settings)?;
    let total = samples_16k.len().max(1);
    let chunk_size = TARGET_SAMPLE_RATE as usize / 2; // 0.5 s chunks for smooth progress updates
    let mut processed = 0usize;

    for chunk in samples_16k.chunks(chunk_size) {
        let new_segs = session.push_samples(chunk)?;
        for seg in &new_segs {
            on_segment(seg);
        }
        processed += chunk.len();
        on_progress((processed as f32 / total as f32).min(0.95));
    }

    let before_flush = session.segments.len();
    let result = session.finish()?;
    for seg in result.segments.iter().skip(before_flush) {
        on_segment(seg);
    }
    on_progress(1.0);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn join_segments_preserves_breton_and_french_utf8_exact_case_and_punctuation() {
        let segs = vec![
            "Demat ! Penaos emañ kont gant c'hwi ?".to_string(),
            "N'eus ket a gudenn, ñ ù ê é è à.".to_string(),
        ];
        assert_eq!(
            join_segments(&segs),
            "Demat ! Penaos emañ kont gant c'hwi ? N'eus ket a gudenn, ñ ù ê é è à."
        );
    }

    #[test]
    fn join_segments_skips_empty_and_whitespace_only_segments() {
        let segs = vec![
            "".to_string(),
            "   ".to_string(),
            "Bonjour.".to_string(),
            "".to_string(),
            "Comment allez-vous ?".to_string(),
        ];
        assert_eq!(join_segments(&segs), "Bonjour. Comment allez-vous ?");
    }

    #[test]
    fn join_segments_does_not_double_space_or_trim_inner_chars() {
        let segs = vec!["Un  deux".to_string(), "Trois".to_string()];
        assert_eq!(join_segments(&segs), "Un  deux Trois");
    }

    #[test]
    fn optional_integration_transcribe_local_model() {
        // Integration test runs automatically when KOMZ_TEST_MODEL_DIR and KOMZ_TEST_WAV are set.
        let Ok(model_dir) = std::env::var("KOMZ_TEST_MODEL_DIR") else {
            return;
        };
        let Ok(wav_path) = std::env::var("KOMZ_TEST_WAV") else {
            return;
        };
        let vad_path = std::env::var("KOMZ_TEST_VAD").unwrap_or_else(|_| {
            format!(
                "{}/../../src-tauri/resources/silero_vad.onnx",
                env!("CARGO_MANIFEST_DIR")
            )
        });

        let engine = AsrEngine::load(Path::new(&model_dir), Some(4)).expect("load engine");
        let audio = crate::audio::decode_audio_file_to_16k(Path::new(&wav_path)).expect("decode wav");
        let res = transcribe_samples_with_vad(
            &engine,
            Path::new(&vad_path),
            &audio.samples,
            VadSettings::default(),
            |_| {},
            |_| {},
        )
        .expect("transcribe");
        assert!(!res.text.trim().is_empty(), "expected non-empty transcript");
    }
}
