import { useState, type MouseEvent } from 'react';
import { CATALOG_METRICS, LINEUP_SPECS } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import {
  ArrowRightIcon,
  CloudIcon,
  CpuIcon,
  GlobeIcon,
  MicIcon,
  ServerIcon,
  SpeakerWaveIcon,
  TranslateIcon,
} from './Icons';

export interface HomeModelComparatorProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

type MetricKey = 'accuracy' | 'speed' | 'lightness';

const METRIC_KEYS: readonly MetricKey[] = ['accuracy', 'speed', 'lightness'] as const;

/**
 * Colorful, Apple-keynote style lineup comparator on the Home page.
 * Highlights concrete human numbers (48× faster, 9× lighter, #1 accuracy) with
 * distinct vibrant color bars per model, plus a Sondine-inspired sunset-to-cerulean
 * Cloud API & Komz TTS banner below.
 */
export function HomeModelComparator({ locale, onNavigate }: HomeModelComparatorProps) {
  const [metric, setMetric] = useState<MetricKey>('accuracy');

  const modelsHref = getLocalizedPath(locale, 'models');
  const modelsSttHref = getLocalizedPath(locale, 'models', '#lineup');
  const modelsTtsHref = getLocalizedPath(locale, 'models', '#tts');
  const modelsTroerHref = getLocalizedPath(locale, 'models', '#troer');
  const cloudHref = getLocalizedPath(locale, 'cloud');

  const handleInternalClick = (target: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigate ||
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

  interface RowEntry {
    id: 'mini' | 'pro' | 'max';
    name: string;
    icon: typeof CpuIcon;
    role: string;
    label: string;
    barPercent: number;
    isTop: boolean;
    barClass: string;
    badgeBg: string;
    statClass: string;
  }

  const rowsByMetric: Record<MetricKey, readonly RowEntry[]> = {
    accuracy: [
      {
        id: 'max',
        name: LINEUP_SPECS.max.name,
        icon: ServerIcon,
        role: t(locale, 'comparator.role.max'),
        label: t(locale, 'comparator.value.maxAccuracy'),
        barPercent: 100,
        isTop: true,
        barClass: 'komz-frame-sunset',
        badgeBg: 'komz-frame-sunset text-white',
        statClass: 'komz-stat-sunset',
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proAccuracy'),
        barPercent: 90,
        isTop: false,
        barClass: 'komz-frame-twilight',
        badgeBg: 'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]',
        statClass: 'text-[#4738b8] dark:text-[#c4b5fd]',
      },
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniAccuracy'),
        barPercent: 86,
        isTop: false,
        barClass: 'komz-frame-ocean',
        badgeBg: 'bg-[var(--signature-subtle)] text-[var(--signature)]',
        statClass: 'text-[var(--signature)]',
      },
    ],
    speed: [
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniSpeed', {
          ratio: String(CATALOG_METRICS.cpuRatio),
        }),
        barPercent: 100,
        isTop: true,
        barClass: 'komz-frame-ocean',
        badgeBg: 'komz-frame-ocean text-white',
        statClass: 'komz-stat-ocean',
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proSpeed'),
        barPercent: 72,
        isTop: false,
        barClass: 'komz-frame-twilight',
        badgeBg: 'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]',
        statClass: 'text-[#4738b8] dark:text-[#c4b5fd]',
      },
      {
        id: 'max',
        name: LINEUP_SPECS.max.name,
        icon: ServerIcon,
        role: t(locale, 'comparator.role.max'),
        label: t(locale, 'comparator.value.maxSpeed'),
        barPercent: 64,
        isTop: false,
        barClass: 'komz-frame-sunset',
        badgeBg: 'bg-[#fef0e2] text-[#9a4612] dark:bg-[#382315] dark:text-[#f5b36d]',
        statClass: 'text-[#c25b19] dark:text-[#f5b36d]',
      },
    ],
    lightness: [
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniLightness', {
          ratio: String(CATALOG_METRICS.sizeRatio),
        }),
        barPercent: 100,
        isTop: true,
        barClass: 'komz-frame-emerald',
        badgeBg: 'komz-frame-emerald text-white',
        statClass: 'komz-stat-emerald',
      },
      {
        id: 'max',
        name: LINEUP_SPECS.max.name,
        icon: ServerIcon,
        role: t(locale, 'comparator.role.max'),
        label: t(locale, 'comparator.value.maxLightness'),
        barPercent: 52,
        isTop: false,
        barClass: 'komz-frame-sunset',
        badgeBg: 'bg-[#fef0e2] text-[#9a4612] dark:bg-[#382315] dark:text-[#f5b36d]',
        statClass: 'text-[#c25b19] dark:text-[#f5b36d]',
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proLightness'),
        barPercent: 46,
        isTop: false,
        barClass: 'komz-frame-twilight',
        badgeBg: 'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]',
        statClass: 'text-[#4738b8] dark:text-[#c4b5fd]',
      },
    ],
  };

  const rows = rowsByMetric[metric];

  return (
    <section
      id="models-overview"
      data-home-comparator=""
      aria-labelledby="comparator-heading"
      className="mx-auto max-w-[1060px] scroll-mt-20 px-6 py-14 sm:py-20"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div data-reveal="" className="max-w-[580px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'comparator.eyebrow')}
          </p>
          <h2
            id="comparator-heading"
            className="mt-2.5 text-[30px] leading-[1.12] font-semibold tracking-[-0.034em] text-[var(--text-primary)] sm:text-[40px]"
          >
            {t(locale, 'comparator.title')}
          </h2>
          <p className="mt-3 text-[16px] leading-[1.6] text-[var(--text-secondary)]">
            {t(locale, 'comparator.subtitle')}
          </p>
        </div>

        <div data-reveal="" className="flex flex-wrap items-center gap-2.5">
          <a
            href={modelsHref}
            onClick={handleInternalClick(modelsHref)}
            className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-[13.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            <span>{t(locale, 'comparator.ctaModels')}</span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href={cloudHref}
            onClick={handleInternalClick(cloudHref)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-4 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <CloudIcon className="h-4 w-4 text-[var(--signature)]" />
            <span>{t(locale, 'comparator.ctaCloud')}</span>
          </a>
        </div>
      </div>

      {/* Interactive 3-pill toggle + vibrant gradient bars */}
      <div
        data-reveal=""
        data-reveal-delay="1"
        className="mt-8 rounded-[30px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <div
          role="tablist"
          aria-label={t(locale, 'comparator.tablistLabel')}
          className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[var(--surface-variant)] p-1"
        >
          {METRIC_KEYS.map((key) => {
            const selected = metric === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                data-comparator-metric={key}
                onClick={() => setMetric(key)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-semibold transition-all ${
                  selected
                    ? 'bg-[var(--bg)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, `comparator.metric.${key}`)}
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-3.5">
          {rows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.id}
                data-comparator-row={row.id}
                className={`rounded-[22px] p-4 transition-colors sm:px-5 sm:py-4.5 ${
                  row.isTop
                    ? 'bg-[var(--bg)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)]'
                    : 'bg-[var(--surface-variant)]/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${row.badgeBg}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <span className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                        {row.name}
                      </span>
                      <p className="text-[13px] text-[var(--text-secondary)]">{row.role}</p>
                    </div>
                  </div>

                  <span
                    className={`text-[15.5px] font-semibold tracking-[-0.015em] tabular-nums ${row.statClass}`}
                  >
                    {row.label}
                  </span>
                </div>

                <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-variant)]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${row.barClass}`}
                    style={{ width: `${row.barPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Complete Synapsr Breton AI Suite — 3 open-weights pillars (less is more) */}
      <div
        data-ai-suite=""
        data-reveal=""
        data-reveal-delay="2"
        className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {[
          {
            id: 'stt',
            href: modelsSttHref,
            icon: MicIcon,
            badgeBg: 'komz-frame-ocean text-white',
            tag: t(locale, 'suite.stt.tag'),
            title: t(locale, 'suite.stt.title'),
            body: t(locale, 'suite.stt.body'),
            stat: t(locale, 'suite.stt.stat', { ratio: String(CATALOG_METRICS.cpuRatio) }),
          },
          {
            id: 'tts',
            href: modelsTtsHref,
            icon: SpeakerWaveIcon,
            badgeBg: 'komz-frame-sunset text-white',
            tag: t(locale, 'suite.tts.tag'),
            title: t(locale, 'suite.tts.title'),
            body: t(locale, 'suite.tts.body'),
            stat: t(locale, 'suite.tts.stat'),
          },
          {
            id: 'troer',
            href: modelsTroerHref,
            icon: TranslateIcon,
            badgeBg: 'komz-frame-twilight text-white',
            tag: t(locale, 'suite.troer.tag'),
            title: t(locale, 'suite.troer.title'),
            body: t(locale, 'suite.troer.body'),
            stat: t(locale, 'suite.troer.stat'),
          },
        ].map((pillar) => {
          const PillarIcon = pillar.icon;
          return (
            <a
              key={pillar.id}
              href={pillar.href}
              onClick={handleInternalClick(pillar.href)}
              data-suite-pillar={pillar.id}
              className="komz-card-hover group flex flex-col justify-between rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] hover:border-[var(--signature)]/45"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${pillar.badgeBg}`}
                  >
                    <PillarIcon className="h-4.5 w-4.5" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                    />
                    <span>{pillar.tag}</span>
                  </span>
                </div>

                <h3 className="mt-4 text-[18px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[var(--text-secondary)]">
                  {pillar.body}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[12.5px] font-semibold text-[var(--signature)]">
                <span className="tabular-nums">{pillar.stat}</span>
                <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>
          );
        })}
      </div>

      {/* Sondine-inspired vibrant Sunset-to-Cerulean Cloud & Open-Weights Suite banner */}
      <div
        data-reveal=""
        data-reveal-delay="3"
        className="komz-frame-sunset komz-grain mt-7 overflow-hidden rounded-[30px] p-7 shadow-[var(--shadow-md)] sm:p-10"
      >
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-[560px]">
            <div className="inline-flex items-center gap-2 rounded-full bg-black/18 px-3.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
              <SpeakerWaveIcon className="h-3.5 w-3.5" />
              <span>{t(locale, 'comparator.bannerBadge')}</span>
            </div>
            <h3 className="mt-3.5 text-[26px] leading-[1.12] font-semibold tracking-[-0.032em] text-[#091c24] sm:text-[34px] dark:text-white">
              {t(locale, 'comparator.bannerTitle')}
            </h3>
            <p className="mt-2.5 text-[15.5px] leading-[1.58] text-[#0b2430]/85 dark:text-white/90">
              {t(locale, 'comparator.ttsTeaser')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={cloudHref}
              onClick={handleInternalClick(cloudHref)}
              className="group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 py-3 text-[14.5px] font-semibold text-[#0A0A0B] shadow-[var(--shadow-md)] transition-transform hover:bg-[#F5F5F7] active:scale-[0.98]"
            >
              <span>{t(locale, 'comparator.ttsCta')}</span>
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
