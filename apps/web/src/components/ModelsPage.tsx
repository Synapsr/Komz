import {
  ARCHIVE_ROWS,
  BENCHMARK_ROWS,
  CPU_SPEED_CHART,
  DIALECT_WER_CHART,
  MODEL_SIZE_CHART,
  type ChartBarEntry,
} from '../data/modelsData';
import { LINKS, t, type Locale, type TranslationKey } from '../i18n/translations';
import type { AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CpuIcon,
  GitHubIcon,
  GlobeIcon,
  RadioWaveIcon,
  ServerIcon,
  ShieldOfflineIcon,
  StarIcon,
} from './Icons';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

export interface ModelsPageProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

interface BenchmarkBarCardProps {
  locale: Locale;
  title: string;
  hint: string;
  highlight: string;
  entries: readonly ChartBarEntry[];
}

function BenchmarkBarCard({
  locale,
  title,
  hint,
  highlight,
  entries,
}: BenchmarkBarCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-[24px] bg-[var(--surface-variant)] p-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] leading-[1.3] font-semibold tracking-[-0.016em] text-[var(--text-primary)]">
              {title}
            </h3>
            <p className="mt-0.5 text-[12px] font-medium text-[var(--text-secondary)]">{hint}</p>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
            {highlight}
          </span>
        </div>

        <div className="mt-6 space-y-4">
          {entries.map((entry) => {
            const barClass =
              entry.tone === 'primary'
                ? 'bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]'
                : entry.tone === 'secondary'
                  ? 'bg-[var(--signature)]/45'
                  : 'bg-[var(--text-secondary)]/35';

            return (
              <div key={entry.id}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span
                    className={`truncate ${
                      entry.tone === 'primary'
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {entry.label}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <span
                      className={
                        entry.tone === 'primary'
                          ? 'font-semibold text-[var(--signature)]'
                          : 'font-semibold text-[var(--text-primary)]'
                      }
                    >
                      {entry.valueLabel[locale]}
                    </span>
                    {entry.subLabel && (
                      <span className="ml-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {entry.subLabel[locale]}
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                  <div
                    className={`h-full rounded-full transition-all ${barClass}`}
                    style={{ width: `${entry.percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

export function ModelsPage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: ModelsPageProps) {
  const heroStats: Array<{ valueKey: TranslationKey; detailKey: TranslationKey }> = [
    { valueKey: 'models.hero.stat1.value', detailKey: 'models.hero.stat1.detail' },
    { valueKey: 'models.hero.stat2.value', detailKey: 'models.hero.stat2.detail' },
    { valueKey: 'models.hero.stat3.value', detailKey: 'models.hero.stat3.detail' },
  ];

  const lineupCards = [
    {
      id: 'mini' as const,
      featured: true,
      icon: CpuIcon,
      statusKind: 'stable' as const,
      nameKey: 'models.mini.name' as TranslationKey,
      badgeKey: 'models.mini.badge' as TranslationKey,
      statusKey: 'models.mini.status' as TranslationKey,
      metaKey: 'models.mini.meta' as TranslationKey,
      summaryKey: 'models.mini.summary' as TranslationKey,
      kpis: [
        { valueKey: 'models.mini.kpi1.value' as TranslationKey, labelKey: 'models.mini.kpi1.label' as TranslationKey },
        { valueKey: 'models.mini.kpi2.value' as TranslationKey, labelKey: 'models.mini.kpi2.label' as TranslationKey },
        { valueKey: 'models.mini.kpi3.value' as TranslationKey, labelKey: 'models.mini.kpi3.label' as TranslationKey },
      ],
      points: [
        'models.mini.p1',
        'models.mini.p2',
        'models.mini.p3',
        'models.mini.p4',
      ] as TranslationKey[],
      formats: ['sherpa-onnx', 'onnx-asr', 'NeMo'],
    },
    {
      id: 'pro' as const,
      featured: false,
      icon: GlobeIcon,
      statusKind: 'stable' as const,
      nameKey: 'models.pro.name' as TranslationKey,
      badgeKey: 'models.pro.badge' as TranslationKey,
      statusKey: 'models.pro.status' as TranslationKey,
      metaKey: 'models.pro.meta' as TranslationKey,
      summaryKey: 'models.pro.summary' as TranslationKey,
      kpis: [
        { valueKey: 'models.pro.kpi1.value' as TranslationKey, labelKey: 'models.pro.kpi1.label' as TranslationKey },
        { valueKey: 'models.pro.kpi2.value' as TranslationKey, labelKey: 'models.pro.kpi2.label' as TranslationKey },
        { valueKey: 'models.pro.kpi3.value' as TranslationKey, labelKey: 'models.pro.kpi3.label' as TranslationKey },
      ],
      points: [
        'models.pro.p1',
        'models.pro.p2',
        'models.pro.p3',
        'models.pro.p4',
      ] as TranslationKey[],
      formats: ['sherpa-onnx', 'onnx-asr', 'NeMo'],
    },
    {
      id: 'max' as const,
      featured: false,
      icon: ServerIcon,
      statusKind: 'training' as const,
      nameKey: 'models.max.name' as TranslationKey,
      badgeKey: 'models.max.badge' as TranslationKey,
      statusKey: 'models.max.status' as TranslationKey,
      metaKey: 'models.max.meta' as TranslationKey,
      summaryKey: 'models.max.summary' as TranslationKey,
      kpis: [
        { valueKey: 'models.max.kpi1.value' as TranslationKey, labelKey: 'models.max.kpi1.label' as TranslationKey },
        { valueKey: 'models.max.kpi2.value' as TranslationKey, labelKey: 'models.max.kpi2.label' as TranslationKey },
        { valueKey: 'models.max.kpi3.value' as TranslationKey, labelKey: 'models.max.kpi3.label' as TranslationKey },
      ],
      points: [
        'models.max.p1',
        'models.max.p2',
        'models.max.p3',
        'models.max.p4',
      ] as TranslationKey[],
      formats: ['faster-whisper', 'CTranslate2'],
    },
  ];

  const dialects: TranslationKey[] = [
    'models.corpus.dialect.leon',
    'models.corpus.dialect.cornouaille',
    'models.corpus.dialect.tregor',
    'models.corpus.dialect.vannetais',
    'models.corpus.dialect.centre',
    'models.corpus.dialect.nantais',
  ];

  const corpusVersions: Array<{
    id: string;
    labelKey: TranslationKey;
    tagKey: TranslationKey;
    detailKey: TranslationKey;
    active?: boolean;
    next?: boolean;
  }> = [
    {
      id: 'v1',
      labelKey: 'models.corpus.v1.label',
      tagKey: 'models.corpus.v1.tag',
      detailKey: 'models.corpus.v1.detail',
    },
    {
      id: 'v3',
      labelKey: 'models.corpus.v3.label',
      tagKey: 'models.corpus.v3.tag',
      detailKey: 'models.corpus.v3.detail',
      active: true,
    },
    {
      id: 'v4',
      labelKey: 'models.corpus.v4.label',
      tagKey: 'models.corpus.v4.tag',
      detailKey: 'models.corpus.v4.detail',
      next: true,
    },
  ];

  const roadmapSteps = [
    {
      number: '01',
      active: true,
      titleKey: 'models.roadmap.step1.title' as TranslationKey,
      statusKey: 'models.roadmap.step1.status' as TranslationKey,
      specKey: 'models.roadmap.step1.spec' as TranslationKey,
      bodyKey: 'models.roadmap.step1.body' as TranslationKey,
    },
    {
      number: '02',
      active: false,
      titleKey: 'models.roadmap.step2.title' as TranslationKey,
      statusKey: 'models.roadmap.step2.status' as TranslationKey,
      specKey: 'models.roadmap.step2.spec' as TranslationKey,
      bodyKey: 'models.roadmap.step2.body' as TranslationKey,
    },
    {
      number: '03',
      active: false,
      titleKey: 'models.roadmap.step3.title' as TranslationKey,
      statusKey: 'models.roadmap.step3.status' as TranslationKey,
      specKey: 'models.roadmap.step3.spec' as TranslationKey,
      bodyKey: 'models.roadmap.step3.body' as TranslationKey,
    },
  ];

  return (
    <>
      {/* Hero panel */}
      <section className="px-3 pt-3 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6">
        <div className="relative mx-auto max-w-[1280px]">
          <SkySurface
            theme={theme}
            maxFps={15}
            initialTime={3.2}
            className="rounded-[28px] shadow-[var(--shadow-lg)] sm:rounded-[35px]"
          >
            <SiteHeader
              locale={locale}
              setLocale={setLocale}
              theme={theme}
              toggleTheme={toggleTheme}
              route={route}
              onNavigate={onNavigate}
            />

            <div className="mx-auto max-w-[860px] px-5 pt-12 pb-12 text-center sm:px-8 sm:pt-18 sm:pb-16">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/15 px-3.5 py-1 text-[11px] font-semibold tracking-[0.09em] text-white/90 uppercase backdrop-blur-md sm:text-[12px]">
                {t(locale, 'models.hero.eyebrow')}
              </p>

              <h1 className="mx-auto mt-5 max-w-[760px] text-[36px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[54px] md:text-[62px]">
                {t(locale, 'models.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'models.hero.titleHighlight')}</SkyWord>
                {t(locale, 'models.hero.titleAfter')}
              </h1>

              <p className="mx-auto mt-5 max-w-[640px] text-[16px] leading-[1.58] text-white/90 sm:mt-6 sm:text-[19px]">
                {t(locale, 'models.hero.subtitle')}
              </p>

              {/* 3 headline proof points in a clean frosted-glass bar */}
              <div className="mx-auto mt-9 grid max-w-[820px] grid-cols-1 divide-y divide-white/15 rounded-[22px] border border-white/20 bg-black/18 backdrop-blur-md sm:mt-11 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {heroStats.map((stat) => (
                  <div key={stat.valueKey} className="px-5 py-4 sm:px-6 sm:py-5">
                    <p className="text-[22px] leading-[1.15] font-semibold tracking-[-0.028em] text-white tabular-nums sm:text-[26px]">
                      {t(locale, stat.valueKey)}
                    </p>
                    <p className="mt-1 text-[13px] font-medium text-white/80">
                      {t(locale, stat.detailKey)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SkySurface>
        </div>
      </section>

      {/* Section 1: Komz Lineup (Mini, Pro, Max) */}
      <section
        id="lineup"
        aria-labelledby="lineup-heading"
        className="mx-auto max-w-[1060px] px-5 pt-12 pb-10 sm:px-6 sm:pt-20 sm:pb-16"
      >
        <div className="max-w-[680px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.lineup.eyebrow')}
          </p>
          <h2
            id="lineup-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.lineup.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'models.lineup.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 lg:grid-cols-3 lg:gap-6">
          {lineupCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.id}
                data-model-card={card.id}
                className={`flex flex-col justify-between rounded-[26px] p-5 sm:p-7 ${
                  card.featured
                    ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                    : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div>
                  {/* Icon + status pill */}
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${
                        card.featured
                          ? 'bg-[var(--signature-subtle)] text-[var(--signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                        card.statusKind === 'stable'
                          ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          card.statusKind === 'stable'
                            ? 'bg-[var(--signature)]'
                            : 'komz-live-dot bg-[#d98a2b]'
                        }`}
                      />
                      <span>{t(locale, card.statusKey)}</span>
                    </span>
                  </div>

                  {/* Tier badge */}
                  <div className="mt-4 sm:mt-5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                        card.featured
                          ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {card.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                      <span>{t(locale, card.badgeKey)}</span>
                    </span>
                  </div>

                  {/* Model name & meta */}
                  <h3 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)] sm:mt-4 sm:text-[24px]">
                    {t(locale, card.nameKey)}
                  </h3>
                  <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                    {t(locale, card.metaKey)}
                  </p>
                  <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {t(locale, card.summaryKey)}
                  </p>

                  {/* 3 KPIs */}
                  <dl className="mt-5 grid grid-cols-3 gap-1.5 rounded-[18px] bg-[var(--bg)] px-2.5 py-3">
                    {card.kpis.map((kpi) => (
                      <div key={kpi.valueKey} className="min-w-0">
                        <dt className="text-[10.5px] font-medium whitespace-nowrap text-[var(--text-secondary)]">
                          {t(locale, kpi.labelKey)}
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-semibold tracking-[-0.02em] whitespace-nowrap text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                          {t(locale, kpi.valueKey)}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {/* Feature bullets */}
                  <ul className="mt-5 space-y-2.5">
                    {card.points.map((pointKey) => (
                      <li
                        key={pointKey}
                        className="flex items-start gap-2.5 text-[14px] leading-[1.48] text-[var(--text-secondary)]"
                      >
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{t(locale, pointKey)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Formats footer */}
                <div className="mt-6 border-t border-[var(--border)] pt-4">
                  <p className="text-[11px] font-semibold tracking-[0.03em] text-[var(--text-secondary)] uppercase">
                    {t(locale, 'models.lineup.formatsLabel')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {card.formats.map((format) => (
                      <span
                        key={format}
                        className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                      >
                        {format}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 2: Transparent Benchmarks */}
      <section
        id="benchmarks"
        aria-labelledby="benchmarks-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div className="max-w-[700px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.benchmarks.eyebrow')}
          </p>
          <h2
            id="benchmarks-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.benchmarks.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[16px]">
            {t(locale, 'models.benchmarks.explain')}
          </p>
        </div>

        {/* 3 Visual horizontal bar comparisons */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-9 lg:grid-cols-3">
          <BenchmarkBarCard
            locale={locale}
            title={t(locale, 'models.benchmarks.chart1.title')}
            hint={t(locale, 'models.benchmarks.chart1.hint')}
            highlight={t(locale, 'models.benchmarks.chart1.highlight')}
            entries={CPU_SPEED_CHART}
          />
          <BenchmarkBarCard
            locale={locale}
            title={t(locale, 'models.benchmarks.chart2.title')}
            hint={t(locale, 'models.benchmarks.chart2.hint')}
            highlight={t(locale, 'models.benchmarks.chart2.highlight')}
            entries={MODEL_SIZE_CHART}
          />
          <BenchmarkBarCard
            locale={locale}
            title={t(locale, 'models.benchmarks.chart3.title')}
            hint={t(locale, 'models.benchmarks.chart3.hint')}
            highlight={t(locale, 'models.benchmarks.chart3.highlight')}
            entries={DIALECT_WER_CHART}
          />
        </div>

        {/* Complete responsive benchmark table */}
        <div className="mt-7">
          <p className="mb-2 text-[12px] font-medium text-[var(--text-secondary)] lg:hidden">
            {t(locale, 'models.benchmarks.scrollHint')}
          </p>
          <div
            data-benchmark-scroll
            className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
          >
            <table className="w-full min-w-[780px] border-collapse text-left text-[12px] tabular-nums">
              <caption className="sr-only">{t(locale, 'models.table.tableCaption')}</caption>
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th scope="col" className="py-3.5 pr-2 pl-4">
                    {t(locale, 'models.table.model')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.table.paramsSize')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.table.cpuSpeed')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.table.gpuSpeed')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    <div>{t(locale, 'models.table.selaouGold')}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {t(locale, 'models.table.selaouGoldSub')}
                    </div>
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    <div>{t(locale, 'models.table.publicGold')}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {t(locale, 'models.table.publicGoldSub')}
                    </div>
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    <div>{t(locale, 'models.table.cv22')}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {t(locale, 'models.table.cv22Sub')}
                    </div>
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    <div>{t(locale, 'models.table.radioFr')}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {t(locale, 'models.table.radioFrSub')}
                    </div>
                  </th>
                  <th scope="col" className="py-3.5 pr-4 pl-2">
                    {t(locale, 'models.table.hallucinations')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {BENCHMARK_ROWS.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isFeatured
                        ? 'bg-[var(--signature-subtle)]/45'
                        : row.isBaseline
                          ? 'bg-[var(--surface-variant)]/40 text-[var(--text-secondary)]'
                          : ''
                    }
                  >
                    <th scope="row" className="py-3.5 pr-2 pl-4 font-semibold text-[var(--text-primary)]">
                      <div className="flex flex-col items-start gap-1">
                        <span className="whitespace-nowrap">{row.name}</span>
                        {row.isFeatured && (
                          <span className="rounded-full bg-[var(--signature)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature)]">
                            {t(locale, 'models.benchmarks.recommendedTag')}
                          </span>
                        )}
                        {row.isBaseline && (
                          <span className="text-[10px] font-normal whitespace-nowrap text-[var(--text-secondary)]">
                            {t(locale, 'models.benchmarks.baselineTag')}
                          </span>
                        )}
                      </div>
                    </th>
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-[var(--text-primary)]">{row.params}</div>
                      <div className="text-[10.5px] text-[var(--text-secondary)]">
                        {row.size[locale]}
                      </div>
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          row.isFeatured ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {row.cpu[locale]}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        {row.cpuDetail[locale]}
                      </div>
                    </td>
                    <td className="px-2 py-3.5 font-medium whitespace-nowrap text-[var(--text-primary)]">
                      {row.gpu[locale]}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {row.selaouGold[locale]}
                      </div>
                      {row.selaouGoldNote && (
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          {row.selaouGoldNote[locale]}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div
                        className={`font-semibold ${
                          row.isFeatured ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {row.publicGold[locale]}
                      </div>
                      {row.publicGoldNote && (
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          {row.publicGoldNote[locale]}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div className="font-medium text-[var(--text-primary)]">
                        {row.cv22[locale]}
                      </div>
                      {row.cv22Note && (
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          {row.cv22Note[locale]}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-3.5 font-medium whitespace-nowrap text-[var(--text-primary)]">
                      {row.radioFr[locale]}
                    </td>
                    <td className="py-3.5 pr-4 pl-2 whitespace-nowrap">
                      {row.hallucinations === 'zero' ? (
                        <span className="inline-flex items-center rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                          {t(locale, 'models.table.hallucinationsZero')}
                        </span>
                      ) : (
                        <span className="text-[var(--text-secondary)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Discreet collapsible archive block */}
          <details className="group mt-4 rounded-[20px] bg-[var(--surface-variant)] px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14px] font-semibold text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">
              <span>{t(locale, 'models.archives.toggle')}</span>
              <ChevronDownIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-open:rotate-180" />
            </summary>

            <p className="mt-2.5 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
              {t(locale, 'models.archives.subtitle')}
            </p>

            <div className="mt-3.5 overflow-x-auto rounded-[16px] border border-[var(--border)] bg-[var(--bg)]">
              <table className="w-full min-w-[660px] border-collapse text-left text-[13px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-secondary)]">
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.model')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.paramsSize')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.cpuSpeed')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.selaouGold')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.publicGold')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.cv22')}
                    </th>
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.radioFr')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[var(--text-secondary)]">
                  {ARCHIVE_ROWS.map((row) => (
                    <tr key={row.id}>
                      <th scope="row" className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                        {row.name}
                      </th>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.params} · {row.size[locale]}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.cpu[locale]}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.selaouGold[locale]}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.publicGold[locale]}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.cv22[locale]}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.radioFr[locale]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      {/* Section 3: Corpus & Reliability */}
      <section
        id="corpus"
        aria-labelledby="corpus-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div className="max-w-[660px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.corpus.eyebrow')}
          </p>
          <h2
            id="corpus-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.corpus.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'models.corpus.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 sm:gap-6 lg:grid-cols-2">
          {/* Card 1: 6 radios, all dialects + corpus progression */}
          <article className="flex flex-col justify-between rounded-[26px] bg-[var(--surface-variant)] p-5 sm:p-7">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                <RadioWaveIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[21px] leading-[1.25] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                {t(locale, 'models.corpus.dialects.title')}
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
                {t(locale, 'models.corpus.dialects.body')}
              </p>

              {/* Geographic dialect pills */}
              <div className="mt-5 flex flex-wrap gap-2">
                {dialects.map((dialectKey) => (
                  <span
                    key={dialectKey}
                    className="rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-sm)]"
                  >
                    {t(locale, dialectKey)}
                  </span>
                ))}
              </div>
            </div>

            {/* Corpus evolution v1 -> v4 */}
            <div className="mt-7 border-t border-[var(--border)] pt-5">
              <p className="text-[12px] font-semibold tracking-[0.03em] text-[var(--text-secondary)] uppercase">
                {t(locale, 'models.corpus.evolutionTitle')}
              </p>
              <ol className="mt-3.5 space-y-3">
                {corpusVersions.map((ver) => (
                  <li
                    key={ver.id}
                    className={`rounded-[16px] p-3.5 ${
                      ver.active
                        ? 'bg-[var(--bg)] ring-1 ring-[var(--signature)]/45'
                        : 'bg-[var(--bg)]/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px] font-bold text-[var(--text-primary)]">
                        {t(locale, ver.labelKey)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ver.active
                            ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                            : ver.next
                              ? 'bg-[var(--surface-variant)] text-[var(--text-primary)]'
                              : 'bg-[var(--surface-variant)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {t(locale, ver.tagKey)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-[1.52] text-[var(--text-secondary)]">
                      {t(locale, ver.detailKey)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </article>

          {/* Card 2: Built for real life (bilingual + 0 hallucination) */}
          <article className="flex flex-col justify-between rounded-[26px] bg-[var(--surface-variant)] p-5 sm:p-7">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                <ShieldOfflineIcon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[21px] leading-[1.25] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                {t(locale, 'models.corpus.reallife.title')}
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
                {t(locale, 'models.corpus.reallife.body')}
              </p>

              <div className="mt-6 space-y-4">
                <div className="rounded-[20px] bg-[var(--bg)] p-5">
                  <span className="inline-flex rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)] tabular-nums">
                    {t(locale, 'models.corpus.bilingual.badge')}
                  </span>
                  <h4 className="mt-3 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    {t(locale, 'models.corpus.bilingual.title')}
                  </h4>
                  <p className="mt-1.5 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {t(locale, 'models.corpus.bilingual.body')}
                  </p>
                </div>

                <div className="rounded-[20px] bg-[var(--bg)] p-5">
                  <span className="inline-flex rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)] tabular-nums">
                    {t(locale, 'models.corpus.hallucination.badge')}
                  </span>
                  <h4 className="mt-3 text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    {t(locale, 'models.corpus.hallucination.title')}
                  </h4>
                  <p className="mt-1.5 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {t(locale, 'models.corpus.hallucination.body')}
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Section 4: v4 Roadmap & Contribution */}
      <section
        id="roadmap"
        aria-labelledby="roadmap-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div className="max-w-[680px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.roadmap.eyebrow')}
          </p>
          <h2
            id="roadmap-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.roadmap.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'models.roadmap.subtitle')}
          </p>
        </div>

        <ol className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 lg:grid-cols-3">
          {roadmapSteps.map((step) => (
            <li
              key={step.number}
              className={`flex flex-col justify-between rounded-[24px] p-6 ${
                step.active
                  ? 'bg-[var(--surface)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--signature)]/45'
                  : 'bg-[var(--surface-variant)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[13px] font-bold text-[var(--signature)]">
                    {step.number}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      step.active
                        ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {step.active && (
                      <span
                        aria-hidden="true"
                        className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                      />
                    )}
                    <span>{t(locale, step.statusKey)}</span>
                  </span>
                </div>

                <h3 className="mt-4 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                  {t(locale, step.titleKey)}
                </h3>
                <p className="mt-1.5 font-mono text-[12px] text-[var(--text-secondary)]">
                  {t(locale, step.specKey)}
                </p>
                <p className="mt-3.5 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                  {t(locale, step.bodyKey)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {/* Contribution & open-source links banner */}
        <div className="relative mt-8 overflow-hidden rounded-[26px] bg-[var(--surface-variant)] p-7 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-20 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, var(--signature-mid) 0%, var(--signature-sand) 58%, transparent 78%)',
            }}
          />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[560px]">
              <h3 className="text-[20px] leading-[1.25] font-semibold tracking-[-0.022em] text-[var(--text-primary)] sm:text-[22px]">
                {t(locale, 'models.contribute.title')}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[var(--text-secondary)] sm:text-[15px]">
                {t(locale, 'models.contribute.body')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={LINKS.selaou}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span>{t(locale, 'models.contribute.selaouCta')}</span>
                <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>

              <a
                href={LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--bg)] px-4 py-2 text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <GitHubIcon className="h-4 w-4" />
                <span>{t(locale, 'models.contribute.githubCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>

              <a
                href={LINKS.modelContract}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'models.contribute.contractCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
