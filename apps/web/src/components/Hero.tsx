import { LINKS, t, type Locale } from '../i18n/translations';
import { getDirectDesktopDownload } from '../lib/downloads';
import type { DetectedPlatform } from '../lib/platform';
import type { AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import { AppPreview } from './AppPreview';
import { DownloadIcon, GitHubIcon, StarIcon } from './Icons';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

export interface HeroProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  platform: DetectedPlatform;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

export function Hero({
  locale,
  setLocale,
  theme,
  toggleTheme,
  platform,
  route,
  onNavigate,
}: HeroProps) {
  const directDownload = getDirectDesktopDownload(platform);

  const downloadLabel =
    platform === 'unknown'
      ? t(locale, 'hero.ctaDownloadDefault')
      : t(locale, 'hero.ctaDownloadPlatform', {
          platform: t(locale, `platform.${platform}`),
        });

  return (
    <section className="px-3 pt-3 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6">
      <div className="relative mx-auto max-w-[1280px]">
        <SkySurface
          theme={theme}
          maxFps={15}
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

          {/* Hero headline, subtitle & actions */}
          <div className="mx-auto max-w-[780px] px-5 pt-14 pb-40 text-center sm:px-8 sm:pt-20 sm:pb-52">
            <h1 className="mx-auto max-w-[720px] text-[38px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[56px] md:text-[64px]">
              {t(locale, 'hero.titleBefore')}
              <SkyWord theme={theme}>{t(locale, 'hero.titleHighlight')}</SkyWord>
              {t(locale, 'hero.titleAfter')}
            </h1>

            <p className="mx-auto mt-5 max-w-[600px] text-[17px] leading-[1.55] font-normal text-white/90 sm:mt-6 sm:text-[20px]">
              {t(locale, 'hero.subtitle')}
            </p>

            {/* Primary CTA with sky-glow + Secondary glass GitHub CTA with star-pop */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:mt-9 sm:flex-row">
              <span className="sky-glow w-full sm:w-auto">
                <span aria-hidden="true" className="sky-glow-ring" />
                <a
                  href={directDownload ? directDownload.url : '#download'}
                  download={directDownload ? directDownload.filename : undefined}
                  data-hero-download-cta
                  className="inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-7 text-[15px] font-semibold tracking-[-0.01em] text-[#0A0A0B] shadow-[var(--shadow-md)] transition-transform hover:bg-[#F5F5F7] active:scale-[0.98] sm:w-auto"
                >
                  <DownloadIcon className="h-[18px] w-[18px]" />
                  <span>{downloadLabel}</span>
                </a>
              </span>

              <a
                href={LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-btn star-pop inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-medium tracking-[-0.01em] sm:w-auto"
              >
                <GitHubIcon className="h-[18px] w-[18px]" />
                <span>{t(locale, 'hero.ctaSource')}</span>
                <StarIcon className="star-pop-icon h-3.5 w-3.5" />
              </a>
            </div>

            <p className="mt-6 text-[13px] font-medium tracking-[0.005em] text-white/80">
              {t(locale, 'hero.facts')}
            </p>
          </div>
        </SkySurface>

        {/* Floating Komz app window overlapping the Hero bottom edge */}
        <div className="relative z-20 -mt-32 px-4 sm:-mt-44 sm:px-8">
          <AppPreview locale={locale} />
        </div>
      </div>
    </section>
  );
}
