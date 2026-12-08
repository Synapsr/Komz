import type { Locale } from '../i18n/translations';

export type ComparisonModelFamily = 'komz' | 'external';

export interface ComparisonModel {
  id: string;
  name: string;
  shortName: string;
  family: ComparisonModelFamily;
  paramsM: number | null;
  architecture: string;
  repo: string;
  huggingfaceUrl: string;
  sizeMb: number;
  sizeMbFp16?: number;
  speedCpuX: number | null;
  speedGpuX: number | null;
  speedGpuInt8X?: number;
  selaouWer: number;
  selaouCer: number;
  selaouWerBf16?: number;
  selaouCerBf16?: number;
  selaouWerFp16?: number;
  selaouCerFp16?: number;
  publicGoldWer: number | null;
  publicGoldCer: number | null;
  publicGoldWerBf16?: number;
  publicGoldCerBf16?: number;
  publicGoldWerFp16?: number;
  publicGoldCerFp16?: number;
  cv22Wer: number | null;
  cv22Cer: number | null;
  cv22WerBf16?: number;
  cv22CerBf16?: number;
  cv22WerFp16?: number;
  cv22CerFp16?: number;
  hallucinationLoops?: number;
  silenceMusicVad?: string;
  /** When true, BF16 metrics are used as the primary comparison score. */
  preferBf16?: boolean;
}

export const BENCHMARK_DATASETS = {
  selaouGold: { n: 410 },
  publicGold: { n: 600 },
  cv22Test: { n: 1000 },
} as const;

