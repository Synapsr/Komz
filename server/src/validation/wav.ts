import { DEFAULT_MAX_AUDIO_BYTES, DEFAULT_MAX_DURATION_SECONDS } from '../config.js';

export const EXPECTED_AUDIO_FORMAT_PCM = 1;
export const EXPECTED_NUM_CHANNELS = 1;
export const EXPECTED_SAMPLE_RATE = 16_000;
export const EXPECTED_BITS_PER_SAMPLE = 16;
export const EXPECTED_BLOCK_ALIGN = (EXPECTED_NUM_CHANNELS * EXPECTED_BITS_PER_SAMPLE) / 8; // 2
export const EXPECTED_BYTE_RATE = EXPECTED_SAMPLE_RATE * EXPECTED_BLOCK_ALIGN; // 32_000

export interface WavInfo {
  audioFormat: number;
  numChannels: number;
  sampleRate: number;
  bitsPerSample: number;
  dataBytes: number;
  durationSeconds: number;
  durationMs: number;
}

export type WavValidationErrorCode =
  | 'TOO_LARGE'
  | 'INVALID_HEADER'
  | 'UNSUPPORTED_FORMAT'
  | 'TRUNCATED'
  | 'EMPTY_AUDIO'
  | 'DURATION_TOO_LONG';

export class WavValidationError extends Error {
  readonly code: WavValidationErrorCode;
  readonly httpStatus: 400 | 413;

  constructor(code: WavValidationErrorCode, message: string, httpStatus: 400 | 413 = 400) {
    super(message);
    this.name = 'WavValidationError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface WavValidationOptions {
  maxAudioBytes?: number;
  maxDurationSeconds?: number;
}

/**
 * Validates that a buffer is a well-formed RIFF/WAVE PCM 16 kHz, mono, 16-bit audio file
 * within size and duration limits. Properly skips ancillary RIFF chunks (e.g. JUNK, LIST, fact).
 */
export function validateWav(buffer: Uint8Array, options: WavValidationOptions = {}): WavInfo {
  const maxAudioBytes = options.maxAudioBytes ?? DEFAULT_MAX_AUDIO_BYTES;
  const maxDurationSeconds = options.maxDurationSeconds ?? DEFAULT_MAX_DURATION_SECONDS;

  if (buffer.byteLength > maxAudioBytes) {
    throw new WavValidationError(
      'TOO_LARGE',
      `Audio file size (${buffer.byteLength} bytes) exceeds maximum of ${maxAudioBytes} bytes`,
      413,
    );
  }

  if (buffer.byteLength < 44) {
    throw new WavValidationError('INVALID_HEADER', 'Audio file is too small to be a valid WAV file');
  }

  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const riff = readAscii(buffer, 0, 4);
  const wave = readAscii(buffer, 8, 4);

  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new WavValidationError('INVALID_HEADER', 'Invalid WAV header: expected RIFF/WAVE');
  }

  let fmt: {
    audioFormat: number;
    numChannels: number;
    sampleRate: number;
    byteRate: number;
    blockAlign: number;
    bitsPerSample: number;
  } | null = null;
  let dataBytes: number | null = null;

  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readAscii(buffer, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkSize;

    if (dataEnd > buffer.byteLength) {
      throw new WavValidationError(
        'TRUNCATED',
        `WAV chunk "${chunkId}" declares ${chunkSize} bytes, which exceeds file length`,
      );
    }

    if (chunkId === 'fmt ') {
      if (chunkSize < 16) {
        throw new WavValidationError('INVALID_HEADER', 'WAV fmt chunk is smaller than 16 bytes');
      }
      fmt = {
        audioFormat: view.getUint16(dataStart, true),
        numChannels: view.getUint16(dataStart + 2, true),
        sampleRate: view.getUint32(dataStart + 4, true),
        byteRate: view.getUint32(dataStart + 8, true),
        blockAlign: view.getUint16(dataStart + 12, true),
        bitsPerSample: view.getUint16(dataStart + 14, true),
      };
    } else if (chunkId === 'data') {
      dataBytes = chunkSize;
    }

    // RIFF chunks are word-aligned (padded with 1 byte if chunkSize is odd)
    const paddedSize = chunkSize + (chunkSize % 2);
    offset = dataStart + paddedSize;

    if (fmt && dataBytes !== null) {
      break;
    }
  }

  if (!fmt) {
    throw new WavValidationError('INVALID_HEADER', 'WAV file is missing a fmt chunk');
  }

  if (fmt.audioFormat !== EXPECTED_AUDIO_FORMAT_PCM) {
    throw new WavValidationError(
      'UNSUPPORTED_FORMAT',
      `Unsupported WAV audio format (${fmt.audioFormat}): expected PCM (1)`,
    );
  }
  if (fmt.numChannels !== EXPECTED_NUM_CHANNELS) {
    throw new WavValidationError(
      'UNSUPPORTED_FORMAT',
      `Unsupported WAV channel count (${fmt.numChannels}): expected mono (1)`,
    );
  }
  if (fmt.sampleRate !== EXPECTED_SAMPLE_RATE) {
    throw new WavValidationError(
      'UNSUPPORTED_FORMAT',
      `Unsupported WAV sample rate (${fmt.sampleRate} Hz): expected 16000 Hz`,
    );
  }
  if (fmt.bitsPerSample !== EXPECTED_BITS_PER_SAMPLE) {
    throw new WavValidationError(
      'UNSUPPORTED_FORMAT',
      `Unsupported WAV bit depth (${fmt.bitsPerSample}-bit): expected 16-bit`,
    );
  }
  if (fmt.blockAlign !== EXPECTED_BLOCK_ALIGN || fmt.byteRate !== EXPECTED_BYTE_RATE) {
    throw new WavValidationError(
      'INVALID_HEADER',
      'WAV fmt chunk has inconsistent byteRate or blockAlign for 16 kHz mono 16-bit PCM',
    );
  }

  if (dataBytes === null) {
    throw new WavValidationError('INVALID_HEADER', 'WAV file is missing a data chunk');
  }
  if (dataBytes === 0) {
    throw new WavValidationError('EMPTY_AUDIO', 'WAV data chunk is empty');
  }
  if (dataBytes % EXPECTED_BLOCK_ALIGN !== 0) {
    throw new WavValidationError(
      'INVALID_HEADER',
      'WAV data chunk size is not aligned to 16-bit mono samples',
    );
  }

  const durationSeconds = dataBytes / EXPECTED_BYTE_RATE;
  if (durationSeconds > maxDurationSeconds) {
    throw new WavValidationError(
      'DURATION_TOO_LONG',
      `WAV duration (${durationSeconds.toFixed(2)}s) exceeds maximum of ${maxDurationSeconds}s`,
    );
  }

  return {
    audioFormat: fmt.audioFormat,
    numChannels: fmt.numChannels,
    sampleRate: fmt.sampleRate,
    bitsPerSample: fmt.bitsPerSample,
    dataBytes,
    durationSeconds,
    durationMs: Math.round(durationSeconds * 1000),
  };
}

function readAscii(buffer: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(buffer[start + i] ?? 0);
  }
  return out;
}
