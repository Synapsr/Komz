import { useEffect, useState, type MouseEvent } from 'react';
import {
  TROER_COMPARISON_SYSTEMS,
  TROER_TRACK_BENCHMARKS,
  formatChartNumber,
} from '../data/benchmarksComparison';
import {
  ARCHIVE_ROWS,
  BENCHMARK_ROWS,
  CATALOG_METRICS,
  HUGGINGFACE_COLLECTION_URL,
  LINEUP_SPECS,
  ROADMAP_CATALOG_MODELS,
  TROER_ARCHIVE_ROWS,
  TROER_LINEUP_SPECS,
  TTS_ARCHIVE_ROWS,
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
  PhoneIcon,
  RadioWaveIcon,
  ServerIcon,
  ShieldOfflineIcon,
  SpeakerWaveIcon,
  StarIcon,
  TranslateIcon,
} from './Icons';
import { ModelComparisonCharts, TroerComparisonCharts } from './ModelComparisonCharts';
import { ModelsConceptCards } from './ModelsConceptCards';
import {
  MODEL_PILLARS,
  ModelsPillarSelector,
  ModelsPillarStage,
  type ModelPillar,
} from './ModelsPillarStage';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';
import { TtsComparisonCharts } from './TtsComparisonCharts';

export interface ModelsPageProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

