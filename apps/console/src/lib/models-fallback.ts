import { translate } from './i18n';
import type { Locale, ModelObject } from './types';

type KnownModelId =
  | 'komz-max-v5'
  | 'komz-mini-v4'
  | 'komz-pro-v4'
  | 'komz-tts-max-v1'
  | 'komz-tts-mini-v1'
  | 'troer-max-v4'
  | 'troer-pro-v1'
  | 'troer-mini-v2';

function normalizeKnownModelId(id: string): KnownModelId | null {
  if (id === 'komz-tts-v1' || id === 'komz-tts' || id === 'komz-tts-max') {
    return 'komz-tts-max-v1';
  }
  if (id === 'komz-tts-mini') {
    return 'komz-tts-mini-v1';
  }
  if (id === 'troer-max') {
    return 'troer-max-v4';
  }
  if (id === 'troer-pro') {
    return 'troer-pro-v1';
  }
  if (id === 'troer-mini') {
    return 'troer-mini-v2';
  }
  if (
    id === 'komz-max-v5' ||
    id === 'komz-mini-v4' ||
    id === 'komz-pro-v4' ||
    id === 'komz-tts-max-v1' ||
    id === 'komz-tts-mini-v1' ||
    id === 'troer-max-v4' ||
    id === 'troer-pro-v1' ||
    id === 'troer-mini-v2'
  ) {
    return id;
  }
  return null;
}

export function getLocalizedModelDescription(
  modelId: string,
  locale: Locale,
  fallbackDescription: string
): string {
  const known = normalizeKnownModelId(modelId);
  if (known) {
    return translate(locale, `models.item.${known}.desc`);
  }
  return fallbackDescription;
}

export function getLocalizedModelSpeed(
  modelId: string,
  locale: Locale,
  fallbackSpeed: string | null
): string {
  const known = normalizeKnownModelId(modelId);
  if (known) {
    return translate(locale, `models.item.${known}.speed`);
  }
  return fallbackSpeed ?? '—';
}

