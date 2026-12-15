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
    selaou_expert_wer?: number;
    selaou_gold_cer: number;
    public_gold_wer: number;
    public_gold_cer: number;
    gwenedeg_wer?: number;
    cv22_test_wer: number;
    cv22_test_cer: number;
    french_radio_wer?: number;
    hardnegs_raw_pct?: number;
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
  selaou_expert_wer_int8?: number;
  selaou_expert_cer_int8?: number;
  selaou_expert_wer_bf16?: number;
  selaou_expert_wer_fp16?: number;
  selaou_expert_wer_lm?: number;
  public_gold_wer_int8?: number;
  public_gold_cer_int8?: number;
  public_gold_wer_bf16?: number;
  public_gold_cer_bf16?: number;
  public_gold_wer_fp16?: number;
  public_gold_cer_fp16?: number;
  public_gold_wer_lm?: number;
  public_gold_wer_pre_calm?: number;
  cv22_test_wer_int8?: number;
  cv22_test_cer_int8?: number;
  cv22_test_wer_bf16?: number;
  cv22_test_cer_bf16?: number;
  cv22_test_wer_fp16?: number;
  cv22_test_cer_fp16?: number;
  cv22_test_wer_lm?: number;
  french_radio_wer?: number;
  french_radio_wer_fp16?: number;
  french_radio_wer_bf16?: number;
  french_radio_wer_lm?: number;
  gwenedeg_wer_fp16?: number;
  gwenedeg_cer_fp16?: number;
  gwenedeg_wer_fp16_default?: number;
  gwenedeg_wer_int8?: number;
  gwenedeg_cer_int8?: number;
  gwenedeg_wer_int8_default?: number;
  gwenedeg_wer_lm?: number;
  hardnegs_raw_pct?: number;
  hardnegs_vad_pct?: number;
}

export interface CatalogModel {
  id: string;
  name: string;
  tier: 'mini' | 'pro' | 'max';
  version: string;
  status: 'available' | 'legacy' | 'training' | 'planned';
  recommended: boolean;
  license?: string;
  params_m: number;
  tokenizer: string;
  training_data: string;
  size_mb_int8: number;
  size_mb_bf16?: number;
  size_mb_fp16?: number;
  size_mb_fp32?: number;
  speed_cpu_sherpa_min_x?: number;
  speed_cpu_sherpa_x?: number;
  speed_cpu_onnx_x?: number;
  speed_gpu_bf16_x?: number;
  speed_gpu_fp16_x?: number;
  speed_gpu_int8_min_x?: number;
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
  secs_wespeaker: number;
  secs_xvector?: number;
  dnsmos_ovrl: number;
  dnsmos_bak: number;
  stable_rhythm_pct?: number;
}

export interface CatalogTtsModel {
  id: 'komz-tts-max-v1' | 'komz-tts-mini-v0.2' | 'komz-tts-max-v0.1' | 'komz-tts-mini-v0.1';
  name: string;
  family: 'tts';
  tier: 'max' | 'mini';
  version: string;
  status: 'available' | 'legacy';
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
  demos_base_url?: string;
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
  id:
    | 'troer-max-v0.5'
    | 'troer-pro-v0.2'
    | 'troer-mini-v0.2'
    | 'troer-max-v0.4'
    | 'troer-pro-v0.1'
    | 'troer-max-v0.3';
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
    bouquet_chrf?: number;
    bouquet_bleu?: number;
    bouquet_br_fr_chrf?: number;
    bouquet_fr_br_chrf?: number;
    global_chrf: number;
    global_chrf_fast?: number;
    bleu?: number;
    grammar_pct: number;
    breton_chrf: number;
    br_fr_chrf?: number;
    fr_br_chrf?: number;
    tracks: TranslationModelTracks;
  };
  huggingface_repo: string;
  huggingface_url: string;
}

export interface BouquetLeaderboardRow {
  id: string;
  name: string;
  family: 'synapsr' | 'external';
  chrf: number;
  bleu?: number;
  br_fr_chrf: number | null;
  fr_br_chrf: number | null;
  huggingface_url?: string;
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
  bouquet_chrf?: number;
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
  stt_benchmark_protocol: string;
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
  bouquet_benchmark_suite: {
    name: string;
    items_total: number;
    domains: number;
    leakage_pct: number;
    leaderboard: readonly BouquetLeaderboardRow[];
  };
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
  huggingface_tts_collection: string;
  huggingface_troer_collection: string;
  huggingface_org: string;
  huggingface_namespace: string;
}

export const MODELS_CATALOG = rawModelsCatalog as unknown as ModelsCatalog;

export const HUGGINGFACE_COLLECTION_URL = MODELS_CATALOG.huggingface_collection;
export const HUGGINGFACE_TTS_COLLECTION_URL = MODELS_CATALOG.huggingface_tts_collection;
export const HUGGINGFACE_TROER_COLLECTION_URL = MODELS_CATALOG.huggingface_troer_collection;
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

