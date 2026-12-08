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
  french_radio_wer_fp16?: number;
  gwenedeg_wer_fp16?: number;
  gwenedeg_cer_fp16?: number;
  gwenedeg_wer_int8?: number;
  gwenedeg_cer_int8?: number;
  selaou_expert_clean_wer_fp16?: number;
  selaou_expert_clean_cer_fp16?: number;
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
  benchmark_notes?: string;
  huggingface_repo?: string;
  huggingface_url?: string;
  target?: string;
  feature_dim?: number;
  recommended_for?: readonly string[];
}

export interface TtsModelBenchmarks {
  composite_icl?: number;
  composite_xvector?: number;
  baseline_composite?: number;
  composite?: number;
  wer_xvector?: number;
  cer_xvector?: number;
  wer_icl?: number;
  cer_icl?: number;
  wer?: number;
  cer?: number;
  wer_standard_news?: number;
  wer_kltg?: number;
  secs_wespeaker: number;
  dnsmos_ovrl: number;
  dnsmos_bak: number;
  stable_rhythm_pct?: number;
}

export interface CatalogTtsModel {
  id: 'komz-tts-max-v1' | 'komz-tts-mini-v1';
  name: string;
  family: 'tts';
  tier: 'max' | 'mini';
  version: string;
  status: 'available';
  recommended: boolean;
  params_label: string;
  size_mb?: number;
  architecture: string;
  sample_rate_hz: number;
  license: string;
  speed_cpu_4c_x?: number;
  rtf_cpu_4c?: number;
  speed_gpu_rtx5080_x?: number;
  features: readonly string[];
  formats: readonly string[];
  benchmarks: TtsModelBenchmarks;
  huggingface_repo: string;
  huggingface_url: string;
}

export interface TranslationModelTracks {
  peurunvan: number;
  mutations_syntax?: number;
  oral_radio_klt?: number;
  gwenedeg?: number;
  gallo: number;
  terminology_toponyms?: number;
}

export interface CatalogTranslationModel {
  id: 'troer-max-v4' | 'troer-pro-v1' | 'troer-mini-v2' | 'troer-max-v3';
  name: string;
  family: 'translation';
  tier: 'max' | 'pro' | 'mini';
  version: string;
  status: 'available' | 'legacy';
  recommended: boolean;
  params_label: string;
  adapter_size_mb?: number;
  size_mb?: number;
  latency_cpu_s?: number;
  architecture: string;
  license: string;
  formats: readonly string[];
  benchmarks: {
    global_chrf: number;
    global_chrf_fast?: number;
    bleu?: number;
    grammar_pct: number;
    breton_chrf: number;
    br_fr_chrf: number;
    fr_br_chrf: number;
    tracks: TranslationModelTracks;
  };
  huggingface_repo: string;
  huggingface_url: string;
}

export interface TranslationLeaderboardRow {
  id: string;
  name: string;
  family: 'synapsr' | 'external';
  global_chrf: number;
  breton_chrf: number;
  br_fr_chrf: number | null;
  fr_br_chrf: number | null;
  gallo_chrf: number | null;
  bleu?: number;
  grammar_pct?: number;
  unsupported?: boolean;
  huggingface_url?: string;
}

export interface ModelsCatalog {
  brand: string;
  site: string;
  language: string;
  updated_at: string;
  tiers: readonly CatalogTier[];
  reference_baseline: CatalogBaseline;
  models: readonly CatalogModel[];
  tts_benchmark_suite: {
    name: string;
    sentences: number;
    speaker: string;
    baseline: {
      name: string;
      composite_score: number;
    };
  };
  tts_models: readonly CatalogTtsModel[];
  translation_benchmark_suite: {
    name: string;
    items_total: number;
    items_breton: number;
    items_gallo: number;
    tracks: number;
    leakage_pct: number;
    leaderboard: readonly TranslationLeaderboardRow[];
  };
  translation_models: readonly CatalogTranslationModel[];
  huggingface_collection: string;
  huggingface_org: string;
  huggingface_namespace: string;
}

export const MODELS_CATALOG = rawModelsCatalog as unknown as ModelsCatalog;

