use crate::asr::{
    join_segments, AsrEngine, RawSpeechSegment, TranscriptSegment, TranscriptionResult,
    VadSegmenter,
};
use crate::audio::TARGET_SAMPLE_RATE;
use crate::error::KomzResult;
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Condvar, Mutex};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

/// Pre-roll kept before Silero VAD's `detected()` flips true (0.32 s = 10 Silero windows).
/// Covers `min_speech_duration` (0.25 s) plus a small lead-in so provisional previews
/// do not clip the opening syllable.
pub const LIVE_PRE_ROLL_SAMPLES: usize = 5_120;

/// Abstraction over a segment-level ASR recognizer (`OfflineRecognizer` in production,
/// deterministic mocks in unit tests).
pub trait SegmentRecognizer: Send + Sync {
    fn transcribe_segment(&self, samples_16k: &[f32]) -> KomzResult<String>;
}

impl SegmentRecognizer for AsrEngine {
    fn transcribe_segment(&self, samples_16k: &[f32]) -> KomzResult<String> {
        AsrEngine::transcribe_segment(self, samples_16k)
    }
}

/// Abstraction over a streaming VAD segmenter (`VadSegmenter` in production,
/// deterministic mocks in unit tests).
pub trait SpeechSegmenter: Send {
    fn push_samples(&mut self, samples_16k: &[f32]) -> Vec<RawSpeechSegment>;
    fn flush(&mut self) -> Vec<RawSpeechSegment>;
    fn is_speech_detected(&self) -> bool;
}

impl SpeechSegmenter for VadSegmenter {
    fn push_samples(&mut self, samples_16k: &[f32]) -> Vec<RawSpeechSegment> {
        VadSegmenter::push_samples(self, samples_16k)
    }

    fn flush(&mut self) -> Vec<RawSpeechSegment> {
        VadSegmenter::flush(self)
    }

    fn is_speech_detected(&self) -> bool {
        VadSegmenter::is_speech_detected(self)
    }
}

/// Tuning parameters for adaptive live provisional previews.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct LivePreviewConfig {
    /// Minimum accumulated speech audio (ms) before emitting the first provisional preview.
    pub first_preview_min_speech_ms: u64,
    /// Minimum wait (ms) after the previous preview completed before starting another.
    pub min_preview_interval_ms: u64,
    /// Upper cap (ms) on the adaptive wait interval.
    pub max_preview_interval_ms: u64,
    /// Multiplier applied to `last_decode_ms` for adaptive pacing (`max(700ms, last_decode_ms * 1.5)`).
    pub decode_backoff_factor: f64,
    /// Minimum new speech audio (ms) accumulated since the last preview snapshot.
    pub min_new_audio_ms: u64,
    /// Upper bound (ms) on the active speech buffer used for provisional decoding.
    pub max_preview_audio_ms: u64,
}

impl Default for LivePreviewConfig {
    fn default() -> Self {
        Self {
            first_preview_min_speech_ms: 900,
            min_preview_interval_ms: 700,
            max_preview_interval_ms: 2_500,
            decode_backoff_factor: 1.5,
            min_new_audio_ms: 350,
            max_preview_audio_ms: 10_500,
        }
    }
}

impl LivePreviewConfig {
    pub fn max_preview_samples(&self) -> usize {
        ms_to_samples(self.max_preview_audio_ms)
    }
}

#[inline]
pub fn samples_to_ms(samples: usize) -> u64 {
    ((samples as u64) * 1_000) / (TARGET_SAMPLE_RATE as u64)
}

#[inline]
pub fn ms_to_samples(ms: u64) -> usize {
    (((ms as u128) * (TARGET_SAMPLE_RATE as u128)) / 1_000) as usize
}

/// Adaptive, anti-saturation scheduler for live provisional previews.
#[derive(Debug, Clone)]
pub struct LivePreviewScheduler {
    config: LivePreviewConfig,
    last_decode_ms: u64,
    last_preview_completed_ms: Option<u64>,
    samples_at_last_preview: usize,
    has_previewed_current_utterance: bool,
}

impl LivePreviewScheduler {
    pub fn new(config: LivePreviewConfig) -> Self {
        Self {
            config,
            last_decode_ms: 0,
            last_preview_completed_ms: None,
            samples_at_last_preview: 0,
            has_previewed_current_utterance: false,
        }
    }

    pub fn config(&self) -> &LivePreviewConfig {
        &self.config
    }

    pub fn last_decode_ms(&self) -> u64 {
        self.last_decode_ms
    }

    /// Adaptive interval between provisional decodes:
    /// `clamp(round(last_decode_ms * 1.5), min_preview_interval_ms, max_preview_interval_ms)`.
    pub fn adaptive_interval_ms(&self) -> u64 {
        let scaled = (self.last_decode_ms as f64 * self.config.decode_backoff_factor).round() as u64;
        scaled
            .max(self.config.min_preview_interval_ms)
            .min(self.config.max_preview_interval_ms)
    }

    /// Returns whether a provisional preview can be dispatched right now.
    pub fn can_schedule(
        &self,
        now_ms: u64,
        active_speech_samples: usize,
        inference_in_flight: bool,
        has_pending_finalized: bool,
    ) -> bool {
        if inference_in_flight || has_pending_finalized {
            return false;
        }
        matches!(self.next_wake_delay_ms(now_ms, active_speech_samples), Some(0))
    }

