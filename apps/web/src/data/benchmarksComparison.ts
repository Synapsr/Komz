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
  speedCpuRange?: string;
  speedGpuX: number | null;
  speedGpuRange?: string;
  selaouWer: number;
  selaouExpertWer: number;
  selaouCer: number | null;
  selaouWerFp16?: number;
  publicGoldWer: number;
  publicGoldCer: number | null;
  gwenedegWer: number;
  cv22Wer: number;
  cv22Cer: number | null;
  cv22Leak?: boolean;
  frenchRadioWer: number;
  hardNegsRawPct: number;
  hallucinationLoops?: number;
}

export const BENCHMARK_DATASETS = {
  selaouGold: { n: 410 },
  selaouExpert: { n: 365 },
  publicGold: { n: 2725 },
  vannetaisBlind: { n: 559 },
  cv22Test: { n: 2865 },
  hardNegs: { n: 100 },
} as const;

/**
 * All 10 Breton ASR models audited under the exact same unified protocol
 * (`benchmark_v1_unified.py`). Lower WER / HardNegs % = better.
 */
export const COMPARISON_MODELS: readonly ComparisonModel[] = [
  {
    id: 'komz-max-v1',
    name: 'Komz Max v1.0',
    shortName: 'Komz Max v1.0',
    family: 'komz',
    paramsM: 809,
    architecture: 'Whisper Large-v3-Turbo vanilla (0 % CV leak, Calm-Whisper)',
    repo: 'Synapsr/komz-max-v1',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-max-v1',
    sizeMb: 777,
    sizeMbFp16: 1620,
    speedCpuX: null,
    speedGpuX: 131,
    speedGpuRange: '84–131×',
    selaouWer: 13.56,
    selaouExpertWer: 13.55,
    selaouCer: null,
    selaouWerFp16: 13.6,
    publicGoldWer: 33.84,
    publicGoldCer: null,
    gwenedegWer: 10.09,
    cv22Wer: 14.28,
    cv22Cer: 4.68,
    frenchRadioWer: 9.18,
    hardNegsRawPct: 31.0,
    hallucinationLoops: 0,
  },
  {
    id: 'komz-pro-v0.5',
    name: 'Komz Pro v0.5',
    shortName: 'Komz Pro v0.5',
    family: 'komz',
    paramsM: 627,
    architecture: 'Parakeet-TDT INT8 (BPE-2048 BR+FR)',
    repo: 'Synapsr/komz-pro-v0.5',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-pro-v0.5',
    sizeMb: 922.7,
    speedCpuX: 46,
    speedCpuRange: '31–46×',
    speedGpuX: 420,
    selaouWer: 17.08,
    selaouExpertWer: 16.93,
    selaouCer: 8.88,
    publicGoldWer: 42.5,
    publicGoldCer: 23.71,
    gwenedegWer: 16.98,
    cv22Wer: 15.87,
    cv22Cer: 6.38,
    frenchRadioWer: 9.75,
    hardNegsRawPct: 46.0,
    hallucinationLoops: 0,
  },
  {
    id: 'komz-mini-v0.5',
    name: 'Komz Mini v0.5',
    shortName: 'Komz Mini v0.5',
    family: 'komz',
    paramsM: 115,
    architecture: 'FastConformer Hybrid INT8 (BPE-1024 BR+FR)',
    repo: 'Synapsr/komz-mini-v0.5',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-mini-v0.5',
    sizeMb: 193.7,
    speedCpuX: 144,
    speedCpuRange: '96–144×',
    speedGpuX: null,
    selaouWer: 17.68,
    selaouExpertWer: 17.77,
    selaouCer: 9.54,
    publicGoldWer: 41.49,
    publicGoldCer: 23.59,
    gwenedegWer: 20.78,
    cv22Wer: 16.23,
    cv22Cer: 6.79,
    frenchRadioWer: 11.85,
    hardNegsRawPct: 30.0,
    hallucinationLoops: 0,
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
    selaouWer: 14.25,
    selaouExpertWer: 13.96,
    selaouCer: 8.51,
    publicGoldWer: 56.21,
    publicGoldCer: 29.79,
    gwenedegWer: 33.25,
    cv22Wer: 1.6,
    cv22Cer: null,
    cv22Leak: true,
    frenchRadioWer: 94.07,
    hardNegsRawPct: 100.0,
  },
  {
    id: 'vosk-br',
    name: 'Vosk Breton',
    shortName: 'Vosk BR',
    family: 'external',
    paramsM: null,
    architecture: 'Kaldi CPU',
    repo: 'gweltou/vosk-model-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/vosk-model-br-26.01',
    sizeMb: 88,
    speedCpuX: 8.4,
    speedGpuX: null,
    selaouWer: 31.25,
    selaouExpertWer: 31.21,
    selaouCer: 17.98,
    publicGoldWer: 49.03,
    publicGoldCer: null,
    gwenedegWer: 44.06,
    cv22Wer: 28.17,
    cv22Cer: null,
    frenchRadioWer: 98.85,
    hardNegsRawPct: 97.0,
  },
  {
    id: 'whisper-small-br',
    name: 'Whisper Small BR',
    shortName: 'Whisper Small',
    family: 'external',
    paramsM: 244,
    architecture: 'Whisper Small',
    repo: 'gweltou/whisper-small-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/whisper-small-br_260315',
    sizeMb: 488,
    speedCpuX: null,
    speedGpuX: 39.7,
    selaouWer: 36.31,
    selaouExpertWer: 37.01,
    selaouCer: 20.45,
    publicGoldWer: 40.43,
    publicGoldCer: null,
    gwenedegWer: 39.56,
    cv22Wer: 27.66,
    cv22Cer: null,
    frenchRadioWer: 106.12,
    hardNegsRawPct: 90.0,
  },
  {
    id: 'w2v-bert-br',
    name: 'W2V-BERT 2.0 BR',
    shortName: 'W2V-BERT 2.0',
    family: 'external',
    paramsM: 600,
    architecture: 'W2V-BERT 2.0 CTC',
    repo: 'gweltou/w2v-bert-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/w2v-bert-2.0-br',
    sizeMb: 1200,
    speedCpuX: null,
    speedGpuX: 152.2,
    selaouWer: 50.18,
    selaouExpertWer: 50.09,
    selaouCer: 22.39,
    publicGoldWer: 77.85,
    publicGoldCer: null,
    gwenedegWer: 50.83,
    cv22Wer: 36.04,
    cv22Cer: null,
    frenchRadioWer: 99.43,
    hardNegsRawPct: 65.0,
  },
  {
    id: 'mhubert-br',
    name: 'mHuBERT BR',
    shortName: 'mHuBERT BR',
    family: 'external',
    paramsM: 95,
    architecture: 'mHuBERT-147 CTC',
    repo: 'gweltou/mhubert-br',
    huggingfaceUrl: 'https://huggingface.co/gweltou/mhubert-br',
    sizeMb: 380,
    speedCpuX: null,
    speedGpuX: null,
    selaouWer: 61.14,
    selaouExpertWer: 60.76,
    selaouCer: null,
    publicGoldWer: 82.49,
    publicGoldCer: null,
    gwenedegWer: 62.94,
    cv22Wer: 47.46,
    cv22Cer: null,
    frenchRadioWer: 98.47,
    hardNegsRawPct: 92.0,
  },
  {
    id: 'mms-1b-br',
    name: 'Meta MMS 1B (bre)',
    shortName: 'MMS 1B',
    family: 'external',
    paramsM: 1000,
    architecture: 'MMS-1B-all Adapter (bre)',
    repo: 'facebook/mms-1b-all',
    huggingfaceUrl: 'https://huggingface.co/facebook/mms-1b-all',
    sizeMb: 2000,
    speedCpuX: null,
    speedGpuX: null,
    selaouWer: 69.21,
    selaouExpertWer: 69.08,
    selaouCer: null,
    publicGoldWer: 87.62,
    publicGoldCer: null,
    gwenedegWer: 73.85,
    cv22Wer: 52.86,
    cv22Cer: null,
    frenchRadioWer: 88.53,
    hardNegsRawPct: 99.0,
  },
  {
    id: 'whisper-large-v3-turbo',
    name: 'Whisper Large-v3-Turbo (vanilla)',
    shortName: 'Whisper v3-Turbo',
    family: 'external',
    paramsM: 809,
    architecture: 'OpenAI Whisper Large-v3-Turbo (vanilla)',
    repo: 'openai/whisper-large-v3-turbo',
    huggingfaceUrl: 'https://huggingface.co/openai/whisper-large-v3-turbo',
    sizeMb: 1620,
    speedCpuX: null,
    speedGpuX: null,
    selaouWer: 128.43,
    selaouExpertWer: 124.94,
    selaouCer: null,
    publicGoldWer: 156.65,
    publicGoldCer: null,
    gwenedegWer: 124.14,
    cv22Wer: 103.25,
    cv22Cer: null,
    frenchRadioWer: 4.59,
    hardNegsRawPct: 100.0,
  },
] as const;