export const HUGGINGFACE_COLLECTION_URL = MODELS_CATALOG.huggingface_collection;
export const HUGGINGFACE_ORG_URL = MODELS_CATALOG.huggingface_org;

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

const baseline = MODELS_CATALOG.reference_baseline;
const miniV4 = requireModel('komz-mini-v4');
const proV4 = requireModel('komz-pro-v4');
const maxV5 = requireModel('komz-max-v5');

const miniCpuSpeed = miniV4.speed_cpu_sherpa_x ?? 0;
const miniGpuSpeed = miniV4.speed_gpu_bf16_x ?? 0;
const proCpuSpeed = proV4.speed_cpu_sherpa_x ?? 0;
const proGpuSpeed = proV4.speed_gpu_bf16_x ?? 0;
const maxGpuFp16Speed = maxV5.speed_gpu_fp16_x ?? 0;
const maxGpuInt8Speed = maxV5.speed_gpu_int8_x ?? 0;

const sizeRatio = Math.round(baseline.size_mb / miniV4.size_mb_int8);
const cpuRatio = Math.round(miniCpuSpeed / baseline.speed_cpu_x);

const miniBench = miniV4.benchmarks!;
const proBench = proV4.benchmarks!;
const maxBench = maxV5.benchmarks!;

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
// Komz Max v5's card states no CER on the 600-clip Public Gold / 1,000-clip CV22 parity subsets.
const maxPublicGoldCer = maxBench.public_gold_cer_int8;
const maxCv22Wer = maxBench.cv22_test_wer_int8!;
const maxCv22Cer = maxBench.cv22_test_cer_int8;
const maxGwenedegWer = maxBench.gwenedeg_wer_int8!;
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
  maxDialectDelta: Record<Locale, string>;
  maxGwenedegWer: Record<Locale, string>;
  maxCv22Wer: Record<Locale, string>;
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
    formatSizeMb(Math.round(maxV5.size_mb_int8), 'fr'),
    formatSizeMb(Math.round(maxV5.size_mb_int8), 'en')
  ),
  maxSizeFp16Gb: localized(
    formatSizeGb(maxV5.size_mb_fp16 ?? 1622.9, 'fr', 2),
    formatSizeGb(maxV5.size_mb_fp16 ?? 1622.9, 'en', 2)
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
  maxDialectDelta: localized(
    formatDeltaPts(maxDialectDelta, 'fr', 2),
    formatDeltaPts(maxDialectDelta, 'en', 2)
  ),
  maxGwenedegWer: localized(
    formatPercent(maxGwenedegWer, 'fr'),
    formatPercent(maxGwenedegWer, 'en')
  ),
  maxCv22Wer: localized(formatPercent(maxCv22Wer, 'fr'), formatPercent(maxCv22Wer, 'en')),
  maxCv22Delta: localized(
    formatDeltaPts(maxCv22Delta, 'fr', 2),
    formatDeltaPts(maxCv22Delta, 'en', 2)
  ),
  maxRadioFr: localized(
    formatRadioFrPercent(maxBench.french_radio_wer!, 'fr'),
    formatRadioFrPercent(maxBench.french_radio_wer!, 'en')
  ),
  maxParams: `${maxV5.params_m}M`,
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
  formats: Record<Locale, readonly string[]>;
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
    formats: {
      fr: ['Mobile & ordinateur', '100 % local', 'Apache-2.0'],
      br: ['Hezoug & urzhiataer', '100 % lec’hel', 'Apache-2.0'],
      en: ['Mobile & desktop', '100% local', 'Apache-2.0'],
    },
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
    formats: {
      fr: ['Ordinateur & studio', '100 % local', 'Apache-2.0'],
      br: ['Urzhiataer & studio', '100 % lec’hel', 'Apache-2.0'],
      en: ['Desktop & studio', '100% local', 'Apache-2.0'],
    },
    huggingfaceUrl: proV4.huggingface_url,
    kpis: [
      { id: 'size', value: CATALOG_METRICS.proSize },
      { id: 'cpu', value: CATALOG_METRICS.proCpuSpeed },
      { id: 'gpu', value: CATALOG_METRICS.proGpuSpeed },
    ],
  },
  max: {
    id: 'max',
    catalogId: maxV5.id,
    name: maxV5.name,
    params: `${maxV5.params_m}M`,
    status: maxV5.status,
    featured: false,
    formats: {
      fr: ['Serveur GPU', 'faster-whisper', 'MIT'],
      br: ['Dafariad GPU', 'faster-whisper', 'MIT'],
      en: ['GPU server', 'faster-whisper', 'MIT'],
    },
    huggingfaceUrl: maxV5.huggingface_url,
    kpis: [
      { id: 'int8', value: CATALOG_METRICS.maxSizeInt8 },
      { id: 'fp16', value: CATALOG_METRICS.maxSizeFp16Gb },
      { id: 'gpu', value: CATALOG_METRICS.maxGpuFp16Speed },
    ],
  },
};