export const COMPARISON_MODELS: readonly ComparisonModel[] = [
  {
    // Komz Max v5 model card (beam=5): Selaou Gold 410 clips, Public Gold 600-clip and
    // CV22 1,000-clip v4-parity subsets (no CER stated on those two subsets).
    id: 'komz-max-v5',
    name: 'Komz Max v5',
    shortName: 'Komz Max v5',
    family: 'komz',
    paramsM: 809,
    architecture: 'Whisper Large-v3-Turbo (CT2 INT8 / FP16)',
    repo: 'Synapsr/komz-max-v5',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-max-v5',
    sizeMb: 819.1,
    sizeMbFp16: 1622.9,
    speedCpuX: null,
    speedGpuX: 65.8,
    speedGpuInt8X: 72.2,
    selaouWer: 14.42,
    selaouCer: 7.72,
    selaouWerFp16: 14.11,
    selaouCerFp16: 7.54,
    publicGoldWer: 39.44,
    publicGoldCer: null,
    publicGoldWerFp16: 39.15,
    cv22Wer: 6.3,
    cv22Cer: null,
    cv22WerFp16: 6.58,
    hallucinationLoops: 0,
  },
  {
    id: 'komz-mini-v4',
    name: 'Komz Mini v4',
    shortName: 'Komz Mini v4',
    family: 'komz',
    paramsM: 115,
    architecture: 'FastConformer Hybrid INT8',
    repo: 'Synapsr/komz-mini-v4',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-mini-v4',
    sizeMb: 177.8,
    speedCpuX: 125.5,
    speedGpuX: 1376.5,
    selaouWer: 18.26,
    selaouCer: 9.84,
    selaouWerBf16: 18.03,
    selaouCerBf16: 9.57,
    publicGoldWer: 44.48,
    publicGoldCer: 24.49,
    publicGoldWerBf16: 44.66,
    publicGoldCerBf16: 24.36,
    cv22Wer: 18.47,
    cv22Cer: 7.79,
    cv22WerBf16: 18.51,
    cv22CerBf16: 7.82,
    hallucinationLoops: 0,
    silenceMusicVad: 'PASS',
  },
  {
    id: 'komz-pro-v4',
    name: 'Komz Pro v4',
    shortName: 'Komz Pro v4',
    family: 'komz',
    paramsM: 627,
    architecture: 'Parakeet-TDT INT8 (BPE-2048)',
    repo: 'Synapsr/komz-pro-v4',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-pro-v4',
    sizeMb: 922.7,
    speedCpuX: 49.0,
    speedGpuX: 610.2,
    selaouWer: 18.15,
    selaouCer: 9.47,
    selaouWerBf16: 17.82,
    selaouCerBf16: 9.22,
    publicGoldWer: 46.25,
    publicGoldCer: 24.36,
    publicGoldWerBf16: 45.49,
    publicGoldCerBf16: 23.79,
    cv22Wer: 20.25,
    cv22Cer: 8.5,
    cv22WerBf16: 19.67,
    cv22CerBf16: 8.13,
    hallucinationLoops: 0,
    silenceMusicVad: 'PASS',
  },
  {
    id: 'bretagne-whisper-ct2',
    name: 'Bretagne Whisper',
    shortName: 'Bretagne Whisper',
    family: 'external',
    paramsM: 809,
    architecture: 'Whisper Large-v3-Turbo',
    repo: 'LumyAgency/bretagne-whisper-ct2',
    huggingfaceUrl: 'https://huggingface.co/LumyAgency/bretagne-whisper-ct2',
    sizeMb: 1620,
    speedCpuX: 2.6,
    speedGpuX: 54.9,
    selaouWer: 15.1,
    selaouCer: 8.51,
    publicGoldWer: 52.21,
    publicGoldCer: 29.79,
    cv22Wer: 17.14,
    cv22Cer: 11.79,
  },
  {
    id: 'vosk-br',
    name: 'Vosk Breton',
    shortName: 'Vosk BR',
    family: 'external',
    paramsM: null,
    architecture: 'Kaldi CPU',
    repo: 'gweltou/vosk-model-br-26.01',
    huggingfaceUrl: 'https://huggingface.co/gweltou/vosk-model-br-26.01',
    sizeMb: 88,
    speedCpuX: 8.4,
    speedGpuX: null,
    selaouWer: 31.35,
    selaouCer: 17.98,
    publicGoldWer: null,
    publicGoldCer: null,
    cv22Wer: null,
    cv22Cer: null,
  },
  {
    id: 'whisper-small-br',
    name: 'Whisper Small BR',
    shortName: 'Whisper Small',
    family: 'external',
    paramsM: 244,
    architecture: 'Whisper Small',
    repo: 'gweltou/whisper-small-br_260315',
    huggingfaceUrl: 'https://huggingface.co/gweltou/whisper-small-br_260315',
    sizeMb: 488,
    speedCpuX: null,
    speedGpuX: 39.7,
    selaouWer: 36.29,
    selaouCer: 20.45,
    publicGoldWer: null,
    publicGoldCer: null,
    cv22Wer: null,
    cv22Cer: null,
  },
  {
    id: 'w2v-bert-br',
    name: 'W2V-BERT 2.0 BR',
    shortName: 'W2V-BERT 2.0',
    family: 'external',
    paramsM: 600,
    architecture: 'W2V-BERT 2.0 CTC',
    repo: 'gweltou/w2v-bert-2.0-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/w2v-bert-2.0-br',
    sizeMb: 1200,
    speedCpuX: null,
    speedGpuX: 152.2,
    selaouWer: 50.28,
    selaouCer: 22.39,
    publicGoldWer: null,
    publicGoldCer: null,
    cv22Wer: null,
    cv22Cer: null,
  },
  {
    id: 'wav2vec2-xlsr-br',
    name: 'Wav2Vec2 XLS-R BR',
    shortName: 'Wav2Vec2 XLS-R',
    family: 'external',
    paramsM: 300,
    architecture: 'Wav2Vec2 XLS-R CTC',
    repo: 'gweltou/wav2vec2-xls-r-300m-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/wav2vec2-xls-r-300m-br',
    sizeMb: 600,
    speedCpuX: null,
    speedGpuX: 551.4,
    selaouWer: 54.15,
    selaouCer: 23.13,
    publicGoldWer: null,
    publicGoldCer: null,
    cv22Wer: null,
    cv22Cer: null,
  },
] as const;