    /// Computes when the next provisional preview may run given current audio:
    /// - `Some(0)`: ready immediately.
    /// - `Some(delay_ms)`: audio thresholds are met; wait `delay_ms` for the adaptive cooldown.
    /// - `None`: audio thresholds are not yet met (wait for more speech audio).
    pub fn next_wake_delay_ms(&self, now_ms: u64, active_speech_samples: usize) -> Option<u64> {
        let speech_ms = samples_to_ms(active_speech_samples);
        if speech_ms < self.config.first_preview_min_speech_ms {
            return None;
        }

        if self.has_previewed_current_utterance {
            let new_samples = active_speech_samples.saturating_sub(self.samples_at_last_preview);
            if samples_to_ms(new_samples) < self.config.min_new_audio_ms {
                return None;
            }
        }

        if let Some(last_done) = self.last_preview_completed_ms {
            let interval = self.adaptive_interval_ms();
            let elapsed = now_ms.saturating_sub(last_done);
            if elapsed < interval {
                return Some(interval - elapsed);
            }
        }

        Some(0)
    }

    pub fn record_preview_dispatched(&mut self, active_speech_samples: usize) {
        self.samples_at_last_preview = active_speech_samples;
        self.has_previewed_current_utterance = true;
    }

    pub fn record_preview_completed(&mut self, completed_at_ms: u64, decode_duration_ms: u64) {
        self.last_decode_ms = decode_duration_ms;
        self.last_preview_completed_ms = Some(completed_at_ms);
    }

    pub fn record_segment_decode_duration(&mut self, decode_duration_ms: u64) {
        self.last_decode_ms = decode_duration_ms;
    }

    /// Reset per-utterance audio tracking when a VAD segment finalizes or speech clears.
    pub fn on_utterance_reset(&mut self) {
        self.samples_at_last_preview = 0;
        self.has_previewed_current_utterance = false;
    }
}

/// Kind of atomic live transcript update emitted to the UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LiveUpdateKind {
    Provisional,
    Committed,
}

/// Atomic live transcript snapshot emitted whenever provisional or committed text changes.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveTranscriptUpdate {
    pub kind: LiveUpdateKind,
    pub committed_text: String,
    pub provisional_text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub segment: Option<TranscriptSegment>,
}

/// Two-tier live transcript state (committed VAD segments + provisional live preview).
///
/// Strictly preserves exact UTF-8 model output without lowercasing, normalizing, or filtering.
#[derive(Debug, Default, Clone)]
pub struct LiveTranscriptState {
    segments: Vec<TranscriptSegment>,
    committed_text: String,
    provisional_text: String,
}

impl LiveTranscriptState {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn committed_text(&self) -> &str {
        &self.committed_text
    }

    pub fn provisional_text(&self) -> &str {
        &self.provisional_text
    }

    pub fn segments(&self) -> &[TranscriptSegment] {
        &self.segments
    }

    /// Apply a provisional preview decoded during active speech.
    ///
    /// Empty or whitespace-only intermediate results never erase an existing non-empty preview.
    pub fn apply_provisional(&mut self, raw_text: String) -> Option<LiveTranscriptUpdate> {
        if raw_text.is_empty() || raw_text.chars().all(|c| c.is_whitespace()) {
            return None;
        }
        if self.provisional_text == raw_text {
            return None;
        }
        self.provisional_text = raw_text;
        Some(LiveTranscriptUpdate {
            kind: LiveUpdateKind::Provisional,
            committed_text: self.committed_text.clone(),
            provisional_text: self.provisional_text.clone(),
            segment: None,
        })
    }

    /// Atomically commit a finalized VAD segment and clear `provisional_text` to `""`.
    pub fn apply_finalized(
        &mut self,
        start_ms: u64,
        duration_ms: u64,
        raw_text: String,
    ) -> Option<LiveTranscriptUpdate> {
        let had_provisional = !self.provisional_text.is_empty();
        self.provisional_text.clear();

        if raw_text.is_empty() || raw_text.chars().all(|c| c.is_whitespace()) {
            if had_provisional {
                return Some(LiveTranscriptUpdate {
                    kind: LiveUpdateKind::Committed,
                    committed_text: self.committed_text.clone(),
                    provisional_text: String::new(),
                    segment: None,
                });
            }
            return None;
        }

        let segment = TranscriptSegment {
            index: self.segments.len(),
            start_ms,
            duration_ms,
            text: raw_text,
        };
        self.segments.push(segment.clone());
        let texts: Vec<String> = self.segments.iter().map(|s| s.text.clone()).collect();
        self.committed_text = join_segments(&texts);

        Some(LiveTranscriptUpdate {
            kind: LiveUpdateKind::Committed,
            committed_text: self.committed_text.clone(),
            provisional_text: String::new(),
            segment: Some(segment),
        })
    }

    /// Clear any lingering provisional text on session stop.
    pub fn clear_provisional_on_stop(&mut self) -> Option<LiveTranscriptUpdate> {
        if self.provisional_text.is_empty() {
            return None;
        }
        self.provisional_text.clear();
        Some(LiveTranscriptUpdate {
            kind: LiveUpdateKind::Committed,
            committed_text: self.committed_text.clone(),
            provisional_text: String::new(),
            segment: None,
        })
    }

