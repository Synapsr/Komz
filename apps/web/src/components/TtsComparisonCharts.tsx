import { useState } from 'react';
import { formatChartNumber, formatChartPercent } from '../data/benchmarksComparison';
import { MODELS_CATALOG, TTS_MAX_V1, TTS_MINI_V1 } from '../data/modelsData';
import { t, type Locale, type TranslationKey } from '../i18n/translations';
import { ArrowUpRightIcon } from './Icons';

export interface TtsComparisonChartsProps {
  locale: Locale;
}

type TtsChartTab = 'composite' | 'wer' | 'cloning';

interface TtsBarEntry {
  id: string;
  name: string;
  shortName: string;
  isOurs: boolean;
  value: number;
  displayValue: string;
  detail: string;
  huggingfaceUrl?: string;
}

export function TtsComparisonCharts({ locale }: TtsComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<TtsChartTab>('composite');
  const [selectedId, setSelectedId] = useState<string>('komz-tts-max-v1-icl');

  const tabs: ReadonlyArray<{ id: TtsChartTab; labelKey: TranslationKey }> = [
    { id: 'composite', labelKey: 'models.tts.compare.tab.composite' },
    { id: 'wer', labelKey: 'models.tts.compare.tab.wer' },
    { id: 'cloning', labelKey: 'models.tts.compare.tab.cloning' },
  ];

  const compositeEntries: readonly TtsBarEntry[] = [
    {
      id: 'komz-tts-max-v1-icl',
      name: 'Komz-TTS Max v1 (ICL 3–8 s)',
      shortName: 'Max v1 (ICL)',
      isOurs: true,
      value: TTS_MAX_V1.benchmarks.composite_icl!,
      displayValue: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_icl!, locale, 1)} / 100`,
      detail:
        locale === 'en'
          ? 'Studio 24 kHz · +17.1 pts vs baseline · Apache-2.0'
          : locale === 'br'
            ? 'Studio 24 kHz · +17,1 poent vs dave · Apache-2.0'
            : 'Studio 24 kHz · +17,1 pts vs base · Apache-2.0',
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-max-v1-xvec',
      name: 'Komz-TTS Max v1 (x-vector)',
      shortName: 'Max v1 (x-vec)',
      isOurs: true,
      value: TTS_MAX_V1.benchmarks.composite_xvector!,
      displayValue: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_xvector!, locale, 1)} / 100`,
      detail:
        locale === 'en'
          ? `Studio 24 kHz · ${formatChartPercent(TTS_MAX_V1.benchmarks.wer_xvector!, locale, 2)} WER / ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)} CER`
          : `Studio 24 kHz · ${formatChartPercent(TTS_MAX_V1.benchmarks.wer_xvector!, locale, 2)} WER / ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)} CER`,
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-mini-v1',
      name:
        locale === 'en'
          ? 'Komz-TTS Mini v1 (418 MB CPU)'
          : 'Komz-TTS Mini v1 (418 Mo CPU)',
      shortName: 'Mini v1 (CPU)',
      isOurs: true,
      value: TTS_MINI_V1.benchmarks.composite!,
      displayValue: `${formatChartNumber(TTS_MINI_V1.benchmarks.composite!, locale, 1)} / 100`,
      detail:
        locale === 'en'
          ? '418 MB · 2.15× RT CPU · 96× RT GPU · CC-BY-4.0'
          : '418 Mo · 2,15× RT CPU · 96× RT GPU · CC-BY-4.0',
      huggingfaceUrl: TTS_MINI_V1.huggingface_url,
    },
    {
      id: 'tts-baseline',
      name: MODELS_CATALOG.tts_benchmark_suite.baseline.name,
      shortName: 'Base sans SFT',
      isOurs: false,
      value: MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score,
      displayValue: `${formatChartNumber(MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score, locale, 1)} / 100`,
      detail:
        locale === 'en'
          ? 'Qwen3-TTS 1.7B Base without Breton fine-tuning'
          : locale === 'br'
            ? 'Qwen3-TTS 1.7B Base hep gourdonadur brezhoneg'
            : 'Qwen3-TTS 1.7B Base sans entraînement breton',
    },
  ];

  const werEntries: readonly TtsBarEntry[] = [
    {
      id: 'komz-tts-max-v1-xvec',
      name: 'Komz-TTS Max v1 (x-vector)',
      shortName: 'Max v1 (x-vec)',
      isOurs: true,
      value: TTS_MAX_V1.benchmarks.wer_xvector!,
      displayValue: `${formatChartPercent(TTS_MAX_V1.benchmarks.wer_xvector!, locale, 2)} WER`,
      detail:
        locale === 'en'
          ? `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)} · 5 KLTG dialects`
          : locale === 'br'
            ? `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)} · 5 rannyezh KLTG`
            : `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)} · 5 dialectes KLTG`,
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-max-v1-icl',
      name: 'Komz-TTS Max v1 (ICL 3–8 s)',
      shortName: 'Max v1 (ICL)',
      isOurs: true,
      value: TTS_MAX_V1.benchmarks.wer_icl!,
      displayValue: `${formatChartPercent(TTS_MAX_V1.benchmarks.wer_icl!, locale, 2)} WER`,
      detail:
        locale === 'en'
          ? `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_icl!, locale, 2)} · 3–8 s cloning`
          : locale === 'br'
            ? `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_icl!, locale, 2)} · Klonañ 3–8 s`
            : `CER ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_icl!, locale, 2)} · Clonage 3–8 s`,
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-mini-v1',
      name: 'Komz-TTS Mini v1 (CPU)',
      shortName: 'Mini v1 (CPU)',
      isOurs: true,
      value: TTS_MINI_V1.benchmarks.wer!,
      displayValue: `${formatChartPercent(TTS_MINI_V1.benchmarks.wer!, locale, 2)} WER`,
      detail: `CER ${formatChartPercent(TTS_MINI_V1.benchmarks.cer!, locale, 2)} · Standard news ${formatChartPercent(TTS_MINI_V1.benchmarks.wer_standard_news!, locale, 2)}`,
      huggingfaceUrl: TTS_MINI_V1.huggingface_url,
    },
  ];

  const cloningCards = [
    {
      id: 'secs-max',
      label: t(locale, 'models.tts.compare.cloning.secsMax'),
      value: formatChartNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, locale, 3),
      pct: Math.round(TTS_MAX_V1.benchmarks.secs_wespeaker * 100),
      sub: 'Komz-TTS Max v1 · WeSpeaker SECS (3 s FR → BR)',
    },
    {
      id: 'dnsmos-max',
      label: t(locale, 'models.tts.compare.cloning.dnsmosMax'),
      value: `${formatChartNumber(TTS_MAX_V1.benchmarks.dnsmos_ovrl, locale, 2)} / ${formatChartNumber(TTS_MAX_V1.benchmarks.dnsmos_bak, locale, 2)}`,
      pct: Math.round((TTS_MAX_V1.benchmarks.dnsmos_ovrl / 5) * 100),
      sub: 'Komz-TTS Max v1 · DNSMOS OVRL / BAK (24 kHz)',
    },
    {
      id: 'secs-mini',
      label: t(locale, 'models.tts.compare.cloning.secsMini'),
      value: formatChartNumber(TTS_MINI_V1.benchmarks.secs_wespeaker, locale, 3),
      pct: Math.round(TTS_MINI_V1.benchmarks.secs_wespeaker * 100),
      sub:
        locale === 'en'
          ? 'Komz-TTS Mini v1 · 418 MB · 98% stable rhythm'
          : locale === 'br'
            ? 'Komz-TTS Mini v1 · 418 Mo · 98 % lusk stabil'
            : 'Komz-TTS Mini v1 · 418 Mo · 98 % rythme stable',
    },
    {
      id: 'speed-mini',
      label: t(locale, 'models.tts.compare.cloning.speedMini'),
      value: `${formatChartNumber(TTS_MINI_V1.speed_cpu_4c_x!, locale, 2)}× CPU · ${formatChartNumber(TTS_MINI_V1.speed_gpu_rtx5080_x!, locale, 0)}× GPU`,
      pct: 92,
      sub:
        locale === 'en'
          ? 'Real-time without GPU on 4-core CPU (RTF 0.46)'
          : locale === 'br'
            ? 'Amzer wirion hep GPU war ur CPU 4 c’halon (RTF 0,46)'
            : 'Temps réel sans GPU sur CPU 4 cœurs (RTF 0,46)',
    },
  ];

  const activeEntries = activeTab === 'wer' ? werEntries : compositeEntries;
  const maxVal = activeTab === 'wer' ? 25 : 100;
  const selectedEntry =
    activeEntries.find((entry) => entry.id === selectedId) ?? activeEntries[0];

  const directionLabel =
    activeTab === 'wer'
      ? t(locale, 'models.compare.lowerBetter')
      : t(locale, 'models.compare.higherBetter');

  return (
    <div
      data-tts-comparison-module=""
      className="mt-6 rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <h3 className="text-[20px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[24px]">
            {t(locale, 'models.tts.compare.title')}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
            {t(locale, 'models.tts.compare.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="komz-frame-sunset h-3 w-3 rounded-[4px]" />
            <span className="font-semibold text-[var(--text-primary)]">Komz-TTS v1</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-3 rounded-[4px] bg-[var(--text-secondary)]/35" />
            <span>{t(locale, 'models.compare.legendExternal')}</span>
          </span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="mt-6 flex flex-col gap-3 border-b border-[var(--border)] pb-4">
        <div
          role="tablist"
          aria-label={t(locale, 'models.tts.compare.tablistLabel')}
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, tab.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-[#fef0e2] px-3 py-1 text-[11.5px] font-semibold text-[#9a4612] dark:bg-[#382315] dark:text-[#fbd093]">
            {t(locale, `models.tts.compare.callout.${activeTab}`)}
          </span>
          <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            {directionLabel}
          </span>
        </div>
      </div>

      {/* Chart body */}
      <div className="mt-6">
        {activeTab === 'cloning' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {cloningCards.map((card) => (
              <div
                key={card.id}
                className="rounded-[20px] bg-[var(--surface-variant)] p-4 sm:p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                    {card.label}
                  </span>
                  <span className="komz-stat-sunset text-[16px] font-semibold tabular-nums">
                    {card.value}
                  </span>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                  <div
                    className="komz-bar-expand komz-frame-sunset h-full rounded-full"
                    style={{ width: `${card.pct}%` }}
                  />
                </div>
                <p className="mt-2 text-[12px] text-[var(--text-secondary)]">{card.sub}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {activeEntries.map((entry) => {
              const isSelected = entry.id === selectedEntry.id;
              const widthPct = Math.max(8, Math.min(100, (entry.value / maxVal) * 100));

              return (
                <button
                  key={entry.id}
                  type="button"
                  data-tts-bar={entry.id}
                  onMouseEnter={() => setSelectedId(entry.id)}
                  onClick={() => setSelectedId(entry.id)}
                  aria-pressed={isSelected}
                  className={`block w-full cursor-pointer rounded-[18px] p-4 text-left transition-all ${
                    isSelected
                      ? 'bg-[var(--surface-variant)] ring-1 ring-[#e28336]/70'
                      : 'bg-[var(--surface-variant)]/55 hover:bg-[var(--surface-variant)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-[14px] ${
                        entry.isOurs
                          ? 'font-semibold text-[var(--text-primary)]'
                          : 'font-medium text-[var(--text-secondary)]'
                      }`}
                    >
                      {entry.name}
                    </span>
                    <span
                      className={`text-[14.5px] font-semibold tabular-nums ${
                        entry.isOurs ? 'komz-stat-sunset' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {entry.displayValue}
                    </span>
                  </div>
                  <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className={`komz-bar-expand h-full rounded-full ${
                        entry.isOurs ? 'komz-frame-sunset' : 'bg-[var(--text-secondary)]/35'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">{entry.detail}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected variant quick link */}
      {selectedEntry.huggingfaceUrl && activeTab !== 'cloning' && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[var(--surface-variant)] px-4 py-3 text-[13px]">
          <span className="font-medium text-[var(--text-secondary)]">
            <strong className="font-semibold text-[var(--text-primary)]">{selectedEntry.name}</strong>{' '}
            — {selectedEntry.detail}
          </span>
          <a
            href={selectedEntry.huggingfaceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <span>{t(locale, 'models.compare.openHfRepo')}</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>
      )}
    </div>
  );
}