/** Primary Selaou WER (uses BF16 only when preferBf16 is set, consistent with the main benchmark table). */
export function getEffectiveSelaouWer(model: ComparisonModel): number {
  return model.preferBf16 && model.selaouWerBf16 !== undefined
    ? model.selaouWerBf16
    : model.selaouWer;
}

export function getEffectiveSelaouCer(model: ComparisonModel): number {
  return model.preferBf16 && model.selaouCerBf16 !== undefined
    ? model.selaouCerBf16
    : model.selaouCer;
}

export function getEffectivePublicGoldWer(model: ComparisonModel): number | null {
  return model.preferBf16 && model.publicGoldWerBf16 !== undefined
    ? model.publicGoldWerBf16
    : model.publicGoldWer;
}

export function getEffectivePublicGoldCer(model: ComparisonModel): number | null {
  return model.preferBf16 && model.publicGoldCerBf16 !== undefined
    ? model.publicGoldCerBf16
    : model.publicGoldCer;
}

export function getEffectiveCv22Wer(model: ComparisonModel): number | null {
  return model.preferBf16 && model.cv22WerBf16 !== undefined
    ? model.cv22WerBf16
    : model.cv22Wer;
}

export function getEffectiveCv22Cer(model: ComparisonModel): number | null {
  return model.preferBf16 && model.cv22CerBf16 !== undefined
    ? model.cv22CerBf16
    : model.cv22Cer;
}

export function getSelaouRankedModels(metric: 'wer' | 'cer'): readonly ComparisonModel[] {
  return [...COMPARISON_MODELS].sort((a, b) => {
    const valA = metric === 'wer' ? getEffectiveSelaouWer(a) : getEffectiveSelaouCer(a);
    const valB = metric === 'wer' ? getEffectiveSelaouWer(b) : getEffectiveSelaouCer(b);
    return valA - valB;
  });
}

export function getCpuSpeedModels(): readonly ComparisonModel[] {
  return COMPARISON_MODELS.filter(
    (m): m is ComparisonModel & { speedCpuX: number } => m.speedCpuX !== null
  ).sort((a, b) => b.speedCpuX - a.speedCpuX);
}

export function getGpuSpeedModels(): readonly ComparisonModel[] {
  return COMPARISON_MODELS.filter(
    (m): m is ComparisonModel & { speedGpuX: number } => m.speedGpuX !== null
  ).sort((a, b) => b.speedGpuX - a.speedGpuX);
}

export function getDialectModels(): readonly ComparisonModel[] {
  return COMPARISON_MODELS.filter(
    (m) => m.publicGoldWer !== null && m.cv22Wer !== null
  );
}

/**
 * Returns the exact Pareto frontier on (sizeMb ascending, Selaou Gold WER ascending).
 * A model is Pareto-optimal if no smaller model achieves an equal or lower WER.
 */
export function getParetoFrontierModels(): readonly ComparisonModel[] {
  const bySize = [...COMPARISON_MODELS].sort((a, b) => a.sizeMb - b.sizeMb);
  const frontier: ComparisonModel[] = [];
  let bestWerSoFar = Infinity;

  for (const model of bySize) {
    const wer = getEffectiveSelaouWer(model);
    if (wer < bestWerSoFar) {
      frontier.push(model);
      bestWerSoFar = wer;
    }
  }
  return frontier;
}

function usesFrenchFormat(locale: Locale): boolean {
  return locale === 'fr' || locale === 'br';
}

export function formatChartNumber(value: number, locale: Locale, decimals: number): string {
  const [rawInt, frac] = value.toFixed(decimals).split('.');
  const isNegative = rawInt.startsWith('-');
  const digits = isNegative ? rawInt.slice(1) : rawInt;
  const sep = usesFrenchFormat(locale) ? ' ' : ',';
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const signed = isNegative ? `-${grouped}` : grouped;
  if (!frac) return signed;
  return `${signed}${usesFrenchFormat(locale) ? ',' : '.'}${frac}`;
}

