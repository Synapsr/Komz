import type { MouseEvent } from 'react';
import { CATALOG_METRICS, LINEUP_SPECS } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import {
  ArrowRightIcon,
  CloudIcon,
  DesktopIcon,
  MicIcon,
  PhoneIcon,
  ServerIcon,
  SpeakerWaveIcon,
  TranslateIcon,
} from './Icons';

export interface HomeModelComparatorProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

/**
 * Clean Apple-keynote "Which model for you?" lineup on the Home page.
 * Zero arbitrary hardcoded bars: 3 device-matched cards each with 1 real verified metric,
 * followed by the 3 open-weights AI pillars and the single Home Cloud API banner.
 */
export function HomeModelComparator({ locale, onNavigate }: HomeModelComparatorProps) {
  const modelsHref = getLocalizedPath(locale, 'models');
  const modelsSttHref = getLocalizedPath(locale, 'models', '#stt');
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

  const deviceCards = [
    {
      id: 'mini' as const,
      name: LINEUP_SPECS.mini.name,
      icon: PhoneIcon,
      role: t(locale, 'comparator.role.mini'),
      stat: t(locale, 'comparator.card.mini.stat', { ratio: String(CATALOG_METRICS.cpuRatio) }),
      sub: t(locale, 'comparator.card.mini.sub', {
        size: CATALOG_METRICS.miniSize[locale],
        speed: CATALOG_METRICS.miniCpuSpeed[locale],
      }),
      desc: t(locale, 'comparator.card.mini.desc'),
      featured: true,
      statClass: 'komz-stat-ocean',
      barClass: 'komz-frame-ocean',
      iconClass: 'komz-frame-ocean text-white',
    },
    {
      id: 'pro' as const,
      name: LINEUP_SPECS.pro.name,
      icon: DesktopIcon,
      role: t(locale, 'comparator.role.pro'),
      stat: t(locale, 'comparator.card.pro.stat', {
        ratio: String(CATALOG_METRICS.proCpuRatio),
      }),
      sub: t(locale, 'comparator.card.pro.sub', {
        size: CATALOG_METRICS.proSize[locale],
        speed: CATALOG_METRICS.proCpuSpeed[locale],
      }),
      desc: t(locale, 'comparator.card.pro.desc'),
      featured: false,
      statClass: 'komz-stat-twilight',
      barClass: 'komz-frame-twilight',
      iconClass: 'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]',
    },
    {
      id: 'max' as const,
      name: LINEUP_SPECS.max.name,
      icon: ServerIcon,
      role: t(locale, 'comparator.role.max'),
      stat: t(locale, 'comparator.card.max.stat'),
      sub: t(locale, 'comparator.card.max.sub'),
      desc: t(locale, 'comparator.card.max.desc'),
      featured: false,
      statClass: 'komz-stat-sunset',
      barClass: 'komz-frame-sunset',
      iconClass: 'bg-[#fef0e2] text-[#9a4612] dark:bg-[#382315] dark:text-[#fbd093]',
    },
  ];

  return (
    <section
      id="models-overview"
      data-home-comparator=""
      aria-labelledby="comparator-heading"
      className="mx-auto max-w-[1060px] scroll-mt-24 px-6 py-14 sm:py-18"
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
            data-home-models-cta=""
            className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-[13.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            <span>{t(locale, 'comparator.ctaModels')}</span>
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
        </div>
      </div>

      {/* 3 clean "Which model for you?" device cards — 1 verified key figure each, zero arbitrary bars */}
      <div
        data-device-lineup=""
        className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5"
      >
        {deviceCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <article
              key={card.id}
              data-comparator-card={card.id}
              data-reveal=""
              data-reveal-delay={String(idx + 1)}
              className={`komz-card-hover flex flex-col justify-between rounded-[26px] border p-6 shadow-[var(--shadow-sm)] ${
                card.featured
                  ? 'border-[var(--signature)]/45 bg-[var(--surface)] ring-1 ring-[var(--signature)]/30'
                  : 'border-[var(--border)] bg-[var(--surface)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${card.iconClass}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-semibold text-[var(--text-secondary)]">
                    {card.role}
                  </span>
                </div>

                <h3 className="mt-4 text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {card.name}
                </h3>

                <p
                  className={`mt-3 text-[28px] leading-none font-semibold tracking-[-0.036em] tabular-nums sm:text-[32px] ${card.statClass}`}
                >
                  {card.stat}
                </p>
                <p className="mt-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                  {card.sub}
                </p>
              </div>

              <div className="mt-4 border-t border-[var(--border)] pt-3.5">
                <p className="text-[13.5px] leading-[1.52] text-[var(--text-secondary)]">
                  {card.desc}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Complete Synapsr Breton AI Suite — 3 open-weights pillars */}
      <div
        data-ai-suite=""
        data-reveal=""
        data-reveal-delay="2"
        className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3"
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
                    className={`flex h-9 w-9 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${pillar.badgeBg}`}
                  >
                    <PillarIcon className="h-4 w-4" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                    <span>{pillar.tag}</span>
                  </span>
                </div>

                <h3 className="mt-3.5 text-[17px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.52] text-[var(--text-secondary)]">
                  {pillar.body}
                </p>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-[12.5px] font-semibold text-[var(--signature)]">
                <span className="tabular-nums">{pillar.stat}</span>
                <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>
          );
        })}
      </div>

      {/* Single strong Cloud API banner on Home — WCAG AA >= 4.5:1 contrast in light & dark */}
      <div
        data-reveal=""
        data-reveal-delay="3"
        data-home-cloud-banner=""
        className="komz-frame-sunset komz-grain mt-6 overflow-hidden rounded-[28px] p-7 text-white shadow-[var(--shadow-md)] sm:p-9"
      >
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-[540px]">
            <div className="inline-flex items-center gap-2 rounded-full bg-black/45 px-3.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
              <CloudIcon className="h-3.5 w-3.5" />
              <span>{t(locale, 'comparator.bannerBadge')}</span>
            </div>
            <h3 className="mt-3.5 text-[24px] leading-[1.14] font-semibold tracking-[-0.03em] text-white sm:text-[32px]">
              {t(locale, 'comparator.bannerTitle')}
            </h3>
            <p className="mt-2 text-[15px] leading-[1.56] text-white/95">
              {t(locale, 'comparator.ttsTeaser')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={cloudHref}
              onClick={handleInternalClick(cloudHref)}
              data-home-cloud-cta=""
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