    pub fn into_result(self, duration_ms: u64) -> TranscriptionResult {
        TranscriptionResult {
            text: self.committed_text,
            segments: self.segments,
            duration_ms,
        }
    }
}

/// Tracks the bounded active speech buffer for provisional decoding alongside Silero VAD.
#[derive(Debug)]
pub struct LiveSpeechAccumulator {
    pre_roll: VecDeque<f32>,
    active_speech: Vec<f32>,
    in_speech: bool,
    max_preview_samples: usize,
}

impl LiveSpeechAccumulator {
    pub fn new(max_preview_samples: usize) -> Self {
        Self {
            pre_roll: VecDeque::with_capacity(LIVE_PRE_ROLL_SAMPLES),
            active_speech: Vec::new(),
            in_speech: false,
            max_preview_samples: max_preview_samples.max(1),
        }
    }

    pub fn active_speech(&self) -> &[f32] {
        &self.active_speech
    }

    pub fn clear(&mut self) {
        self.pre_roll.clear();
        self.active_speech.clear();
        self.in_speech = false;
    }

    /// Update buffers after feeding `chunk` to VAD.
    ///
    /// - `post_segment_tail`: when one or more finalized VAD segments were just emitted, pass
    ///   `Some(tail)` containing audio samples captured after the last finalized segment's end.
    /// - Returns `true` if the active utterance was reset (finalized or speech ended).
    pub fn update(
        &mut self,
        chunk: &[f32],
        post_segment_tail: Option<&[f32]>,
        is_speech_now: bool,
    ) -> bool {
        if let Some(tail) = post_segment_tail {
            self.active_speech.clear();
            self.pre_roll.clear();
            if is_speech_now {
                let start = tail.len().saturating_sub(self.max_preview_samples);
                self.active_speech.extend_from_slice(&tail[start..]);
                self.in_speech = true;
            } else {
                let start = tail.len().saturating_sub(LIVE_PRE_ROLL_SAMPLES);
                self.pre_roll.extend(&tail[start..]);
                self.in_speech = false;
            }
            return true;
        }

        if is_speech_now {
            if !self.in_speech {
                self.active_speech.clear();
                self.active_speech.extend(self.pre_roll.drain(..));
                self.in_speech = true;
            }
            self.active_speech.extend_from_slice(chunk);
            if self.active_speech.len() > self.max_preview_samples {
                let excess = self.active_speech.len() - self.max_preview_samples;
                self.active_speech.drain(..excess);
            }
            false
        } else {
            let reset = if self.in_speech {
                self.active_speech.clear();
                self.in_speech = false;
                true
            } else {
                false
            };
            self.push_pre_roll(chunk);
            reset
        }
    }

    fn push_pre_roll(&mut self, chunk: &[f32]) {
        if chunk.len() >= LIVE_PRE_ROLL_SAMPLES {
            self.pre_roll.clear();
            let start = chunk.len() - LIVE_PRE_ROLL_SAMPLES;
            self.pre_roll.extend(&chunk[start..]);
            return;
        }
        let needed = self.pre_roll.len() + chunk.len();
        if needed > LIVE_PRE_ROLL_SAMPLES {
            let drop_count = needed - LIVE_PRE_ROLL_SAMPLES;
            self.pre_roll.drain(..drop_count);
        }
        self.pre_roll.extend(chunk.iter().copied());
    }
}

struct SharedWorkerState {
    finalized_queue: VecDeque<RawSpeechSegment>,
    accumulator: LiveSpeechAccumulator,
    utterance_epoch: u64,
    stopping: bool,
    total_samples_final: usize,
    scheduler: LivePreviewScheduler,
}

impl SharedWorkerState {
    fn new(config: LivePreviewConfig) -> Self {
        Self {
            finalized_queue: VecDeque::new(),
            accumulator: LiveSpeechAccumulator::new(config.max_preview_samples()),
            utterance_epoch: 0,
            stopping: false,
            total_samples_final: 0,
            scheduler: LivePreviewScheduler::new(config),
        }
    }
}

/// Output produced when a live ASR pipeline finishes cleanly on stop.
pub struct LivePipelineOutcome {
    pub result: TranscriptionResult,
    pub samples_16k: Vec<f32>,
    pub inference_duration_ms: u64,
}

/// Two-thread decoupled live ASR pipeline:
/// - `komz-vad-coordinator`: continuously drains microphone audio and runs Silero VAD without
///   ever blocking on `OfflineRecognizer`.
/// - `komz-asr-worker`: runs at most one `OfflineRecognizer` decode at a time, always prioritizing
///   finalized VAD segments over adaptive provisional previews.
pub struct LiveAsrPipeline {
    cancel_provisional: Arc<AtomicBool>,
    shared: Arc<(Mutex<SharedWorkerState>, Condvar)>,
    coordinator: Option<JoinHandle<Result<LivePipelineOutcome, String>>>,
}

