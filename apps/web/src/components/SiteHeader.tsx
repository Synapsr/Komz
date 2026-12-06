import type { MouseEvent } from 'react';
import { LINKS, SUPPORTED_LOCALES, t, type Locale } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import { ArrowUpRightIcon, MoonIcon, SunIcon } from './Icons';
import { KomzMark } from './KomzLogo';

const LOCALE_TITLES: Record<Locale, string> = {
  fr: 'Français',
  br: 'Brezhoneg',
  en: 'English',
};

export interface SiteHeaderProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

export function SiteHeader({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: SiteHeaderProps) {
  const handleLinkClick = (target: string) => (event: MouseEvent<HTMLAnchorElement>) => {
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

  const handleLocaleClick = (next: Locale) => (event: MouseEvent<HTMLAnchorElement>) => {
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
    setLocale(next);
  };

  const isModels = route === 'models';
  const isCloud = route === 'cloud';
  const isAbout = route === 'about';
  const homeHref = getLocalizedPath(locale, 'home');
  const modelsHref = getLocalizedPath(locale, 'models');
  const cloudHref = getLocalizedPath(locale, 'cloud');
  const downloadHref = getLocalizedPath(locale, 'home', '#download');
  const openSourceHref = getLocalizedPath(locale, 'home', '#open-source');
  const aboutHref = getLocalizedPath(locale, 'about');

  return (
    <header className="mx-auto flex max-w-[1100px] items-center justify-between gap-1 px-3 pt-4 sm:gap-3 sm:px-8 sm:pt-6">
      <a
        href={homeHref}
        onClick={handleLinkClick(homeHref)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-0.5 text-white transition-opacity hover:opacity-90 sm:gap-2.5 sm:pr-2"
      >
        <KomzMark size={26} className="shadow-sm sm:h-[30px] sm:w-[30px]" />
        <span className="text-[16px] font-semibold tracking-[-0.028em] sm:text-[19px]">Komz</span>
      </a>

      <nav aria-label="Navigation" className="flex min-w-0 items-center gap-1 sm:gap-2">
        <a
          href={downloadHref}
          onClick={handleLinkClick(downloadHref)}
          className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-white/88 transition-colors hover:bg-white/12 hover:text-white md:inline-flex"
        >
          {t(locale, 'nav.download')}
        </a>

        {/* Always-accessible Models link (compact pill on mobile, full label on sm+) */}
        <a
          href={modelsHref}
          onClick={handleLinkClick(modelsHref)}
          aria-current={isModels ? 'page' : undefined}
          className={`whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-medium transition-colors sm:px-3.5 sm:py-1.5 sm:text-[14px] ${
            isModels
              ? 'bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-md'
              : 'border border-white/20 bg-black/15 text-white/95 backdrop-blur-md hover:bg-white/18 hover:text-white sm:border-transparent sm:bg-transparent sm:text-white/88 sm:backdrop-blur-none sm:hover:bg-white/12'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.modelsShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.models')}</span>
        </a>

        {/* Always-accessible Cloud & API link (compact pill on mobile, full label on sm+) */}
        <a
          href={cloudHref}
          onClick={handleLinkClick(cloudHref)}
          aria-current={isCloud ? 'page' : undefined}
          className={`whitespace-nowrap rounded-full px-2 py-1 text-[12px] font-medium transition-colors sm:px-3.5 sm:py-1.5 sm:text-[14px] ${
            isCloud
              ? 'bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-md'
              : 'border border-white/20 bg-black/15 text-white/95 backdrop-blur-md hover:bg-white/18 hover:text-white sm:border-transparent sm:bg-transparent sm:text-white/88 sm:backdrop-blur-none sm:hover:bg-white/12'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.cloudShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.cloud')}</span>
        </a>

        <a
          href={openSourceHref}
          onClick={handleLinkClick(openSourceHref)}
          className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-white/88 transition-colors hover:bg-white/12 hover:text-white xl:inline-flex"
        >
          {t(locale, 'nav.openSource')}
        </a>
        <a
          href={aboutHref}
          onClick={handleLinkClick(aboutHref)}
          aria-current={isAbout ? 'page' : undefined}
          className={`hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors lg:inline-flex ${
            isAbout
              ? 'bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-md'
              : 'text-white/88 hover:bg-white/12 hover:text-white'
          }`}
        >
          {t(locale, 'nav.about')}
        </a>

        <a
          href={LINKS.cloudConsole}
          target="_blank"
          rel="noopener noreferrer"
          className="group hidden whitespace-nowrap items-center gap-1 rounded-full border border-white/25 bg-white/14 px-3.5 py-1.5 text-[13.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/24 lg:inline-flex"
        >
          <span>{t(locale, 'nav.console')}</span>
          <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>

        {/* Crawlable FR · BR · EN language links with SPA navigation */}
        <div
          role="group"
          aria-label={t(locale, 'nav.switchLang')}
          className="ml-0.5 inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/15 p-0.5 text-[11px] font-semibold backdrop-blur-md sm:ml-1 sm:text-[12px]"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const targetHref = getLocalizedPath(code, route);
            const active = locale === code;
            return (
              <a
                key={code}
                href={targetHref}
                hrefLang={code}
                title={LOCALE_TITLES[code]}
                onClick={handleLocaleClick(code)}
                aria-current={active ? 'page' : undefined}
                data-lang-switch={code}
                className={`rounded-full px-1.5 py-1 uppercase transition-colors sm:px-2.5 ${
                  active ? 'bg-white text-[#0A0A0B]' : 'text-white/85 hover:text-white'
                }`}
              >
                {code.toUpperCase()}
              </a>
            );
          })}
        </div>

        {/* Light / Dark theme toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            theme === 'dark'
              ? t(locale, 'nav.toggleThemeToLight')
              : t(locale, 'nav.toggleThemeToDark')
          }
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/15 text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:h-9 sm:w-9"
        >
          {theme === 'dark' ? (
            <SunIcon className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />
          ) : (
            <MoonIcon className="h-[16px] w-[16px] sm:h-[17px] sm:w-[17px]" />
          )}
        </button>
      </nav>
    </header>
  );
}
