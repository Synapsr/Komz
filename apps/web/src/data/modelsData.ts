import rawModelsCatalog from '../../public/models-catalog.json';
import type { Locale } from '../i18n/translations';

export interface CatalogTier {
  id: 'mini' | 'pro' | 'max';
  name: string;
  tagline: string;
  architecture: string;
  formats: readonly string[];
}

export interface CatalogBaseline {
  id: string;
  name: string;
  params_m: number;
  size_mb: number;
  speed_cpu_x: number;
  speed_gpu_x: number;
  benchmarks: {
    selaou_gold_wer: number;
    selaou_gold_cer: number;
    public_gold_wer: number;
    public_gold_cer: number;
    cv22_test_wer: number;
    cv22_test_cer: number;
  };
}

export interface CatalogModelBenchmarks {
  selaou_gold_wer_int8?: number;
  selaou_gold_cer_int8?: number;
  selaou_gold_wer_bf16?: number;
  selaou_gold_cer_bf16?: number;
  selaou_gold_wer_fp16?: number;
  selaou_gold_cer_fp16?: number;
  selaou_gold_wer_fp32?: number;
  public_gold_wer_int8?: number;
  public_gold_cer_int8?: number;
  public_gold_wer_bf16?: number;
  public_gold_cer_bf16?: number;
  public_gold_wer_fp16?: number;
  public_gold_cer_fp16?: number;
  cv22_test_wer_int8?: number;
  cv22_test_cer_int8?: number;
  cv22_test_wer_bf16?: number;
  cv22_test_cer_bf16?: number;
  cv22_test_wer_fp16?: number;
  cv22_test_cer_fp16?: number;
  french_radio_wer?: number;
}

export interface CatalogModel {
  id: string;
  name: string;
  tier: 'mini' | 'pro' | 'max';
  version: string;
  status: 'available' | 'legacy' | 'training' | 'planned';
  recommended: boolean;
  params_m: number;
  tokenizer: string;
  training_data: string;
  size_mb_int8: number;
  size_mb_fp16?: number;
  size_mb_fp32?: number;
  speed_cpu_sherpa_x?: number;
  speed_cpu_onnx_x?: number;
  speed_gpu_bf16_x?: number;
  speed_gpu_fp16_x?: number;
  speed_gpu_int8_x?: number;
  repetition_loops?: number;
  benchmarks?: CatalogModelBenchmarks;
  huggingface_repo?: string;
  huggingface_url?: string;
  target?: string;
  feature_dim?: number;
  recommended_for?: readonly string[];
}

export interface ModelsCatalog {
  brand: string;
  site: string;
  language: string;
  updated_at: string;
  tiers: readonly CatalogTier[];
  reference_baseline: CatalogBaseline;
  models: readonly CatalogModel[];
  huggingface_collection: string;
  huggingface_namespace: string;
}

export const MODELS_CATALOG = rawModelsCatalog as unknown as ModelsCatalog;

export const HUGGINGFACE_COLLECTION_URL = MODELS_CATALOG.huggingface_collection;

function localized(fr: string, en: string, br: string = fr): Record<Locale, string> {
  return { fr, br, en };
}

function localizedBy(fn: (locale: Locale) => string): Record<Locale, string> {
  return {
    fr: fn('fr'),
    br: fn('br'),
    en: fn('en'),
  };
}

function usesFrenchNumberStyle(locale: Locale): boolean {
  return locale === 'fr' || locale === 'br';
}

function formatNumber(value: number, locale: Locale, decimals: number): string {
  const [rawInt, frac] = value.toFixed(decimals).split('.');
  const isNegative = rawInt.startsWith('-');
  const digits = isNegative ? rawInt.slice(1) : rawInt;
  const sep = usesFrenchNumberStyle(locale) ? ' ' : ',';
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const signed = isNegative ? `-${grouped}` : grouped;
  if (!frac) return signed;
  return `${signed}${usesFrenchNumberStyle(locale) ? ',' : '.'}${frac}`;
}

function formatSpeedFactor(value: number, locale: Locale): string {
  if (value >= 200) {
    return `${formatNumber(Math.round(value), locale, 0)}×`;
  }
  const decimals = Number.isInteger(value) ? 0 : 1;
  return `${formatNumber(value, locale, decimals)}×`;
}

function formatSpeed(value: number, locale: Locale): string {
  return `${formatSpeedFactor(value, locale)} RT`;
}