impl LiveAsrPipeline {
    pub fn start<R, S, F>(
        recognizer: Arc<R>,
        mut segmenter: S,
        sample_rx: mpsc::Receiver<Vec<f32>>,
        speech_detected: Arc<AtomicBool>,
        config: LivePreviewConfig,
        mut on_update: F,
    ) -> Result<Self, String>
    where
        R: SegmentRecognizer + 'static,
        S: SpeechSegmenter + 'static,
        F: FnMut(LiveTranscriptUpdate) + Send + 'static,
    {
        let shared = Arc::new((Mutex::new(SharedWorkerState::new(config)), Condvar::new()));
        let cancel_provisional = Arc::new(AtomicBool::new(false));

        let worker_shared = shared.clone();
        let worker_cancel = cancel_provisional.clone();
        let worker_handle = thread::Builder::new()
            .name("komz-asr-worker".to_string())
            .spawn(move || -> Result<(TranscriptionResult, u64), String> {
                let mut transcript = LiveTranscriptState::new();
                let mut total_inference_ms: u64 = 0;
                let started_at = Instant::now();

                loop {
                    let job = {
                        let (lock, cvar) = &*worker_shared;
                        let mut guard = lock.lock().unwrap();
                        loop {
                            // Priority 1: Always decode finalized VAD segments first.
                            if let Some(raw_seg) = guard.finalized_queue.pop_front() {
                                break WorkerJob::Finalized(raw_seg);
                            }

                            // On stop, drain finalized segments only; never start new previews.
                            if guard.stopping {
                                break WorkerJob::Stop(guard.total_samples_final);
                            }

                            // Priority 2: Adaptive provisional preview if not cancelling.
                            if !worker_cancel.load(Ordering::Acquire) {
                                let now_ms = started_at.elapsed().as_millis() as u64;
                                let active_len = guard.accumulator.active_speech().len();
                                match guard.scheduler.next_wake_delay_ms(now_ms, active_len) {
                                    Some(0) => {
                                        let snapshot = guard.accumulator.active_speech().to_vec();
                                        let epoch = guard.utterance_epoch;
                                        guard.scheduler.record_preview_dispatched(snapshot.len());
                                        break WorkerJob::Provisional { snapshot, epoch };
                                    }
                                    Some(wait_ms) => {
                                        let (g, _) = cvar
                                            .wait_timeout(guard, Duration::from_millis(wait_ms))
                                            .unwrap();
                                        guard = g;
                                        continue;
                                    }
                                    None => {}
                                }
                            }

                            guard = cvar.wait(guard).unwrap();
                        }
                    };

                    match job {
                        WorkerJob::Finalized(raw_seg) => {
                            let decode_start = Instant::now();
                            let text = recognizer
                                .transcribe_segment(&raw_seg.samples)
                                .map_err(|e| e.to_string())?;
                            let decode_ms = decode_start.elapsed().as_millis() as u64;
                            total_inference_ms = total_inference_ms.saturating_add(decode_ms);

                            {
                                let (lock, _) = &*worker_shared;
                                let mut guard = lock.lock().unwrap();
                                guard.scheduler.record_segment_decode_duration(decode_ms);
                            }

                            let start_ms = ((raw_seg.start_sample.max(0) as f64
                                / TARGET_SAMPLE_RATE as f64)
                                * 1000.0)
                                .round() as u64;
                            let duration_ms = ((raw_seg.samples.len() as f64
                                / TARGET_SAMPLE_RATE as f64)
                                * 1000.0)
                                .round() as u64;

                            if let Some(update) =
                                transcript.apply_finalized(start_ms, duration_ms, text)
                            {
                                on_update(update);
                            }
                        }
                        WorkerJob::Provisional { snapshot, epoch } => {
                            let decode_start = Instant::now();
                            let text = recognizer
                                .transcribe_segment(&snapshot)
                                .map_err(|e| e.to_string())?;
                            let decode_ms = decode_start.elapsed().as_millis() as u64;
                            let completed_ms = started_at.elapsed().as_millis() as u64;

                            let stale = {
                                let (lock, _) = &*worker_shared;
                                let mut guard = lock.lock().unwrap();
                                guard
                                    .scheduler
                                    .record_preview_completed(completed_ms, decode_ms);
                                guard.stopping
                                    || worker_cancel.load(Ordering::Acquire)
                                    || !guard.finalized_queue.is_empty()
                                    || guard.utterance_epoch != epoch
                            };

                            if !stale {
                                if let Some(update) = transcript.apply_provisional(text) {
                                    on_update(update);
                                }
                            }
                        }
                        WorkerJob::Stop(total_samples) => {
                            if let Some(update) = transcript.clear_provisional_on_stop() {
                                on_update(update);
                            }
                            let duration_ms = ((total_samples as f64 / TARGET_SAMPLE_RATE as f64)
                                * 1000.0)
                                .round() as u64;
                            return Ok((transcript.into_result(duration_ms), total_inference_ms));
                        }
                    }
                }
            })
            .map_err(|e| format!("failed to start ASR worker thread: {e}"))?;

        let coord_shared = shared.clone();
        let coordinator_res = thread::Builder::new()
            .name("komz-vad-coordinator".to_string())
            .spawn(move || -> Result<LivePipelineOutcome, String> {
                let mut full_audio_16k: Vec<f32> = Vec::new();

                while let Ok(chunk) = sample_rx.recv() {
                    if chunk.is_empty() {
                        continue;
                    }
                    full_audio_16k.extend_from_slice(&chunk);
                    let raw_segments = segmenter.push_samples(&chunk);
                    let is_speech = segmenter.is_speech_detected();
                    speech_detected.store(is_speech, Ordering::Relaxed);

                    let post_segment_tail = raw_segments.last().map(|last| {
                        let last_end = (last.start_sample.max(0) as usize)
                            .saturating_add(last.samples.len())
                            .min(full_audio_16k.len());
                        &full_audio_16k[last_end..]
                    });
                    let has_finalized = !raw_segments.is_empty();

                    let (lock, cvar) = &*coord_shared;
                    let mut guard = lock.lock().unwrap();
                    let reset = guard
                        .accumulator
                        .update(&chunk, post_segment_tail, is_speech);
                    if has_finalized {
                        guard.finalized_queue.extend(raw_segments);
                    }
                    if has_finalized || reset {
                        guard.utterance_epoch = guard.utterance_epoch.wrapping_add(1);
                        guard.scheduler.on_utterance_reset();
                    }
                    if has_finalized || !guard.accumulator.active_speech().is_empty() {
                        cvar.notify_one();
                    }
                }

                // Microphone stream closed: flush VAD once, cancel pending previews, and wake worker.
                speech_detected.store(false, Ordering::Relaxed);
                let tail_segments = segmenter.flush();
                {
                    let (lock, cvar) = &*coord_shared;
                    let mut guard = lock.lock().unwrap();
                    guard.accumulator.clear();
                    guard.utterance_epoch = guard.utterance_epoch.wrapping_add(1);
                    guard.scheduler.on_utterance_reset();
                    guard.finalized_queue.extend(tail_segments);
                    guard.total_samples_final = full_audio_16k.len();
                    guard.stopping = true;
                    cvar.notify_all();
                }

                let (result, inference_duration_ms) = worker_handle
                    .join()
                    .map_err(|_| "ASR worker thread panicked".to_string())??;

                Ok(LivePipelineOutcome {
                    result,
                    samples_16k: full_audio_16k,
                    inference_duration_ms,
                })
            });

        let coordinator = match coordinator_res {
            Ok(handle) => handle,
            Err(err) => {
                cancel_provisional.store(true, Ordering::Release);
                {
                    let (lock, cvar) = &*shared;
                    let mut guard = lock.lock().unwrap();
                    guard.stopping = true;
                    cvar.notify_all();
                }
                return Err(format!("failed to start VAD coordinator thread: {err}"));
            }
        };

        Ok(Self {
            cancel_provisional,
            shared,
            coordinator: Some(coordinator),
        })
    }

