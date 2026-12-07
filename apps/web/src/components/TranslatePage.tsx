import type { MouseEvent } from 'react';
import { TROER_LINEUP_SPECS } from '../data/modelsData';
import { LINKS, t, type Locale } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CpuIcon,
  GlobeIcon,
  TranslateIcon,
} from './Icons';
import { PublicTranslator } from './PublicTranslator';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

export interface TranslatePageProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

export function TranslatePage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: TranslatePageProps) {
  const modelsTroerHref = getLocalizedPath(locale, 'models', '#troer');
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

  const modelSummaries = [
    {
      spec: TROER_LINEUP_SPECS.mini,
      icon: CpuIcon,
      badge: t(locale, 'models.troer.mini.badge'),
      meta: t(locale, 'models.troer.mini.meta'),
      summary: t(locale, 'models.troer.mini.summary'),
    },
    {
      spec: TROER_LINEUP_SPECS.pro,
      icon: GlobeIcon,
      badge: t(locale, 'models.troer.pro.badge'),
      meta: t(locale, 'models.troer.pro.meta'),
      summary: t(locale, 'models.troer.pro.summary'),
    },
    {
      spec: TROER_LINEUP_SPECS.max,
      icon: TranslateIcon,
      badge: t(locale, 'models.troer.max.badge'),
      meta: t(locale, 'models.troer.max.meta'),
      summary: t(locale, 'models.troer.max.summary'),
    },
  ];

  return (
    <div data-translate-page="">
      {/* Compact Hero */}
      <section className="px-3 pt-3 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6">
        <div className="relative mx-auto max-w-[1280px]">
          <SkySurface
            theme={theme}
            maxFps={15}
            initialTime={4.3}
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

            <div className="mx-auto max-w-[780px] px-4 pt-6 pb-12 text-center sm:px-8 sm:pt-9 sm:pb-14">
              <p className="land-rise inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/20 px-3.5 py-1 text-[11px] font-semibold tracking-[0.09em] text-white/95 uppercase backdrop-blur-md sm:text-[12px]">
                <TranslateIcon className="h-3.5 w-3.5 shrink-0 text-[#99e6d8]" />
                <span>{t(locale, 'translate.hero.eyebrow')}</span>
              </p>

              <h1 className="land-rise land-delay-1 mx-auto mt-3.5 max-w-[720px] text-[30px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[46px] md:text-[52px]">
                {t(locale, 'translate.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'translate.hero.titleHighlight')}</SkyWord>
                {t(locale, 'translate.hero.titleAfter')}
              </h1>

              <p className="land-rise land-delay-2 mx-auto mt-3 max-w-[520px] text-[15px] leading-[1.52] text-white/90 sm:text-[17.5px]">
                {t(locale, 'translate.hero.subtitle')}
              </p>
            </div>
          </SkySurface>
        </div>
      </section>

      {/* Main Translator Card overlapping bottom of Hero */}
      <section
        aria-label={t(locale, 'translate.hero.eyebrow')}
        className="relative z-20 mx-auto -mt-6 max-w-[1060px] px-4 sm:-mt-8 sm:px-6"
      >
        <PublicTranslator locale={locale} onNavigate={onNavigate} />
      </section>

      {/* Concise 3-model overview */}
      <section className="mx-auto max-w-[1060px] px-5 pt-12 pb-8 sm:px-6 sm:pt-16">
        <div className="max-w-[660px]">
          <p className="text-[12.5px] font-semibold tracking-[0.03em] text-[var(--signature)] uppercase">
            {t(locale, 'translate.modelsSection.eyebrow')}
          </p>
          <h2 className="mt-1.5 text-[24px] leading-[1.15] font-semibold tracking-[-0.028em] text-[var(--text-primary)] sm:text-[32px]">
            {t(locale, 'translate.modelsSection.title')}
          </h2>
          <p className="mt-2 text-[14.5px] leading-[1.58] text-[var(--text-secondary)]">
            {t(locale, 'translate.modelsSection.subtitle')}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {modelSummaries.map(({ spec, icon: Icon, badge, meta, summary }) => (
            <article
              key={spec.id}
              data-translate-model-card={spec.id}
              className={`komz-card-hover flex flex-col justify-between rounded-[24px] border p-5 ${
                spec.featured
                  ? 'border-[#6d5ce0]/55 bg-[var(--surface)] shadow-[var(--shadow-sm)]'
                  : 'border-[var(--border)] bg-[var(--surface)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-variant)] text-[var(--signature)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="rounded-full bg-[var(--surface-variant)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {badge}
                  </span>
                </div>
                <h3 className="mt-3.5 text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  {spec.name}
                </h3>
                <p className="mt-0.5 text-[12px] font-medium text-[var(--text-secondary)]">{meta}</p>
                <p className="mt-2.5 text-[13.5px] leading-[1.52] text-[var(--text-secondary)]">
                  {summary}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <span className="font-mono text-[11.5px] font-semibold text-[var(--signature)] tabular-nums">
                  {spec.kpis[0].value[locale]} chrF++
                </span>
                <a
                  href={spec.huggingfaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--signature)]"
                >
                  <span>Hugging Face</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--signature)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            </article>
          ))}
        </div>

        {/* Discreet links to console.komz.bzh (API) and /models#troer (benchmarks) */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[var(--border)] bg-[var(--surface-variant)]/65 px-5 py-4">
          <span className="text-[13.5px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'translate.links.apiLabel')}
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={LINKS.cloudConsole}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
            >
              <span>{t(locale, 'translate.links.apiCta')}</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--signature)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <a
              href={cloudHref}
              onClick={handleInternalClick(cloudHref)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
            >
              <span>{t(locale, 'nav.cloud')}</span>
            </a>
            <a
              href={modelsTroerHref}
              onClick={handleInternalClick(modelsTroerHref)}
              className="group inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <span>{t(locale, 'translate.links.benchmarksCta')}</span>
              <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