export interface BenchmarkRow {
  id: 'mini-v4' | 'pro-v4' | 'max-v5' | 'whisper-baseline';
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
      `${formatDeltaPts(miniDialectDelta, 'fr')} vs Whisper`,
      `${formatDeltaPts(miniDialectDelta, 'en')} vs Whisper`,
      `${formatDeltaPts(miniDialectDelta, 'br')} e-keñver Whisper`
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
    id: 'max-v5',
    name: maxV5.name,
    isFeatured: maxV5.recommended,
    huggingfaceRepo: maxV5.huggingface_repo,
    huggingfaceUrl: maxV5.huggingface_url,
    params: `${maxV5.params_m}M`,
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
    publicGoldNote: localizedBy((locale) => {
      const vsWhisper = locale === 'br' ? 'e-keñver Whisper' : 'vs Whisper';
      const rank = { fr: '#1 global', en: '#1 overall', br: '#1 hollek' }[locale];
      const cer = maxPublicGoldCer !== undefined ? ` · CER ${formatPercent(maxPublicGoldCer, locale)}` : '';
      return `${CATALOG_METRICS.maxDialectDelta[locale]} ${vsWhisper} · ${rank}${cer}`;
    }),
    cv22: localizedBy((locale) => formatWerCer(maxCv22Wer, maxCv22Cer, locale)),
    cv22Note: localized(
      `${CATALOG_METRICS.maxCv22Delta.fr} vs Whisper`,
      `${CATALOG_METRICS.maxCv22Delta.en} vs Whisper`,
      `${CATALOG_METRICS.maxCv22Delta.br} e-keñver Whisper`
    ),
    radioFr: CATALOG_METRICS.maxRadioFr,
    hallucinations: maxV5.repetition_loops === 0 ? 'zero' : 'none',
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
  maxV5,
  miniV4,
  proV4,
} as const;

function requireTtsModel(id: CatalogTtsModel['id']): CatalogTtsModel {
  const found = MODELS_CATALOG.tts_models.find((m) => m.id === id);
  if (!found) {
    throw new Error(`Missing TTS model "${id}" in models-catalog.json`);
  }
  return found;
}

function requireTranslationModel(id: CatalogTranslationModel['id']): CatalogTranslationModel {
  const found = MODELS_CATALOG.translation_models.find((m) => m.id === id);
  if (!found) {
    throw new Error(`Missing translation model "${id}" in models-catalog.json`);
  }
  return found;
}

export const TTS_MAX_V1 = requireTtsModel('komz-tts-max-v1');
export const TTS_MINI_V1 = requireTtsModel('komz-tts-mini-v1');
export const TROER_MAX_V4 = requireTranslationModel('troer-max-v4');
export const TROER_PRO_V1 = requireTranslationModel('troer-pro-v1');
export const TROER_MINI_V2 = requireTranslationModel('troer-mini-v2');
export const TROER_MAX_V3 = requireTranslationModel('troer-max-v3');

export interface SuiteKpiSpec {
  id: string;
  value: Record<Locale, string>;
}

export interface TtsCardSpec {
  id: 'tts-max' | 'tts-mini';
  catalogId: CatalogTtsModel['id'];
  name: string;
  version: string;
  featured: boolean;
  license: string;
  huggingfaceRepo: string;
  huggingfaceUrl: string;
  formats: Record<Locale, readonly string[]>;
  kpis: readonly SuiteKpiSpec[];
}