    /// Immediately cancel any pending or future provisional previews (called before stopping the mic).
    pub fn request_stop(&self) {
        self.cancel_provisional.store(true, Ordering::Release);
        let (_, cvar) = &*self.shared;
        cvar.notify_all();
    }

    /// Wait for VAD flush and final ASR decoding to complete after the mic sender has been dropped.
    pub fn finish(mut self) -> Result<LivePipelineOutcome, String> {
        self.request_stop();
        let handle = self
            .coordinator
            .take()
            .ok_or_else(|| "VAD coordinator handle missing".to_string())?;
        handle
            .join()
            .map_err(|_| "VAD coordinator thread panicked".to_string())?
    }
}

impl Drop for LiveAsrPipeline {
    fn drop(&mut self) {
        self.request_stop();
    }
}

enum WorkerJob {
    Finalized(RawSpeechSegment),
    Provisional { snapshot: Vec<f32>, epoch: u64 },
    Stop(usize),
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::asr::VadSettings;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Barrier;

    #[test]
    fn vad_settings_live_matches_responsive_dictation_tuning() {
        let live = VadSettings::live();
        assert!((live.threshold - 0.5).abs() < f32::EPSILON);
        assert!((live.min_speech_duration - 0.25).abs() < f32::EPSILON);
        assert!((live.min_silence_duration - 0.4).abs() < f32::EPSILON);
        assert!((live.max_speech_duration - 10.0).abs() < f32::EPSILON);

        // File import and CLI default settings stay untouched.
        let batch = VadSettings::default();
        assert!((batch.min_silence_duration - 0.5).abs() < f32::EPSILON);
        assert!((batch.max_speech_duration - 20.0).abs() < f32::EPSILON);
    }

