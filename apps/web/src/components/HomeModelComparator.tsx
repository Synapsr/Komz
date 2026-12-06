import { useState, type MouseEvent } from 'react';
import { LINEUP_SPECS } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { ArrowRightIcon, CloudIcon, CpuIcon, GlobeIcon, ServerIcon, SpeakerWaveIcon } from './Icons';

export interface HomeModelComparatorProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

type MetricKey = 'accuracy' | 'speed' | 'lightness';

const METRIC_KEYS: readonly MetricKey[] = ['accuracy', 'speed', 'lightness'] as const;

/**
 * Clean, human-friendly interactive showcase of the Komz v4 lineup on the Home page.
 * Focuses on intuitive comparison (Accuracy, Speed, Lightness) without technical jargon;
 * links straight to /models for visitors who want to dive into full benchmarks.
 */
export function HomeModelComparator({ locale, onNavigate }: HomeModelComparatorProps) {
  const [metric, setMetric] = useState<MetricKey>('accuracy');

  const modelsHref = getLocalizedPath(locale, 'models');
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
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proAccuracy'),
        barPercent: 90,
        isTop: false,
      },
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniAccuracy'),
        barPercent: 86,
        isTop: false,
      },
    ],
    speed: [
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniSpeed'),
        barPercent: 100,
        isTop: true,
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proSpeed'),
        barPercent: 72,
        isTop: false,
      },
      {
        id: 'max',
        name: LINEUP_SPECS.max.name,
        icon: ServerIcon,
        role: t(locale, 'comparator.role.max'),
        label: t(locale, 'comparator.value.maxSpeed'),
        barPercent: 64,
        isTop: false,
      },
    ],
    lightness: [
      {
        id: 'mini',
        name: LINEUP_SPECS.mini.name,
        icon: CpuIcon,
        role: t(locale, 'comparator.role.mini'),
        label: t(locale, 'comparator.value.miniLightness'),
        barPercent: 100,
        isTop: true,
      },
      {
        id: 'max',
        name: LINEUP_SPECS.max.name,
        icon: ServerIcon,
        role: t(locale, 'comparator.role.max'),
        label: t(locale, 'comparator.value.maxLightness'),
        barPercent: 48,
        isTop: false,
      },
      {
        id: 'pro',
        name: LINEUP_SPECS.pro.name,
        icon: GlobeIcon,
        role: t(locale, 'comparator.role.pro'),
        label: t(locale, 'comparator.value.proLightness'),
        barPercent: 42,
        isTop: false,
      },
    ],
  };

  const rows = rowsByMetric[metric];

  return (
    <section
      id="models-overview"
      data-home-comparator=""
      aria-labelledby="comparator-heading"
      className="mx-auto max-w-[1040px] scroll-mt-20 px-6 py-14 sm:py-20"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div data-reveal="" className="max-w-[580px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'comparator.eyebrow')}
          </p>
          <h2
            id="comparator-heading"
            className="mt-2.5 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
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
            className="group inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-[13.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            <span>{t(locale, 'comparator.ctaModels')}</span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href={cloudHref}
            onClick={handleInternalClick(cloudHref)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-4 py-2 text-[13.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <CloudIcon className="h-4 w-4 text-[var(--signature)]" />
            <span>{t(locale, 'comparator.ctaCloud')}</span>
          </a>
        </div>
      </div>

      {/* Simple 3-pill toggle + calm animated bars */}
      <div
        data-reveal=""
        data-reveal-delay="1"
        className="mt-8 rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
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
                className={`rounded-[20px] p-4 transition-colors sm:px-5 sm:py-4.5 ${
                  row.isTop
                    ? 'bg-[var(--signature-subtle)]/45 ring-1 ring-[var(--signature)]/35'
                    : 'bg-[var(--surface-variant)]/75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${
                        row.isTop
                          ? 'bg-[var(--signature)] text-[var(--text-on-signature)]'
                          : 'bg-[var(--bg)] text-[var(--signature)] shadow-[var(--shadow-sm)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <span className="text-[15.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                        {row.name}
                      </span>
                      <p className="text-[13px] text-[var(--text-secondary)]">{row.role}</p>
                    </div>
                  </div>

                  <span
                    className={`text-[14px] font-semibold ${
                      row.isTop ? 'text-[var(--signature)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {row.label}
                  </span>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${
                      row.isTop
                        ? 'bg-gradient-to-r from-[var(--signature-deep)] via-[var(--signature-mid)] to-[var(--signature-bright)]'
                        : 'bg-[var(--signature)]/50'
                    }`}
                    style={{ width: `${row.barPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Upcoming Breton voice synthesis teaser */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-dashed border-[var(--signature)]/35 bg-[var(--surface-variant)]/50 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--signature)] shadow-[var(--shadow-sm)]">
              <SpeakerWaveIcon className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Komz TTS v1
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
                  <span
                    aria-hidden="true"
                    className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                  />
                  <span>{t(locale, 'cloud.models.statusComingSoon')}</span>
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
                {t(locale, 'comparator.ttsTeaser')}
              </p>
            </div>
          </div>

          <a
            href={getLocalizedPath(locale, 'cloud', '#request-access')}
            onClick={handleInternalClick(getLocalizedPath(locale, 'cloud', '#request-access'))}
            className="group inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--signature)] hover:underline"
          >
            <span>{t(locale, 'comparator.ttsCta')}</span>
            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