function formatSpeedRange(minVal: number, maxVal: number, locale: Locale): string {
  const a = formatNumber(minVal, locale, Number.isInteger(minVal) ? 0 : 1);
  const b = formatNumber(maxVal, locale, Number.isInteger(maxVal) ? 0 : 1);
  return `${a}–${b}× RT`;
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

function formatDeltaPts(diff: number, locale: Locale, decimals = 2): string {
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
const miniV05 = requireModel('komz-mini-v0.5');
const proV05 = requireModel('komz-pro-v0.5');
const maxV1 = requireModel('komz-max-v1');

const miniCpuMin = miniV05.speed_cpu_sherpa_min_x ?? 96;
const miniCpuSpeed = miniV05.speed_cpu_sherpa_x ?? 144;
const proCpuMin = proV05.speed_cpu_sherpa_min_x ?? 31;
const proCpuSpeed = proV05.speed_cpu_sherpa_x ?? 46;
const proGpuSpeed = proV05.speed_gpu_bf16_x ?? 420;
const maxGpuMin = maxV1.speed_gpu_int8_min_x ?? 84;
const maxGpuSpeed = maxV1.speed_gpu_int8_x ?? 131;

const sizeRatio = Math.round(baseline.size_mb / miniV05.size_mb_int8);
const cpuRatio = Math.round(miniCpuSpeed / baseline.speed_cpu_x);
const proCpuRatio = Math.round(proCpuSpeed / baseline.speed_cpu_x);

const miniBench = miniV05.benchmarks!;
const proBench = proV05.benchmarks!;
const maxBench = maxV1.benchmarks!;

const miniSelaouWer = miniBench.selaou_gold_wer_int8!;
const miniSelaouExpertWer = miniBench.selaou_expert_wer_int8!;
const miniSelaouCer = miniBench.selaou_expert_cer_int8!;
const miniPublicGoldWer = miniBench.public_gold_wer_int8!;
const miniPublicGoldCer = miniBench.public_gold_cer_int8!;
const miniGwenedegWer = miniBench.gwenedeg_wer_int8!;
const miniCv22Wer = miniBench.cv22_test_wer_int8!;
const miniCv22Cer = miniBench.cv22_test_cer_int8!;
const miniHardNegs = miniBench.hardnegs_raw_pct!;

const proSelaouWer = proBench.selaou_gold_wer_int8!;
const proSelaouExpertWer = proBench.selaou_expert_wer_int8!;
const proSelaouExpertBf16 = proBench.selaou_expert_wer_bf16!;
const proSelaouCer = proBench.selaou_expert_cer_int8!;
const proPublicGoldWer = proBench.public_gold_wer_int8!;
const proPublicGoldCer = proBench.public_gold_cer_int8!;
const proGwenedegWer = proBench.gwenedeg_wer_int8!;
const proCv22Wer = proBench.cv22_test_wer_int8!;
const proCv22Cer = proBench.cv22_test_cer_int8!;
const proHardNegs = proBench.hardnegs_raw_pct!;

const maxSelaouWerInt8 = maxBench.selaou_gold_wer_int8!;
const maxSelaouExpertWerInt8 = maxBench.selaou_expert_wer_int8!;
const maxSelaouWerFp16 = maxBench.selaou_gold_wer_fp16!;
const maxPublicGoldWer = maxBench.public_gold_wer_int8!;
const maxPublicGoldWerFp16 = maxBench.public_gold_wer_fp16!;
const maxGwenedegWerFp16 = maxBench.gwenedeg_wer_fp16!;
const maxGwenedegWerInt8 = maxBench.gwenedeg_wer_int8!;
const maxCv22Wer = maxBench.cv22_test_wer_int8!;
const maxCv22Cer = maxBench.cv22_test_cer_int8!;
const maxHardNegsRaw = maxBench.hardnegs_raw_pct!;

const miniDialectDelta = miniPublicGoldWer - baseline.benchmarks.public_gold_wer;
const proDialectDelta = proPublicGoldWer - baseline.benchmarks.public_gold_wer;
const maxDialectDelta = maxPublicGoldWer - baseline.benchmarks.public_gold_wer;

export interface CatalogMetricsSummary {
  sizeRatio: number;
  cpuRatio: number;
  proCpuRatio: number;
  miniSize: Record<Locale, string>;
  baselineSizeGb: Record<Locale, string>;
  miniCpuFactor: Record<Locale, string>;
  miniCpuSpeed: Record<Locale, string>;
  miniHardNegs: Record<Locale, string>;
  miniSelaouWer: Record<Locale, string>;
  miniSelaouExpertWer: Record<Locale, string>;
  miniSelaouCer: Record<Locale, string>;
  miniGwenedegWer: Record<Locale, string>;
  miniCv22Wer: Record<Locale, string>;
  miniCv22Cer: Record<Locale, string>;
  miniRadioFr: Record<Locale, string>;
  miniPublicGoldWer: Record<Locale, string>;
  miniPublicGoldCer: Record<Locale, string>;
  miniDialectDelta: Record<Locale, string>;
  proSize: Record<Locale, string>;
  proSizeBf16Gb: Record<Locale, string>;
  proCpuSpeed: Record<Locale, string>;
  proGpuSpeed: Record<Locale, string>;
  proSelaouWer: Record<Locale, string>;
  proSelaouExpertWer: Record<Locale, string>;
  proSelaouCer: Record<Locale, string>;
  proGwenedegWer: Record<Locale, string>;
  proPublicGoldWer: Record<Locale, string>;
  proPublicGoldCer: Record<Locale, string>;
  proDialectDelta: Record<Locale, string>;
  proRadioFr: Record<Locale, string>;
  proCv22Wer: Record<Locale, string>;
  proCv22Cer: Record<Locale, string>;
  proHardNegs: Record<Locale, string>;
  maxSizeInt8: Record<Locale, string>;
  maxSizeFp16Gb: Record<Locale, string>;
  maxGpuSpeed: Record<Locale, string>;
  maxSelaouWer: Record<Locale, string>;
  maxSelaouExpertWer: Record<Locale, string>;
  maxSelaouWerFp16: Record<Locale, string>;
  maxPublicGoldWer: Record<Locale, string>;
  maxPublicGoldWerFp16: Record<Locale, string>;
  maxDialectDelta: Record<Locale, string>;
  maxGwenedegWer: Record<Locale, string>;
  maxGwenedegWerInt8: Record<Locale, string>;
  maxCv22Wer: Record<Locale, string>;
  maxCv22Cer: Record<Locale, string>;
  maxRadioFr: Record<Locale, string>;
  maxHardNegsRaw: Record<Locale, string>;
  maxParams: string;
  miniParams: string;
  proParams: string;
}

export const CATALOG_METRICS: CatalogMetricsSummary = {
  sizeRatio,
  cpuRatio,
  proCpuRatio,
  miniSize: localized(formatSizeMb(miniV05.size_mb_int8, 'fr'), formatSizeMb(miniV05.size_mb_int8, 'en')),
  baselineSizeGb: localized(formatSizeGb(baseline.size_mb, 'fr'), formatSizeGb(baseline.size_mb, 'en')),
  miniCpuFactor: localized(formatSpeedFactor(miniCpuSpeed, 'fr'), formatSpeedFactor(miniCpuSpeed, 'en')),
  miniCpuSpeed: localized(
    formatSpeedRange(miniCpuMin, miniCpuSpeed, 'fr'),
    formatSpeedRange(miniCpuMin, miniCpuSpeed, 'en')
  ),
  miniHardNegs: localized(formatPercent(miniHardNegs, 'fr', 1), formatPercent(miniHardNegs, 'en', 1)),
  miniSelaouWer: localized(formatPercent(miniSelaouWer, 'fr'), formatPercent(miniSelaouWer, 'en')),
  miniSelaouExpertWer: localized(
    formatPercent(miniSelaouExpertWer, 'fr'),
    formatPercent(miniSelaouExpertWer, 'en')
  ),
  miniSelaouCer: localized(formatPercent(miniSelaouCer, 'fr'), formatPercent(miniSelaouCer, 'en')),
  miniGwenedegWer: localized(
    formatPercent(miniGwenedegWer, 'fr'),
    formatPercent(miniGwenedegWer, 'en')
  ),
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
  miniPublicGoldCer: localized(
    formatPercent(miniPublicGoldCer, 'fr'),
    formatPercent(miniPublicGoldCer, 'en')
  ),
  miniDialectDelta: localized(
    formatDeltaPts(miniDialectDelta, 'fr'),
    formatDeltaPts(miniDialectDelta, 'en')
  ),
  proSize: localized(formatSizeMb(proV05.size_mb_int8, 'fr'), formatSizeMb(proV05.size_mb_int8, 'en')),
  proSizeBf16Gb: localized(
    formatSizeGb(proV05.size_mb_bf16 ?? 2400, 'fr', 1),
    formatSizeGb(proV05.size_mb_bf16 ?? 2400, 'en', 1)
  ),
  proCpuSpeed: localized(
    formatSpeedRange(proCpuMin, proCpuSpeed, 'fr'),
    formatSpeedRange(proCpuMin, proCpuSpeed, 'en')
  ),
  proGpuSpeed: localized(formatSpeed(proGpuSpeed, 'fr'), formatSpeed(proGpuSpeed, 'en')),
  proSelaouWer: localized(formatPercent(proSelaouWer, 'fr'), formatPercent(proSelaouWer, 'en')),
  proSelaouExpertWer: localized(
    formatPercent(proSelaouExpertWer, 'fr'),
    formatPercent(proSelaouExpertWer, 'en')
  ),
  proSelaouCer: localized(formatPercent(proSelaouCer, 'fr'), formatPercent(proSelaouCer, 'en')),
  proGwenedegWer: localized(formatPercent(proGwenedegWer, 'fr'), formatPercent(proGwenedegWer, 'en')),
  proPublicGoldWer: localized(
    formatPercent(proPublicGoldWer, 'fr'),
    formatPercent(proPublicGoldWer, 'en')
  ),
  proPublicGoldCer: localized(
    formatPercent(proPublicGoldCer, 'fr'),
    formatPercent(proPublicGoldCer, 'en')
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
  proHardNegs: localized(formatPercent(proHardNegs, 'fr', 1), formatPercent(proHardNegs, 'en', 1)),
  maxSizeInt8: localized(
    formatSizeMb(Math.round(maxV1.size_mb_int8), 'fr'),
    formatSizeMb(Math.round(maxV1.size_mb_int8), 'en')
  ),
  maxSizeFp16Gb: localized(
    formatSizeGb(maxV1.size_mb_fp16 ?? 1620, 'fr', 2),
    formatSizeGb(maxV1.size_mb_fp16 ?? 1620, 'en', 2)
  ),
  maxGpuSpeed: localized(
    formatSpeedRange(maxGpuMin, maxGpuSpeed, 'fr'),
    formatSpeedRange(maxGpuMin, maxGpuSpeed, 'en')
  ),
  maxSelaouWer: localized(
    formatPercent(maxSelaouWerInt8, 'fr'),
    formatPercent(maxSelaouWerInt8, 'en')
  ),
  maxSelaouExpertWer: localized(
    formatPercent(maxSelaouExpertWerInt8, 'fr'),
    formatPercent(maxSelaouExpertWerInt8, 'en')
  ),
  maxSelaouWerFp16: localized(
    formatPercent(maxSelaouWerFp16, 'fr'),
    formatPercent(maxSelaouWerFp16, 'en')
  ),
  maxPublicGoldWer: localized(
    formatPercent(maxPublicGoldWer, 'fr'),
    formatPercent(maxPublicGoldWer, 'en')
  ),
  maxPublicGoldWerFp16: localized(
    formatPercent(maxPublicGoldWerFp16, 'fr'),
    formatPercent(maxPublicGoldWerFp16, 'en')
  ),
  maxDialectDelta: localized(
    formatDeltaPts(maxDialectDelta, 'fr', 2),
    formatDeltaPts(maxDialectDelta, 'en', 2)
  ),
  maxGwenedegWer: localized(
    formatPercent(maxGwenedegWerFp16, 'fr'),
    formatPercent(maxGwenedegWerFp16, 'en')
  ),
  maxGwenedegWerInt8: localized(
    formatPercent(maxGwenedegWerInt8, 'fr'),
    formatPercent(maxGwenedegWerInt8, 'en')
  ),
  maxCv22Wer: localized(formatPercent(maxCv22Wer, 'fr'), formatPercent(maxCv22Wer, 'en')),
  maxCv22Cer: localized(formatPercent(maxCv22Cer, 'fr'), formatPercent(maxCv22Cer, 'en')),
  maxRadioFr: localized(
    formatRadioFrPercent(maxBench.french_radio_wer!, 'fr'),
    formatRadioFrPercent(maxBench.french_radio_wer!, 'en')
  ),
  maxHardNegsRaw: localized(
    formatPercent(maxHardNegsRaw, 'fr', 1),
    formatPercent(maxHardNegsRaw, 'en', 1)
  ),
  maxParams: `${maxV1.params_m}M`,
  miniParams: `${miniV05.params_m}M`,
  proParams: `${proV05.params_m}M`,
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
    catalogId: miniV05.id,
    name: miniV05.name,
    params: `${miniV05.params_m}M`,
    status: miniV05.status,
    featured: false,
    formats: {
      fr: ['Mobile & edge', '100 % local', 'CC-BY-4.0'],
      br: ['Hezoug & edge', '100 % lec’hel', 'CC-BY-4.0'],
      en: ['Mobile & edge', '100% local', 'CC-BY-4.0'],
    },
    huggingfaceUrl: miniV05.huggingface_url,
    kpis: [
      { id: 'size', value: CATALOG_METRICS.miniSize },
      { id: 'cpu', value: CATALOG_METRICS.miniCpuSpeed },
      { id: 'hardnegs', value: CATALOG_METRICS.miniHardNegs },
    ],
  },
  pro: {
    id: 'pro',
    catalogId: proV05.id,
    name: proV05.name,
    params: `${proV05.params_m}M`,
    status: proV05.status,
    featured: false,
    formats: {
      fr: ['Ordinateur & studio', 'BPE-2048 BR+FR', 'CC-BY-4.0'],
      br: ['Urzhiataer & studio', 'BPE-2048 BR+FR', 'CC-BY-4.0'],
      en: ['Desktop & studio', 'BPE-2048 BR+FR', 'CC-BY-4.0'],
    },
    huggingfaceUrl: proV05.huggingface_url,
    kpis: [
      { id: 'size', value: CATALOG_METRICS.proSize },
      { id: 'cpu', value: CATALOG_METRICS.proCpuSpeed },
      { id: 'gpu', value: CATALOG_METRICS.proGpuSpeed },
    ],
  },
  max: {
    id: 'max',
    catalogId: maxV1.id,
    name: maxV1.name,
    params: `${maxV1.params_m}M`,
    status: maxV1.status,
    featured: maxV1.recommended,
    formats: {
      fr: ['Premier v1', 'Calm-Whisper', '0 % fuite CV22', 'MIT'],
      br: ['v1 kentañ', 'Calm-Whisper', '0 % beradur CV22', 'MIT'],
      en: ['First v1', 'Calm-Whisper', '0% CV22 leak', 'MIT'],
    },
    huggingfaceUrl: maxV1.huggingface_url,
    kpis: [
      { id: 'int8', value: CATALOG_METRICS.maxSizeInt8 },
      { id: 'fp16', value: CATALOG_METRICS.maxSizeFp16Gb },
      { id: 'gpu', value: CATALOG_METRICS.maxGpuSpeed },
    ],
  },
};

export interface BenchmarkRow {
  id: 'max-v1' | 'pro-v0.5' | 'mini-v0.5' | 'whisper-baseline';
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
  hardNegs: Record<Locale, string>;
  hardNegsBadge?: boolean;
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
    id: 'max-v1',
    name: maxV1.name,
    isFeatured: true,
    huggingfaceRepo: maxV1.huggingface_repo,
    huggingfaceUrl: maxV1.huggingface_url,
    params: `${maxV1.params_m}M`,
    size: localizedBy((locale) => `${CATALOG_METRICS.maxSizeInt8[locale]} (INT8)`),
    cpu: localized('—', '—'),
    cpuDetail: localized('Serveur GPU', 'Server GPU', 'Dafariad GPU'),
    gpu: CATALOG_METRICS.maxGpuSpeed,
    gpuDetail: localized('RTX 5090 INT8', 'RTX 5090 INT8', 'RTX 5090 INT8'),
    selaouGold: CATALOG_METRICS.maxSelaouWer,
    selaouGoldNote: localized(
      `Expert ${CATALOG_METRICS.maxSelaouExpertWer.fr} · FP16 ${CATALOG_METRICS.maxSelaouWerFp16.fr} · 0 boucle`,
      `Expert ${CATALOG_METRICS.maxSelaouExpertWer.en} · FP16 ${CATALOG_METRICS.maxSelaouWerFp16.en} · 0 loops`,
      `Expert ${CATALOG_METRICS.maxSelaouExpertWer.br} · FP16 ${CATALOG_METRICS.maxSelaouWerFp16.br} · 0 boukl`
    ),
    publicGold: CATALOG_METRICS.maxPublicGoldWer,
    publicGoldNote: localized(
      `${CATALOG_METRICS.maxDialectDelta.fr} vs Whisper · Vannetais ${CATALOG_METRICS.maxGwenedegWer.fr}`,
      `${CATALOG_METRICS.maxDialectDelta.en} vs Whisper · Vannetais ${CATALOG_METRICS.maxGwenedegWer.en}`,
      `${CATALOG_METRICS.maxDialectDelta.br} e-keñver Whisper · Gwenedeg ${CATALOG_METRICS.maxGwenedegWer.br}`
    ),
    cv22: localizedBy((locale) => formatWerCer(maxCv22Wer, maxCv22Cer, locale)),
    cv22Note: localized('0 % fuite CV · 0 boucle', '0% CV leak · 0 loops', '0 % beradur CV · 0 boukl'),
    radioFr: CATALOG_METRICS.maxRadioFr,
    hardNegs: CATALOG_METRICS.maxHardNegsRaw,
    hardNegsBadge: true,
  },
  {
    id: 'pro-v0.5',
    name: proV05.name,
    huggingfaceRepo: proV05.huggingface_repo,
    huggingfaceUrl: proV05.huggingface_url,
    params: `${proV05.params_m}M`,
    size: localizedBy((locale) => `${formatSizeMb(proV05.size_mb_int8, locale)} (INT8)`),
    cpu: CATALOG_METRICS.proCpuSpeed,
    cpuDetail: localized('Sherpa INT8', 'Sherpa INT8', 'Sherpa INT8'),
    gpu: CATALOG_METRICS.proGpuSpeed,
    gpuDetail: localized('NeMo BF16 · 2,4 Go', 'NeMo BF16 · 2.4 GB', 'NeMo BF16 · 2,4 Go'),
    selaouGold: CATALOG_METRICS.proSelaouWer,
    selaouGoldNote: localized(
      `Expert ${CATALOG_METRICS.proSelaouExpertWer.fr} (BF16 ${formatPercent(proSelaouExpertBf16, 'fr')}) · #1 non-Whisper`,
      `Expert ${CATALOG_METRICS.proSelaouExpertWer.en} (BF16 ${formatPercent(proSelaouExpertBf16, 'en')}) · #1 non-Whisper`,
      `Expert ${CATALOG_METRICS.proSelaouExpertWer.br} (BF16 ${formatPercent(proSelaouExpertBf16, 'br')}) · #1 e-maez Whisper`
    ),
    publicGold: CATALOG_METRICS.proPublicGoldWer,
    publicGoldNote: localized(
      `${CATALOG_METRICS.proDialectDelta.fr} vs Whisper · Vannetais ${CATALOG_METRICS.proGwenedegWer.fr}`,
      `${CATALOG_METRICS.proDialectDelta.en} vs Whisper · Vannetais ${CATALOG_METRICS.proGwenedegWer.en}`,
      `${CATALOG_METRICS.proDialectDelta.br} e-keñver Whisper · Gwenedeg ${CATALOG_METRICS.proGwenedegWer.br}`
    ),
    cv22: localizedBy((locale) => formatWerCer(proCv22Wer, proCv22Cer, locale)),
    cv22Note: localized('0 % fuite · +LM 14,02 %', '0% leak · +LM 14.02%', '0 % beradur · +LM 14,02 %'),
    radioFr: CATALOG_METRICS.proRadioFr,
    hardNegs: CATALOG_METRICS.proHardNegs,
    hardNegsBadge: true,
  },
  {
    id: 'mini-v0.5',
    name: miniV05.name,
    isFeatured: false,
    huggingfaceRepo: miniV05.huggingface_repo,
    huggingfaceUrl: miniV05.huggingface_url,
    params: `${miniV05.params_m}M`,
    size: localized(
      `${formatSizeMb(miniV05.size_mb_int8, 'fr')} (INT8)`,
      `${formatSizeMb(miniV05.size_mb_int8, 'en')} (INT8)`
    ),
    cpu: CATALOG_METRICS.miniCpuSpeed,
    cpuDetail: localized('Sherpa INT8', 'Sherpa INT8', 'Sherpa INT8'),
    gpu: localized('—', '—'),
    selaouGold: CATALOG_METRICS.miniSelaouWer,
    selaouGoldNote: localized(
      `Expert ${CATALOG_METRICS.miniSelaouExpertWer.fr} · CER ${CATALOG_METRICS.miniSelaouCer.fr}`,
      `Expert ${CATALOG_METRICS.miniSelaouExpertWer.en} · CER ${CATALOG_METRICS.miniSelaouCer.en}`,
      `Expert ${CATALOG_METRICS.miniSelaouExpertWer.br} · CER ${CATALOG_METRICS.miniSelaouCer.br}`
    ),
    publicGold: CATALOG_METRICS.miniPublicGoldWer,
    publicGoldNote: localized(
      `${CATALOG_METRICS.miniDialectDelta.fr} vs Whisper · Vannetais ${CATALOG_METRICS.miniGwenedegWer.fr}`,
      `${CATALOG_METRICS.miniDialectDelta.en} vs Whisper · Vannetais ${CATALOG_METRICS.miniGwenedegWer.en}`,
      `${CATALOG_METRICS.miniDialectDelta.br} e-keñver Whisper · Gwenedeg ${CATALOG_METRICS.miniGwenedegWer.br}`
    ),
    cv22: localizedBy((locale) => formatWerCer(miniCv22Wer, miniCv22Cer, locale)),
    cv22Note: localized('0 % fuite · +LM 14,36 %', '0% leak · +LM 14.36%', '0 % beradur · +LM 14,36 %'),
    radioFr: CATALOG_METRICS.miniRadioFr,
    hardNegs: CATALOG_METRICS.miniHardNegs,
    hardNegsBadge: true,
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
    selaouGoldNote: localized(
      `Expert ${formatPercent(baseline.benchmarks.selaou_expert_wer!, 'fr')}`,
      `Expert ${formatPercent(baseline.benchmarks.selaou_expert_wer!, 'en')}`
    ),
    publicGold: localized(
      formatPercent(baseline.benchmarks.public_gold_wer, 'fr'),
      formatPercent(baseline.benchmarks.public_gold_wer, 'en')
    ),
    publicGoldNote: localized(
      `Vannetais ${formatPercent(baseline.benchmarks.gwenedeg_wer!, 'fr')}`,
      `Vannetais ${formatPercent(baseline.benchmarks.gwenedeg_wer!, 'en')}`,
      `Gwenedeg ${formatPercent(baseline.benchmarks.gwenedeg_wer!, 'br')}`
    ),
    cv22: localized(
      `${formatPercent(baseline.benchmarks.cv22_test_wer, 'fr')}*`,
      `${formatPercent(baseline.benchmarks.cv22_test_wer, 'en')}*`
    ),
    cv22Note: localized('Fuite Common Voice', 'Common Voice leak', 'Beradur Common Voice'),
    radioFr: localized(
      formatPercent(baseline.benchmarks.french_radio_wer!, 'fr'),
      formatPercent(baseline.benchmarks.french_radio_wer!, 'en')
    ),
    hardNegs: localized(
      formatPercent(baseline.benchmarks.hardnegs_raw_pct!, 'fr', 1),
      formatPercent(baseline.benchmarks.hardnegs_raw_pct!, 'en', 1)
    ),
    hardNegsBadge: false,
  },
] as const;

export const ARCHIVE_ROWS: readonly ArchiveRow[] = MODELS_CATALOG.models
  .filter((model) => model.status === 'legacy')
  .map((model) => {
    const bench = model.benchmarks ?? {};
    const selaouWer =
      bench.selaou_expert_wer_int8 ??
      bench.selaou_expert_wer_fp16 ??
      bench.selaou_gold_wer_bf16 ??
      bench.selaou_gold_wer_fp16 ??
      bench.selaou_gold_wer_int8;
    const publicWer = bench.public_gold_wer_int8 ?? bench.public_gold_wer_fp16 ?? bench.public_gold_wer_bf16;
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
    id: 'mini-v0.5',
    label: miniV05.name,
    valueLabel: CATALOG_METRICS.miniCpuSpeed,
    subLabel: localized('Sherpa INT8', 'Sherpa INT8', 'Sherpa INT8'),
    percent: Number(((miniCpuSpeed / maxCpuSpeed) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'pro-v0.5',
    label: proV05.name,
    valueLabel: CATALOG_METRICS.proCpuSpeed,
    subLabel: localized('Sherpa INT8', 'Sherpa INT8', 'Sherpa INT8'),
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
    id: 'mini-v0.5',
    label: miniV05.name,
    valueLabel: CATALOG_METRICS.miniSize,
    subLabel: localized('INT8', 'INT8'),
    percent: Number(((miniV05.size_mb_int8 / baseline.size_mb) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'max-v1',
    label: maxV1.name,
    valueLabel: CATALOG_METRICS.maxSizeInt8,
    subLabel: localized('INT8', 'INT8'),
    percent: Number(((maxV1.size_mb_int8 / baseline.size_mb) * 100).toFixed(1)),
    tone: 'secondary',
  },
  {
    id: 'pro-v0.5',
    label: proV05.name,
    valueLabel: CATALOG_METRICS.proSize,
    subLabel: localized('INT8', 'INT8'),
    percent: Number(((proV05.size_mb_int8 / baseline.size_mb) * 100).toFixed(1)),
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
    id: 'max-v1',
    label: maxV1.name,
    valueLabel: CATALOG_METRICS.maxPublicGoldWer,
    percent: Number(((maxPublicGoldWer / WER_CHART_SCALE_MAX) * 100).toFixed(1)),
    tone: 'primary',
  },
  {
    id: 'mini-v0.5',
    label: miniV05.name,
    valueLabel: CATALOG_METRICS.miniPublicGoldWer,
    percent: Number(((miniPublicGoldWer / WER_CHART_SCALE_MAX) * 100).toFixed(1)),
    tone: 'secondary',
  },
  {
    id: 'pro-v0.5',
    label: proV05.name,
    valueLabel: CATALOG_METRICS.proPublicGoldWer,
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
  maxV1,
  proV05,
  miniV05,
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
export const TTS_MINI_V02 = requireTtsModel('komz-tts-mini-v0.2');
export const TTS_MAX_V01 = requireTtsModel('komz-tts-max-v0.1');
export const TTS_MINI_V01 = requireTtsModel('komz-tts-mini-v0.1');

export const TROER_MAX_V05 = requireTranslationModel('troer-max-v0.5');
export const TROER_PRO_V02 = requireTranslationModel('troer-pro-v0.2');
export const TROER_MINI_V02 = requireTranslationModel('troer-mini-v0.2');
export const TROER_MAX_V04 = requireTranslationModel('troer-max-v0.4');
export const TROER_PRO_V01 = requireTranslationModel('troer-pro-v0.1');
export const TROER_MAX_V03 = requireTranslationModel('troer-max-v0.3');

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
      fr: ['24 kHz studio', '6 émotions DPO', 'Clonage 3–8 s', 'Apache-2.0'],
      br: ['24 kHz studio', '6 from DPO', 'Klonañ 3–8 s', 'Apache-2.0'],
      en: ['24 kHz studio', '6 DPO emotions', '3–8 s cloning', 'Apache-2.0'],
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
    catalogId: TTS_MINI_V02.id,
    name: TTS_MINI_V02.name,
    version: TTS_MINI_V02.version,
    featured: false,
    license: TTS_MINI_V02.license,
    huggingfaceRepo: TTS_MINI_V02.huggingface_repo,
    huggingfaceUrl: TTS_MINI_V02.huggingface_url,
    formats: {
      fr: ['24 kHz', '418 Mo', '4,41× RT CPU', 'CC-BY-4.0'],
      br: ['24 kHz', '418 Mo', '4,41× RT CPU', 'CC-BY-4.0'],
      en: ['24 kHz', '418 MB', '4.41× CPU RT', 'CC-BY-4.0'],
    },
    kpis: [
      {
        id: 'size',
        value: localizedBy((l) => formatSizeMb(TTS_MINI_V02.size_mb!, l)),
      },
      {
        id: 'cpu',
        value: localizedBy((l) => `${formatNumber(TTS_MINI_V02.speed_cpu_4c_x!, l, 2)}× RT`),
      },
      {
        id: 'composite',
        value: localizedBy((l) => `${formatNumber(TTS_MINI_V02.benchmarks.composite!, l, 1)} / 100`),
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
    mode: localized('ICL (clonage 3–8 s · 6 émotions)', 'ICL (3–8 s cloning · 6 emotions)', 'ICL (klonañ 3–8 s · 6 from)'),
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
    secs: localizedBy((l) => formatNumber(TTS_MAX_V1.benchmarks.secs_xvector!, l, 3)),
    dnsmos: localizedBy(
      (l) =>
        `${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_ovrl, l, 2)} / ${formatNumber(TTS_MAX_V1.benchmarks.dnsmos_bak, l, 2)}`
    ),
    speed: localized('Studio 24 kHz GPU', 'Studio 24 kHz GPU', 'Studio 24 kHz GPU'),
    huggingfaceUrl: TTS_MAX_V1.huggingface_url,
  },
  {
    id: 'komz-tts-mini-v0.2',
    name: 'Komz-TTS Mini v0.2',
    mode: localized('CPU / Edge · 418 Mo', 'CPU / Edge · 418 MB', 'CPU / Edge · 418 Mo'),
    composite: localizedBy((l) => `${formatNumber(TTS_MINI_V02.benchmarks.composite!, l, 1)} / 100`),
    werCer: localizedBy((l) =>
      formatWerCer(TTS_MINI_V02.benchmarks.wer!, TTS_MINI_V02.benchmarks.cer, l)
    ),
    secs: localizedBy((l) => formatNumber(TTS_MINI_V02.benchmarks.secs_wespeaker, l, 3)),
    dnsmos: localizedBy(
      (l) =>
        `${formatNumber(TTS_MINI_V02.benchmarks.dnsmos_ovrl, l, 2)} / ${formatNumber(TTS_MINI_V02.benchmarks.dnsmos_bak, l, 2)}`
    ),
    speed: localizedBy(
      (l) =>
        `${formatNumber(TTS_MINI_V02.speed_cpu_4c_x!, l, 2)}× CPU · ~${formatNumber(TTS_MINI_V02.speed_gpu_rtx5080_x!, l, 0)}× GPU`
    ),
    huggingfaceUrl: TTS_MINI_V02.huggingface_url,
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

export interface TtsArchiveRow {
  id: string;
  name: string;
  version: string;
  composite: Record<Locale, string>;
  note: Record<Locale, string>;
  huggingfaceUrl: string;
}

export const TTS_ARCHIVE_ROWS: readonly TtsArchiveRow[] = [
  {
    id: TTS_MAX_V01.id,
    name: TTS_MAX_V01.name,
    version: TTS_MAX_V01.version,
    composite: localizedBy((l) => `${formatNumber(TTS_MAX_V01.benchmarks.composite_icl!, l, 1)} / 100`),
    note: localized(
      'Pré-v1 sans émotions DPO',
      'Pre-v1 without DPO emotions',
      'Rak-v1 hep fromoù DPO'
    ),
    huggingfaceUrl: TTS_MAX_V01.huggingface_url,
  },
  {
    id: TTS_MINI_V01.id,
    name: TTS_MINI_V01.name,
    version: TTS_MINI_V01.version,
    composite: localizedBy((l) => `${formatNumber(TTS_MINI_V01.benchmarks.composite!, l, 1)} / 100`),
    note: localized(
      '2,15× RT CPU · remplacé par Mini v0.2 (4,41×)',
      '2.15× CPU RT · superseded by Mini v0.2 (4.41×)',
      '2,15× RT CPU · erlec’hiet gant Mini v0.2 (4,41×)'
    ),
    huggingfaceUrl: TTS_MINI_V01.huggingface_url,
  },
];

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
    catalogId: TROER_MAX_V05.id,
    name: TROER_MAX_V05.name,
    version: TROER_MAX_V05.version,
    featured: true,
    license: TROER_MAX_V05.license,
    huggingfaceRepo: TROER_MAX_V05.huggingface_repo,
    huggingfaceUrl: TROER_MAX_V05.huggingface_url,
    formats: {
      fr: ['12B · 1 176 Mo', 'QLoRA 48L + TEaR-v2', 'Breton & Gallo', 'Gemma'],
      br: ['12B · 1 176 Mo', 'QLoRA 48L + TEaR-v2', 'Brezhoneg & Gallo', 'Gemma'],
      en: ['12B · 1,176 MB', 'QLoRA 48L + TEaR-v2', 'Breton & Gallo', 'Gemma'],
    },
    kpis: [
      {
        id: 'bouquet',
        value: localizedBy((l) => formatNumber(TROER_MAX_V05.benchmarks.bouquet_chrf!, l, 2)),
      },
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_MAX_V05.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'grammar',
        value: localizedBy((l) => formatPercent(TROER_MAX_V05.benchmarks.grammar_pct, l, 2)),
      },
    ],
  },
  pro: {
    id: 'troer-pro',
    catalogId: TROER_PRO_V02.id,
    name: TROER_PRO_V02.name,
    version: TROER_PRO_V02.version,
    featured: false,
    license: TROER_PRO_V02.license,
    huggingfaceRepo: TROER_PRO_V02.huggingface_repo,
    huggingfaceUrl: TROER_PRO_V02.huggingface_url,
    formats: {
      fr: ['MADLAD-3B QLoRA', '400 Mo', '< 4 Go VRAM', 'Apache-2.0'],
      br: ['MADLAD-3B QLoRA', '400 Mo', '< 4 Go VRAM', 'Apache-2.0'],
      en: ['MADLAD-3B QLoRA', '400 MB', '< 4 GB VRAM', 'Apache-2.0'],
    },
    kpis: [
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_PRO_V02.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'bouquet',
        value: localizedBy((l) => formatNumber(TROER_PRO_V02.benchmarks.bouquet_chrf!, l, 2)),
      },
      {
        id: 'grammar',
        value: localizedBy((l) => formatPercent(TROER_PRO_V02.benchmarks.grammar_pct, l, 2)),
      },
    ],
  },
  mini: {
    id: 'troer-mini',
    catalogId: TROER_MINI_V02.id,
    name: TROER_MINI_V02.name,
    version: TROER_MINI_V02.version,
    featured: false,
    license: TROER_MINI_V02.license,
    huggingfaceRepo: TROER_MINI_V02.huggingface_repo,
    huggingfaceUrl: TROER_MINI_V02.huggingface_url,
    formats: {
      fr: ['M2M-100 484M', 'CPU / mobile', 'En ligne', 'MIT'],
      br: ['M2M-100 484M', 'CPU / hezoug', 'Enlinenn', 'MIT'],
      en: ['M2M-100 484M', 'CPU / mobile', 'Live online', 'MIT'],
    },
    kpis: [
      {
        id: 'global',
        value: localizedBy((l) => formatNumber(TROER_MINI_V02.benchmarks.global_chrf, l, 2)),
      },
      {
        id: 'bouquet',
        value: localizedBy((l) => formatNumber(TROER_MINI_V02.benchmarks.bouquet_chrf!, l, 2)),
      },
      {
        id: 'brFr',
        value: localizedBy((l) => formatNumber(TROER_MINI_V02.benchmarks.br_fr_chrf!, l, 1)),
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
  bouquetChrf: Record<Locale, string>;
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
    bouquetChrf:
      model.benchmarks.bouquet_chrf !== undefined
        ? localizedBy((l) => formatNumber(model.benchmarks.bouquet_chrf!, l, 2))
        : localized('—', '—'),
    brFrChrf:
      model.benchmarks.br_fr_chrf !== undefined
        ? localizedBy((l) => formatNumber(model.benchmarks.br_fr_chrf!, l, 1))
        : localized('—', '—'),
    frBrChrf:
      model.benchmarks.fr_br_chrf !== undefined
        ? localizedBy((l) => formatNumber(model.benchmarks.fr_br_chrf!, l, 1))
        : localized('—', '—'),
    galloChrf: localizedBy((l) => formatNumber(model.benchmarks.tracks.gallo, l, 1)),
    grammarPct: localizedBy((l) => formatPercent(model.benchmarks.grammar_pct, l, 2)),
    huggingfaceUrl: model.huggingface_url,
  }));