export const FALLBACK_MODELS: readonly ModelObject[] = [
  {
    id: 'komz-max-v5',
    object: 'model',
    created: 1796726261,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz Max v5',
      tier: 'max',
      version: '5.0',
      capability: 'asr',
      status: 'available',
      engine: 'faster_whisper',
      huggingface_repo: 'Synapsr/komz-max-v5',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-max-v5',
      license: 'MIT',
      parameters_m: 809,
      size_mb: 819.1,
      languages: ['br', 'fr'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: '65.8× RT GPU',
      benchmarks: {
        selaou_gold_wer_int8: 14.42,
        selaou_gold_cer_int8: 7.72,
        selaou_gold_wer_fp16: 14.11,
        selaou_gold_cer_fp16: 7.54,
        public_gold_wer_int8: 39.44,
        public_gold_wer_fp16: 39.15,
        cv22_wer_int8: 6.3,
        cv22_wer_fp16: 6.58,
        gwenedeg_wer_int8: 12.62,
        gwenedeg_wer_fp16: 12.5,
        radio_fr_wer_int8: 11.47,
        radio_fr_wer_fp16: 11.28,
        hallucination_loops: 0,
      },
      aliases: ['komz-max', 'komz-max-v4'],
      description:
        'Flagship Breton & French speech-to-text model (Whisper Large-v3-Turbo CTranslate2, 809M), fine-tuned from komz-max-v4: 14.42% Selaou WER, 12.62% on blind Gwenedeg (prompt "Gwenedeg") and 11.47% on French radio (INT8).',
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
      license: 'CC-BY-4.0',
      parameters_m: 115,
      size_mb: 177.8,
      feature_dim: 80,
      languages: ['br'],
      default_language: 'br',
      priority_gpu: false,
      speed_note: '125.5× RT CPU',
      benchmarks: {
        public_gold_wer: 44.48,
      },
      aliases: ['komz-mini'],
      description:
        'Ultra-fast CPU Breton speech-to-text model (FastConformer 115M, 177.8 MB). 125.5× real-time and 44.48% WER on Breton dialects (Public Gold).',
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
      license: 'CC-BY-4.0',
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
    id: 'komz-tts-max-v1',
    object: 'model',
    created: 1741500000,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz-TTS Max v1',
      tier: 'max',
      version: '1.0',
      capability: 'tts',
      status: 'open_weights',
      engine: 'qwen3_tts',
      huggingface_repo: 'Synapsr/komz-tts-max-v1',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-tts-max-v1',
      license: 'Apache-2.0',
      parameters_m: 1920,
      size_mb: 4329.4,
      languages: ['br', 'fr'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: '24 kHz studio · 5 KLTG',
      benchmarks: {
        composite_score: 86.3,
        wer: 10.29,
        cer: 3.85,
        secs: 0.826,
        dnsmos_ovrl: 3.35,
        dnsmos_sig: 4.14,
        sample_rate_hz: 24000,
        dialects_kltg: 5,
      },
      aliases: ['komz-tts-max', 'komz-tts-v1', 'komz-tts'],
      description:
        'Studio 24 kHz Breton neural TTS (Qwen3-TTS 1.92B, Apache-2.0): Composite 86.3/100, WER 10.29% / CER 3.85%, SECS 0.826, DNSMOS 3.35/4.14, 3 s voice cloning, FR→BR, and 5 KLTG dialects.',
    },
  },
  {
    id: 'komz-tts-mini-v1',
    object: 'model',
    created: 1741500100,
    owned_by: 'synapsr',
    komz: {
      name: 'Komz-TTS Mini v1',
      tier: 'mini',
      version: '1.0',
      capability: 'tts',
      status: 'open_weights',
      engine: 'pocket_tts',
      huggingface_repo: 'Synapsr/komz-tts-mini-v1',
      huggingface_url: 'https://huggingface.co/Synapsr/komz-tts-mini-v1',
      license: 'CC-BY-4.0',
      parameters_m: 100,
      size_mb: 418.0,
      languages: ['br'],
      default_language: 'br',
      priority_gpu: false,
      speed_note: '2.15× RT CPU · 96× GPU',
      benchmarks: {
        composite_score: 81.8,
        wer: 12.16,
        cer: 5.49,
        secs: 0.802,
        dnsmos_ovrl: 3.27,
        dnsmos_sig: 4.08,
        cpu_rtf_multiplier: 2.15,
        gpu_rtf_multiplier: 96.0,
      },
      aliases: ['komz-tts-mini'],
      description:
        'Real-time CPU Breton neural TTS (Kyutai Pocket TTS 100M, 418 MB, CC-BY-4.0): 2.15× RT CPU / 96× RT GPU, Composite 81.8/100, WER 12.16% / CER 5.49%, SECS 0.802, DNSMOS 3.27/4.08.',
    },
  },
  {
    id: 'troer-max-v4',
    object: 'model',
    created: 1742000000,
    owned_by: 'synapsr',
    komz: {
      name: 'Troer Max v4',
      tier: 'max',
      version: '4.0.0',
      capability: 'translation',
      status: 'gpu_only',
      engine: 'peft_llm',
      huggingface_repo: 'Synapsr/troer-max-v4',
      huggingface_url: 'https://huggingface.co/Synapsr/troer-max-v4',
      license: 'Gemma',
      parameters_m: 12000,
      size_mb: 588.0,
      languages: ['br', 'fr', 'gwenedeg', 'gallo'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: 'PEFT 12B · 588 Mo · Cloud GPU bientôt',
      benchmarks: {
        brezhbench_chrf_pp: 63.73,
        brezhbench_fast_chrf_pp: 62.26,
        brezhbench_rank: 1,
        breton_chrf_pp: 68.74,
        opab_2026_breton_chrf_pp: 62.11,
        google_translate_breton_chrf_pp: 57.3,
        br_to_fr_chrf_pp: 72.4,
        fr_to_br_chrf_pp: 67.1,
        gallo_chrf_pp: 36.4,
        vannetais_chrf_pp: 53.94,
        symbolic_grammar_fidelity_pct: 99.52,
      },
      aliases: ['troer-max'],
      description:
        'Flagship Breton, Gwenedeg & Gallo ↔ French translation model (PEFT 12B on google/translategemma-12b-it, 588 MB). #1 BrezhBench v1: 63.73 chrF++ Peak (62.26 Fast), 68.74 Breton 40, 72.4 BR→FR, 67.1 FR→BR, 36.4 Gallo, 53.94 Vannetais, 99.52% grammatical fidelity.',
    },
  },
  {
    id: 'troer-pro-v1',
    object: 'model',
    created: 1742000100,
    owned_by: 'synapsr',
    komz: {
      name: 'Troer Pro v1',
      tier: 'pro',
      version: '1.0.0',
      capability: 'translation',
      status: 'gpu_only',
      engine: 'madlad_t5',
      huggingface_repo: 'Synapsr/troer-pro-v1',
      huggingface_url: 'https://huggingface.co/Synapsr/troer-pro-v1',
      license: 'Apache-2.0',
      parameters_m: 3000,
      size_mb: 400.0,
      languages: ['br', 'fr', 'gwenedeg', 'gallo'],
      default_language: 'br',
      priority_gpu: true,
      speed_note: 'T5 3B · 400 Mo · Apache-2.0',
      benchmarks: {
        brezhbench_chrf_pp: 49.3,
        breton_chrf_pp: 51.69,
        br_to_fr_chrf_pp: 46.1,
        fr_to_br_chrf_pp: 54.1,
        gallo_chrf_pp: 36.2,
        mutations_chrf_pp: 75.01,
        symbolic_grammar_fidelity_pct: 99.19,
      },
      aliases: ['troer-pro'],
      description:
        '100% Apache-2.0 Breton, Gwenedeg & Gallo ↔ French translation model (T5 3B on google/madlad400-3b-mt, 400 MB): 49.30 chrF++ global, 51.69 Breton 40, 46.1 BR→FR, 54.1 FR→BR, 36.2 Gallo, 75.01 Mutations, 99.19% grammatical fidelity.',
    },
  },
  {
    id: 'troer-mini-v2',
    object: 'model',
    created: 1741600100,
    owned_by: 'synapsr',
    komz: {
      name: 'Troer Mini v2',
      tier: 'mini',
      version: '2.0.1',
      capability: 'translation',
      status: 'available',
      engine: 'm2m100',
      huggingface_repo: 'Synapsr/troer-mini-v2',
      huggingface_url: 'https://huggingface.co/Synapsr/troer-mini-v2',
      license: 'MIT',
      parameters_m: 484,
      size_mb: 974.9,
      languages: ['br', 'fr', 'gwenedeg', 'gallo'],
      default_language: 'br',
      priority_gpu: false,
      speed_note: 'En ligne · CPU · MIT',
      benchmarks: {
        brezhbench_chrf_pp: 48.44,
        breton_chrf_pp: 52.46,
        peurunvan_chrf_pp: 66.07,
        br_to_fr_chrf_pp: 67.4,
        fr_to_br_chrf_pp: 45.7,
        gallo_chrf_pp: 26.5,
        oral_radio_chrf_pp: 51.99,
        symbolic_grammar_fidelity_pct: 95.95,
        cpu_latency_s: 0.04,
      },
      aliases: ['troer-mini'],
      description:
        'Live CPU 100% MIT Breton, Gwenedeg & Gallo ↔ French translation model (M2M-100 484M, 974.9 MB): 48.44 chrF++ global, 52.46 Breton 40, 67.4 BR→FR, 45.7 FR→BR, 26.5 Gallo, 51.99 Oral Radio, 95.95% grammatical fidelity.',
    },
  },
];

export const ASR_MODEL_IDS = ['komz-max-v5', 'komz-mini-v4', 'komz-pro-v4'] as const;
export type AsrModelId = (typeof ASR_MODEL_IDS)[number];

export const TTS_MODEL_IDS = ['komz-tts-max-v1', 'komz-tts-mini-v1'] as const;
export type TtsModelId = (typeof TTS_MODEL_IDS)[number];

export const TRANSLATION_MODEL_IDS = ['troer-mini-v2', 'troer-pro-v1', 'troer-max-v4'] as const;
export type TranslationModelId = (typeof TRANSLATION_MODEL_IDS)[number];

export const ALL_REQUESTABLE_MODEL_IDS = [
  'komz-max-v5',
  'komz-mini-v4',
  'komz-pro-v4',
  'komz-tts-max-v1',
  'komz-tts-mini-v1',
  'troer-max-v4',
  'troer-pro-v1',
  'troer-mini-v2',
] as const;
