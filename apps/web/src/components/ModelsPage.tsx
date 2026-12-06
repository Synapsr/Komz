import type { MouseEvent } from 'react';
import {
  TROER_COMPARISON_SYSTEMS,
  formatChartNumber,
} from '../data/benchmarksComparison';
import {
  ARCHIVE_ROWS,
  BENCHMARK_ROWS,
  CATALOG_METRICS,
  HUGGINGFACE_COLLECTION_URL,
  HUGGINGFACE_ORG_URL,
  LINEUP_SPECS,
  ROADMAP_CATALOG_MODELS,
  TROER_LINEUP_SPECS,
  TTS_BENCHMARK_ROWS,
  TTS_LINEUP_SPECS,
} from '../data/modelsData';
import { LINKS, t, type Locale, type TranslationKey } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloudIcon,
  CpuIcon,
  GitHubIcon,
  GlobeIcon,
  MicIcon,
  RadioWaveIcon,
  ServerIcon,
  ShieldOfflineIcon,
  SpeakerWaveIcon,
  StarIcon,
  TranslateIcon,
} from './Icons';
import { ModelComparisonCharts, TroerComparisonCharts } from './ModelComparisonCharts';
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

export function ModelsPage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: ModelsPageProps) {
  const cloudHref = getLocalizedPath(locale, 'cloud');
  const handleInternalClick = (target: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(target);
  };

  const heroStats: Array<{ id: string; value: string; detail: string }> = [
    {
      id: 'stt',
      value: t(locale, 'models.hero.stat1.value', { ratio: String(CATALOG_METRICS.cpuRatio) }),
      detail: t(locale, 'models.hero.stat1.detail', {
        miniSize: CATALOG_METRICS.miniSize[locale],
        miniCpu: CATALOG_METRICS.miniCpuFactor[locale],
      }),
    },
    {
      id: 'tts',
      value: t(locale, 'models.hero.stat2.value'),
      detail: t(locale, 'models.hero.stat2.detail'),
    },
    {
      id: 'troer',
      value: t(locale, 'models.hero.stat3.value'),
      detail: t(locale, 'models.hero.stat3.detail'),
    },
  ];

  const familyNav = [
    {
      id: 'lineup',
      href: getLocalizedPath(locale, 'models', '#lineup'),
      index: '01',
      icon: MicIcon,
      title: t(locale, 'models.families.stt.title'),
      meta: t(locale, 'models.families.stt.meta'),
    },
    {
      id: 'tts',
      href: getLocalizedPath(locale, 'models', '#tts'),
      index: '02',
      icon: SpeakerWaveIcon,
      title: t(locale, 'models.families.tts.title'),
      meta: t(locale, 'models.families.tts.meta'),
    },
    {
      id: 'troer',
      href: getLocalizedPath(locale, 'models', '#troer'),
      index: '03',
      icon: TranslateIcon,
      title: t(locale, 'models.families.troer.title'),
      meta: t(locale, 'models.families.troer.meta'),
    },
  ];

  const ttsCards = [
    {
      spec: TTS_LINEUP_SPECS.max,
      icon: SpeakerWaveIcon,
      badge: t(locale, 'models.tts.max.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.tts.max.meta'),
      summary: t(locale, 'models.tts.max.summary'),
      kpiLabels: [
        t(locale, 'models.tts.max.kpi1'),
        t(locale, 'models.tts.max.kpi2'),
        t(locale, 'models.tts.max.kpi3'),
      ],
      points: [
        t(locale, 'models.tts.max.p1'),
        t(locale, 'models.tts.max.p2'),
        t(locale, 'models.tts.max.p3'),
        t(locale, 'models.tts.max.p4'),
        t(locale, 'models.tts.max.p5'),
      ],
    },
    {
      spec: TTS_LINEUP_SPECS.mini,
      icon: CpuIcon,
      badge: t(locale, 'models.tts.mini.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.tts.mini.meta'),
      summary: t(locale, 'models.tts.mini.summary'),
      kpiLabels: [
        t(locale, 'models.tts.mini.kpi1'),
        t(locale, 'models.tts.mini.kpi2'),
        t(locale, 'models.tts.mini.kpi3'),
      ],
      points: [
        t(locale, 'models.tts.mini.p1'),
        t(locale, 'models.tts.mini.p2'),
        t(locale, 'models.tts.mini.p3'),
        t(locale, 'models.tts.mini.p4'),
      ],
    },
  ];

  const troerCards = [
    {
      spec: TROER_LINEUP_SPECS.max,
      icon: TranslateIcon,
      badge: t(locale, 'models.troer.max.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.troer.max.meta'),
      summary: t(locale, 'models.troer.max.summary'),
      kpiLabels: [
        t(locale, 'models.troer.max.kpi1'),
        t(locale, 'models.troer.max.kpi2'),
        t(locale, 'models.troer.max.kpi3'),
      ],
      points: [
        t(locale, 'models.troer.max.p1'),
        t(locale, 'models.troer.max.p2'),
        t(locale, 'models.troer.max.p3'),
        t(locale, 'models.troer.max.p4'),
        t(locale, 'models.troer.max.p5'),
      ],
    },
    {
      spec: TROER_LINEUP_SPECS.mini,
      icon: CpuIcon,
      badge: t(locale, 'models.troer.mini.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.troer.mini.meta'),
      summary: t(locale, 'models.troer.mini.summary'),
      kpiLabels: [
        t(locale, 'models.troer.mini.kpi1'),
        t(locale, 'models.troer.mini.kpi2'),
        t(locale, 'models.troer.mini.kpi3'),
      ],
      points: [
        t(locale, 'models.troer.mini.p1'),
        t(locale, 'models.troer.mini.p2'),
        t(locale, 'models.troer.mini.p3'),
        t(locale, 'models.troer.mini.p4'),
      ],
    },
  ];

  const lineupCards = [
    {
      spec: LINEUP_SPECS.mini,
      icon: CpuIcon,
      statusKind: 'stable' as const,
      badge: t(locale, 'models.mini.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.mini.meta', { params: LINEUP_SPECS.mini.params }),
      summary: t(locale, 'models.mini.summary', {
        sizeRatio: String(CATALOG_METRICS.sizeRatio),
        cpuRatio: String(CATALOG_METRICS.cpuRatio),
      }),
      kpiLabels: [
        t(locale, 'models.mini.kpi1.label'),
        t(locale, 'models.mini.kpi2.label'),
        t(locale, 'models.mini.kpi3.label'),
      ],
      points: [
        t(locale, 'models.mini.p1'),
        t(locale, 'models.mini.p2', { radioFr: CATALOG_METRICS.miniRadioFr[locale] }),
        t(locale, 'models.mini.p3'),
        t(locale, 'models.mini.p4', {
          delta: CATALOG_METRICS.miniDialectDelta[locale],
          publicGold: CATALOG_METRICS.miniPublicGoldWer[locale],
        }),
      ],
    },
    {
      spec: LINEUP_SPECS.pro,
      icon: GlobeIcon,
      statusKind: 'stable' as const,
      badge: t(locale, 'models.pro.badge'),
      status: t(locale, 'models.pro.status'),
      meta: t(locale, 'models.pro.meta', { params: LINEUP_SPECS.pro.params }),
      summary: t(locale, 'models.pro.summary'),
      kpiLabels: [
        t(locale, 'models.pro.kpi1.label'),
        t(locale, 'models.pro.kpi2.label'),
        t(locale, 'models.pro.kpi3.label'),
      ],
      points: [
        t(locale, 'models.pro.p1', {
          selaouWer: CATALOG_METRICS.proSelaouWer[locale],
          selaouCer: CATALOG_METRICS.proSelaouCer[locale],
        }),
        t(locale, 'models.pro.p2', {
          delta: CATALOG_METRICS.proDialectDelta[locale],
          publicGoldCerBf16: CATALOG_METRICS.proPublicGoldCerBf16[locale],
        }),
        t(locale, 'models.pro.p3', { radioFr: CATALOG_METRICS.proRadioFr[locale] }),
        t(locale, 'models.pro.p4', {
          cv22Wer: CATALOG_METRICS.proCv22Wer[locale],
          cv22Cer: CATALOG_METRICS.proCv22Cer[locale],
        }),
      ],
    },
    {
      spec: LINEUP_SPECS.max,
      icon: ServerIcon,
      statusKind:
        LINEUP_SPECS.max.status === 'available' ? ('stable' as const) : ('training' as const),
      badge: t(locale, 'models.max.badge'),
      status: t(locale, 'models.max.status'),
      meta: t(locale, 'models.max.meta', { params: LINEUP_SPECS.max.params }),
      summary: t(locale, 'models.max.summary'),
      kpiLabels: [
        t(locale, 'models.max.kpi1.label'),
        t(locale, 'models.max.kpi2.label'),
        t(locale, 'models.max.kpi3.label'),
      ],
      points: [
        t(locale, 'models.max.p1', {
          selaouWer: CATALOG_METRICS.maxSelaouWer[locale],
          selaouCer: CATALOG_METRICS.maxSelaouCer[locale],
          selaouFp16: CATALOG_METRICS.maxSelaouWerFp16[locale],
        }),
        t(locale, 'models.max.p2', {
          publicGoldWer: CATALOG_METRICS.maxPublicGoldWer[locale],
          publicGoldCer: CATALOG_METRICS.maxPublicGoldCer[locale],
          delta: CATALOG_METRICS.maxDialectDelta[locale],
        }),
        t(locale, 'models.max.p3', {
          cv22Wer: CATALOG_METRICS.maxCv22Wer[locale],
          cv22Cer: CATALOG_METRICS.maxCv22Cer[locale],
          delta: CATALOG_METRICS.maxCv22Delta[locale],
        }),
        t(locale, 'models.max.p4', {
          gpuInt8: CATALOG_METRICS.maxGpuInt8Speed[locale],
        }),
      ],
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
    },
    {
      id: 'v4',
      labelKey: 'models.corpus.v4.label',
      tagKey: 'models.corpus.v4.tag',
      detailKey: 'models.corpus.v4.detail',
      active: true,
    },
  ];

  const roadmapSteps = [
    {
      number: '01',
      done: ROADMAP_CATALOG_MODELS.maxV4.status === 'available',
      active: ROADMAP_CATALOG_MODELS.maxV4.status === 'training',
      title: ROADMAP_CATALOG_MODELS.maxV4.name,
      status: t(locale, 'models.roadmap.step1.status'),
      spec: t(locale, 'models.roadmap.step1.spec', {
        params: CATALOG_METRICS.maxParams,
        sizeInt8: CATALOG_METRICS.maxSizeInt8[locale],
        sizeFp16: CATALOG_METRICS.maxSizeFp16Gb[locale],
      }),
      body: t(locale, 'models.roadmap.step1.body', {
        selaouWer: CATALOG_METRICS.maxSelaouWer[locale],
        publicGoldWer: CATALOG_METRICS.maxPublicGoldWer[locale],
        cv22Wer: CATALOG_METRICS.maxCv22Wer[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.maxV4.huggingface_url,
    },
    {
      number: '02',
      done: ROADMAP_CATALOG_MODELS.miniV4.status === 'available',
      active: ROADMAP_CATALOG_MODELS.miniV4.status === 'training',
      title: ROADMAP_CATALOG_MODELS.miniV4.name,
      status: t(locale, 'models.roadmap.step2.status'),
      spec: t(locale, 'models.roadmap.step2.spec', {
        params: CATALOG_METRICS.miniV4Params,
        sizeInt8: CATALOG_METRICS.miniV4Size[locale],
      }),
      body: t(locale, 'models.roadmap.step2.body', {
        selaouWer: CATALOG_METRICS.miniSelaouWer[locale],
        selaouCer: CATALOG_METRICS.miniSelaouCer[locale],
        publicGoldWer: CATALOG_METRICS.miniPublicGoldWer[locale],
        cv22Wer: CATALOG_METRICS.miniCv22Wer[locale],
        cv22Cer: CATALOG_METRICS.miniCv22Cer[locale],
        cpuSpeed: CATALOG_METRICS.miniCpuSpeed[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.miniV4.huggingface_url,
    },
    {
      number: '03',
      done: ROADMAP_CATALOG_MODELS.proV4.status === 'available',
      active: ROADMAP_CATALOG_MODELS.proV4.status === 'training',
      title: ROADMAP_CATALOG_MODELS.proV4.name,
      status: t(locale, 'models.roadmap.step3.status'),
      spec: t(locale, 'models.roadmap.step3.spec', {
        params: CATALOG_METRICS.proV4Params,
        sizeInt8: CATALOG_METRICS.proV4Size[locale],
      }),
      body: t(locale, 'models.roadmap.step3.body', {
        selaouWer: CATALOG_METRICS.proSelaouWer[locale],
        selaouCer: CATALOG_METRICS.proSelaouCer[locale],
        publicGoldCerBf16: CATALOG_METRICS.proPublicGoldCerBf16[locale],
        cv22Wer: CATALOG_METRICS.proCv22Wer[locale],
        cpuSpeed: CATALOG_METRICS.proCpuSpeed[locale],
        gpuSpeed: CATALOG_METRICS.proGpuSpeed[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.proV4.huggingface_url,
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
            className="land-sky-in rounded-[28px] shadow-[var(--shadow-lg)] sm:rounded-[35px]"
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
              <p className="land-rise inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/15 px-3.5 py-1 text-[11px] font-semibold tracking-[0.09em] text-white/90 uppercase backdrop-blur-md sm:text-[12px]">
                {t(locale, 'models.hero.eyebrow')}
              </p>

              <h1 className="land-rise land-delay-1 mx-auto mt-5 max-w-[760px] text-[36px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[54px] md:text-[62px]">
                {t(locale, 'models.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'models.hero.titleHighlight')}</SkyWord>
                {t(locale, 'models.hero.titleAfter')}
              </h1>

              <p className="land-rise land-delay-2 mx-auto mt-5 max-w-[640px] text-[16px] leading-[1.58] text-white/90 sm:mt-6 sm:text-[19px]">
                {t(locale, 'models.hero.subtitle')}
              </p>

              <div className="land-rise land-delay-3 mt-7 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={HUGGINGFACE_ORG_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-semibold text-[#0A0A0B] shadow-[var(--shadow-sm)] transition-colors hover:bg-[#F5F5F7] active:scale-[0.98]"
                >
                  <span>{t(locale, 'models.hero.orgCta')}</span>
                  <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
                <a
                  href={HUGGINGFACE_COLLECTION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-white/15 px-5 py-2.5 text-[14px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/24 active:scale-[0.98]"
                >
                  <span>{t(locale, 'models.hero.collectionCta')}</span>
                  <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>

              {/* 3 headline proof points in a clean frosted-glass bar */}
              <div className="land-rise land-delay-4 mx-auto mt-8 grid max-w-[820px] grid-cols-1 divide-y divide-white/15 rounded-[22px] border border-white/20 bg-black/18 backdrop-blur-md sm:mt-10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {heroStats.map((stat) => (
                  <div key={stat.id} className="px-5 py-4 sm:px-6 sm:py-5">
                    <p className="text-[22px] leading-[1.15] font-semibold tracking-[-0.028em] text-white tabular-nums sm:text-[26px]">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[13px] font-medium text-white/80">
                      {stat.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </SkySurface>
        </div>
      </section>

      {/* 3-Family quick jump navigation */}
      <section
        aria-label={t(locale, 'models.families.navLabel')}
        className="mx-auto max-w-[1060px] px-5 pt-8 sm:px-6 sm:pt-12"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {familyNav.map((family) => {
            const Icon = family.icon;
            return (
              <a
                key={family.id}
                href={family.href}
                onClick={handleInternalClick(family.href)}
                data-family-nav={family.id}
                className="komz-card-hover group flex items-center justify-between gap-3 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-sm)] hover:border-[var(--signature)]/50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-bold text-[var(--signature)]">
                      {family.index}
                    </p>
                    <p className="truncate text-[14.5px] font-semibold text-[var(--text-primary)]">
                      {family.title}
                    </p>
                    <p className="truncate text-[12px] text-[var(--text-secondary)]">
                      {family.meta}
                    </p>
                  </div>
                </div>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--signature)]" />
              </a>
            );
          })}
        </div>
      </section>

      {/* Family 01: Komz STT v4 Lineup (Mini, Pro, Max) */}
      <section
        id="lineup"
        aria-labelledby="lineup-heading"
        className="mx-auto max-w-[1060px] scroll-mt-20 px-5 pt-12 pb-10 sm:px-6 sm:pt-16 sm:pb-16"
      >
        <div data-reveal="" className="max-w-[680px]">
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
          {lineupCards.map((card, cardIdx) => {
            const Icon = card.icon;
            const { spec } = card;
            return (
              <article
                key={spec.id}
                data-model-card={spec.id}
                data-reveal=""
                data-reveal-delay={String(cardIdx + 1)}
                className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-7 ${
                  spec.featured
                    ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                    : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div>
                  {/* Icon + status pill */}
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${
                        spec.featured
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
                      <span>{card.status}</span>
                    </span>
                  </div>

                  {/* Tier badge */}
                  <div className="mt-4 sm:mt-5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                        spec.featured
                          ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                      <span>{card.badge}</span>
                    </span>
                  </div>

                  {/* Model name & meta */}
                  <h3 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)] sm:mt-4 sm:text-[24px]">
                    {spec.name}
                  </h3>
                  <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                    {card.meta}
                  </p>
                  <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {card.summary}
                  </p>

                  {/* 3 KPIs */}
                  <dl className="mt-5 grid grid-cols-3 gap-1.5 rounded-[18px] bg-[var(--bg)] px-2.5 py-3">
                    {spec.kpis.map((kpi, index) => (
                      <div key={kpi.id} className="min-w-0">
                        <dt className="text-[10.5px] font-medium whitespace-nowrap text-[var(--text-secondary)]">
                          {card.kpiLabels[index]}
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-semibold tracking-[-0.02em] whitespace-nowrap text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                          {kpi.value[locale]}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {/* Feature bullets */}
                  <ul className="mt-5 space-y-2.5">
                    {card.points.map((pointText) => (
                      <li
                        key={pointText}
                        className="flex items-start gap-2.5 text-[14px] leading-[1.48] text-[var(--text-secondary)]"
                      >
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{pointText}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Formats & Hugging Face footer */}
                <div className="mt-6 border-t border-[var(--border)] pt-4">
                  <p className="text-[11px] font-semibold tracking-[0.03em] text-[var(--text-secondary)] uppercase">
                    {t(locale, 'models.lineup.formatsLabel')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {spec.formats.map((format) => (
                      <span
                        key={format}
                        className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                      >
                        {format}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4">
                    {spec.huggingfaceUrl ? (
                      <a
                        href={spec.huggingfaceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`group inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] ${
                          spec.featured
                            ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                            : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-pressed)]'
                        }`}
                      >
                        <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                        <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </a>
                    ) : (
                      <span className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full bg-[var(--bg)]/70 px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)]">
                        {t(locale, 'models.lineup.huggingfaceSoon')}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Komz Cloud API callout banner */}
        <div className="relative mt-8 overflow-hidden rounded-[26px] bg-[var(--surface-variant)] p-6 ring-1 ring-[var(--signature)]/30 sm:mt-10 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-25 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, var(--signature-mid) 0%, var(--signature-sand) 58%, transparent 78%)',
            }}
          />
          <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[600px]">
              <div className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                <CloudIcon className="h-3.5 w-3.5 text-[var(--signature)]" />
                <span>{t(locale, 'models.cloudBanner.badge')}</span>
              </div>
              <h3 className="mt-3 text-[20px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)] sm:text-[23px]">
                {t(locale, 'models.cloudBanner.title')}
              </h3>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-[var(--text-secondary)]">
                {t(locale, 'models.cloudBanner.body')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={cloudHref}
                onClick={handleInternalClick(cloudHref)}
                className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <span>{t(locale, 'models.cloudBanner.primaryCta')}</span>
                <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
              <a
                href={LINKS.cloudConsole}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[14px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'models.cloudBanner.consoleCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </div>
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

        {/* Flagship LLM-style multi-axis benchmark comparison across all 8 public Breton models */}
        <ModelComparisonCharts locale={locale} />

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
                        {row.huggingfaceUrl && row.huggingfaceRepo && (
                          <a
                            href={row.huggingfaceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-[var(--signature)] transition-opacity hover:opacity-80"
                          >
                            <span>{row.huggingfaceRepo}</span>
                            <ArrowUpRightIcon className="h-3 w-3 shrink-0" />
                          </a>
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
                    <td className="px-2 py-3.5 whitespace-nowrap">
                      <div className="font-medium text-[var(--text-primary)]">
                        {row.gpu[locale]}
                      </div>
                      {row.gpuDetail && (
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          {row.gpuDetail[locale]}
                        </div>
                      )}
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
                    <th scope="col" className="px-4 py-2.5">
                      {t(locale, 'models.table.repository')}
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
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.huggingfaceUrl ? (
                          <a
                            href={row.huggingfaceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center gap-1 font-semibold text-[var(--signature)] transition-opacity hover:opacity-80"
                          >
                            <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                            <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </a>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>

      {/* Family 02: Komz-TTS v1 — Breton Text-to-Speech (24 kHz) */}
      <section
        id="tts"
        aria-labelledby="tts-heading"
        className="mx-auto max-w-[1060px] scroll-mt-20 px-5 py-10 sm:px-6 sm:py-16"
      >
        <div data-reveal="" className="max-w-[720px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.tts.eyebrow')}
          </p>
          <h2
            id="tts-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.tts.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'models.tts.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 lg:grid-cols-2 lg:gap-6">
          {ttsCards.map((card, idx) => {
            const Icon = card.icon;
            const { spec } = card;
            return (
              <article
                key={spec.id}
                data-model-card={spec.id}
                data-reveal=""
                data-reveal-delay={String(idx + 1)}
                className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-7 ${
                  spec.featured
                    ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                    : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${
                        spec.featured
                          ? 'bg-[var(--signature-subtle)] text-[var(--signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                      />
                      <span>
                        {card.status} · v{spec.version}
                      </span>
                    </span>
                  </div>

                  <div className="mt-4 sm:mt-5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                        spec.featured
                          ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                      <span>{card.badge}</span>
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)] sm:mt-4 sm:text-[24px]">
                    {spec.name}
                  </h3>
                  <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                    {card.meta}
                  </p>
                  <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {card.summary}
                  </p>

                  <dl className="mt-5 grid grid-cols-3 gap-1.5 rounded-[18px] bg-[var(--bg)] px-2.5 py-3">
                    {spec.kpis.map((kpi, index) => (
                      <div key={kpi.id} className="min-w-0">
                        <dt className="text-[10.5px] font-medium whitespace-nowrap text-[var(--text-secondary)]">
                          {card.kpiLabels[index]}
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-semibold tracking-[-0.02em] whitespace-nowrap text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                          {kpi.value[locale]}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <ul className="mt-5 space-y-2.5">
                    {card.points.map((pointText) => (
                      <li
                        key={pointText}
                        className="flex items-start gap-2.5 text-[14px] leading-[1.48] text-[var(--text-secondary)]"
                      >
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{pointText}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {spec.formats[locale].map((format) => (
                      <span
                        key={format}
                        className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                      >
                        {format}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4">
                    <a
                      href={spec.huggingfaceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] ${
                        spec.featured
                          ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-pressed)]'
                      }`}
                    >
                      <span>
                        {t(locale, 'models.lineup.huggingfaceCta')} ({spec.huggingfaceRepo})
                      </span>
                      <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Audited Komz Voice Breton Gold Suite v1 table */}
        <div className="mt-7">
          <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px] tabular-nums">
              <caption className="sr-only">{t(locale, 'models.tts.table.caption')}</caption>
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th scope="col" className="py-3.5 pr-2 pl-4">
                    {t(locale, 'models.table.model')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.tts.table.mode')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.tts.table.composite')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.tts.table.werCer')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    WeSpeaker SECS
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    DNSMOS (OVRL / BAK)
                  </th>
                  <th scope="col" className="py-3.5 pr-4 pl-2">
                    {t(locale, 'models.tts.table.speed')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {TTS_BENCHMARK_ROWS.map((row) => (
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
                      {row.huggingfaceUrl ? (
                        <a
                          href={row.huggingfaceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 hover:text-[var(--signature)]"
                        >
                          <span>{row.name}</span>
                          <ArrowUpRightIcon className="h-3 w-3 shrink-0 opacity-70" />
                        </a>
                      ) : (
                        row.name
                      )}
                    </th>
                    <td className="px-2 py-3.5 text-[var(--text-secondary)]">{row.mode[locale]}</td>
                    <td
                      className={`px-2 py-3.5 font-semibold whitespace-nowrap ${
                        row.isFeatured ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {row.composite[locale]}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                      {row.werCer[locale]}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                      {row.secs[locale]}
                    </td>
                    <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                      {row.dnsmos[locale]}
                    </td>
                    <td className="py-3.5 pr-4 pl-2 whitespace-nowrap text-[var(--text-secondary)]">
                      {row.speed[locale]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2.5 text-[12px] text-[var(--text-secondary)]">
            {t(locale, 'models.tts.table.footnote')}
          </p>
        </div>
      </section>

      {/* Family 03: Troer — #1 Breton, Gwenedeg & Gallo Translation */}
      <section
        id="troer"
        aria-labelledby="troer-heading"
        className="mx-auto max-w-[1060px] scroll-mt-20 px-5 py-10 sm:px-6 sm:py-16"
      >
        <div data-reveal="" className="max-w-[740px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'models.troer.eyebrow')}
          </p>
          <h2
            id="troer-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'models.troer.title')}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'models.troer.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:mt-10 lg:grid-cols-2 lg:gap-6">
          {troerCards.map((card, idx) => {
            const Icon = card.icon;
            const { spec } = card;
            return (
              <article
                key={spec.id}
                data-model-card={spec.id}
                data-reveal=""
                data-reveal-delay={String(idx + 1)}
                className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-7 ${
                  spec.featured
                    ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                    : 'bg-[var(--surface-variant)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${
                        spec.featured
                          ? 'bg-[var(--signature-subtle)] text-[var(--signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                      />
                      <span>
                        {card.status} · v{spec.version}
                      </span>
                    </span>
                  </div>

                  <div className="mt-4 sm:mt-5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                        spec.featured
                          ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                          : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                      <span>{card.badge}</span>
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)] sm:mt-4 sm:text-[24px]">
                    {spec.name}
                  </h3>
                  <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                    {card.meta}
                  </p>
                  <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                    {card.summary}
                  </p>

                  <dl className="mt-5 grid grid-cols-3 gap-1.5 rounded-[18px] bg-[var(--bg)] px-2.5 py-3">
                    {spec.kpis.map((kpi, index) => (
                      <div key={kpi.id} className="min-w-0">
                        <dt className="text-[10.5px] font-medium whitespace-nowrap text-[var(--text-secondary)]">
                          {card.kpiLabels[index]}
                        </dt>
                        <dd className="mt-0.5 text-[13px] font-semibold tracking-[-0.02em] whitespace-nowrap text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                          {kpi.value[locale]}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <ul className="mt-5 space-y-2.5">
                    {card.points.map((pointText) => (
                      <li
                        key={pointText}
                        className="flex items-start gap-2.5 text-[14px] leading-[1.48] text-[var(--text-secondary)]"
                      >
                        <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signature)]" />
                        <span>{pointText}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {spec.formats[locale].map((format) => (
                      <span
                        key={format}
                        className="rounded-full bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)]"
                      >
                        {format}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4">
                    <a
                      href={spec.huggingfaceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] ${
                        spec.featured
                          ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                          : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-pressed)]'
                      }`}
                    >
                      <span>
                        {t(locale, 'models.lineup.huggingfaceCta')} ({spec.huggingfaceRepo})
                      </span>
                      <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Interactive visual BrezhBench v1 comparator */}
        <TroerComparisonCharts locale={locale} />

        {/* Complete BrezhBench v1 comparative table */}
        <div className="mt-7">
          <div className="overflow-x-auto rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
            <table className="w-full min-w-[680px] border-collapse text-left text-[12.5px] tabular-nums">
              <caption className="sr-only">{t(locale, 'models.troer.table.caption')}</caption>
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[11px] font-semibold text-[var(--text-secondary)]">
                  <th scope="col" className="py-3.5 pr-2 pl-4">
                    {t(locale, 'models.troer.table.system')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.troer.table.global')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    {t(locale, 'models.troer.table.breton')}
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    BR → FR
                  </th>
                  <th scope="col" className="px-2 py-3.5">
                    FR → BR
                  </th>
                  <th scope="col" className="py-3.5 pr-4 pl-2">
                    {t(locale, 'models.troer.table.gallo')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {TROER_COMPARISON_SYSTEMS.map((sys) => {
                  const isTop = sys.id === 'troer-max-v3-peak';
                  const isSynapsr = sys.family === 'synapsr';
                  return (
                    <tr
                      key={sys.id}
                      className={
                        isTop
                          ? 'bg-[var(--signature-subtle)]/45'
                          : sys.unsupported
                            ? 'bg-[var(--surface-variant)]/40 text-[var(--text-secondary)]'
                            : ''
                      }
                    >
                      <th scope="row" className="py-3.5 pr-2 pl-4 font-semibold text-[var(--text-primary)]">
                        <div className="flex flex-wrap items-center gap-2">
                          {sys.huggingfaceUrl ? (
                            <a
                              href={sys.huggingfaceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 hover:text-[var(--signature)]"
                            >
                              <span>{sys.name}</span>
                              <ArrowUpRightIcon className="h-3 w-3 shrink-0 opacity-70" />
                            </a>
                          ) : (
                            <span>{sys.name}</span>
                          )}
                          {isTop && (
                            <span className="rounded-full bg-[var(--signature)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature)]">
                              #1
                            </span>
                          )}
                        </div>
                      </th>
                      <td
                        className={`px-2 py-3.5 font-semibold whitespace-nowrap ${
                          isSynapsr ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {sys.unsupported
                          ? t(locale, 'models.troer.compare.unsupportedFull')
                          : formatChartNumber(sys.globalChrf, locale, 2)}
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                        {sys.unsupported ? '—' : formatChartNumber(sys.bretonChrf, locale, 2)}
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                        {sys.brFrChrf !== null ? formatChartNumber(sys.brFrChrf, locale, 1) : '—'}
                      </td>
                      <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                        {sys.frBrChrf !== null ? formatChartNumber(sys.frBrChrf, locale, 1) : '—'}
                      </td>
                      <td
                        className={`py-3.5 pr-4 pl-2 whitespace-nowrap ${
                          sys.galloChrf !== null
                            ? 'font-semibold text-[var(--signature)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {sys.galloChrf !== null ? formatChartNumber(sys.galloChrf, locale, 1) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
                    {t(locale, 'models.corpus.bilingual.badge', {
                      radioFr: CATALOG_METRICS.miniRadioFr[locale],
                    })}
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
        <div data-reveal="" className="max-w-[680px]">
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
                step.done || step.active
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
                      step.done || step.active
                        ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {step.done ? (
                      <CheckIcon className="h-3 w-3 shrink-0 text-[var(--signature)]" />
                    ) : step.active ? (
                      <span
                        aria-hidden="true"
                        className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                      />
                    ) : null}
                    <span>{step.status}</span>
                  </span>
                </div>

                <h3 className="mt-4 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                  {step.title}
                </h3>
                <p className="mt-1.5 font-mono text-[12px] text-[var(--text-secondary)]">
                  {step.spec}
                </p>
                <p className="mt-3.5 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                  {step.body}
                </p>
              </div>

              {step.huggingfaceUrl && (
                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <a
                    href={step.huggingfaceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--signature)] transition-opacity hover:opacity-80"
                  >
                    <span>{t(locale, 'models.compare.openHfRepo')}</span>
                    <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              )}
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
                href={HUGGINGFACE_COLLECTION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'models.contribute.huggingfaceCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
