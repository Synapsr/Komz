import { useState } from 'react';
import { formatChartNumber } from '../data/benchmarksComparison';
import { MODELS_CATALOG, TTS_MAX_V1, TTS_MINI_V02 } from '../data/modelsData';
import { t, type Locale, type TranslationKey } from '../i18n/translations';
import { ArrowUpRightIcon } from './Icons';

export interface TtsComparisonChartsProps {
  locale: Locale;
}

type TtsChartTab = 'composite' | 'speed';

interface TtsBarEntry {
  id: string;
  name: string;
  isOurs: boolean;
  value: number;
  widthPct: number;
  displayValue: string;
  badge?: string;
  detail: string;
  huggingfaceUrl?: string;
}

export function TtsComparisonCharts({ locale }: TtsComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<TtsChartTab>('composite');
  const [selectedId, setSelectedId] = useState<string>('komz-tts-max-v1-icl');

  const tabs: ReadonlyArray<{ id: TtsChartTab; labelKey: TranslationKey }> = [
    { id: 'composite', labelKey: 'models.tts.compare.tab.composite' },
    { id: 'speed', labelKey: 'models.tts.compare.tab.speed' },
  ];

  const baselineComposite = MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score;
  const maxIcl = TTS_MAX_V1.benchmarks.composite_icl!;
  const maxXvec = TTS_MAX_V1.benchmarks.composite_xvector!;
  const miniComp = TTS_MINI_V02.benchmarks.composite!;

  const formatDelta = (val: number) =>
    `+${formatChartNumber(val - baselineComposite, locale, 1)} pts`;

  // 100% proportional bars on the 0–100 composite quality scale
  const compositeEntries: readonly TtsBarEntry[] = [
    {
      id: 'komz-tts-max-v1-icl',
      name:
        locale === 'en'
          ? 'Komz-TTS Max v1 (3–8 s voice cloning)'
          : locale === 'br'
            ? 'Komz-TTS Max v1 (klonañ 3–8 s)'
            : 'Komz-TTS Max v1 (clonage 3–8 s)',
      isOurs: true,
      value: maxIcl,
      widthPct: maxIcl,
      displayValue: `${formatChartNumber(maxIcl, locale, 1)} / 100`,
      badge: formatDelta(maxIcl),
      detail:
        locale === 'en'
          ? 'Studio 24 kHz · 6 DPO emotions · 5 dialects · Apache-2.0'
          : locale === 'br'
            ? 'Studio 24 kHz · 6 fromm DPO · 5 rannyezh · Apache-2.0'
            : 'Studio 24 kHz · 6 émotions DPO · 5 dialectes · Apache-2.0',
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-max-v1-xvec',
      name:
        locale === 'en'
          ? 'Komz-TTS Max v1 (x-vector direct voice)'
          : locale === 'br'
            ? 'Komz-TTS Max v1 (mouezh eeun x-vector)'
            : 'Komz-TTS Max v1 (voix directe x-vector)',
      isOurs: true,
      value: maxXvec,
      widthPct: maxXvec,
      displayValue: `${formatChartNumber(maxXvec, locale, 1)} / 100`,
      badge: formatDelta(maxXvec),
      detail:
        locale === 'en'
          ? 'Studio 24 kHz · 9.66% WER / 3.16% CER · 100% Pace Sane'
          : locale === 'br'
            ? 'Studio 24 kHz · 9,66 % WER / 3,16 % CER · 100 % Pace Sane'
            : 'Studio 24 kHz · 9,66 % WER / 3,16 % CER · 100 % Pace Sane',
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
    },
    {
      id: 'komz-tts-mini-v0.2',
      name:
        locale === 'en'
          ? 'Komz-TTS Mini v0.2 (418 MB CPU)'
          : 'Komz-TTS Mini v0.2 (418 Mo CPU)',
      isOurs: true,
      value: miniComp,
      widthPct: miniComp,
      displayValue: `${formatChartNumber(miniComp, locale, 1)} / 100`,
      badge: formatDelta(miniComp),
      detail:
        locale === 'en'
          ? '418 MB · 4.41× real-time on 4 CPU cores · beats 24L teacher · CC-BY-4.0'
          : locale === 'br'
            ? '418 Mo · 4,41× amzer wirion CPU 4 c’halon · trec’h war teacher 24L · CC-BY-4.0'
            : '418 Mo · 4,41× temps réel 4 cœurs CPU · bat le teacher 24L · CC-BY-4.0',
      huggingfaceUrl: TTS_MINI_V02.huggingface_url,
    },
    {
      id: 'tts-baseline',
      name:
        locale === 'en'
          ? 'Base model without Breton training'
          : locale === 'br'
            ? 'Patrom diazez hep brezhoneg'
            : 'Modèle de base sans entraînement breton',
      isOurs: false,
      value: baselineComposite,
      widthPct: baselineComposite,
      displayValue: `${formatChartNumber(baselineComposite, locale, 1)} / 100`,
      detail: MODELS_CATALOG.tts_benchmark_suite.baseline.name,
    },
  ];

  // Transparent proportional real-time CPU speed comparison (exact ratio to 4.41x RT)
  const miniCpuRt = TTS_MINI_V02.speed_cpu_4c_x!;
  const speedEntries: readonly TtsBarEntry[] = [
    {
      id: 'komz-tts-mini-cpu',
      name:
        locale === 'en'
          ? 'Komz-TTS Mini v0.2 (4-core CPU, 418 MB)'
          : locale === 'br'
            ? 'Komz-TTS Mini v0.2 (CPU 4 c’halon, 418 Mo)'
            : 'Komz-TTS Mini v0.2 (CPU 4 cœurs, 418 Mo)',
      isOurs: true,
      value: miniCpuRt,
      widthPct: 100,
      displayValue: `${formatChartNumber(miniCpuRt, locale, 2)}× RT`,
      badge:
        locale === 'en'
          ? '4.41× faster than real-time (RTF 0.227)'
          : locale === 'br'
            ? '4,41× buanoc’h eget an amzer wirion (RTF 0,227)'
            : '4,41× plus rapide que le temps réel (RTF 0,227)',
      detail:
        locale === 'en'
          ? 'Generates 10 s of 24 kHz Breton audio in 2.3 s without GPU.'
          : locale === 'br'
            ? 'Krouiñ a ra 10 s a glevet 24 kHz e 2,3 s hep GPU.'
            : 'Génère 10 s de voix bretonne 24 kHz en 2,3 s sans carte graphique.',
      huggingfaceUrl: TTS_MINI_V02.huggingface_url,
    },
    {
      id: 'realtime-threshold',
      name: t(locale, 'models.tts.compare.realtimeThreshold'),
      isOurs: false,
      value: 1,
      widthPct: Number(((1 / miniCpuRt) * 100).toFixed(1)),
      displayValue: locale === 'en' ? '1.00× RT' : '1,00× RT',
      detail:
        locale === 'en'
          ? 'Minimum pace required to stream voice live without pauses.'
          : locale === 'br'
            ? 'Tizh bihanañ ret evit skignañ ar vouezh war-eeun hep paouez.'
            : 'Rythme minimal pour lire une voix en direct sans coupure.',
    },
  ];

  const activeEntries = activeTab === 'speed' ? speedEntries : compositeEntries;
  const selectedEntry =
    activeEntries.find((entry) => entry.id === selectedId) ?? activeEntries[0];

  return (
    <div
      data-tts-comparison-module=""
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[600px]">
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

      {/* 2 clean tabs */}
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
          <span className="inline-flex items-center rounded-full bg-[#fef0e2] px-3 py-1 text-[11.5px] font-semibold text-[#8a3c0c] dark:bg-[#382315] dark:text-[#fbd093]">
            {t(locale, `models.tts.compare.callout.${activeTab}`)}
          </span>
          <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'models.compare.higherBetter')}
          </span>
        </div>
      </div>

      {/* Proportional horizontal bars */}
      <div className="mt-5 space-y-2.5">
        {activeEntries.map((entry) => {
          const isSelected = entry.id === selectedEntry.id;
          const widthPct = Math.max(0, Math.min(100, entry.widthPct));

          return (
            <button
              key={entry.id}
              type="button"
              data-tts-bar={entry.id}
              data-bar-pct={widthPct.toFixed(1)}
              onMouseEnter={() => setSelectedId(entry.id)}
              onClick={() => setSelectedId(entry.id)}
              aria-pressed={isSelected}
              className={`block w-full cursor-pointer rounded-[18px] p-4 text-left transition-all ${
                isSelected
                  ? 'bg-[var(--surface-variant)] ring-1 ring-[#b44c12]/60 dark:ring-[#fb923c]/60'
                  : 'bg-[var(--surface-variant)]/50 hover:bg-[var(--surface-variant)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[14px] ${
                      entry.isOurs
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {entry.name}
                  </span>
                  {entry.badge && (
                    <span className="rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[#9a3e0d] ring-1 ring-[#9a3e0d]/25 dark:text-[#fdba74] dark:ring-[#fdba74]/30">
                      {entry.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[14px] font-semibold tabular-nums ${
                    entry.isOurs ? 'komz-stat-sunset' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {entry.displayValue}
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className={`komz-bar-expand h-full rounded-full ${
                    entry.isOurs ? 'komz-frame-sunset' : 'bg-[var(--text-secondary)]/35'
                  }`}
                  style={{ width: `${widthPct.toFixed(1)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">{entry.detail}</p>
            </button>
          );
        })}
      </div>

      {/* Verified GPU & Studio callouts on speed tab (no fake bars) */}
      {activeTab === 'speed' && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[18px] bg-[var(--surface-variant)] p-4">
            <p className="text-[11.5px] font-semibold text-[var(--text-secondary)] uppercase">
              Komz-TTS Mini v0.2 · GPU
            </p>
            <p className="komz-stat-sunset mt-1 text-[24px] leading-none font-semibold tabular-nums">
              ~{formatChartNumber(TTS_MINI_V02.speed_gpu_rtx5080_x!, locale, 0)}× RT
            </p>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              {locale === 'en'
                ? 'GPU throughput · 418 MB · 24 kHz Mimi codec.'
                : locale === 'br'
                  ? 'Tizh GPU · 418 Mo · kodek Mimi 24 kHz.'
                  : 'Débit GPU · 418 Mo · codec Mimi 24 kHz.'}
            </p>
          </div>
          <div className="rounded-[18px] bg-[var(--surface-variant)] p-4">
            <p className="text-[11.5px] font-semibold text-[var(--text-secondary)] uppercase">
              Komz-TTS Max v1 · Studio (v1.1.0)
            </p>
            <p className="komz-stat-sunset mt-1 text-[24px] leading-none font-semibold tabular-nums">
              6 {locale === 'en' ? 'emotions' : locale === 'br' ? 'fromm' : 'émotions'}
            </p>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              {locale === 'en'
                ? 'Codec-0 Prosody DPO · 3–8 s FR→BR cloning · 5 KLTG dialects · Apache-2.0.'
                : locale === 'br'
                  ? 'Codec-0 Prosody DPO · klonañ 3–8 s FR→BR · 5 rannyezh KLTG · Apache-2.0.'
                  : 'Codec-0 Prosody DPO · clonage 3–8 s FR→BR · 5 dialectes KLTG · Apache-2.0.'}
            </p>
          </div>
        </div>
      )}

      {/* Quick HF link */}
      {selectedEntry.huggingfaceUrl && (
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