function formatSizeMb(valueMb: number, locale: Locale, prefix = ''): string {
  const decimals = Number.isInteger(valueMb) ? 0 : 1;
  const unit = usesFrenchNumberStyle(locale) ? 'Mo' : 'MB';
  return `${prefix}${formatNumber(valueMb, locale, decimals)} ${unit}`;
}

function formatSizeGb(valueMb: number, locale: Locale, decimals = 1): string {
  const unit = usesFrenchNumberStyle(locale) ? 'Go' : 'GB';
  return `${formatNumber(valueMb / 1000, locale, decimals)} ${unit}`;
}

function formatPercent(value: number, locale: Locale, decimals = 2): string {
  const formatted = formatNumber(value, locale, decimals);
  return usesFrenchNumberStyle(locale) ? `${formatted} %` : `${formatted}%`;
}

function formatRadioFrPercent(value: number, locale: Locale): string {
  const decimals = Math.round(value * 100) % 10 === 0 ? 1 : 2;
  return formatPercent(value, locale, decimals);
}

function formatWerCer(wer: number, cer: number | undefined, locale: Locale): string {
  if (cer === undefined) {
    return formatPercent(wer, locale);
  }
  return `${formatPercent(wer, locale)} / ${formatPercent(cer, locale)}`;
}

function formatDeltaPts(diff: number, locale: Locale, decimals = 1): string {
  const sign = diff > 0 ? '+' : '';
  return `${sign}${formatNumber(diff, locale, decimals)} pts`;
}

function requireModel(id: string): CatalogModel {
  const found = MODELS_CATALOG.models.find((m) => m.id === id);
  if (!found) {
    throw new Error(`Missing model "${id}" in models-catalog.json`);
  }
  return found;
}

function requireTier(id: CatalogTier['id']): CatalogTier {
  const found = MODELS_CATALOG.tiers.find((tier) => tier.id === id);
  if (!found) {
    throw new Error(`Missing tier "${id}" in models-catalog.json`);
  }
  return found;
}

const baseline = MODELS_CATALOG.reference_baseline;
const miniV4 = requireModel('komz-mini-v4');
const proV4 = requireModel('komz-pro-v4');
const maxV4 = requireModel('komz-max-v4');

const miniTier = requireTier('mini');
const proTier = requireTier('pro');
const maxTier = requireTier('max');

const miniCpuSpeed = miniV4.speed_cpu_sherpa_x ?? 0;
const miniGpuSpeed = miniV4.speed_gpu_bf16_x ?? 0;
const proCpuSpeed = proV4.speed_cpu_sherpa_x ?? 0;
const proGpuSpeed = proV4.speed_gpu_bf16_x ?? 0;
const maxGpuFp16Speed = maxV4.speed_gpu_fp16_x ?? 0;
const maxGpuInt8Speed = maxV4.speed_gpu_int8_x ?? 0;

const sizeRatio = Math.round(baseline.size_mb / miniV4.size_mb_int8);
const cpuRatio = Math.round(miniCpuSpeed / baseline.speed_cpu_x);

const miniBench = miniV4.benchmarks!;
const proBench = proV4.benchmarks!;
const maxBench = maxV4.benchmarks!;

const miniSelaouWer = miniBench.selaou_gold_wer_int8!;
const miniSelaouCer = miniBench.selaou_gold_cer_int8!;
const miniPublicGoldWer = miniBench.public_gold_wer_int8!;
const miniCv22Wer = miniBench.cv22_test_wer_int8!;
const miniCv22Cer = miniBench.cv22_test_cer_int8!;
const proSelaouWer = proBench.selaou_gold_wer_int8!;
const proSelaouCer = proBench.selaou_gold_cer_int8!;
const proSelaouWerBf16 = proBench.selaou_gold_wer_bf16!;
const proPublicGoldWer = proBench.public_gold_wer_int8!;
const proPublicGoldCer = proBench.public_gold_cer_int8!;
const proPublicGoldCerBf16 = proBench.public_gold_cer_bf16!;
const proCv22Wer = proBench.cv22_test_wer_int8!;
const proCv22Cer = proBench.cv22_test_cer_int8!;
const maxSelaouWerInt8 = maxBench.selaou_gold_wer_int8!;
const maxSelaouCerInt8 = maxBench.selaou_gold_cer_int8!;
const maxSelaouWerFp16 = maxBench.selaou_gold_wer_fp16!;
const maxPublicGoldWer = maxBench.public_gold_wer_int8!;
const maxPublicGoldCer = maxBench.public_gold_cer_int8!;
const maxCv22Wer = maxBench.cv22_test_wer_int8!;
const maxCv22Cer = maxBench.cv22_test_cer_int8!;
const miniDialectDelta = miniPublicGoldWer - baseline.benchmarks.public_gold_wer;
const proDialectDelta = proPublicGoldWer - baseline.benchmarks.public_gold_wer;
const maxDialectDelta = maxPublicGoldWer - baseline.benchmarks.public_gold_wer;
const maxCv22Delta = maxCv22Wer - baseline.benchmarks.cv22_test_wer;

