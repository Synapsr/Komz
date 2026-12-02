import { describe, expect, it } from 'vitest';
import { WavValidationError, validateWav } from '../src/validation/wav.js';
import { makeWavBuffer } from './helpers.js';

describe('validateWav', () => {
  it('accepts a valid 16 kHz mono 16-bit PCM WAV', () => {
    const wav = makeWavBuffer({ durationSeconds: 1.25 });
    const info = validateWav(wav);

    expect(info.audioFormat).toBe(1);
    expect(info.numChannels).toBe(1);
    expect(info.sampleRate).toBe(16_000);
    expect(info.bitsPerSample).toBe(16);
    expect(info.durationMs).toBe(1250);
    expect(info.durationSeconds).toBeCloseTo(1.25, 3);
  });

  it('accepts a valid WAV containing ancillary RIFF chunks (including odd-length padding)', () => {
    const wav = makeWavBuffer({
      durationSeconds: 0.5,
      extraChunks: [
        { id: 'JUNK', payload: Buffer.from('odd') }, // 3 bytes -> padded to 4
        { id: 'LIST', payload: Buffer.from('INFOmetadata') },
      ],
    });
    const info = validateWav(wav);
    expect(info.durationMs).toBe(500);
  });

  it('rejects non-WAV data', () => {
    const notWav = Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00this is not a wav file at all............');
    expect(() => validateWav(notWav)).toThrowError(WavValidationError);
    try {
      validateWav(notWav);
    } catch (err) {
      expect((err as WavValidationError).code).toBe('INVALID_HEADER');
      expect((err as WavValidationError).httpStatus).toBe(400);
    }
  });

  it('rejects non-PCM WAV format (IEEE float)', () => {
    const wav = makeWavBuffer({ audioFormat: 3 });
    expect(() => validateWav(wav)).toThrowError(/PCM/);
  });

  it('rejects stereo WAV', () => {
    const wav = makeWavBuffer({ numChannels: 2 });
    expect(() => validateWav(wav)).toThrowError(/mono/);
  });

  it('rejects wrong sample rate', () => {
    const wav = makeWavBuffer({ sampleRate: 44_100 });
    expect(() => validateWav(wav)).toThrowError(/16000/);
  });

  it('rejects wrong bit depth', () => {
    const wav = makeWavBuffer({ bitsPerSample: 8 });
    expect(() => validateWav(wav)).toThrowError(/16-bit/);
  });

  it('rejects empty audio data chunk', () => {
    const wav = makeWavBuffer({ durationSeconds: 0 });
    expect(() => validateWav(wav)).toThrowError(/empty/i);
  });

  it('rejects truncated WAV data chunk', () => {
    const wav = makeWavBuffer({ durationSeconds: 1, truncateBytes: 100 });
    expect(() => validateWav(wav)).toThrowError(/exceeds file length/);
  });

  it('rejects WAV exceeding maxAudioBytes with 413', () => {
    const wav = makeWavBuffer({ durationSeconds: 1 }); // ~32 KB
    try {
      validateWav(wav, { maxAudioBytes: 1024 });
      expect.unreachable('Expected TOO_LARGE error');
    } catch (err) {
      expect(err).toBeInstanceOf(WavValidationError);
      expect((err as WavValidationError).code).toBe('TOO_LARGE');
      expect((err as WavValidationError).httpStatus).toBe(413);
    }
  });

  it('rejects WAV exceeding maxDurationSeconds with 400', () => {
    const wav = makeWavBuffer({ durationSeconds: 2 });
    try {
      validateWav(wav, { maxDurationSeconds: 1 });
      expect.unreachable('Expected DURATION_TOO_LONG error');
    } catch (err) {
      expect(err).toBeInstanceOf(WavValidationError);
      expect((err as WavValidationError).code).toBe('DURATION_TOO_LONG');
      expect((err as WavValidationError).httpStatus).toBe(400);
    }
  });
});