    #[test]
    fn scheduler_triggers_first_preview_at_900ms_and_adapts_cadence() {
        let mut sched = LivePreviewScheduler::new(LivePreviewConfig::default());

        // Below 900 ms of speech: not ready yet.
        assert!(!sched.can_schedule(1_000, ms_to_samples(899), false, false));
        assert_eq!(sched.next_wake_delay_ms(1_000, ms_to_samples(899)), None);

        // At 900 ms: first preview triggers immediately.
        assert!(sched.can_schedule(1_000, ms_to_samples(900), false, false));
        assert_eq!(sched.next_wake_delay_ms(1_000, ms_to_samples(900)), Some(0));

        // Dispatch first preview at 900 ms and complete quickly (200 ms decode).
        sched.record_preview_dispatched(ms_to_samples(900));
        sched.record_preview_completed(1_200, 200);
        // Floor is max(700, 200 * 1.5) = 700 ms.
        assert_eq!(sched.adaptive_interval_ms(), 700);

        // Enough time elapsed (1900 >= 1200 + 700), but only 300 ms new audio (< 350 ms) -> wait for audio.
        assert!(!sched.can_schedule(1_900, ms_to_samples(1_200), false, false));
        assert_eq!(sched.next_wake_delay_ms(1_900, ms_to_samples(1_200)), None);

        // Enough new audio (+400 ms = 1300 ms total), but only 500 ms elapsed (< 700 ms) -> wait 200 ms.
        assert!(!sched.can_schedule(1_700, ms_to_samples(1_300), false, false));
        assert_eq!(
            sched.next_wake_delay_ms(1_700, ms_to_samples(1_300)),
            Some(200)
        );

        // Both >= 700 ms elapsed and >= 350 ms new audio -> ready!
        assert!(sched.can_schedule(1_900, ms_to_samples(1_300), false, false));

        // Slower model decode (1000 ms) -> adaptive interval = 1500 ms.
        sched.record_preview_dispatched(ms_to_samples(1_300));
        sched.record_preview_completed(2_900, 1_000);
        assert_eq!(sched.adaptive_interval_ms(), 1_500);
        assert!(!sched.can_schedule(4_399, ms_to_samples(1_700), false, false));
        assert_eq!(
            sched.next_wake_delay_ms(4_399, ms_to_samples(1_700)),
            Some(1)
        );
        assert!(sched.can_schedule(4_400, ms_to_samples(1_700), false, false));

        // Very slow decode (3000 ms) -> capped at 2500 ms.
        sched.record_preview_dispatched(ms_to_samples(1_700));
        sched.record_preview_completed(7_400, 3_000);
        assert_eq!(sched.adaptive_interval_ms(), 2_500);
        assert!(!sched.can_schedule(9_899, ms_to_samples(2_200), false, false));
        assert!(sched.can_schedule(9_900, ms_to_samples(2_200), false, false));
    }

    #[test]
    fn scheduler_prevents_stacking_and_yields_to_finalized_segments() {
        let sched = LivePreviewScheduler::new(LivePreviewConfig::default());
        let samples = ms_to_samples(1_200);

        // Never schedule while another inference is active.
        assert!(!sched.can_schedule(1_200, samples, true, false));
        // Never schedule while a finalized VAD segment is waiting.
        assert!(!sched.can_schedule(1_200, samples, false, true));
        // Allowed only when idle and no finalized segments are queued.
        assert!(sched.can_schedule(1_200, samples, false, false));
    }

    #[test]
    fn transcript_state_atomic_handoff_no_flicker_and_verbatim_utf8() {
        let mut state = LiveTranscriptState::new();

        // Provisional preview appears with Breton UTF-8 intact.
        let u1 = state
            .apply_provisional("Demat ! Penaos emañ".to_string())
            .expect("first provisional update");
        assert_eq!(u1.kind, LiveUpdateKind::Provisional);
        assert_eq!(u1.committed_text, "");
        assert_eq!(u1.provisional_text, "Demat ! Penaos emañ");
        assert!(u1.segment.is_none());

        // Intermediate empty/whitespace decode must NOT erase non-empty preview.
        assert!(state.apply_provisional(String::new()).is_none());
        assert!(state.apply_provisional("   \t ".to_string()).is_none());
        assert_eq!(state.provisional_text(), "Demat ! Penaos emañ");

        // Finalized VAD segment commits atomically and clears provisionalText = "" in one update.
        let u2 = state
            .apply_finalized(0, 2_400, "Demat ! Penaos emañ kont gant c'hwi ?".to_string())
            .expect("atomic committed handoff");
        assert_eq!(u2.kind, LiveUpdateKind::Committed);
        assert_eq!(u2.committed_text, "Demat ! Penaos emañ kont gant c'hwi ?");
        assert_eq!(u2.provisional_text, "");
        assert_eq!(u2.segment.as_ref().map(|s| s.index), Some(0));

        // Second utterance provisional preview keeps committed text untouched.
        let u3 = state
            .apply_provisional("N'eus ket a gudenn, ñ ù".to_string())
            .expect("second provisional update");
        assert_eq!(u3.kind, LiveUpdateKind::Provisional);
        assert_eq!(u3.committed_text, "Demat ! Penaos emañ kont gant c'hwi ?");
        assert_eq!(u3.provisional_text, "N'eus ket a gudenn, ñ ù");

        // Finalized second segment joins with single space and preserves exact UTF-8 verbatim.
        let u4 = state
            .apply_finalized(
                2_800,
                2_100,
                "N'eus ket a gudenn, ñ ù ê é è à.".to_string(),
            )
            .expect("second committed handoff");
        assert_eq!(u4.kind, LiveUpdateKind::Committed);
        assert_eq!(
            u4.committed_text,
            "Demat ! Penaos emañ kont gant c'hwi ? N'eus ket a gudenn, ñ ù ê é è à."
        );
        assert_eq!(u4.provisional_text, "");
        assert_eq!(u4.segment.as_ref().map(|s| s.index), Some(1));
    }