export interface CatalogMetricsSummary {
  sizeRatio: number;
  cpuRatio: number;
  miniSize: Record<Locale, string>;
  baselineSizeGb: Record<Locale, string>;
  miniCpuFactor: Record<Locale, string>;
  miniCpuSpeed: Record<Locale, string>;
  miniGpuSpeed: Record<Locale, string>;
  miniSelaouWer: Record<Locale, string>;
  miniSelaouCer: Record<Locale, string>;
  miniCv22Wer: Record<Locale, string>;
  miniCv22Cer: Record<Locale, string>;
  miniRadioFr: Record<Locale, string>;
  miniPublicGoldWer: Record<Locale, string>;
  miniDialectDelta: Record<Locale, string>;
  proSize: Record<Locale, string>;
  proCpuSpeed: Record<Locale, string>;
  proGpuSpeed: Record<Locale, string>;
  proSelaouWer: Record<Locale, string>;
  proSelaouCer: Record<Locale, string>;
  proPublicGoldWer: Record<Locale, string>;
  proPublicGoldCer: Record<Locale, string>;
  proPublicGoldCerBf16: Record<Locale, string>;
  proDialectDelta: Record<Locale, string>;
  proRadioFr: Record<Locale, string>;
  proCv22Wer: Record<Locale, string>;
  proCv22Cer: Record<Locale, string>;
  maxSizeInt8: Record<Locale, string>;
  maxSizeFp16Gb: Record<Locale, string>;
  maxGpuFp16Speed: Record<Locale, string>;
  maxGpuInt8Speed: Record<Locale, string>;
  maxSelaouWer: Record<Locale, string>;
  maxSelaouCer: Record<Locale, string>;
  maxSelaouWerFp16: Record<Locale, string>;
  maxPublicGoldWer: Record<Locale, string>;
  maxPublicGoldCer: Record<Locale, string>;
  maxDialectDelta: Record<Locale, string>;
  maxCv22Wer: Record<Locale, string>;
  maxCv22Cer: Record<Locale, string>;
  maxCv22Delta: Record<Locale, string>;
  maxRadioFr: Record<Locale, string>;
  maxParams: string;
  miniV4Size: Record<Locale, string>;
  miniV4Params: string;
  proV4Size: Record<Locale, string>;
  proV4Params: string;
}

