import type { Locale } from '../i18n/translations';

export interface BenchmarkRow {
  id: 'mini-v3' | 'pro-v3' | 'whisper-baseline';
  name: string;
  isFeatured?: boolean;
  isBaseline?: boolean;
  params: string;
  size: Record<Locale, string>;
  cpu: Record<Locale, string>;
  cpuDetail: Record<Locale, string>;
  gpu: Record<Locale, string>;
  selaouGold: Record<Locale, string>;
  selaouGoldNote?: Record<Locale, string>;
  publicGold: Record<Locale, string>;
  publicGoldNote?: Record<Locale, string>;
  cv22: Record<Locale, string>;
  cv22Note?: Record<Locale, string>;
  radioFr: Record<Locale, string>;
  hallucinations: 'zero' | 'none';
}

export interface ArchiveRow {
  id: 'mini-v1' | 'pro-v2';
  name: string;
  params: string;
  size: Record<Locale, string>;
  cpu: Record<Locale, string>;
  selaouGold: Record<Locale, string>;
  publicGold: Record<Locale, string>;
  cv22: Record<Locale, string>;
  radioFr: Record<Locale, string>;
}

export interface ChartBarEntry {
  id: string;
  label: string;
  valueLabel: Record<Locale, string>;
  subLabel?: Record<Locale, string>;
  percent: number;
  tone: 'primary' | 'secondary' | 'baseline';
}

export const BENCHMARK_ROWS: readonly BenchmarkRow[] = [
  {
    id: 'mini-v3',
    name: 'Komz Mini v3',
    isFeatured: true,
    params: '115M',
    size: {
      fr: '136,5 Mo (INT8)',
      en: '136.5 MB (INT8)',
    },
    cpu: {
      fr: '86× RT',
      en: '86× RT',
    },
    cpuDetail: {
      fr: '4 cœurs',
      en: '4 cores',
    },
    gpu: {
      fr: '1 459× RT',
      en: '1,459× RT',
    },
    selaouGold: {
      fr: '19,02 %',
      en: '19.02%',
    },
    selaouGoldNote: {
      fr: 'BF16 : 18,76 %',
      en: 'BF16: 18.76%',
    },
    publicGold: {
      fr: '46,00 %',
      en: '46.00%',
    },
    publicGoldNote: {
      fr: '-6,2 pts vs Whisper',
      en: '-6.2 pts vs Whisper',
    },
    cv22: {
      fr: '22,52 % / 10,10 %',
      en: '22.52% / 10.10%',
    },
    cv22Note: {
      fr: 'BF16 : 21,50 % / 9,24 %',
      en: 'BF16: 21.50% / 9.24%',
    },
    radioFr: {
      fr: '10,71 %',
      en: '10.71%',
    },
    hallucinations: 'zero',
  },
  {
    id: 'pro-v3',
    name: 'Komz Pro v3',
    params: '627M',
    size: {
      fr: '670,6 Mo (INT8)',
      en: '670.6 MB (INT8)',
    },
    cpu: {
      fr: '23× RT',
      en: '23× RT',
    },
    cpuDetail: {
      fr: '4 cœurs',
      en: '4 cores',
    },
    gpu: {
      fr: '540× RT',
      en: '540× RT',
    },
    selaouGold: {
      fr: '21,11 %',
      en: '21.11%',
    },
    selaouGoldNote: {
      fr: 'BF16 · CER 10,47 %',
      en: 'BF16 · CER 10.47%',
    },
    publicGold: {
      fr: '47,14 %',
      en: '47.14%',
    },
    publicGoldNote: {
      fr: 'CER 24,14 % (meilleur)',
      en: 'CER 24.14% (best)',
    },
    cv22: {
      fr: '26,33 % / 10,74 %',
      en: '26.33% / 10.74%',
    },
    radioFr: {
      fr: '~11 %',
      en: '~11%',
    },
    hallucinations: 'zero',
  },
  {
    id: 'whisper-baseline',
    name: 'bretagne-whisper-ct2',
    isBaseline: true,
    params: '809M',
    size: {
      fr: '1 620 Mo (FP16)',
      en: '1,620 MB (FP16)',
    },
    cpu: {
      fr: '2,6× RT',
      en: '2.6× RT',
    },
    cpuDetail: {
      fr: '8 cœurs',
      en: '8 cores',
    },
    gpu: {
      fr: '55× RT',
      en: '55× RT',
    },
    selaouGold: {
      fr: '15,10 %',
      en: '15.10%',
    },
    publicGold: {
      fr: '52,21 %',
      en: '52.21%',
    },
    cv22: {
      fr: '17,14 % / 11,79 %',
      en: '17.14% / 11.79%',
    },
    radioFr: {
      fr: '—',
      en: '—',
    },
    hallucinations: 'none',
  },
] as const;