    #[test]
    fn accumulator_bounds_buffer_and_keeps_post_segment_tail() {
        let max_samples = ms_to_samples(1_000); // 16,000 samples cap for test
        let mut acc = LiveSpeechAccumulator::new(max_samples);

        // Silence populates pre-roll up to LIVE_PRE_ROLL_SAMPLES.
        let silence = vec![0.01f32; 6_000];
        assert!(!acc.update(&silence, None, false));
        assert!(acc.active_speech().is_empty());

        // Speech onset pulls pre-roll + current chunk into active_speech.
        let chunk = vec![0.25f32; 4_000];
        assert!(!acc.update(&chunk, None, true));
        assert_eq!(acc.active_speech().len(), LIVE_PRE_ROLL_SAMPLES + 4_000);

        // Long continuous speech stays bounded at max_samples.
        let long_chunk = vec![0.3f32; 20_000];
        assert!(!acc.update(&long_chunk, None, true));
        assert_eq!(acc.active_speech().len(), max_samples);

        // Finalization during continuous speech resets active_speech to just the post-segment tail.
        let tail = vec![0.4f32; 512];
        assert!(acc.update(&[], Some(&tail), true));
        assert_eq!(acc.active_speech(), tail.as_slice());
    }

    struct MockRecognizer {
        in_flight: AtomicUsize,
        max_in_flight: AtomicUsize,
        calls: Mutex<Vec<usize>>,
        first_call_entered: Option<Arc<Barrier>>,
        first_call_release: Option<Arc<Barrier>>,
        responder: Box<dyn Fn(usize, &[f32]) -> String + Send + Sync>,
    }

    impl SegmentRecognizer for MockRecognizer {
        fn transcribe_segment(&self, samples_16k: &[f32]) -> KomzResult<String> {
            let active = self.in_flight.fetch_add(1, Ordering::SeqCst) + 1;
            self.max_in_flight.fetch_max(active, Ordering::SeqCst);
            let call_idx = {
                let mut calls = self.calls.lock().unwrap();
                let idx = calls.len();
                calls.push(samples_16k.len());
                idx
            };

            if call_idx == 0 {
                if let Some(b) = &self.first_call_entered {
                    b.wait();
                }
                if let Some(b) = &self.first_call_release {
                    b.wait();
                }
            }

            let out = (self.responder)(call_idx, samples_16k);
            self.in_flight.fetch_sub(1, Ordering::SeqCst);
            Ok(out)
        }
    }

    /// Scripted segmenter where chunk tag value determines behavior:
    /// - `1.0`: active speech (no segment yet)
    /// - `2.0`: finalize current accumulated speech as one `RawSpeechSegment`
    /// - `0.0`: silence
    struct ScriptedSegmenter {
        in_speech: bool,
        start_sample: i64,
        total_samples: usize,
        speech_buf: Vec<f32>,
        flush_count: Arc<AtomicUsize>,
    }

    impl SpeechSegmenter for ScriptedSegmenter {
        fn push_samples(&mut self, samples_16k: &[f32]) -> Vec<RawSpeechSegment> {
            let tag = samples_16k.first().copied().unwrap_or(0.0);
            let mut out = Vec::new();
            if (tag - 1.0).abs() < 0.01 {
                if !self.in_speech {
                    self.in_speech = true;
                    self.start_sample = self.total_samples as i64;
                }
                self.speech_buf.extend_from_slice(samples_16k);
            } else if (tag - 2.0).abs() < 0.01 {
                if !self.in_speech {
                    self.start_sample = self.total_samples as i64;
                }
                self.speech_buf.extend_from_slice(samples_16k);
                out.push(RawSpeechSegment {
                    start_sample: self.start_sample,
                    samples: std::mem::take(&mut self.speech_buf),
                });
                self.in_speech = false;
            }
            self.total_samples += samples_16k.len();
            out
        }

        fn flush(&mut self) -> Vec<RawSpeechSegment> {
            self.flush_count.fetch_add(1, Ordering::SeqCst);
            self.in_speech = false;
            if self.speech_buf.is_empty() {
                Vec::new()
            } else {
                vec![RawSpeechSegment {
                    start_sample: self.start_sample,
                    samples: std::mem::take(&mut self.speech_buf),
                }]
            }
        }

        fn is_speech_detected(&self) -> bool {
            self.in_speech
        }
    }