export const CATALOG_METRICS: CatalogMetricsSummary = {
  sizeRatio,
  cpuRatio,
  miniSize: localized(formatSizeMb(miniV4.size_mb_int8, 'fr'), formatSizeMb(miniV4.size_mb_int8, 'en')),
  baselineSizeGb: localized(formatSizeGb(baseline.size_mb, 'fr'), formatSizeGb(baseline.size_mb, 'en')),
  miniCpuFactor: localized(formatSpeedFactor(miniCpuSpeed, 'fr'), formatSpeedFactor(miniCpuSpeed, 'en')),
  miniCpuSpeed: localized(formatSpeed(miniCpuSpeed, 'fr'), formatSpeed(miniCpuSpeed, 'en')),
  miniGpuSpeed: localized(formatSpeed(miniGpuSpeed, 'fr'), formatSpeed(miniGpuSpeed, 'en')),
  miniSelaouWer: localized(formatPercent(miniSelaouWer, 'fr'), formatPercent(miniSelaouWer, 'en')),
  miniSelaouCer: localized(formatPercent(miniSelaouCer, 'fr'), formatPercent(miniSelaouCer, 'en')),
  miniCv22Wer: localized(formatPercent(miniCv22Wer, 'fr'), formatPercent(miniCv22Wer, 'en')),
  miniCv22Cer: localized(formatPercent(miniCv22Cer, 'fr'), formatPercent(miniCv22Cer, 'en')),
  miniRadioFr: localized(
    formatRadioFrPercent(miniBench.french_radio_wer!, 'fr'),
    formatRadioFrPercent(miniBench.french_radio_wer!, 'en')
  ),
  miniPublicGoldWer: localized(
    formatPercent(miniPublicGoldWer, 'fr'),
    formatPercent(miniPublicGoldWer, 'en')
  ),
  miniDialectDelta: localized(
    formatDeltaPts(miniDialectDelta, 'fr'),
    formatDeltaPts(miniDialectDelta, 'en')
  ),
  proSize: localized(formatSizeMb(proV4.size_mb_int8, 'fr'), formatSizeMb(proV4.size_mb_int8, 'en')),
  proCpuSpeed: localized(formatSpeed(proCpuSpeed, 'fr'), formatSpeed(proCpuSpeed, 'en')),
  proGpuSpeed: localized(formatSpeed(proGpuSpeed, 'fr'), formatSpeed(proGpuSpeed, 'en')),
  proSelaouWer: localized(formatPercent(proSelaouWer, 'fr'), formatPercent(proSelaouWer, 'en')),
  proSelaouCer: localized(formatPercent(proSelaouCer, 'fr'), formatPercent(proSelaouCer, 'en')),
  proPublicGoldWer: localized(
    formatPercent(proPublicGoldWer, 'fr'),
    formatPercent(proPublicGoldWer, 'en')
  ),
  proPublicGoldCer: localized(
    formatPercent(proPublicGoldCer, 'fr'),
    formatPercent(proPublicGoldCer, 'en')
  ),
  proPublicGoldCerBf16: localized(
    formatPercent(proPublicGoldCerBf16, 'fr'),
    formatPercent(proPublicGoldCerBf16, 'en')
  ),
  proDialectDelta: localized(
    formatDeltaPts(proDialectDelta, 'fr', 2),
    formatDeltaPts(proDialectDelta, 'en', 2)
  ),
  proRadioFr: localized(
    formatRadioFrPercent(proBench.french_radio_wer!, 'fr'),
    formatRadioFrPercent(proBench.french_radio_wer!, 'en')
  ),
  proCv22Wer: localized(formatPercent(proCv22Wer, 'fr'), formatPercent(proCv22Wer, 'en')),
  proCv22Cer: localized(formatPercent(proCv22Cer, 'fr'), formatPercent(proCv22Cer, 'en')),
  maxSizeInt8: localized(
    formatSizeMb(Math.round(maxV4.size_mb_int8), 'fr'),
    formatSizeMb(Math.round(maxV4.size_mb_int8), 'en')
  ),
  maxSizeFp16Gb: localized(
    formatSizeGb(maxV4.size_mb_fp16 ?? 1622.9, 'fr', 2),
    formatSizeGb(maxV4.size_mb_fp16 ?? 1622.9, 'en', 2)
  ),
  maxGpuFp16Speed: localized(formatSpeed(maxGpuFp16Speed, 'fr'), formatSpeed(maxGpuFp16Speed, 'en')),
  maxGpuInt8Speed: localized(formatSpeed(maxGpuInt8Speed, 'fr'), formatSpeed(maxGpuInt8Speed, 'en')),
  maxSelaouWer: localized(
    formatPercent(maxSelaouWerInt8, 'fr'),
    formatPercent(maxSelaouWerInt8, 'en')
  ),
  maxSelaouCer: localized(
    formatPercent(maxSelaouCerInt8, 'fr'),
    formatPercent(maxSelaouCerInt8, 'en')
  ),
  maxSelaouWerFp16: localized(
    formatPercent(maxSelaouWerFp16, 'fr'),
    formatPercent(maxSelaouWerFp16, 'en')
  ),
  maxPublicGoldWer: localized(
    formatPercent(maxPublicGoldWer, 'fr'),
    formatPercent(maxPublicGoldWer, 'en')
  ),
  maxPublicGoldCer: localized(
    formatPercent(maxPublicGoldCer, 'fr'),
    formatPercent(maxPublicGoldCer, 'en')
  ),
  maxDialectDelta: localized(
    formatDeltaPts(maxDialectDelta, 'fr', 2),
    formatDeltaPts(maxDialectDelta, 'en', 2)
  ),
  maxCv22Wer: localized(formatPercent(maxCv22Wer, 'fr'), formatPercent(maxCv22Wer, 'en')),
  maxCv22Cer: localized(formatPercent(maxCv22Cer, 'fr'), formatPercent(maxCv22Cer, 'en')),
  maxCv22Delta: localized(
    formatDeltaPts(maxCv22Delta, 'fr', 2),
    formatDeltaPts(maxCv22Delta, 'en', 2)
  ),
  maxRadioFr: localized(
    formatRadioFrPercent(maxBench.french_radio_wer!, 'fr'),
    formatRadioFrPercent(maxBench.french_radio_wer!, 'en')
  ),
  maxParams: `${maxV4.params_m}M`,
  miniV4Size: localized(
    formatSizeMb(miniV4.size_mb_int8, 'fr'),
    formatSizeMb(miniV4.size_mb_int8, 'en')
  ),
  miniV4Params: `${miniV4.params_m}M`,
  proV4Size: localized(
    formatSizeMb(proV4.size_mb_int8, 'fr'),
    formatSizeMb(proV4.size_mb_int8, 'en')
  ),
  proV4Params: `${proV4.params_m}M`,
};