export const TTS_LINEUP_SPECS: Record<'max' | 'mini', TtsCardSpec> = {
  max: {
    id: 'tts-max',
    catalogId: TTS_MAX_V1.id,
    name: TTS_MAX_V1.name,
    version: TTS_MAX_V1.version,
    featured: true,
    license: TTS_MAX_V1.license,
    huggingfaceRepo: TTS_MAX_V1.huggingface_repo,
    huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    formats: {
      fr: ['24 kHz studio', 'Clonage 3 s', '5 dialectes', 'Apache-2.0'],
      br: ['24 kHz studio', 'Klonañ 3 s', '5 rannyezh', 'Apache-2.0'],
      en: ['24 kHz studio', '3 s cloning', '5 dialects', 'Apache-2.0'],
    },
    kpis: [
      {
        id: 'composite',
        value: localizedBy((l) => `${formatNumber(TTS_MAX_V1.benchmarks.composite_icl!, l, 1)} / 100`),
      },
      {
        id: 'wer',
        value: localizedBy((l) => formatPercent(TTS_MAX_V1.benchmarks.wer_xvector!, l, 2)),
      },
      {
        id: 'secs',
        value: localizedBy((l) => formatNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, l, 3)),
      },
    ],
  },
  mini: {
    id: 'tts-mini',
    catalogId: TTS_MINI_V1.id,
    name: TTS_MINI_V1.name,
    version: TTS_MINI_V1.version,
    featured: false,
    license: TTS_MINI_V1.license,
    huggingfaceRepo: TTS_MINI_V1.huggingface_repo,
    huggingfaceUrl: TTS_MINI_V1.huggingface_url,
    formats: {
      fr: ['24 kHz', '418 Mo', 'Temps réel CPU', 'CC-BY-4.0'],
      br: ['24 kHz', '418 Mo', 'Amzer wirion CPU', 'CC-BY-4.0'],
      en: ['24 kHz', '418 MB', 'Real-time CPU', 'CC-BY-4.0'],
    },
    kpis: [
      {
        id: 'size',
        value: localizedBy((l) => formatSizeMb(TTS_MINI_V1.size_mb!, l)),
      },
      {
        id: 'cpu',
        value: localizedBy((l) => `${formatNumber(TTS_MINI_V1.speed_cpu_4c_x!, l, 2)}× RT`),
      },
      {
        id: 'gpu',
        value: localizedBy((l) => `${formatNumber(TTS_MINI_V1.speed_gpu_rtx5080_x!, l, 0)}× RT`),
      },
    ],
  },
};

export interface TtsBenchmarkRow {
  id: string;
  name: string;
  mode: Record<Locale, string>;
  composite: Record<Locale, string>;
  werCer: Record<Locale, string>;
  secs: Record<Locale, string>;
  dnsmos: Record<Locale, string>;
  speed: Record<Locale, string>;
  isFeatured?: boolean;
  isBaseline?: boolean;
  huggingfaceUrl?: string;
}

