use crate::error::{KomzError, KomzResult};
use hound::{SampleFormat, WavSpec, WavWriter};
use rubato::{
    Resampler, SincFixedIn, SincInterpolationParameters, SincInterpolationType, WindowFunction,
};
use std::fs::File;
use std::io::Cursor;
use std::path::Path;
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error as SymphoniaError;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

pub const TARGET_SAMPLE_RATE: u32 = 16_000;
/// Maximum WAV upload size allowed by the Komz feedback API (25 MB).
pub const MAX_FEEDBACK_WAV_BYTES: usize = 25 * 1024 * 1024;

#[derive(Debug, Clone)]
pub struct DecodedAudio {
    pub samples: Vec<f32>,
    pub sample_rate: u32,
    pub duration_ms: u64,
}

/// Downmix interleaved multi-channel PCM f32 audio into mono f32 clamped to [-1.0, 1.0].
pub fn downmix_to_mono(interleaved: &[f32], channels: usize) -> Vec<f32> {
    if channels == 0 {
        return Vec::new();
    }
    if channels == 1 {
        return interleaved
            .iter()
            .map(|&s| sanitize_sample(s))
            .collect();
    }
    let frames = interleaved.len() / channels;
    let inv = 1.0 / channels as f32;
    let mut mono = Vec::with_capacity(frames);
    for frame in interleaved.chunks_exact(channels) {
        let sum: f32 = frame.iter().copied().map(sanitize_sample).sum();
        mono.push((sum * inv).clamp(-1.0, 1.0));
    }
    mono
}

#[inline]
fn sanitize_sample(s: f32) -> f32 {
    if s.is_finite() {
        s.clamp(-1.0, 1.0)
    } else {
        0.0
    }
}

/// Compute normalized RMS audio level in [0.0, 1.0] for the live level meter.
pub fn compute_rms_level(samples: &[f32]) -> f32 {
    if samples.is_empty() {
        return 0.0;
    }
    let mean_sq = samples
        .iter()
        .map(|&s| {
            let v = sanitize_sample(s);
            v * v
        })
        .sum::<f32>()
        / samples.len() as f32;
    let rms = mean_sq.sqrt();
    // Apply a gentle perceptual curve so quiet speech still registers visibly.
    (rms * 3.5).min(1.0)
}

/// Streaming mono resampler to `TARGET_SAMPLE_RATE` (16 kHz) using Rubato.
pub struct StreamingResampler {
    input_rate: u32,
    output_rate: u32,
    chunk_size: usize,
    resampler: Option<SincFixedIn<f32>>,
    pending: Vec<f32>,
    initial_delay_remaining: usize,
    total_input_samples: usize,
    total_output_samples: usize,
}

impl StreamingResampler {
    pub fn new(input_rate: u32, output_rate: u32) -> KomzResult<Self> {
        if input_rate == 0 || output_rate == 0 {
            return Err(KomzError::AudioResample(format!(
                "invalid sample rates: {input_rate} -> {output_rate}"
            )));
        }
        if input_rate == output_rate {
            return Ok(Self {
                input_rate,
                output_rate,
                chunk_size: 1024,
                resampler: None,
                pending: Vec::new(),
                initial_delay_remaining: 0,
                total_input_samples: 0,
                total_output_samples: 0,
            });
        }

        let chunk_size = 1024usize;
        let params = SincInterpolationParameters {
            sinc_len: 128,
            f_cutoff: 0.95,
            interpolation: SincInterpolationType::Linear,
            oversampling_factor: 128,
            window: WindowFunction::BlackmanHarris2,
        };
        let ratio = output_rate as f64 / input_rate as f64;
        let resampler = SincFixedIn::<f32>::new(ratio, 2.0, params, chunk_size, 1)
            .map_err(|e| KomzError::AudioResample(e.to_string()))?;
        let delay = resampler.output_delay();

        Ok(Self {
            input_rate,
            output_rate,
            chunk_size,
            resampler: Some(resampler),
            pending: Vec::with_capacity(chunk_size * 2),
            initial_delay_remaining: delay,
            total_input_samples: 0,
            total_output_samples: 0,
        })
    }