export interface LineupModelSpec {
  id: 'mini' | 'pro' | 'max';
  catalogId: string;
  name: string;
  params: string;
  status: CatalogModel['status'];
  featured: boolean;
  formats: readonly string[];
  huggingfaceUrl?: string;
  kpis: readonly {
    id: string;
    value: Record<Locale, string>;
  }[];
}

export const LINEUP_SPECS: Record<'mini' | 'pro' | 'max', LineupModelSpec> = {
  mini: {
    id: 'mini',
    catalogId: miniV4.id,
    name: miniV4.name,
    params: `${miniV4.params_m}M`,
    status: miniV4.status,
    featured: miniV4.recommended,
    formats: miniTier.formats,
    huggingfaceUrl: miniV4.huggingface_url,
    kpis: [
      { id: 'size', value: CATALOG_METRICS.miniSize },
      { id: 'cpu', value: CATALOG_METRICS.miniCpuSpeed },
      { id: 'gpu', value: CATALOG_METRICS.miniGpuSpeed },
    ],
  },
  pro: {
    id: 'pro',
    catalogId: proV4.id,
    name: proV4.name,
    params: `${proV4.params_m}M`,
    status: proV4.status,
    featured: false,
    formats: proTier.formats,
    huggingfaceUrl: proV4.huggingface_url,
    kpis: [
      { id: 'size', value: CATALOG_METRICS.proSize },
      { id: 'cpu', value: CATALOG_METRICS.proCpuSpeed },
      { id: 'gpu', value: CATALOG_METRICS.proGpuSpeed },
    ],
  },
  max: {
    id: 'max',
    catalogId: maxV4.id,
    name: maxV4.name,
    params: `${maxV4.params_m}M`,
    status: maxV4.status,
    featured: false,
    formats: maxTier.formats,
    huggingfaceUrl: maxV4.huggingface_url,
    kpis: [
      { id: 'int8', value: CATALOG_METRICS.maxSizeInt8 },
      { id: 'fp16', value: CATALOG_METRICS.maxSizeFp16Gb },
      { id: 'gpu', value: CATALOG_METRICS.maxGpuFp16Speed },
    ],
  },
};