export const TTS_BENCHMARK_ROWS: readonly TtsBenchmarkRow[] = [
  {
    id: 'komz-tts-max-v1-icl',
    name: 'Komz-TTS Max v1',
    mode: localized('ICL (clonage 3–8 s)', 'ICL (3–8 s cloning)', 'ICL (klonañ 3–8 s)'),
    composite: localizedBy((l) => `${formatNumber(TTS_MAX_V1.benchmarks.composite_icl!, l, 1)} / 100`),
    werCer: localizedBy((l) =>
      formatWerCer(TTS_MAX_V1.benchmarks.wer_icl!, TTS_MAX_V1.benchmarks.cer_icl, l)
    ),
    secs: localizedBy((l) => formatNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, l, 3)),
    dnsmos: localizedBy(
      (l) =>
        `${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_ovrl, l, 2)} / ${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_bak, l, 2)}`
    ),
    speed: localized('Studio 24 kHz GPU', 'Studio 24 kHz GPU', 'Studio 24 kHz GPU'),
    isFeatured: true,
    huggingfaceUrl: TTS_MAX_V1.huggingface_url,
  },
  {
    id: 'komz-tts-max-v1-xvec',
    name: 'Komz-TTS Max v1',
    mode: localized('x-vector', 'x-vector', 'x-vector'),
    composite: localizedBy(
      (l) => `${formatNumber(TTS_MAX_V1.benchmarks.composite_xvector!, l, 1)} / 100`
    ),
    werCer: localizedBy((l) =>
      formatWerCer(TTS_MAX_V1.benchmarks.wer_xvector!, TTS_MAX_V1.benchmarks.cer_xvector, l)
    ),
    secs: localizedBy((l) => formatNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, l, 3)),
    dnsmos: localizedBy(
      (l) =>
        `${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_ovrl, l, 2)} / ${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_bak, l, 2)}`
    ),
    speed: localized('Studio 24 kHz GPU', 'Studio 24 kHz GPU', 'Studio 24 kHz GPU'),
    huggingfaceUrl: TTS_MAX_V1.huggingface_url,
  },
  {
    id: 'komz-tts-mini-v1',
    name: 'Komz-TTS Mini v1',
    mode: localized('CPU / Mobile · 418 Mo', 'CPU / Mobile · 418 MB', 'CPU / Hezoug · 418 Mo'),
    composite: localizedBy((l) => `${formatNumber(TTS_MINI_V1.benchmarks.composite!, l, 1)} / 100`),
    werCer: localizedBy((l) =>
      formatWerCer(TTS_MINI_V1.benchmarks.wer!, TTS_MINI_V1.benchmarks.cer, l)
    ),
    secs: localizedBy((l) => formatNumber(TTS_MINI_V1.benchmarks.secs_wespeaker, l, 3)),
    dnsmos: localizedBy(
      (l) =>
        `${formatNumber(TTS_MINI_V1.benchmarks.dnsmos_ovrl, l, 2)} / ${formatNumber(TTS_MINI_V1.benchmarks.dnsmos_bak, l, 2)}`
    ),
    speed: localizedBy(
      (l) =>
        `${formatNumber(TTS_MINI_V1.speed_cpu_4c_x!, l, 2)}× CPU · ${formatNumber(TTS_MINI_V1.speed_gpu_rtx5080_x!, l, 0)}× GPU`
    ),
    huggingfaceUrl: TTS_MINI_V1.huggingface_url,
  },
  {
    id: 'tts-baseline',
    name: MODELS_CATALOG.tts_benchmark_suite.baseline.name,
    mode: localized('Référence sans SFT', 'Zero-shot baseline', 'Dave hep SFT'),
    composite: localizedBy(
      (l) => `${formatNumber(MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score, l, 1)} / 100`
    ),
    werCer: localized('—', '—'),
    secs: localized('—', '—'),
    dnsmos: localized('—', '—'),
    speed: localized('GPU', 'GPU'),
    isBaseline: true,
  },
] as const;

export interface TroerCardSpec {
  id: 'troer-max' | 'troer-pro' | 'troer-mini';
  catalogId: CatalogTranslationModel['id'];
  name: string;
  version: string;
  featured: boolean;
  license: string;
  huggingfaceRepo: string;
  huggingfaceUrl: string;
  formats: Record<Locale, readonly string[]>;
  kpis: readonly SuiteKpiSpec[];
}