    pub fn input_rate(&self) -> u32 {
        self.input_rate
    }

    pub fn output_rate(&self) -> u32 {
        self.output_rate
    }

    fn emit_chunk(&mut self, raw: Vec<f32>, out: &mut Vec<f32>) {
        let skip = self.initial_delay_remaining.min(raw.len());
        self.initial_delay_remaining -= skip;
        for s in raw.into_iter().skip(skip) {
            out.push(sanitize_sample(s));
            self.total_output_samples += 1;
        }
    }

    /// Push mono samples at `input_rate` and return newly resampled samples at `output_rate`.
    pub fn process(&mut self, mono_samples: &[f32]) -> KomzResult<Vec<f32>> {
        self.total_input_samples += mono_samples.len();
        if self.resampler.is_none() {
            let out: Vec<f32> = mono_samples.iter().map(|&s| sanitize_sample(s)).collect();
            self.total_output_samples += out.len();
            return Ok(out);
        }

        self.pending
            .extend(mono_samples.iter().map(|&s| sanitize_sample(s)));

        let mut out = Vec::new();
        while self.pending.len() >= self.chunk_size {
            let chunk: Vec<f32> = self.pending.drain(..self.chunk_size).collect();
            let frames = self
                .resampler
                .as_mut()
                .unwrap()
                .process(&[chunk], None)
                .map_err(|e| KomzError::AudioResample(e.to_string()))?;
            if let Some(ch0) = frames.into_iter().next() {
                self.emit_chunk(ch0, &mut out);
            }
        }
        Ok(out)
    }

    /// Flush remaining buffered samples at the end of a stream.
    pub fn flush(&mut self) -> KomzResult<Vec<f32>> {
        if self.resampler.is_none() {
            return Ok(std::mem::take(&mut self.pending));
        }

        let expected_total = ((self.total_input_samples as f64 * self.output_rate as f64)
            / self.input_rate as f64)
            .round() as usize;

        let mut out = Vec::new();
        if !self.pending.is_empty() {
            let chunk = std::mem::take(&mut self.pending);
            let frames = self
                .resampler
                .as_mut()
                .unwrap()
                .process_partial(Some(&[chunk]), None)
                .map_err(|e| KomzError::AudioResample(e.to_string()))?;
            if let Some(ch0) = frames.into_iter().next() {
                self.emit_chunk(ch0, &mut out);
            }
        }

        // Flush filter delay tail until we reach expected_total samples.
        while self.total_output_samples < expected_total {
            let tail = self
                .resampler
                .as_mut()
                .unwrap()
                .process_partial::<Vec<f32>>(None, None)
                .map_err(|e| KomzError::AudioResample(e.to_string()))?;
            let Some(ch0) = tail.into_iter().next() else {
                break;
            };
            if ch0.is_empty() {
                break;
            }
            self.emit_chunk(ch0, &mut out);
        }

        if self.total_output_samples > expected_total {
            let excess = self.total_output_samples - expected_total;
            let keep = out.len().saturating_sub(excess);
            out.truncate(keep);
            self.total_output_samples = expected_total;
        }
        Ok(out)
    }
}

/// Resample a complete mono f32 buffer from `input_rate` to `TARGET_SAMPLE_RATE` (16 kHz).
pub fn resample_mono_to_16k(samples: &[f32], input_rate: u32) -> KomzResult<Vec<f32>> {
    if samples.is_empty() {
        return Ok(Vec::new());
    }
    if input_rate == TARGET_SAMPLE_RATE {
        return Ok(samples.iter().map(|&s| sanitize_sample(s)).collect());
    }
    let mut resampler = StreamingResampler::new(input_rate, TARGET_SAMPLE_RATE)?;
    let mut out = resampler.process(samples)?;
    out.extend(resampler.flush()?);
    Ok(out)
}