export function getEffectiveSelaouWer(model: ComparisonModel): number {
  return model.selaouWer;
}

export function getEffectiveSelaouExpertWer(model: ComparisonModel): number {
  return model.selaouExpertWer;
}

export function getSelaouRankedModels(
  dataset: 'selaouGold' | 'selaouExpert' = 'selaouGold'
): readonly ComparisonModel[] {
  return [...COMPARISON_MODELS].sort((a, b) => {
    const valA = dataset === 'selaouExpert' ? a.selaouExpertWer : a.selaouWer;
    const valB = dataset === 'selaouExpert' ? b.selaouExpertWer : b.selaouWer;
    return valA - valB;
  });
}

export function getPublicGoldRankedModels(): readonly ComparisonModel[] {
  return [...COMPARISON_MODELS].sort((a, b) => a.publicGoldWer - b.publicGoldWer);
}

export function getHardNegsRankedModels(): readonly ComparisonModel[] {
  return [...COMPARISON_MODELS].sort((a, b) => a.hardNegsRawPct - b.hardNegsRawPct);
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
  return COMPARISON_MODELS.filter((m) => m.publicGoldWer <= 100);
}

/**
 * Returns Breton-trained models plotted on the 2D Pareto scatter plot (excludes
 * vanilla Whisper Large-v3-Turbo at 128.43% WER to keep the 10–75% WER scale legible).
 */