export interface BenchmarkRow {
  id: 'mini-v4' | 'pro-v4' | 'max-v4' | 'whisper-baseline';
  name: string;
  isFeatured?: boolean;
  isBaseline?: boolean;
  huggingfaceRepo?: string;
  huggingfaceUrl?: string;
  params: string;
  size: Record<Locale, string>;
  cpu: Record<Locale, string>;
  cpuDetail: Record<Locale, string>;
  gpu: Record<Locale, string>;
  gpuDetail?: Record<Locale, string>;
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
  id: string;
  name: string;
  params: string;
  size: Record<Locale, string>;
  cpu: Record<Locale, string>;
  selaouGold: Record<Locale, string>;
  publicGold: Record<Locale, string>;
  cv22: Record<Locale, string>;
  radioFr: Record<Locale, string>;
  huggingfaceUrl?: string;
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
    id: 'mini-v4',
    name: miniV4.name,
    isFeatured: miniV4.recommended,
    huggingfaceRepo: miniV4.huggingface_repo,
    huggingfaceUrl: miniV4.huggingface_url,
    params: `${miniV4.params_m}M`,
    size: localized(
      `${formatSizeMb(miniV4.size_mb_int8, 'fr')} (INT8)`,
      `${formatSizeMb(miniV4.size_mb_int8, 'en')} (INT8)`
    ),
    cpu: CATALOG_METRICS.miniCpuSpeed,
    cpuDetail: localized('4 cœurs', '4 cores', '4 c’halon'),
    gpu: CATALOG_METRICS.miniGpuSpeed,
    selaouGold: CATALOG_METRICS.miniSelaouWer,
    selaouGoldNote: localized(
      `CER ${CATALOG_METRICS.miniSelaouCer.fr} · BF16 : ${formatPercent(miniBench.selaou_gold_wer_bf16!, 'fr')}`,
      `CER ${CATALOG_METRICS.miniSelaouCer.en} · BF16: ${formatPercent(miniBench.selaou_gold_wer_bf16!, 'en')}`,
      `CER ${CATALOG_METRICS.miniSelaouCer.br} · BF16 : ${formatPercent(miniBench.selaou_gold_wer_bf16!, 'br')}`
    ),
    publicGold: CATALOG_METRICS.miniPublicGoldWer,
    publicGoldNote: localized(
      `${formatDeltaPts(miniDialectDelta, 'fr')} vs Whisper · #1 global`,
      `${formatDeltaPts(miniDialectDelta, 'en')} vs Whisper · #1 overall`,
      `${formatDeltaPts(miniDialectDelta, 'br')} e-keñver Whisper · #1 hollek`
    ),
    cv22: localizedBy((locale) =>
      formatWerCer(miniBench.cv22_test_wer_int8!, miniBench.cv22_test_cer_int8, locale)
    ),
    cv22Note:
      miniBench.cv22_test_wer_bf16 !== undefined
        ? localized(
            `BF16 : ${formatWerCer(miniBench.cv22_test_wer_bf16, miniBench.cv22_test_cer_bf16, 'fr')}`,
            `BF16: ${formatWerCer(miniBench.cv22_test_wer_bf16, miniBench.cv22_test_cer_bf16, 'en')}`,
            `BF16 : ${formatWerCer(miniBench.cv22_test_wer_bf16, miniBench.cv22_test_cer_bf16, 'br')}`
          )
        : undefined,
    radioFr: CATALOG_METRICS.miniRadioFr,
    hallucinations: miniV4.repetition_loops === 0 ? 'zero' : 'none',
  },
  {
    id: 'pro-v4',
    name: proV4.name,
    huggingfaceRepo: proV4.huggingface_repo,
    huggingfaceUrl: proV4.huggingface_url,
    params: `${proV4.params_m}M`,
    size: localizedBy((locale) => `${formatSizeMb(proV4.size_mb_int8, locale)} (INT8)`),
    cpu: CATALOG_METRICS.proCpuSpeed,
    cpuDetail: localized('4 cœurs', '4 cores', '4 c’halon'),
    gpu: CATALOG_METRICS.proGpuSpeed,
    selaouGold: CATALOG_METRICS.proSelaouWer,
    selaouGoldNote: localized(
      `CER ${CATALOG_METRICS.proSelaouCer.fr} · BF16 : ${formatPercent(proSelaouWerBf16, 'fr')} · #1 non-Whisper`,
      `CER ${CATALOG_METRICS.proSelaouCer.en} · BF16: ${formatPercent(proSelaouWerBf16, 'en')} · #1 non-Whisper`,
      `CER ${CATALOG_METRICS.proSelaouCer.br} · BF16 : ${formatPercent(proSelaouWerBf16, 'br')} · #1 e-maez Whisper`
    ),
    publicGold: CATALOG_METRICS.proPublicGoldWer,
    publicGoldNote: localized(
      `${CATALOG_METRICS.proDialectDelta.fr} vs Whisper · BF16 CER ${CATALOG_METRICS.proPublicGoldCerBf16.fr} (meilleur)`,
      `${CATALOG_METRICS.proDialectDelta.en} vs Whisper · BF16 CER ${CATALOG_METRICS.proPublicGoldCerBf16.en} (best)`,
      `${CATALOG_METRICS.proDialectDelta.br} e-keñver Whisper · BF16 CER ${CATALOG_METRICS.proPublicGoldCerBf16.br} (gwellañ)`
    ),
    cv22: localizedBy((locale) => formatWerCer(proCv22Wer, proCv22Cer, locale)),
    cv22Note:
      proBench.cv22_test_wer_bf16 !== undefined
        ? localized(
            `BF16 : ${formatWerCer(proBench.cv22_test_wer_bf16, proBench.cv22_test_cer_bf16, 'fr')}`,
            `BF16: ${formatWerCer(proBench.cv22_test_wer_bf16, proBench.cv22_test_cer_bf16, 'en')}`,
            `BF16 : ${formatWerCer(proBench.cv22_test_wer_bf16, proBench.cv22_test_cer_bf16, 'br')}`
          )
        : undefined,
    radioFr: CATALOG_METRICS.proRadioFr,
    hallucinations: proV4.repetition_loops === 0 ? 'zero' : 'none',
  },
  {
    id: 'max-v4',
    name: maxV4.name,
    huggingfaceRepo: maxV4.huggingface_repo,
    huggingfaceUrl: maxV4.huggingface_url,
    params: `${maxV4.params_m}M`,
    size: localizedBy((locale) => `${CATALOG_METRICS.maxSizeInt8[locale]} (INT8)`),
    cpu: localized('—', '—'),
    cpuDetail: localized('Serveur GPU', 'Server GPU', 'Dafariad GPU'),
    gpu: CATALOG_METRICS.maxGpuFp16Speed,
    gpuDetail: localizedBy((locale) => `FP16 · ${CATALOG_METRICS.maxGpuInt8Speed[locale]} INT8`),
    selaouGold: CATALOG_METRICS.maxSelaouWer,
    selaouGoldNote: localized(
      `FP16 : ${CATALOG_METRICS.maxSelaouWerFp16.fr} · CER ${CATALOG_METRICS.maxSelaouCer.fr}`,
      `FP16: ${CATALOG_METRICS.maxSelaouWerFp16.en} · CER ${CATALOG_METRICS.maxSelaouCer.en}`,
      `FP16 : ${CATALOG_METRICS.maxSelaouWerFp16.br} · CER ${CATALOG_METRICS.maxSelaouCer.br}`
    ),
    publicGold: CATALOG_METRICS.maxPublicGoldWer,
    publicGoldNote: localized(
      `${CATALOG_METRICS.maxDialectDelta.fr} vs Whisper · CER ${CATALOG_METRICS.maxPublicGoldCer.fr}`,
      `${CATALOG_METRICS.maxDialectDelta.en} vs Whisper · CER ${CATALOG_METRICS.maxPublicGoldCer.en}`,
      `${CATALOG_METRICS.maxDialectDelta.br} e-keñver Whisper · CER ${CATALOG_METRICS.maxPublicGoldCer.br}`
    ),
    cv22: localizedBy((locale) => formatWerCer(maxCv22Wer, maxCv22Cer, locale)),
    cv22Note: localized(
      `${CATALOG_METRICS.maxCv22Delta.fr} vs Whisper`,
      `${CATALOG_METRICS.maxCv22Delta.en} vs Whisper`,
      `${CATALOG_METRICS.maxCv22Delta.br} e-keñver Whisper`
    ),
    radioFr: CATALOG_METRICS.maxRadioFr,
    hallucinations: maxV4.repetition_loops === 0 ? 'zero' : 'none',
  },
  {
    id: 'whisper-baseline',
    name: baseline.id,
    isBaseline: true,
    params: `${baseline.params_m}M`,
    size: localizedBy((locale) => `${formatSizeMb(baseline.size_mb, locale)} (FP16)`),
    cpu: localizedBy((locale) => formatSpeed(baseline.speed_cpu_x, locale)),
    cpuDetail: localized('8 cœurs', '8 cores', '8 kalon'),
    gpu: localized(
      formatSpeed(baseline.speed_gpu_x, 'fr'),
      formatSpeed(baseline.speed_gpu_x, 'en')
    ),
    selaouGold: localized(
      formatPercent(baseline.benchmarks.selaou_gold_wer, 'fr'),
      formatPercent(baseline.benchmarks.selaou_gold_wer, 'en')
    ),
    publicGold: localized(
      formatPercent(baseline.benchmarks.public_gold_wer, 'fr'),
      formatPercent(baseline.benchmarks.public_gold_wer, 'en')
    ),
    cv22: localized(
      formatWerCer(baseline.benchmarks.cv22_test_wer, baseline.benchmarks.cv22_test_cer, 'fr'),
      formatWerCer(baseline.benchmarks.cv22_test_wer, baseline.benchmarks.cv22_test_cer, 'en')
    ),
    radioFr: localized('—', '—'),
    hallucinations: 'none',
  },
] as const;