/// Decode an audio file (WAV, MP3, M4A/AAC, FLAC, OGG/Vorbis, etc.) into 16 kHz mono float32 PCM.
pub fn decode_audio_file_to_16k(path: &Path) -> KomzResult<DecodedAudio> {
    let file = File::open(path).map_err(|e| {
        KomzError::AudioDecode(format!("failed to open {}: {e}", path.display()))
    })?;
    let mss = MediaSourceStream::new(Box::new(file), Default::default());

    let mut hint = Hint::new();
    if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
        hint.with_extension(&ext.to_ascii_lowercase());
    }

    let probed = symphonia::default::get_probe()
        .format(
            &hint,
            mss,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|e| {
            KomzError::AudioDecode(format!(
                "unsupported or unreadable audio format for {}: {e}",
                path.display()
            ))
        })?;

    let mut format = probed.format;
    let track = format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or_else(|| KomzError::AudioDecode("no supported audio track found".into()))?;

    let track_id = track.id;
    let sample_rate = track
        .codec_params
        .sample_rate
        .ok_or_else(|| KomzError::AudioDecode("missing sample rate in audio stream".into()))?;

    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|e| KomzError::AudioDecode(format!("failed to initialize decoder: {e}")))?;

    let mut mono_raw: Vec<f32> = Vec::new();
    let mut sample_buf: Option<SampleBuffer<f32>> = None;

    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(SymphoniaError::IoError(err))
                if err.kind() == std::io::ErrorKind::UnexpectedEof =>
            {
                break;
            }
            Err(SymphoniaError::ResetRequired) => {
                decoder.reset();
                continue;
            }
            Err(err) => {
                return Err(KomzError::AudioDecode(format!(
                    "error reading audio packet: {err}"
                )));
            }
        };

        if packet.track_id() != track_id {
            continue;
        }

        let decoded = match decoder.decode(&packet) {
            Ok(decoded) => decoded,
            Err(SymphoniaError::DecodeError(msg)) => {
                tracing::warn!("skipping corrupted audio frame: {msg}");
                continue;
            }
            Err(err) => {
                return Err(KomzError::AudioDecode(format!(
                    "error decoding audio packet: {err}"
                )));
            }
        };

        let spec = *decoded.spec();
        let channels = spec.channels.count().max(1);
        let duration = decoded.capacity() as u64;

        let buf = sample_buf.get_or_insert_with(|| SampleBuffer::<f32>::new(duration, spec));
        if buf.capacity() < decoded.frames() * channels {
            *buf = SampleBuffer::<f32>::new(duration, spec);
        }
        buf.copy_interleaved_ref(decoded);
        let interleaved = buf.samples();
        mono_raw.extend(downmix_to_mono(interleaved, channels));
    }

    let samples_16k = resample_mono_to_16k(&mono_raw, sample_rate)?;
    let duration_ms = ((samples_16k.len() as f64 / TARGET_SAMPLE_RATE as f64) * 1000.0).round() as u64;

    Ok(DecodedAudio {
        samples: samples_16k,
        sample_rate: TARGET_SAMPLE_RATE,
        duration_ms,
    })
}

/// Encode 16 kHz mono float32 samples into 16 kHz mono 16-bit PCM WAV bytes.
pub fn encode_wav_16k_mono_pcm16(samples: &[f32]) -> KomzResult<Vec<u8>> {
    let spec = WavSpec {
        channels: 1,
        sample_rate: TARGET_SAMPLE_RATE,
        bits_per_sample: 16,
        sample_format: SampleFormat::Int,
    };
    let mut cursor = Cursor::new(Vec::with_capacity(44 + samples.len() * 2));
    {
        let mut writer = WavWriter::new(&mut cursor, spec)
            .map_err(|e| KomzError::AudioDecode(format!("failed to create WAV writer: {e}")))?;
        for &s in samples {
            let clamped = sanitize_sample(s);
            let pcm = (clamped * i16::MAX as f32).round() as i16;
            writer
                .write_sample(pcm)
                .map_err(|e| KomzError::AudioDecode(format!("failed to write WAV sample: {e}")))?;
        }
        writer
            .finalize()
            .map_err(|e| KomzError::AudioDecode(format!("failed to finalize WAV: {e}")))?;
    }
    Ok(cursor.into_inner())
}