export function getParetoPlottedModels(): readonly ComparisonModel[] {
  return COMPARISON_MODELS.filter((m) => m.selaouWer <= 80);
}

/**
 * Returns the exact Pareto frontier on (sizeMb ascending, Selaou Gold WER ascending).
 * A model is Pareto-optimal if no smaller model achieves an equal or lower WER.
 */
export function getParetoFrontierModels(): readonly ComparisonModel[] {
  const bySize = [...getParetoPlottedModels()].sort((a, b) => a.sizeMb - b.sizeMb);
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

export interface BouquetComparisonSystem {
  id: string;
  name: string;
  shortName: string;
  family: TroerSystemFamily;
  chrf: number;
  bleu?: number;
  brFrChrf: number | null;
  frBrChrf: number | null;
  huggingfaceUrl?: string;
}

export const BOUQUET_COMPARISON_SYSTEMS: readonly BouquetComparisonSystem[] = [
  {
    id: 'troer-max-v0.5',
    name: 'Synapsr Troer Max v0.5',
    shortName: 'Troer Max v0.5',
    family: 'synapsr',
    chrf: 44.86,
    bleu: 22.07,
    brFrChrf: 47.03,
    frBrChrf: 42.54,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v0.5',
  },
  {
    id: 'troer-max-v0.4',
    name: 'Synapsr Troer Max v0.4 (Archive)',
    shortName: 'Troer Max v0.4',
    family: 'synapsr',
    chrf: 43.2,
    brFrChrf: null,
    frBrChrf: null,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v0.4',
  },
  {
    id: 'troer-pro-v0.2',
    name: 'Synapsr Troer Pro v0.2 (3B Apache-2.0)',
    shortName: 'Troer Pro v0.2',
    family: 'synapsr',
    chrf: 40.31,
    brFrChrf: 44.55,
    frBrChrf: 35.73,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-pro-v0.2',
  },
  {
    id: 'troer-mini-v0.2',
    name: 'Synapsr Troer Mini v0.2 (484M MIT)',
    shortName: 'Troer Mini v0.2',
    family: 'synapsr',
    chrf: 34.8,
    brFrChrf: 42.17,
    frBrChrf: 26.79,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-mini-v0.2',
  },
  {
    id: 'translategemma-12b-base',
    name: 'TranslateGemma 12B (base)',
    shortName: 'TranslateGemma base',
    family: 'external',
    chrf: 28.71,
    brFrChrf: null,
    frBrChrf: null,
  },
  {
    id: 'madlad-400-3b',
    name: 'Google MADLAD-400 3B (base)',
    shortName: 'MADLAD-3B base',
    family: 'external',
    chrf: 27.43,
    brFrChrf: null,
    frBrChrf: null,
  },
  {
    id: 'apertium',
    name: 'Apertium',
    shortName: 'Apertium',
    family: 'external',
    chrf: 21.07,
    brFrChrf: null,
    frBrChrf: null,
  },
] as const;

export interface TroerComparisonSystem {
  id: string;
  name: string;
  shortName: string;
  family: TroerSystemFamily;
  architecture: string;
  globalChrf: number;
  bretonChrf: number;
  bouquetChrf?: number;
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
    id: 'troer-max-v0.5',
    name: 'Synapsr Troer Max v0.5',
    shortName: 'Troer Max v0.5',
    family: 'synapsr',
    architecture: 'TranslateGemma 12B + QLoRA 48L + TEaR-v2 (1 176 Mo)',
    globalChrf: 59.42,
    bretonChrf: 63.3,
    bouquetChrf: 44.86,
    brFrChrf: null,
    frBrChrf: null,
    galloChrf: 38.4,
    grammarPct: 99.64,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v0.5',
  },
  {
    id: 'troer-max-v0.4',
    name: 'Synapsr Troer Max v0.4 (Archive)',
    shortName: 'Troer Max v0.4',
    family: 'synapsr',
    architecture: 'PEFT LoRA · TranslateGemma 12B (588 Mo)',
    globalChrf: 63.73,
    bretonChrf: 68.74,
    bouquetChrf: 43.2,
    brFrChrf: 72.4,
    frBrChrf: 67.1,
    galloChrf: 36.4,
    grammarPct: 99.52,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v0.4',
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
    id: 'troer-pro-v0.2',
    name: 'Synapsr Troer Pro v0.2 (3B Apache-2.0)',
    shortName: 'Troer Pro v0.2',
    family: 'synapsr',
    architecture: 'MADLAD-400 3B QLoRA · 400 Mo · < 4 Go VRAM · Apache-2.0',
    globalChrf: 50.02,
    bretonChrf: 52.6,
    bouquetChrf: 40.31,
    brFrChrf: null,
    frBrChrf: null,
    galloChrf: 35.83,
    grammarPct: 99.17,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-pro-v0.2',
  },
  {
    id: 'troer-mini-v0.2',
    name: 'Synapsr Troer Mini v0.2 (484M MIT)',
    shortName: 'Troer Mini v0.2',
    family: 'synapsr',
    architecture: 'M2M-100 484M · 975 Mo · 0,04 s GPU · MIT',
    globalChrf: 48.44,
    bretonChrf: 52.46,
    bouquetChrf: 34.8,
    brFrChrf: 67.4,
    frBrChrf: 45.7,
    galloChrf: 26.5,
    bleu: 30.28,
    grammarPct: 95.95,
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-mini-v0.2',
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
    bouquetChrf: 27.43,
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
    bouquetChrf: 21.07,
    brFrChrf: 39.6,
    frBrChrf: null,
    galloChrf: null,
  },
  {
    id: 'nllb-200',
    name: 'Meta NLLB-200',
    shortName: 'Meta NLLB-200',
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
  id: 'mutations' | 'terminology' | 'peurunvan' | 'gallo';
  maxV05: number;
  proV02: number | null;
  miniV02: number | null;
  highlight?: boolean;
}

export const TROER_TRACK_BENCHMARKS: readonly TroerTrackBenchmark[] = [
  { id: 'mutations', maxV05: 81.29, proV02: 72.41, miniV02: null, highlight: true },
  { id: 'terminology', maxV05: 78.31, proV02: 65.76, miniV02: null, highlight: true },
  { id: 'peurunvan', maxV05: 69.21, proV02: 63.2, miniV02: 66.07, highlight: true },
  { id: 'gallo', maxV05: 38.4, proV02: 35.83, miniV02: 26.5, highlight: true },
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
