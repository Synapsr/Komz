import { translate } from './i18n';
import type { Locale, ModelObject } from './types';

type KnownModelId = 'komz-max-v4' | 'komz-mini-v4' | 'komz-pro-v4' | 'komz-tts-v1';

function isKnownModelId(id: string): id is KnownModelId {
  return (
    id === 'komz-max-v4' ||
    id === 'komz-mini-v4' ||
    id === 'komz-pro-v4' ||
    id === 'komz-tts-v1'
  );
}

export function getLocalizedModelDescription(
  modelId: string,
  locale: Locale,
  fallbackDescription: string
): string {
  if (isKnownModelId(modelId)) {
    return translate(locale, `models.item.${modelId}.desc`);
  }
  return fallbackDescription;
}

export function getLocalizedModelSpeed(
  modelId: string,
  locale: Locale,
  fallbackSpeed: string | null
): string {
  if (isKnownModelId(modelId)) {
    return translate(locale, `models.item.${modelId}.speed`);
  }
  return fallbackSpeed ?? '—';
}

export const FALLBACK_MODELS: readonly ModelObject[] = [
  {
    id: 'komz-max-v4',
    object: 'model',
    created: 1741000000,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz Max v4',
      tier: 'max',
      version: '4.0',
      capability: 'asr',
      status: 'available',
      engine: 'faster_whisper',
      huggingface_repo: 'Synapsr/komz-max-v4',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-max-v4',
      parameters_m: 809,
      size_mb: 819.1,
      languages: ['br', 'fr'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: '66.2× RT GPU',
      benchmarks: {
        selaou_gold_wer_int8: 14.48,
        selaou_gold_wer_fp16: 14.46,
        cv22_wer_int8: 4.91,
        public_gold_wer_int8: 45.53,
      },
      aliases: ['komz-max'],
      description:
        'Flagship Breton speech-to-text model (Whisper Large-v3-Turbo CTranslate2, 809M). Top accuracy benchmark for spoken Breton.',
    },
  },
  {
    id: 'komz-mini-v4',
    object: 'model',
    created: 1740800000,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz Mini v4',
      tier: 'mini',
      version: '4.0',
      capability: 'asr',
      status: 'available',
      engine: 'sherpa_onnx',
      huggingface_repo: 'Synapsr/komz-mini-v4',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-mini-v4',
      parameters_m: 115,
      size_mb: 177.8,
      feature_dim: 80,
      languages: ['br'],
      default_language: 'br',
      priority_gpu: false,
      speed_note: '125.5× RT CPU',
      benchmarks: {
        public_gold_wer: 44.48,
        public_gold_rank: 1,
      },
      aliases: ['komz-mini'],
      description:
        'Ultra-fast CPU Breton speech-to-text model (FastConformer 115M, 177.8 MB). 125.5× real-time and #1 on Breton dialects.',
    },
  },
  {
    id: 'komz-pro-v4',
    object: 'model',
    created: 1741100000,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz Pro v4',
      tier: 'pro',
      version: '4.0',
      capability: 'asr',
      status: 'available',
      engine: 'sherpa_onnx',
      huggingface_repo: 'Synapsr/komz-pro-v4',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-pro-v4',
      parameters_m: 627,
      size_mb: 922.7,
      feature_dim: 128,
      languages: ['br', 'fr'],
      default_language: 'br',
      priority_gpu: false,
      speed_note: '49.0× RT CPU · 610× RT GPU',
      benchmarks: {
        selaou_gold_wer_int8: 18.15,
        selaou_gold_cer_int8: 9.47,
        selaou_gold_wer_bf16: 17.82,
        selaou_gold_cer_bf16: 9.22,
        public_gold_wer_int8: 46.25,
        public_gold_cer_int8: 24.36,
        cv22_wer_int8: 20.25,
        cv22_cer_int8: 8.5,
        radio_fr_wer: 10.71,
        hallucination_loops: 0,
      },
      aliases: ['komz-pro', 'komz-pro-v3'],
      description:
        'Parakeet-TDT 627M (922.7 MB) Breton & French (br, fr) model: #1 non-Whisper (18.15% Selaou WER / 9.47% CER, 0 hallucination loops), 49.0× RT CPU and 610× RT GPU.',
    },
  },
  {
    id: 'komz-tts-v1',
    object: 'model',
    created: 1741200000,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz TTS v1',
      tier: 'tts',
      version: '1.0',
      capability: 'tts',
      status: 'coming_soon',
      engine: 'tts_roadmap',
      huggingface_repo: null,
      huggingface_url: null,
      parameters_m: null,
      size_mb: null,
      languages: ['br'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: 'Soon',
      benchmarks: {},
      aliases: ['komz-tts'],
      description:
        'Upcoming Breton neural text-to-speech model, served over the OpenAI-compatible /v1/audio/speech endpoint.',
    },
  },
];

export const ASR_MODEL_IDS = ['komz-max-v4', 'komz-mini-v4', 'komz-pro-v4'] as const;
export type AsrModelId = (typeof ASR_MODEL_IDS)[number];

export const ALL_REQUESTABLE_MODEL_IDS = [
  'komz-max-v4',
  'komz-mini-v4',
  'komz-pro-v4',
  'komz-tts-v1',
] as const;