export const TROER_LINEUP_SPECS: Record<'max' | 'pro' | 'mini', TroerCardSpec> = {
  max: {
    id: 'troer-max',
    catalogId: TROER_MAX_V4.id,
    name: TROER_MAX_V4.name,
    version: TROER_MAX_V4.version,
    featured: true,
    license: TROER_MAX_V4.license,
    huggingfaceRepo: TROER_MAX_V4.huggingface_repo,
    huggingfaceUrl: TROER_MAX_V4.huggingface_url,
    formats: {
      fr: ['12B · 588 Mo', '100 % local', 'Breton & Gallo', 'Gemma'],
      br: ['12B · 588 Mo', '100 % lec’hel', 'Brezhoneg & Gallo', 'Gemma'],
      en: ['12B · 588 MB', '100% local', 'Breton & Gallo', 'Gemma'],
    },
    kpis: [
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_MAX_V4.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'breton',
        value: localizedBy((l) => formatNumber(TROER_MAX_V4.benchmarks.breton_chrf, l, 2)),
      },
      {
        id: 'grammar',
        value: localizedBy((l) => formatPercent(TROER_MAX_V4.benchmarks.grammar_pct, l, 2)),
      },
    ],
  },
  pro: {
    id: 'troer-pro',
    catalogId: TROER_PRO_V1.id,
    name: TROER_PRO_V1.name,
    version: TROER_PRO_V1.version,
    featured: false,
    license: TROER_PRO_V1.license,
    huggingfaceRepo: TROER_PRO_V1.huggingface_repo,
    huggingfaceUrl: TROER_PRO_V1.huggingface_url,
    formats: {
      fr: ['3B T5', '400 Mo', '< 4 Go VRAM', 'Apache-2.0'],
      br: ['3B T5', '400 Mo', '< 4 Go VRAM', 'Apache-2.0'],
      en: ['3B T5', '400 MB', '< 4 GB VRAM', 'Apache-2.0'],
    },
    kpis: [
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_PRO_V1.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'mutations',
        value: localizedBy((l) =>
          formatNumber(TROER_PRO_V1.benchmarks.tracks.mutations_syntax!, l, 2)
        ),
      },
      {
        id: 'grammar',
        value: localizedBy((l) => formatPercent(TROER_PRO_V1.benchmarks.grammar_pct, l, 2)),
      },
    ],
  },
  mini: {
    id: 'troer-mini',
    catalogId: TROER_MINI_V2.id,
    name: TROER_MINI_V2.name,
    version: TROER_MINI_V2.version,
    featured: false,
    license: TROER_MINI_V2.license,
    huggingfaceRepo: TROER_MINI_V2.huggingface_repo,
    huggingfaceUrl: TROER_MINI_V2.huggingface_url,
    formats: {
      fr: ['975 Mo', '0,04 s GPU / CPU RT', 'API en ligne', 'MIT'],
      br: ['975 Mo', '0,04 s GPU / CPU RT', 'API enlinenn', 'MIT'],
      en: ['975 MB', '0.04 s GPU / CPU RT', 'Live on API', 'MIT'],
    },
    kpis: [
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_MINI_V2.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'brFr',
        value: localizedBy((l) => formatNumber(TROER_MINI_V2.benchmarks.br_fr_chrf, l, 1)),
      },
      {
        id: 'latency',
        value: localizedBy((l) => `${formatNumber(TROER_MINI_V2.latency_cpu_s!, l, 2)} s`),
      },
    ],
  },
};

export interface TroerArchiveRow {
  id: string;
  name: string;
  params: string;
  license: string;
  globalChrf: Record<Locale, string>;
  bretonChrf: Record<Locale, string>;
  brFrChrf: Record<Locale, string>;
  frBrChrf: Record<Locale, string>;
  galloChrf: Record<Locale, string>;
  grammarPct: Record<Locale, string>;
  huggingfaceUrl: string;
}

export const TROER_ARCHIVE_ROWS: readonly TroerArchiveRow[] = MODELS_CATALOG.translation_models
  .filter((model) => model.status === 'legacy')
  .map((model) => ({
    id: model.id,
    name: model.name,
    params: model.params_label,
    license: model.license,
    globalChrf: localizedBy((l) => formatNumber(model.benchmarks.global_chrf, l, 2)),
    bretonChrf: localizedBy((l) => formatNumber(model.benchmarks.breton_chrf, l, 2)),
    brFrChrf: localizedBy((l) => formatNumber(model.benchmarks.br_fr_chrf, l, 1)),
    frBrChrf: localizedBy((l) => formatNumber(model.benchmarks.fr_br_chrf, l, 1)),
    galloChrf: localizedBy((l) => formatNumber(model.benchmarks.tracks.gallo, l, 1)),
    grammarPct: localizedBy((l) => formatPercent(model.benchmarks.grammar_pct, l, 1)),
    huggingfaceUrl: model.huggingface_url,
  }));