    #[test]
    fn pipeline_never_stacks_discards_stale_preview_and_prioritizes_finalized() {
        let entered = Arc::new(Barrier::new(2));
        let release = Arc::new(Barrier::new(2));
        let recognizer = Arc::new(MockRecognizer {
            in_flight: AtomicUsize::new(0),
            max_in_flight: AtomicUsize::new(0),
            calls: Mutex::new(Vec::new()),
            first_call_entered: Some(entered.clone()),
            first_call_release: Some(release.clone()),
            responder: Box::new(|call_idx, _| {
                if call_idx == 0 {
                    "stale preview that should be discarded".to_string()
                } else {
                    "Demat gant c'hwi, ñ ù !".to_string()
                }
            }),
        });

        let flush_count = Arc::new(AtomicUsize::new(0));
        let segmenter = ScriptedSegmenter {
            in_speech: false,
            start_sample: 0,
            total_samples: 0,
            speech_buf: Vec::new(),
            flush_count: flush_count.clone(),
        };

        let (tx, rx) = mpsc::channel();
        let speech_flag = Arc::new(AtomicBool::new(false));
        let updates: Arc<Mutex<Vec<LiveTranscriptUpdate>>> = Arc::new(Mutex::new(Vec::new()));
        let updates_cb = updates.clone();

        let pipeline = LiveAsrPipeline::start(
            recognizer.clone(),
            segmenter,
            rx,
            speech_flag,
            LivePreviewConfig {
                first_preview_min_speech_ms: 900,
                min_preview_interval_ms: 700,
                max_preview_interval_ms: 2_500,
                decode_backoff_factor: 1.5,
                min_new_audio_ms: 350,
                max_preview_audio_ms: 10_500,
            },
            move |u| {
                updates_cb.lock().unwrap().push(u);
            },
        )
        .expect("start pipeline");

        // Send 1.0 s of speech to trigger the first provisional decode.
        tx.send(vec![1.0f32; ms_to_samples(1_000)]).unwrap();
        // Wait until the worker is actively decoding the provisional preview.
        entered.wait();

        // While provisional decode is in flight, push more speech + finalize a VAD segment.
        // Sending must remain completely non-blocking.
        tx.send(vec![1.0f32; ms_to_samples(500)]).unwrap();
        tx.send(vec![2.0f32; ms_to_samples(200)]).unwrap();

        // Give the coordinator a brief moment to enqueue the finalized segment before releasing preview.
        thread::sleep(Duration::from_millis(20));
        release.wait();

        // Close input and finish cleanly.
        drop(tx);
        let outcome = pipeline.finish().expect("finish pipeline");

        // Strictly single inference at a time (never stacked).
        assert_eq!(recognizer.max_in_flight.load(Ordering::SeqCst), 1);
        assert_eq!(flush_count.load(Ordering::SeqCst), 1);

        // Stale provisional preview must have been discarded; only the atomic finalized update emitted.
        let recorded = updates.lock().unwrap();
        assert_eq!(recorded.len(), 1);
        assert_eq!(recorded[0].kind, LiveUpdateKind::Committed);
        assert_eq!(recorded[0].committed_text, "Demat gant c'hwi, ñ ù !");
        assert_eq!(recorded[0].provisional_text, "");

        assert_eq!(outcome.result.text, "Demat gant c'hwi, ñ ù !");
        assert_eq!(outcome.result.segments.len(), 1);
    }

    #[test]
    fn pipeline_stop_cancels_provisional_flushes_once_and_preserves_utf8_verbatim() {
        let recognizer = Arc::new(MockRecognizer {
            in_flight: AtomicUsize::new(0),
            max_in_flight: AtomicUsize::new(0),
            calls: Mutex::new(Vec::new()),
            first_call_entered: None,
            first_call_release: None,
            responder: Box::new(|_, _| "Breizh ha c'hwezh, ñ ù ê é è à !".to_string()),
        });

        let flush_count = Arc::new(AtomicUsize::new(0));
        let segmenter = ScriptedSegmenter {
            in_speech: false,
            start_sample: 0,
            total_samples: 0,
            speech_buf: Vec::new(),
            flush_count: flush_count.clone(),
        };

        let (tx, rx) = mpsc::channel();
        let speech_flag = Arc::new(AtomicBool::new(false));
        let updates: Arc<Mutex<Vec<LiveTranscriptUpdate>>> = Arc::new(Mutex::new(Vec::new()));
        let updates_cb = updates.clone();

        let pipeline = LiveAsrPipeline::start(
            recognizer.clone(),
            segmenter,
            rx,
            speech_flag,
            LivePreviewConfig::default(),
            move |u| {
                updates_cb.lock().unwrap().push(u);
            },
        )
        .expect("start pipeline");

        // Request stop before sending a long unfinalized speech burst so provisional preview is suppressed.
        pipeline.request_stop();
        tx.send(vec![1.0f32; ms_to_samples(1_200)]).unwrap();
        drop(tx);

        let outcome = pipeline.finish().expect("finish pipeline");
        assert_eq!(flush_count.load(Ordering::SeqCst), 1);
        // Decoded exactly once during flush (no preview before stop).
        assert_eq!(recognizer.calls.lock().unwrap().len(), 1);
        assert_eq!(outcome.result.text, "Breizh ha c'hwezh, ñ ù ê é è à !");

        let recorded = updates.lock().unwrap();
        assert_eq!(recorded.len(), 1);
        assert_eq!(recorded[0].kind, LiveUpdateKind::Committed);
        assert_eq!(recorded[0].provisional_text, "");
    }

    #[test]
    fn bundled_silero_vad_accepts_live_settings() {
        let vad_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("../../src-tauri/resources/silero_vad.onnx");
        if !vad_path.is_file() {
            return;
        }
        let mut vad = VadSegmenter::new(&vad_path, VadSettings::live())
            .expect("create Silero VAD with live settings");
        let silence = vec![0.0f32; 16_000];
        let segs = vad.push_samples(&silence);
        assert!(segs.is_empty());
        assert!(!vad.is_speech_detected());
        assert!(vad.flush().is_empty());
    }
}
