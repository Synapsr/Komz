import crypto from 'node:crypto';

export interface WavBuilderOptions {
  durationSeconds?: number;
  sampleRate?: number;
  numChannels?: number;
  bitsPerSample?: number;
  audioFormat?: number;
  extraChunks?: Array<{ id: string; payload: Buffer }>;
  truncateBytes?: number;
  overrideDataSize?: number;
}

export function makeWavBuffer(options: WavBuilderOptions = {}): Buffer {
  const durationSeconds = options.durationSeconds ?? 0.5;
  const sampleRate = options.sampleRate ?? 16_000;
  const numChannels = options.numChannels ?? 1;
  const bitsPerSample = options.bitsPerSample ?? 16;
  const audioFormat = options.audioFormat ?? 1;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const numSamples = Math.round(durationSeconds * sampleRate);
  const actualDataSize = numSamples * blockAlign;
  const declaredDataSize = options.overrideDataSize ?? actualDataSize;

  const chunks: Buffer[] = [];

  // Optional ancillary chunks before fmt
  for (const extra of options.extraChunks ?? []) {
    const hdr = Buffer.alloc(8);
    hdr.write(extra.id.slice(0, 4).padEnd(4, ' '), 0, 4, 'ascii');
    hdr.writeUInt32LE(extra.payload.length, 4);
    chunks.push(hdr, extra.payload);
    if (extra.payload.length % 2 === 1) {
      chunks.push(Buffer.alloc(1, 0));
    }
  }

  // fmt chunk
  const fmt = Buffer.alloc(24);
  fmt.write('fmt ', 0, 4, 'ascii');
  fmt.writeUInt32LE(16, 4);
  fmt.writeUInt16LE(audioFormat, 8);
  fmt.writeUInt16LE(numChannels, 10);
  fmt.writeUInt32LE(sampleRate, 12);
  fmt.writeUInt32LE(byteRate, 16);
  fmt.writeUInt16LE(blockAlign, 20);
  fmt.writeUInt16LE(bitsPerSample, 22);
  chunks.push(fmt);

  // data chunk (simple 440 Hz sine wave)
  const dataHdr = Buffer.alloc(8);
  dataHdr.write('data', 0, 4, 'ascii');
  dataHdr.writeUInt32LE(declaredDataSize, 4);
  const pcm = Buffer.alloc(actualDataSize);
  if (bitsPerSample === 16) {
    for (let i = 0; i < numSamples; i++) {
      const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 10_000);
      for (let ch = 0; ch < numChannels; ch++) {
        pcm.writeInt16LE(sample, (i * numChannels + ch) * 2);
      }
    }
  }
  chunks.push(dataHdr, pcm);
  if (actualDataSize % 2 === 1) {
    chunks.push(Buffer.alloc(1, 0));
  }

  const body = Buffer.concat(chunks);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 0, 4, 'ascii');
  riff.writeUInt32LE(4 + body.length, 4);
  riff.write('WAVE', 8, 4, 'ascii');

  const full = Buffer.concat([riff, body]);
  if (options.truncateBytes !== undefined) {
    return full.subarray(0, Math.max(0, full.length - options.truncateBytes));
  }
  return full;
}

export function makeMetadata(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    clientId: crypto.randomUUID(),
    rating: 'good',
    transcript: "Demat deoc'h, c'hwi zo mat ? Ñ ù ê é è à.",
    correctedText: null,
    modelId: 'fr-fastconformer-115m-int8',
    modelVersion: '1.0.0',
    source: 'mic',
    durationMs: 500,
    locale: 'fr-FR',
    app: {
      platform: 'ios',
      version: '0.1.0',
    },
    consent: {
      accepted: true,
      version: '2026-12-01',
      acceptedAt: '2026-12-02T20:00:00Z',
    },
    ...overrides,
  };
}

export function makeFeedbackFormData(
  audio: Uint8Array,
  metadata: Record<string, unknown> | string,
): FormData {
  const form = new FormData();
  const audioCopy = new Uint8Array(audio.byteLength);
  audioCopy.set(audio);
  form.set('audio', new Blob([audioCopy], { type: 'audio/wav' }), 'sample.wav');
  form.set('metadata', typeof metadata === 'string' ? metadata : JSON.stringify(metadata));
  return form;
}