export function formatChartPercent(value: number, locale: Locale, decimals = 1): string {
  const num = formatChartNumber(value, locale, decimals);
  return usesFrenchFormat(locale) ? `${num} %` : `${num}%`;
}

export function formatChartSpeed(value: number, locale: Locale): string {
  if (value >= 200) {
    return `${formatChartNumber(Math.round(value), locale, 0)}×`;
  }
  const decimals = Number.isInteger(value) ? 0 : 1;
  return `${formatChartNumber(value, locale, decimals)}×`;
}

export function formatChartSize(sizeMb: number, locale: Locale): string {
  const decimals = Number.isInteger(sizeMb) ? 0 : 1;
  const unit = usesFrenchFormat(locale) ? 'Mo' : 'MB';
  return `${formatChartNumber(sizeMb, locale, decimals)} ${unit}`;
}

export type TroerSystemFamily = 'synapsr' | 'external';

export interface TroerComparisonSystem {
  id: string;
  name: string;
  shortName: string;
  family: TroerSystemFamily;
  architecture: string;
  globalChrf: number;
  bretonChrf: number;
  brFrChrf: number | null;
  frBrChrf: number | null;
  galloChrf: number | null;
  bleu?: number;
  grammarPct?: number;
  unsupported?: boolean;
  huggingfaceUrl?: string;
}

export const TROER_COMPARISON_SYSTEMS: readonly TroerComparisonSystem[] = [
  {
    id: 'troer-max-v4-peak',
    name: 'Synapsr Troer Max v4 (Peak)',
    shortName: 'Troer Max v4',
    family: 'synapsr',
    architecture: 'PEFT LoRA · TranslateGemma 12B (588 Mo)',
    globalChrf: 63.73,
    bretonChrf: 68.74,
    brFrChrf: 72.4,
    frBrChrf: 67.1,
    galloChrf: 36.4,
    grammarPct: 99.52,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v4',
  },
  {
    id: 'troer-max-v4-fast',
    name: 'Synapsr Troer Max v4 (Fast)',
    shortName: 'Troer Max v4 Fast',
    family: 'synapsr',
    architecture: 'PEFT LoRA · TranslateGemma 12B (Fast)',
    globalChrf: 62.26,
    bretonChrf: 66.93,
    brFrChrf: 72.5,
    frBrChrf: 64.4,
    galloChrf: 36.9,
    grammarPct: 98.73,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v4',
  },
  {
    id: 'opab-2026',
    name: 'Portail OPAB (éd. 2026)',
    shortName: 'OPAB 2026',
    family: 'external',
    architecture: 'Portail public OPAB (éd. 2026)',
    globalChrf: 54.29,
    bretonChrf: 62.11,
    brFrChrf: 54.8,
    frBrChrf: 65.4,
    galloChrf: null,
  },
  {
    id: 'google-translate',
    name: 'Google Translate',
    shortName: 'Google',
    family: 'external',
    architecture: 'Cloud NMT (breton seul)',
    globalChrf: 50.09,
    bretonChrf: 57.3,
    brFrChrf: 45.7,
    frBrChrf: 62.4,
    galloChrf: null,
  },
  {
    id: 'troer-pro-v1',
    name: 'Synapsr Troer Pro v1 (3B Apache-2.0)',
    shortName: 'Troer Pro v1',
    family: 'synapsr',
    architecture: '3B T5 · 400 Mo · < 4 Go VRAM · Apache-2.0',
    globalChrf: 49.3,
    bretonChrf: 51.69,
    brFrChrf: 46.1,
    frBrChrf: 54.1,
    galloChrf: 36.2,
    grammarPct: 99.19,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-pro-v1',
  },
  {
    id: 'troer-mini-v2',
    name: 'Synapsr Troer Mini v2 (484M MIT)',
    shortName: 'Troer Mini v2',
    family: 'synapsr',
    architecture: 'M2M-100 484M · 975 Mo · 0,04 s GPU · MIT',
    globalChrf: 48.44,
    bretonChrf: 52.46,
    brFrChrf: 67.4,
    frBrChrf: 45.7,
    galloChrf: 26.5,
    bleu: 30.28,
    grammarPct: 95.95,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-mini-v2',
  },
  {
    id: 'lgrobol-m2m100',
    name: 'lgrobol M2M-100 418M',
    shortName: 'lgrobol M2M',
    family: 'external',
    architecture: 'M2M-100 418M (BR → FR uniquement)',
    globalChrf: 30.08,
    bretonChrf: 31.61,
    brFrChrf: 69.6,
    frBrChrf: null,
    galloChrf: null,
  },
  {
    id: 'madlad-400-3b',
    name: 'Google MADLAD-400 3B',
    shortName: 'MADLAD-400',
    family: 'external',
    architecture: 'T5 3B multilingue (400 langues)',
    globalChrf: 26.73,
    bretonChrf: 26.65,
    brFrChrf: 29.7,
    frBrChrf: 25.2,
    galloChrf: null,
  },
  {
    id: 'apertium',
    name: 'Apertium',
    shortName: 'Apertium',
    family: 'external',
    architecture: 'Traduction à règles (BR → FR)',
    globalChrf: 12.63,
    bretonChrf: 14.71,
    brFrChrf: 39.6,
    frBrChrf: null,
    galloChrf: null,
  },
  {
    id: 'deepl-nllb',
    name: 'DeepL / Meta NLLB-200',
    shortName: 'DeepL / NLLB',
    family: 'external',
    architecture: 'Breton & Gallo non supportés',
    globalChrf: 0,
    bretonChrf: 0,
    brFrChrf: null,
    frBrChrf: null,
    galloChrf: null,
    unsupported: true,
  },
] as const;