/// Write 16 kHz mono float32 samples directly to a WAV file on disk.
pub fn write_wav_16k_mono_pcm16(path: &Path, samples: &[f32]) -> KomzResult<usize> {
    let bytes = encode_wav_16k_mono_pcm16(samples)?;
    let len = bytes.len();
    std::fs::write(path, bytes)?;
    Ok(len)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;
    use tempfile::tempdir;

    #[test]
    fn downmix_stereo_averages_channels_and_clamps() {
        let interleaved = vec![0.5, -0.5, 1.0, 1.0, 2.0, 2.0, f32::NAN, 0.4];
        let mono = downmix_to_mono(&interleaved, 2);
        assert_eq!(mono.len(), 4);
        assert!((mono[0] - 0.0).abs() < 1e-6);
        assert!((mono[1] - 1.0).abs() < 1e-6);
        assert!((mono[2] - 1.0).abs() < 1e-6);
        assert!((mono[3] - 0.2).abs() < 1e-6);
    }

    #[test]
    fn resample_48k_to_16k_preserves_duration_and_frequency() {
        let sr = 48_000u32;
        let seconds = 1.0f32;
        let n = (sr as f32 * seconds) as usize;
        let freq = 440.0f32;
        let input: Vec<f32> = (0..n)
            .map(|i| (2.0 * PI * freq * (i as f32) / (sr as f32)).sin() * 0.5)
            .collect();

        let output = resample_mono_to_16k(&input, sr).unwrap();
        // Expect close to 16,000 samples (within small filter delay tolerance)
        assert!(
            (output.len() as i64 - 16_000).abs() < 300,
            "unexpected resampled length: {}",
            output.len()
        );
        // RMS should stay roughly similar (~0.353)
        let rms = (output.iter().map(|s| s * s).sum::<f32>() / output.len() as f32).sqrt();
        assert!((rms - 0.353).abs() < 0.05, "unexpected RMS: {rms}");
    }

    #[test]
    fn streaming_resampler_matches_batch_length() {
        let input: Vec<f32> = (0..44_100)
            .map(|i| (2.0 * PI * 300.0 * (i as f32) / 44_100.0).sin() * 0.3)
            .collect();
        let mut r = StreamingResampler::new(44_100, 16_000).unwrap();
        let mut out = Vec::new();
        for chunk in input.chunks(512) {
            out.extend(r.process(chunk).unwrap());
        }
        out.extend(r.flush().unwrap());
        assert!((out.len() as i64 - 16_000).abs() < 300);
    }

    #[test]
    fn wav_roundtrip_decode_and_encode() {
        let tmp = tempdir().unwrap();
        let wav_path = tmp.path().join("test.wav");

        // Write a 48 kHz stereo WAV and decode it back to 16 kHz mono
        let spec = WavSpec {
            channels: 2,
            sample_rate: 48_000,
            bits_per_sample: 16,
            sample_format: SampleFormat::Int,
        };
        let mut writer = WavWriter::create(&wav_path, spec).unwrap();
        for i in 0..24_000 {
            let s = ((2.0 * PI * 440.0 * i as f32 / 48_000.0).sin() * 16000.0) as i16;
            writer.write_sample(s).unwrap();
            writer.write_sample(s).unwrap();
        }
        writer.finalize().unwrap();

        let decoded = decode_audio_file_to_16k(&wav_path).unwrap();
        assert_eq!(decoded.sample_rate, 16_000);
        assert!((decoded.duration_ms as i64 - 500).abs() < 25);

        let wav_bytes = encode_wav_16k_mono_pcm16(&decoded.samples).unwrap();
        assert!(wav_bytes.starts_with(b"RIFF"));
        assert!(wav_bytes.len() > 44);
    }

    #[test]
    fn rms_level_bounds() {
        assert_eq!(compute_rms_level(&[]), 0.0);
        assert_eq!(compute_rms_level(&[0.0; 100]), 0.0);
        assert!(compute_rms_level(&[0.5; 100]) > 0.9);
        assert!(compute_rms_level(&[1.0; 100]) <= 1.0);
    }
}