export const ARCHIVE_ROWS: readonly ArchiveRow[] = MODELS_CATALOG.models
  .filter((model) => model.status === 'legacy')
  .map((model) => {
    const bench = model.benchmarks ?? {};
    const selaouWer = bench.selaou_gold_wer_bf16 ?? bench.selaou_gold_wer_int8;
    const publicWer = bench.public_gold_wer_int8 ?? bench.public_gold_wer_bf16;
    const cv22Wer = bench.cv22_test_wer_int8 ?? bench.cv22_test_wer_bf16;
    const cv22Cer = bench.cv22_test_cer_int8 ?? bench.cv22_test_cer_bf16;
    const cpuSpeed = model.speed_cpu_sherpa_x;

    return {
      id: model.id,
      name: model.name,
      params: `${model.params_m}M`,
      size: localized(
        formatSizeMb(model.size_mb_int8, 'fr'),
        formatSizeMb(model.size_mb_int8, 'en')
      ),
      cpu:
        cpuSpeed !== undefined
          ? localized(formatSpeed(cpuSpeed, 'fr'), formatSpeed(cpuSpeed, 'en'))
          : localized('—', '—'),
      selaouGold:
        selaouWer !== undefined
          ? localized(formatPercent(selaouWer, 'fr'), formatPercent(selaouWer, 'en'))
          : localized('—', '—'),
      publicGold:
        publicWer !== undefined
          ? localized(formatPercent(publicWer, 'fr'), formatPercent(publicWer, 'en'))
          : localized('—', '—'),
      cv22:
        cv22Wer !== undefined
          ? localized(formatWerCer(cv22Wer, cv22Cer, 'fr'), formatWerCer(cv22Wer, cv22Cer, 'en'))
          : localized('—', '—'),
      radioFr:
        bench.french_radio_wer !== undefined
          ? localized(
              formatRadioFrPercent(bench.french_radio_wer, 'fr'),
              formatRadioFrPercent(bench.french_radio_wer, 'en')
            )
          : localized('—', '—'),
      huggingfaceUrl: model.huggingface_url,
    };
  });