export interface TroerTrackBenchmark {
  id: 'mutations' | 'terminology' | 'peurunvan' | 'oral' | 'gwenedeg' | 'gallo';
  maxV4: number;
  proV1: number | null;
  miniV2: number | null;
  highlight?: boolean;
}

export const TROER_TRACK_BENCHMARKS: readonly TroerTrackBenchmark[] = [
  { id: 'mutations', maxV4: 78.11, proV1: 75.01, miniV2: null, highlight: true },
  { id: 'terminology', maxV4: 76.53, proV1: 60.45, miniV2: null, highlight: true },
  { id: 'peurunvan', maxV4: 76.5, proV1: 63.6, miniV2: 66.07, highlight: true },
  { id: 'oral', maxV4: 58.31, proV1: null, miniV2: 51.99, highlight: true },
  { id: 'gwenedeg', maxV4: 53.94, proV1: null, miniV2: 33.04, highlight: true },
  { id: 'gallo', maxV4: 36.4, proV1: 36.2, miniV2: 26.52, highlight: true },
] as const;

export function getTroerRankedSystems(
  axis: 'global' | 'breton' | 'brFr' | 'frBr' | 'gallo'
): readonly TroerComparisonSystem[] {
  const getVal = (s: TroerComparisonSystem): number | null => {
    if (axis === 'global') return s.globalChrf;
    if (axis === 'breton') return s.bretonChrf;
    if (axis === 'brFr') return s.brFrChrf;
    if (axis === 'frBr') return s.frBrChrf;
    return s.galloChrf;
  };

  return [...TROER_COMPARISON_SYSTEMS]
    .filter((s) => {
      if (axis === 'global' || axis === 'breton') return true;
      return getVal(s) !== null || s.unsupported;
    })
    .sort((a, b) => (getVal(b) ?? -1) - (getVal(a) ?? -1));
}