function resolvePillarFromHash(hash: string): ModelPillar | null {
  const clean = hash.replace(/^#/, '').trim().toLowerCase();
  if (clean === 'tts') return 'tts';
  if (clean === 'troer') return 'troer';
  if (
    clean === 'stt' ||
    clean === 'lineup' ||
    clean === 'benchmarks' ||
    clean === 'corpus' ||
    clean === 'roadmap'
  ) {
    return 'stt';
  }
  return null;
}

interface HeroProofStat {
  id: string;
  value: string;
  label: string;
  detail: string;
  statClass: string;
  barClass: string;
  glow: string;
}

export function ModelsPage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: ModelsPageProps) {
  const [activePillar, setActivePillar] = useState<ModelPillar>('stt');

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncFromHash = () => {
      const fromHash = resolvePillarFromHash(window.location.hash);
      if (fromHash) {
        setActivePillar(fromHash);
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  const handleSelectPillar = (pillar: ModelPillar, scrollToStage = false) => {
    setActivePillar(pillar);
    if (typeof window !== 'undefined') {
      const nextUrl = getLocalizedPath(locale, 'models', `#${pillar}`);
      if (`${window.location.pathname}${window.location.hash}` !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
      if (scrollToStage) {
        const target = document.getElementById('models-stage-top');
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
  };

  const cloudHref = getLocalizedPath(locale, 'cloud');
  const aboutHref = getLocalizedPath(locale, 'about');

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

  // Couche A — Apple / Sondine big typographic proof figures per pillar
  const layerAStats: Record<ModelPillar, readonly HeroProofStat[]> = {
    stt: [
      {
        id: 'stt-light',
        value: `${CATALOG_METRICS.sizeRatio}×`,
        label: t(locale, 'models.layerA.stt.s1.label'),
        detail: t(locale, 'models.layerA.stt.s1.detail', {
          miniSize: CATALOG_METRICS.miniSize[locale],
          whisperSize: locale === 'en' ? '1,620 MB' : '1 620 Mo',
        }),
        statClass: 'komz-stat-emerald',
        barClass: 'komz-frame-emerald',
        glow: 'radial-gradient(circle at 82% 14%, rgba(20, 163, 127, 0.22), transparent 65%)',
      },
      {
        id: 'stt-fast',
        value: `${CATALOG_METRICS.cpuRatio}×`,
        label: t(locale, 'models.layerA.stt.s2.label'),
        detail: t(locale, 'models.layerA.stt.s2.detail', {
          miniCpu: CATALOG_METRICS.miniCpuSpeed[locale],
          whisperCpu: locale === 'en' ? '2.6× RT' : '2,6× RT',
        }),
        statClass: 'komz-stat-ocean',
        barClass: 'komz-frame-ocean',
        glow: 'radial-gradient(circle at 82% 14%, rgba(45, 212, 191, 0.22), transparent 65%)',
      },
      {
        id: 'stt-acc',
        value: t(locale, 'models.layerA.stt.s3.value'),
        label: t(locale, 'models.layerA.stt.s3.label'),
        detail: t(locale, 'models.layerA.stt.s3.detail', {
          maxWer: CATALOG_METRICS.maxSelaouExpertWer[locale],
        }),
        statClass: 'komz-stat-twilight',
        barClass: 'komz-frame-twilight',
        glow: 'radial-gradient(circle at 82% 14%, rgba(109, 92, 224, 0.2), transparent 65%)',
      },
    ],
    tts: [
      {
        id: 'tts-quality',
        value: locale === 'en' ? '85.2 / 100' : '85,2 / 100',
        label: t(locale, 'models.layerA.tts.s1.label'),
        detail: t(locale, 'models.layerA.tts.s1.detail'),
        statClass: 'komz-stat-sunset',
        barClass: 'komz-frame-sunset',
        glow: 'radial-gradient(circle at 82% 14%, rgba(235, 134, 48, 0.22), transparent 65%)',
      },
      {
        id: 'tts-clone',
        value: t(locale, 'models.layerA.tts.s2.value'),
        label: t(locale, 'models.layerA.tts.s2.label'),
        detail: t(locale, 'models.layerA.tts.s2.detail'),
        statClass: 'komz-stat-ocean',
        barClass: 'komz-frame-ocean',
        glow: 'radial-gradient(circle at 82% 14%, rgba(45, 212, 191, 0.22), transparent 65%)',
      },
      {
        id: 'tts-cpu',
        value: locale === 'en' ? '4.41× RT' : '4,41× RT',
        label: t(locale, 'models.layerA.tts.s3.label'),
        detail: t(locale, 'models.layerA.tts.s3.detail'),
        statClass: 'komz-stat-emerald',
        barClass: 'komz-frame-emerald',
        glow: 'radial-gradient(circle at 82% 14%, rgba(20, 163, 127, 0.22), transparent 65%)',
      },
    ],
    troer: [
      {
        id: 'troer-rank',
        value: t(locale, 'models.layerA.troer.s1.value'),
        label: t(locale, 'models.layerA.troer.s1.label'),
        detail: t(locale, 'models.layerA.troer.s1.detail'),
        statClass: 'komz-stat-twilight',
        barClass: 'komz-frame-twilight',
        glow: 'radial-gradient(circle at 82% 14%, rgba(109, 92, 224, 0.22), transparent 65%)',
      },
      {
        id: 'troer-grammar',
        value: locale === 'en' ? '99.64%' : '99,64 %',
        label: t(locale, 'models.layerA.troer.s2.label'),
        detail: t(locale, 'models.layerA.troer.s2.detail'),
        statClass: 'komz-stat-ocean',
        barClass: 'komz-frame-ocean',
        glow: 'radial-gradient(circle at 82% 14%, rgba(45, 212, 191, 0.22), transparent 65%)',
      },
      {
        id: 'troer-local',
        value: locale === 'en' ? '0.04 s' : '0,04 s',
        label: t(locale, 'models.layerA.troer.s3.label'),
        detail: t(locale, 'models.layerA.troer.s3.detail'),
        statClass: 'komz-stat-sunset',
        barClass: 'komz-frame-sunset',
        glow: 'radial-gradient(circle at 82% 14%, rgba(235, 134, 48, 0.22), transparent 65%)',
      },
    ],
  };

  // Synthetic device-oriented cards per pillar
  const sttCards = [
    {
      spec: LINEUP_SPECS.mini,
      icon: PhoneIcon,
      deviceLabel: t(locale, 'models.device.phone'),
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
        t(locale, 'models.mini.p1', {
          publicGold: CATALOG_METRICS.miniPublicGoldWer[locale],
          delta: CATALOG_METRICS.miniDialectDelta[locale],
        }),
        t(locale, 'models.mini.p2', {
          selaouExpert: CATALOG_METRICS.miniSelaouExpertWer[locale],
          gwenedegWer: CATALOG_METRICS.miniGwenedegWer[locale],
        }),
        t(locale, 'models.mini.p3', {
          hardNegs: CATALOG_METRICS.miniHardNegs[locale],
        }),
        t(locale, 'models.mini.p4', {
          cv22Wer: CATALOG_METRICS.miniCv22Wer[locale],
          cv22Cer: CATALOG_METRICS.miniCv22Cer[locale],
          radioFr: CATALOG_METRICS.miniRadioFr[locale],
        }),
      ],
    },
    {
      spec: LINEUP_SPECS.pro,
      icon: GlobeIcon,
      deviceLabel: t(locale, 'models.device.computer'),
      badge: t(locale, 'models.pro.badge'),
      status: t(locale, 'models.pro.status'),
      meta: t(locale, 'models.pro.meta', { params: LINEUP_SPECS.pro.params }),
      summary: t(locale, 'models.pro.summary', {
        proCpuRatio: String(CATALOG_METRICS.proCpuRatio),
      }),
      kpiLabels: [
        t(locale, 'models.pro.kpi1.label'),
        t(locale, 'models.pro.kpi2.label'),
        t(locale, 'models.pro.kpi3.label'),
      ],
      points: [
        t(locale, 'models.pro.p1', {
          selaouExpert: CATALOG_METRICS.proSelaouExpertWer[locale],
          selaouCer: CATALOG_METRICS.proSelaouCer[locale],
        }),
        t(locale, 'models.pro.p2', {
          publicGold: CATALOG_METRICS.proPublicGoldWer[locale],
          delta: CATALOG_METRICS.proDialectDelta[locale],
        }),
        t(locale, 'models.pro.p3', {
          gwenedegWer: CATALOG_METRICS.proGwenedegWer[locale],
          cv22Wer: CATALOG_METRICS.proCv22Wer[locale],
        }),
        t(locale, 'models.pro.p4', {
          radioFr: CATALOG_METRICS.proRadioFr[locale],
          hardNegs: CATALOG_METRICS.proHardNegs[locale],
        }),
      ],
    },
    {
      spec: LINEUP_SPECS.max,
      icon: ServerIcon,
      deviceLabel: t(locale, 'models.device.server'),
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
          publicGoldWer: CATALOG_METRICS.maxPublicGoldWer[locale],
          delta: CATALOG_METRICS.maxDialectDelta[locale],
        }),
        t(locale, 'models.max.p2', {
          selaouExpert: CATALOG_METRICS.maxSelaouExpertWer[locale],
          gwenedegWer: CATALOG_METRICS.maxGwenedegWer[locale],
        }),
        t(locale, 'models.max.p3', {
          cv22Wer: CATALOG_METRICS.maxCv22Wer[locale],
          cv22Cer: CATALOG_METRICS.maxCv22Cer[locale],
          radioFr: CATALOG_METRICS.maxRadioFr[locale],
        }),
        t(locale, 'models.max.p4', {
          hardNegs: CATALOG_METRICS.maxHardNegsRaw[locale],
        }),
      ],
    },
  ];

  const ttsCards = [
    {
      spec: TTS_LINEUP_SPECS.mini,
      icon: CpuIcon,
      deviceLabel: t(locale, 'models.device.computer'),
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
    {
      spec: TTS_LINEUP_SPECS.max,
      icon: SpeakerWaveIcon,
      deviceLabel: t(locale, 'models.device.server'),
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
  ];

  const troerCards = [
    {
      spec: TROER_LINEUP_SPECS.mini,
      icon: CpuIcon,
      deviceLabel: t(locale, 'models.device.computer'),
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
    {
      spec: TROER_LINEUP_SPECS.pro,
      icon: GlobeIcon,
      deviceLabel: t(locale, 'models.device.computer'),
      badge: t(locale, 'models.troer.pro.badge'),
      status: t(locale, 'models.mini.status'),
      meta: t(locale, 'models.troer.pro.meta'),
      summary: t(locale, 'models.troer.pro.summary'),
      kpiLabels: [
        t(locale, 'models.troer.pro.kpi1'),
        t(locale, 'models.troer.pro.kpi2'),
        t(locale, 'models.troer.pro.kpi3'),
      ],
      points: [
        t(locale, 'models.troer.pro.p1'),
        t(locale, 'models.troer.pro.p2'),
        t(locale, 'models.troer.pro.p3'),
        t(locale, 'models.troer.pro.p4'),
      ],
    },
    {
      spec: TROER_LINEUP_SPECS.max,
      icon: TranslateIcon,
      deviceLabel: t(locale, 'models.device.server'),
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
      title: ROADMAP_CATALOG_MODELS.maxV1.name,
      status: t(locale, 'models.roadmap.step1.status'),
      spec: t(locale, 'models.roadmap.step1.spec', {
        params: CATALOG_METRICS.maxParams,
        sizeInt8: CATALOG_METRICS.maxSizeInt8[locale],
        sizeFp16: CATALOG_METRICS.maxSizeFp16Gb[locale],
      }),
      body: t(locale, 'models.roadmap.step1.body', {
        publicGoldWer: CATALOG_METRICS.maxPublicGoldWer[locale],
        selaouExpert: CATALOG_METRICS.maxSelaouExpertWer[locale],
        gwenedegWer: CATALOG_METRICS.maxGwenedegWer[locale],
        hardNegs: CATALOG_METRICS.maxHardNegsRaw[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.maxV1.huggingface_url,
    },
    {
      number: '02',
      title: ROADMAP_CATALOG_MODELS.proV05.name,
      status: t(locale, 'models.roadmap.step2.status'),
      spec: t(locale, 'models.roadmap.step2.spec', {
        params: CATALOG_METRICS.proParams,
        sizeInt8: CATALOG_METRICS.proSize[locale],
      }),
      body: t(locale, 'models.roadmap.step2.body', {
        selaouExpert: CATALOG_METRICS.proSelaouExpertWer[locale],
        publicGoldWer: CATALOG_METRICS.proPublicGoldWer[locale],
        cv22Wer: CATALOG_METRICS.proCv22Wer[locale],
        cpuSpeed: CATALOG_METRICS.proCpuSpeed[locale],
        gpuSpeed: CATALOG_METRICS.proGpuSpeed[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.proV05.huggingface_url,
    },
    {
      number: '03',
      title: ROADMAP_CATALOG_MODELS.miniV05.name,
      status: t(locale, 'models.roadmap.step3.status'),
      spec: t(locale, 'models.roadmap.step3.spec', {
        params: CATALOG_METRICS.miniParams,
        sizeInt8: CATALOG_METRICS.miniSize[locale],
      }),
      body: t(locale, 'models.roadmap.step3.body', {
        publicGoldWer: CATALOG_METRICS.miniPublicGoldWer[locale],
        selaouExpert: CATALOG_METRICS.miniSelaouExpertWer[locale],
        hardNegs: CATALOG_METRICS.miniHardNegs[locale],
        cpuSpeed: CATALOG_METRICS.miniCpuSpeed[locale],
      }),
      huggingfaceUrl: ROADMAP_CATALOG_MODELS.miniV05.huggingface_url,
    },
  ];

  const nextPillar: ModelPillar =
    MODEL_PILLARS[(MODEL_PILLARS.indexOf(activePillar) + 1) % MODEL_PILLARS.length];
  const otherPillar: ModelPillar =
    MODEL_PILLARS[(MODEL_PILLARS.indexOf(activePillar) + 2) % MODEL_PILLARS.length];

  const pillarTitleMap: Record<ModelPillar, string> = {
    stt: t(locale, 'models.pillars.stt.title'),
    tts: t(locale, 'models.pillars.tts.title'),
    troer: t(locale, 'models.pillars.troer.title'),
  };

  const troerTrackLabelKey: Record<
    (typeof TROER_TRACK_BENCHMARKS)[number]['id'],
    TranslationKey
  > = {
    mutations: 'models.troer.track.mutations',
    terminology: 'models.troer.track.terminology',
    peurunvan: 'models.troer.track.peurunvan',
    gallo: 'models.troer.track.gallo',
  };

  const troerTrackNoteKey: Partial<
    Record<(typeof TROER_TRACK_BENCHMARKS)[number]['id'], TranslationKey>
  > = {
    gallo: 'models.troer.track.galloNote',
  };

  return (
    <div data-models-page="">
      {/* Compact Hero with single segmented sliding-pill selector at its base */}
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

            <div className="mx-auto max-w-[820px] px-4 pt-6 pb-12 text-center sm:px-8 sm:pt-9 sm:pb-15">
              <p className="land-rise inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/20 px-3.5 py-1 text-[11px] font-semibold tracking-[0.09em] text-white/95 uppercase backdrop-blur-md sm:text-[12px]">
                {t(locale, 'models.hero.eyebrow')}
              </p>

              <h1 className="land-rise land-delay-1 mx-auto mt-3.5 max-w-[740px] text-[30px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[46px] md:text-[54px]">
                {t(locale, 'models.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'models.hero.titleHighlight')}</SkyWord>
                {t(locale, 'models.hero.titleAfter')}
              </h1>

              <p className="land-rise land-delay-2 mx-auto mt-3 max-w-[540px] text-[15px] leading-[1.52] text-white/90 sm:text-[17.5px]">
                {t(locale, 'models.hero.subtitle')}
              </p>

              {/* Single obvious Apple/Linear-style segmented control */}
              <ModelsPillarSelector
                locale={locale}
                activePillar={activePillar}
                onSelect={(pillar) => handleSelectPillar(pillar)}
              />
            </div>
          </SkySurface>
        </div>
      </section>

      {/* Three Sondine-inspired WebGL2 SkySurface concept cards introducing STT, TTS & Translator */}
      <ModelsConceptCards
        locale={locale}
        theme={theme}
        activePillar={activePillar}
        onSelect={(pillar) => handleSelectPillar(pillar)}
      />

      {/* Single active interactive narrative stage below the conceptual trio */}
      <section
        id="models-stage-top"
        aria-label={pillarTitleMap[activePillar]}
        className="relative z-10 mx-auto mt-6 max-w-[1060px] scroll-mt-24 px-4 sm:mt-8 sm:px-6"
      >
        <ModelsPillarStage
          locale={locale}
          activePillar={activePillar}
          onNavigate={onNavigate}
        />
      </section>

      <div id="lineup" className="scroll-mt-24">
      {/* Dedicated Pillar Workspace with smooth komz-scene-enter transition */}
      <section
        key={activePillar}
        id={`pillar-panel-${activePillar}`}
        role="tabpanel"
        aria-labelledby={`pillar-tab-${activePillar}`}
        data-active-pillar={activePillar}
        className="komz-scene-enter mx-auto max-w-[1060px] px-5 pt-9 pb-8 sm:px-6 sm:pt-12 sm:pb-12"
      >
        {/* Anchor hook for #stt, #tts, #troer */}
        <span id={activePillar} className="sr-only" aria-hidden="true" />

        {/* COUCHE A — Le choc visuel « Plus léger · Plus rapide · Plus performant » */}
        <div>
          <div className="max-w-[720px]">
            <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
              {t(locale, `models.workspace.${activePillar}.eyebrow`)}
            </p>
            <h2 className="mt-2 text-[28px] leading-[1.12] font-semibold tracking-[-0.034em] text-[var(--text-primary)] sm:text-[40px]">
              {t(locale, `models.workspace.${activePillar}.title`)}
            </h2>
            <p className="mt-3 text-[16px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17.5px]">
              {t(locale, `models.workspace.${activePillar}.subtitle`)}
            </p>
          </div>

          <div
            data-layer-a={activePillar}
            className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5"
          >
            {layerAStats[activePillar].map((stat) => (
              <article
                key={stat.id}
                data-apple-pillar-stat={stat.id}
                className="komz-card-hover relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
                style={{ backgroundImage: stat.glow }}
              >
                <div aria-hidden="true" className={`h-1 w-10 rounded-full ${stat.barClass}`} />
                <p
                  className={`mt-4 text-[38px] leading-none font-semibold tracking-[-0.045em] tabular-nums sm:text-[46px] ${stat.statClass}`}
                >
                  {stat.value}
                </p>
                <p className="mt-3 text-[16px] leading-[1.25] font-semibold tracking-[-0.018em] text-[var(--text-primary)] sm:text-[17px]">
                  {stat.label}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-[1.48] text-[var(--text-secondary)]">
                  {stat.detail}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* COUCHE B — Comparatifs proportionnels + Cartes modèles synthétiques */}
        <div className="mt-10 space-y-6 sm:mt-12 sm:space-y-8">
          {/* Pillar-specific proportional horizontal bar charts */}
          {activePillar === 'stt' && <ModelComparisonCharts locale={locale} />}
          {activePillar === 'tts' && <TtsComparisonCharts locale={locale} />}
          {activePillar === 'troer' && <TroerComparisonCharts locale={locale} />}

          {/* Synthetic Model Cards (Phone / Computer / Server & Studio) */}
          <div className="pt-2">
            <div className="max-w-[660px]">
              <p className="text-[12.5px] font-semibold tracking-[0.03em] text-[var(--signature)] uppercase">
                {t(locale, 'models.cards.eyebrow')}
              </p>
              <h3 className="mt-1.5 text-[24px] leading-[1.16] font-semibold tracking-[-0.028em] text-[var(--text-primary)] sm:text-[30px]">
                {t(locale, `models.cards.${activePillar}.title`)}
              </h3>
            </div>

            {activePillar === 'stt' && (
              <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
                {sttCards.map((card) => {
                  const Icon = card.icon;
                  const { spec } = card;
                  return (
                    <article
                      key={spec.id}
                      data-model-card={spec.id}
                      className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-6 ${
                        spec.featured
                          ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                          : 'bg-[var(--surface-variant)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                              spec.featured
                                ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                                : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5 text-[var(--signature)]" />
                            <span>{card.deviceLabel}</span>
                          </span>

                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                            />
                            <span>{card.status}</span>
                          </span>
                        </div>

                        <div className="mt-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                              spec.featured
                                ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                                : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                            <span>{card.badge}</span>
                          </span>
                        </div>

                        <h4 className="mt-3.5 text-[22px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)]">
                          {spec.name}
                        </h4>
                        <p className="mt-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
                          {card.meta}
                        </p>
                        <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                          {card.summary}
                        </p>

                        <dl className="mt-5 grid grid-cols-3 gap-2 rounded-[18px] bg-[var(--bg)] px-3 py-3">
                          {spec.kpis.map((kpi, index) => (
                            <div key={kpi.id} className="min-w-0">
                              <dt className="text-[10.5px] leading-[1.3] font-medium text-[var(--text-secondary)]">
                                {card.kpiLabels[index]}
                              </dt>
                              <dd className="mt-0.5 text-[13px] leading-[1.25] font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
                                {kpi.value[locale]}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <ul className="mt-5 space-y-2">
                          {card.points.map((pointText) => (
                            <li
                              key={pointText}
                              className="flex items-start gap-2 text-[13.5px] leading-[1.48] text-[var(--text-secondary)]"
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

                        {spec.huggingfaceUrl && (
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
                              <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                              <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                            </a>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {activePillar === 'tts' && (
              <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
                {ttsCards.map((card) => {
                  const Icon = card.icon;
                  const { spec } = card;
                  return (
                    <article
                      key={spec.id}
                      data-model-card={spec.id}
                      className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-7 ${
                        spec.featured
                          ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[#e28336]'
                          : 'bg-[var(--surface-variant)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                            <Icon className="h-3.5 w-3.5 text-[#d96b27] dark:text-[#f5a25d]" />
                            <span>{card.deviceLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                            />
                            <span>
                              {card.status} · v{spec.version}
                            </span>
                          </span>
                        </div>

                        <div className="mt-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                              spec.featured
                                ? 'komz-frame-sunset text-white'
                                : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                            <span>{card.badge}</span>
                          </span>
                        </div>

                        <h4 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)]">
                          {spec.name}
                        </h4>
                        <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                          {card.meta}
                        </p>
                        <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                          {card.summary}
                        </p>

                        <dl className="mt-5 grid grid-cols-3 gap-2 rounded-[18px] bg-[var(--bg)] px-3 py-3">
                          {spec.kpis.map((kpi, index) => (
                            <div key={kpi.id} className="min-w-0">
                              <dt className="text-[10.5px] leading-[1.3] font-medium text-[var(--text-secondary)]">
                                {card.kpiLabels[index]}
                              </dt>
                              <dd className="mt-0.5 text-[13px] leading-[1.25] font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                                {kpi.value[locale]}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <ul className="mt-5 space-y-2">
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
                            <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                            <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {activePillar === 'troer' && (
              <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
                {troerCards.map((card) => {
                  const Icon = card.icon;
                  const { spec } = card;
                  return (
                    <article
                      key={spec.id}
                      data-model-card={spec.id}
                      className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-5 sm:p-6 ${
                        spec.featured
                          ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[#6d5ce0]'
                          : 'bg-[var(--surface-variant)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)]">
                            <Icon className="h-3.5 w-3.5 text-[#5b4cd6] dark:text-[#a599ff]" />
                            <span>{card.deviceLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                            />
                            <span>
                              {card.status} · v{spec.version}
                            </span>
                          </span>
                        </div>

                        <div className="mt-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
                              spec.featured
                                ? 'komz-frame-twilight text-white'
                                : 'bg-[var(--bg)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {spec.featured && <StarIcon className="h-3 w-3 shrink-0" />}
                            <span>{card.badge}</span>
                          </span>
                        </div>

                        <h4 className="mt-3.5 text-[23px] leading-[1.2] font-semibold tracking-[-0.026em] text-[var(--text-primary)]">
                          {spec.name}
                        </h4>
                        <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                          {card.meta}
                        </p>
                        <p className="mt-3 text-[14px] leading-[1.58] text-[var(--text-secondary)]">
                          {card.summary}
                        </p>

                        <dl className="mt-5 grid grid-cols-3 gap-2 rounded-[18px] bg-[var(--bg)] px-3 py-3">
                          {spec.kpis.map((kpi, index) => (
                            <div key={kpi.id} className="min-w-0">
                              <dt className="text-[10.5px] leading-[1.3] font-medium text-[var(--text-secondary)]">
                                {card.kpiLabels[index]}
                              </dt>
                              <dd className="mt-0.5 text-[13px] leading-[1.25] font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums sm:text-[13.5px]">
                                {kpi.value[locale]}
                              </dd>
                            </div>
                          ))}
                        </dl>

                        <ul className="mt-5 space-y-2">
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
                            <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                            <ArrowUpRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* COUCHE C — Détails techniques & tableaux complets (pour curieux & chercheurs) */}
        <details
          data-tech-details={activePillar}
          className="group mt-10 rounded-[26px] border border-[var(--border)] bg-[var(--surface-variant)] p-5 shadow-[var(--shadow-sm)] sm:mt-12 sm:p-6"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
            <div>
              <p className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--signature)] uppercase">
                {t(locale, 'models.details.eyebrow')}
              </p>
              <p className="mt-1 text-[17px] font-semibold tracking-[-0.018em] text-[var(--text-primary)] sm:text-[19px]">
                {t(locale, 'models.details.toggleTitle')}
              </p>
              <p className="mt-0.5 text-[13.5px] text-[var(--text-secondary)]">
                {t(locale, `models.details.${activePillar}.toggleSub`)}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-transform group-open:rotate-180">
              <ChevronDownIcon className="h-4.5 w-4.5" />
            </span>
          </summary>

          <div className="mt-6 space-y-8 border-t border-[var(--border)] pt-6">
            {activePillar === 'stt' && (
              <>
                {/* Complete STT Benchmark table */}
                <div>
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                    {t(locale, 'models.benchmarks.title')}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.58] text-[var(--text-secondary)]">
                    {t(locale, 'models.benchmarks.explain')}
                  </p>
                  <p className="mt-2 text-[12px] font-medium text-[var(--text-secondary)] lg:hidden">
                    {t(locale, 'models.benchmarks.scrollHint')}
                  </p>
                  <div
                    data-benchmark-scroll
                    className="mt-3 overflow-x-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)]"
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
                            <th
                              scope="row"
                              className="py-3.5 pr-2 pl-4 font-semibold text-[var(--text-primary)]"
                            >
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
                              <div className="font-semibold text-[var(--text-primary)]">
                                {row.params}
                              </div>
                              <div className="text-[10.5px] text-[var(--text-secondary)]">
                                {row.size[locale]}
                              </div>
                            </td>
                            <td className="px-2 py-3.5 whitespace-nowrap">
                              <div
                                className={`font-semibold ${
                                  row.isFeatured
                                    ? 'text-[var(--signature)]'
                                    : 'text-[var(--text-primary)]'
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
                                  row.isFeatured
                                    ? 'text-[var(--signature)]'
                                    : 'text-[var(--text-primary)]'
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
                              {!row.isBaseline ? (
                                <span className="inline-flex items-center rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                                  {row.hardNegs[locale]}
                                </span>
                              ) : (
                                <span className="text-[var(--text-secondary)]">
                                  {row.hardNegs[locale]}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Legacy archives (v1, v2, v3) */}
                <div>
                  <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {t(locale, 'models.archives.toggle')}
                  </h4>
                  <p className="mt-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                    {t(locale, 'models.archives.subtitle')}
                  </p>
                  <div className="mt-3 overflow-x-auto rounded-[18px] border border-[var(--border)] bg-[var(--bg)]">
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
                            <th
                              scope="row"
                              className="px-4 py-3 font-semibold text-[var(--text-primary)]"
                            >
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
                </div>

                {/* 6 Dialects, Corpus evolution & Reliability */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <article className="rounded-[22px] bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                        <RadioWaveIcon className="h-4.5 w-4.5" />
                      </span>
                      <h4 className="text-[17px] font-semibold text-[var(--text-primary)]">
                        {t(locale, 'models.corpus.dialects.title')}
                      </h4>
                    </div>
                    <p className="mt-2.5 text-[13.5px] leading-[1.58] text-[var(--text-secondary)]">
                      {t(locale, 'models.corpus.dialects.body')}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {dialects.map((dialectKey) => (
                        <span
                          key={dialectKey}
                          className="rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12.5px] font-semibold text-[var(--text-primary)]"
                        >
                          {t(locale, dialectKey)}
                        </span>
                      ))}
                    </div>
                    <ol className="mt-4 space-y-2.5 border-t border-[var(--border)] pt-4">
                      {corpusVersions.map((ver) => (
                        <li
                          key={ver.id}
                          className={`rounded-[14px] p-3 ${
                            ver.active
                              ? 'bg-[var(--bg)] ring-1 ring-[var(--signature)]/40'
                              : 'bg-[var(--surface-variant)]/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[12.5px] font-bold text-[var(--text-primary)]">
                              {t(locale, ver.labelKey)}
                            </span>
                            <span className="rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                              {t(locale, ver.tagKey)}
                            </span>
                          </div>
                          <p className="mt-1 text-[12.5px] leading-[1.5] text-[var(--text-secondary)]">
                            {t(locale, ver.detailKey)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </article>

                  <article className="space-y-4 rounded-[22px] bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                        <ShieldOfflineIcon className="h-4.5 w-4.5" />
                      </span>
                      <h4 className="text-[17px] font-semibold text-[var(--text-primary)]">
                        {t(locale, 'models.corpus.reallife.title')}
                      </h4>
                    </div>
                    <p className="text-[13.5px] leading-[1.58] text-[var(--text-secondary)]">
                      {t(locale, 'models.corpus.reallife.body')}
                    </p>
                    <div className="rounded-[16px] bg-[var(--surface-variant)] p-4">
                      <span className="inline-flex rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                        {t(locale, 'models.corpus.bilingual.badge', {
                          radioFr: CATALOG_METRICS.miniRadioFr[locale],
                        })}
                      </span>
                      <h5 className="mt-2 text-[15px] font-semibold text-[var(--text-primary)]">
                        {t(locale, 'models.corpus.bilingual.title')}
                      </h5>
                      <p className="mt-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                        {t(locale, 'models.corpus.bilingual.body')}
                      </p>
                    </div>
                    <div className="rounded-[16px] bg-[var(--surface-variant)] p-4">
                      <span className="inline-flex rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                        {t(locale, 'models.corpus.hallucination.badge')}
                      </span>
                      <h5 className="mt-2 text-[15px] font-semibold text-[var(--text-primary)]">
                        {t(locale, 'models.corpus.hallucination.title')}
                      </h5>
                      <p className="mt-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                        {t(locale, 'models.corpus.hallucination.body')}
                      </p>
                    </div>
                  </article>
                </div>

                {/* v4 Roadmap */}
                <div>
                  <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {t(locale, 'models.roadmap.title')}
                  </h4>
                  <ol className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {roadmapSteps.map((step) => (
                      <li
                        key={step.number}
                        className="flex flex-col justify-between rounded-[20px] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[12px] font-bold text-[var(--signature)]">
                              {step.number}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                              <CheckIcon className="h-3 w-3 text-[var(--signature)]" />
                              <span>{step.status}</span>
                            </span>
                          </div>
                          <h5 className="mt-2.5 text-[17px] font-semibold text-[var(--text-primary)]">
                            {step.title}
                          </h5>
                          <p className="mt-1 font-mono text-[11.5px] text-[var(--text-secondary)]">
                            {step.spec}
                          </p>
                          <p className="mt-2 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                            {step.body}
                          </p>
                        </div>
                        {step.huggingfaceUrl && (
                          <div className="mt-3 border-t border-[var(--border)] pt-3">
                            <a
                              href={step.huggingfaceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--signature)] hover:opacity-80"
                            >
                              <span>{t(locale, 'models.compare.openHfRepo')}</span>
                              <ArrowUpRightIcon className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}

            {activePillar === 'tts' && (
              <div>
                <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {t(locale, 'models.tts.table.caption')}
                </h3>
                <div className="mt-3 overflow-x-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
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
                          <th
                            scope="row"
                            className="py-3.5 pr-2 pl-4 font-semibold text-[var(--text-primary)]"
                          >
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
                          <td className="px-2 py-3.5 text-[var(--text-secondary)]">
                            {row.mode[locale]}
                          </td>
                          <td
                            className={`px-2 py-3.5 font-semibold whitespace-nowrap ${
                              row.isFeatured
                                ? 'text-[var(--signature)]'
                                : 'text-[var(--text-primary)]'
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
                <p className="mt-3 text-[12.5px] leading-[1.55] text-[var(--text-secondary)]">
                  {t(locale, 'models.tts.table.footnote')}
                </p>

                {TTS_ARCHIVE_ROWS.length > 0 && (
                  <div className="mt-6 border-t border-[var(--border)] pt-6">
                    <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                      {t(locale, 'models.tts.archives.title')}
                    </h4>
                    <p className="mt-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                      {t(locale, 'models.tts.archives.subtitle')}
                    </p>
                    <div
                      data-tts-archives=""
                      className="mt-3 overflow-x-auto rounded-[18px] border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <table className="w-full min-w-[540px] border-collapse text-left text-[13px] tabular-nums">
                        <thead>
                          <tr className="border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-secondary)]">
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.table.model')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.tts.table.composite')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.tts.table.mode')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.table.repository')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)] text-[var(--text-secondary)]">
                          {TTS_ARCHIVE_ROWS.map((row) => (
                            <tr key={row.id}>
                              <th
                                scope="row"
                                className="px-4 py-3 font-semibold text-[var(--text-primary)]"
                              >
                                {row.name}
                              </th>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.composite[locale]}
                              </td>
                              <td className="px-4 py-3">{row.note[locale]}</td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <a
                                  href={row.huggingfaceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group inline-flex items-center gap-1 font-semibold text-[var(--signature)] transition-opacity hover:opacity-80"
                                >
                                  <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                                  <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </a>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activePillar === 'troer' && (
              <div>
                <h3 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {t(locale, 'models.troer.table.caption')}
                </h3>
                <div className="mt-3 overflow-x-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)]">
                  <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px] tabular-nums">
                    <caption className="sr-only">{t(locale, 'models.troer.table.caption')}</caption>
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[11px] font-semibold text-[var(--text-secondary)]">
                        <th scope="col" className="py-3.5 pr-2 pl-4">
                          {t(locale, 'models.troer.table.system')}
                        </th>
                        <th scope="col" className="px-2 py-3.5">
                          {t(locale, 'models.troer.table.bouquet')}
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
                        const isTop = sys.id === 'troer-max-v0.5';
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
                            <th
                              scope="row"
                              className="py-3.5 pr-2 pl-4 font-semibold text-[var(--text-primary)]"
                            >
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
                                    #1 BOUQuET
                                  </span>
                                )}
                              </div>
                            </th>
                            <td
                              className={`px-2 py-3.5 font-semibold whitespace-nowrap ${
                                isSynapsr
                                  ? 'text-[var(--signature)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {sys.bouquetChrf !== undefined && sys.bouquetChrf !== null
                                ? formatChartNumber(sys.bouquetChrf, locale, 2)
                                : '—'}
                            </td>
                            <td
                              className={`px-2 py-3.5 font-semibold whitespace-nowrap ${
                                isSynapsr
                                  ? 'text-[var(--signature)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {sys.unsupported
                                ? t(locale, 'models.troer.compare.unsupportedFull')
                                : formatChartNumber(sys.globalChrf, locale, 2)}
                            </td>
                            <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                              {sys.unsupported
                                ? '—'
                                : formatChartNumber(sys.bretonChrf, locale, 2)}
                            </td>
                            <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                              {sys.brFrChrf !== null
                                ? formatChartNumber(sys.brFrChrf, locale, 1)
                                : '—'}
                            </td>
                            <td className="px-2 py-3.5 whitespace-nowrap text-[var(--text-primary)]">
                              {sys.frBrChrf !== null
                                ? formatChartNumber(sys.frBrChrf, locale, 1)
                                : '—'}
                            </td>
                            <td
                              className={`py-3.5 pr-4 pl-2 whitespace-nowrap ${
                                sys.galloChrf !== null
                                  ? 'font-semibold text-[var(--signature)]'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {sys.galloChrf !== null
                                ? formatChartNumber(sys.galloChrf, locale, 2)
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-[12.5px] leading-[1.55] text-[var(--text-secondary)]">
                  {t(locale, 'models.troer.compare.methodology')}
                </p>

                {/* BrezhBench tracks breakdown (researcher detail) */}
                <div className="mt-6 border-t border-[var(--border)] pt-6">
                  <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    {t(locale, 'models.troer.compare.tab.tracks')} · BrezhBench v1
                  </h4>
                  <div data-troer-tracks="" className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {TROER_TRACK_BENCHMARKS.map((track) => {
                      const noteKey = troerTrackNoteKey[track.id];
                      const subParts: string[] = [];
                      if (track.proV02 !== null) {
                        subParts.push(`Pro v0.2 : ${formatChartNumber(track.proV02, locale, 2)}`);
                      }
                      if (track.miniV02 !== null) {
                        subParts.push(`Mini v0.2 : ${formatChartNumber(track.miniV02, locale, 2)}`);
                      }
                      return (
                        <div
                          key={track.id}
                          className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                              {t(locale, troerTrackLabelKey[track.id])}
                            </span>
                            <span className="text-[14px] font-semibold text-[var(--signature)] tabular-nums">
                              {formatChartNumber(track.maxV05, locale, 2)} chrF++
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-variant)]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]"
                              style={{ width: `${Math.min(100, track.maxV05)}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                            <span>
                              {subParts.length > 0 ? subParts.join(' · ') : 'Troer Max v0.5'}
                            </span>
                            {noteKey && (
                              <span className="font-medium text-[var(--signature)]">
                                {t(locale, noteKey)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Troer legacy archives (v0.1 – v0.4) */}
                {TROER_ARCHIVE_ROWS.length > 0 && (
                  <div className="mt-6 border-t border-[var(--border)] pt-6">
                    <h4 className="text-[16px] font-semibold text-[var(--text-primary)]">
                      {t(locale, 'models.troer.archives.title')}
                    </h4>
                    <p className="mt-1 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
                      {t(locale, 'models.troer.archives.subtitle')}
                    </p>
                    <div
                      data-troer-archives=""
                      className="mt-3 overflow-x-auto rounded-[18px] border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <table className="w-full min-w-[660px] border-collapse text-left text-[13px] tabular-nums">
                        <thead>
                          <tr className="border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-secondary)]">
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.table.model')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.troer.table.bouquet')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.troer.table.global')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.troer.table.breton')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.troer.table.gallo')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.troer.table.fidelity')}
                            </th>
                            <th scope="col" className="px-4 py-2.5">
                              {t(locale, 'models.table.repository')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)] text-[var(--text-secondary)]">
                          {TROER_ARCHIVE_ROWS.map((row) => (
                            <tr key={row.id}>
                              <th
                                scope="row"
                                className="px-4 py-3 font-semibold text-[var(--text-primary)]"
                              >
                                {row.name}
                              </th>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.bouquetChrf[locale]}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.globalChrf[locale]}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.bretonChrf[locale]}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.galloChrf[locale]}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {row.grammarPct[locale]}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <a
                                  href={row.huggingfaceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group inline-flex items-center gap-1 font-semibold text-[var(--signature)] transition-opacity hover:opacity-80"
                                >
                                  <span>{t(locale, 'models.lineup.huggingfaceCta')}</span>
                                  <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </a>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </details>

        {/* Discreet bottom relay link to switch pillars without scrolling back up */}
        <div
          data-pillar-relay=""
          className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-5 py-4"
        >
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'models.stage.relayLabel')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-pillar-relay-btn={nextPillar}
              onClick={() => handleSelectPillar(nextPillar, true)}
              className="group inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <span>{pillarTitleMap[nextPillar]}</span>
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              data-pillar-relay-btn={otherPillar}
              onClick={() => handleSelectPillar(otherPillar, true)}
              className="group inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
            >
              <span>{pillarTitleMap[otherPillar]}</span>
              <ArrowRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Cross-pillar Cloud API & Contribution banners */}
      <section className="mx-auto max-w-[1060px] space-y-6 px-5 pt-4 pb-12 sm:px-6 sm:pb-16">
        {/* Komz Cloud API callout banner */}
        <div className="relative overflow-hidden rounded-[26px] bg-[var(--surface-variant)] p-6 ring-1 ring-[var(--signature)]/30 sm:p-8">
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

        {/* Contribution & open-source links banner */}
        <div className="relative overflow-hidden rounded-[26px] bg-[var(--surface-variant)] p-6 sm:p-8">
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

              <a
                href={aboutHref}
                onClick={handleInternalClick(aboutHref)}
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[13px] font-semibold text-[var(--signature)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'nav.about')}</span>
                <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