export const ARCHIVE_ROWS: readonly ArchiveRow[] = [
  {
    id: 'mini-v1',
    name: 'Komz Mini v1',
    params: '115M',
    size: {
      fr: '136,5 Mo',
      en: '136.5 MB',
    },
    cpu: {
      fr: '75× RT',
      en: '75× RT',
    },
    selaouGold: {
      fr: '21,70 %',
      en: '21.70%',
    },
    publicGold: {
      fr: '50,62 %',
      en: '50.62%',
    },
    cv22: {
      fr: '27,25 % / 12,45 %',
      en: '27.25% / 12.45%',
    },
    radioFr: {
      fr: '11,85 %',
      en: '11.85%',
    },
  },
  {
    id: 'pro-v2',
    name: 'Komz Pro v2',
    params: '627M',
    size: {
      fr: '670,6 Mo',
      en: '670.6 MB',
    },
    cpu: {
      fr: '19× RT',
      en: '19× RT',
    },
    selaouGold: {
      fr: '26,60 %',
      en: '26.60%',
    },
    publicGold: {
      fr: '56,32 %',
      en: '56.32%',
    },
    cv22: {
      fr: '45,12 % / 22,39 %',
      en: '45.12% / 22.39%',
    },
    radioFr: {
      fr: '11,66 %',
      en: '11.66%',
    },
  },
] as const;

export const CPU_SPEED_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v3',
    label: 'Komz Mini v3',
    valueLabel: { fr: '86× RT', en: '86× RT' },
    subLabel: { fr: '4 cœurs', en: '4 cores' },
    percent: 100,
    tone: 'primary',
  },
  {
    id: 'pro-v3',
    label: 'Komz Pro v3',
    valueLabel: { fr: '23× RT', en: '23× RT' },
    subLabel: { fr: '4 cœurs', en: '4 cores' },
    percent: 26.7,
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: 'bretagne-whisper-ct2',
    valueLabel: { fr: '2,6× RT', en: '2.6× RT' },
    subLabel: { fr: '8 cœurs', en: '8 cores' },
    percent: 4,
    tone: 'baseline',
  },
] as const;

export const MODEL_SIZE_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v3',
    label: 'Komz Mini v3',
    valueLabel: { fr: '136,5 Mo', en: '136.5 MB' },
    subLabel: { fr: 'INT8', en: 'INT8' },
    percent: 8.4,
    tone: 'primary',
  },
  {
    id: 'pro-v3',
    label: 'Komz Pro v3',
    valueLabel: { fr: '670,6 Mo', en: '670.6 MB' },
    subLabel: { fr: 'INT8', en: 'INT8' },
    percent: 41.4,
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: 'bretagne-whisper-ct2',
    valueLabel: { fr: '1 620 Mo', en: '1,620 MB' },
    subLabel: { fr: 'FP16', en: 'FP16' },
    percent: 100,
    tone: 'baseline',
  },
] as const;

export const DIALECT_WER_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v3',
    label: 'Komz Mini v3',
    valueLabel: { fr: '46,00 %', en: '46.00%' },
    percent: 76.7,
    tone: 'primary',
  },
  {
    id: 'pro-v3',
    label: 'Komz Pro v3',
    valueLabel: { fr: '47,14 %', en: '47.14%' },
    subLabel: { fr: 'CER 24,14 %', en: 'CER 24.14%' },
    percent: 78.6,
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: 'bretagne-whisper-ct2',
    valueLabel: { fr: '52,21 %', en: '52.21%' },
    percent: 87,
    tone: 'baseline',
  },
] as const;