const maxCpuSpeed = Math.max(miniCpuSpeed, proCpuSpeed, baseline.speed_cpu_x);

export const CPU_SPEED_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v4',
    label: miniV4.name,
    valueLabel: CATALOG_METRICS.miniCpuSpeed,
    subLabel: localized('4 cœurs', '4 cores', '4 c’halon'),
    percent: Number(((miniCpuSpeed / maxCpuSpeed) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'pro-v4',
    label: proV4.name,
    valueLabel: CATALOG_METRICS.proCpuSpeed,
    subLabel: localized('4 cœurs', '4 cores', '4 c’halon'),
    percent: Number(((proCpuSpeed / maxCpuSpeed) * 100).toFixed(1)),
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: baseline.id,
    valueLabel: localizedBy((locale) => formatSpeed(baseline.speed_cpu_x, locale)),
    subLabel: localized('8 cœurs', '8 cores', '8 kalon'),
    percent: Math.max(4, Number(((baseline.speed_cpu_x / maxCpuSpeed) * 100).toFixed(1))),
    tone: 'baseline',
  },
] as const;

export const MODEL_SIZE_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v4',
    label: miniV4.name,
    valueLabel: CATALOG_METRICS.miniSize,
    subLabel: localized('INT8', 'INT8'),
    percent: Number(((miniV4.size_mb_int8 / baseline.size_mb) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'pro-v4',
    label: proV4.name,
    valueLabel: CATALOG_METRICS.proSize,
    subLabel: localized('INT8', 'INT8'),
    percent: Number(((proV4.size_mb_int8 / baseline.size_mb) * 100).toFixed(1)),
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: baseline.id,
    valueLabel: localized(
      formatSizeMb(baseline.size_mb, 'fr'),
      formatSizeMb(baseline.size_mb, 'en')
    ),
    subLabel: localized('FP16', 'FP16'),
    percent: 100,
    tone: 'baseline',
  },
] as const;

const WER_CHART_SCALE_MAX = 60;

export const DIALECT_WER_CHART: readonly ChartBarEntry[] = [
  {
    id: 'mini-v4',
    label: miniV4.name,
    valueLabel: CATALOG_METRICS.miniPublicGoldWer,
    percent: Number(((miniPublicGoldWer / WER_CHART_SCALE_MAX) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'pro-v4',
    label: proV4.name,
    valueLabel: localized(
      formatPercent(proPublicGoldWer, 'fr'),
      formatPercent(proPublicGoldWer, 'en')
    ),
    subLabel: localized(
      `CER ${formatPercent(proPublicGoldCer, 'fr')}`,
      `CER ${formatPercent(proPublicGoldCer, 'en')}`
    ),
    percent: Number(((proPublicGoldWer / WER_CHART_SCALE_MAX) * 100).toFixed(1)),
    tone: 'secondary',
  },
  {
    id: 'whisper-baseline',
    label: baseline.id,
    valueLabel: localized(
      formatPercent(baseline.benchmarks.public_gold_wer, 'fr'),
      formatPercent(baseline.benchmarks.public_gold_wer, 'en')
    ),
    percent: Number(((baseline.benchmarks.public_gold_wer / WER_CHART_SCALE_MAX) * 100).toFixed(1)),
    tone: 'baseline',
  },
] as const;

export const ROADMAP_CATALOG_MODELS = {
  maxV4,
  miniV4,
  proV4,
} as const;
