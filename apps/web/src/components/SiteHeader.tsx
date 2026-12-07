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

/**
 * Unified top navigation bar whose link order matches NavPill identically:
 * Download · Models · Cloud & API · About · Console.
 * On narrow mobile viewports (390px), renders a compact 1-tap pill row so every
 * destination — including /about — is reachable in a single tap with zero overflow.
 */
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

  const isTranslate = route === 'translate';
  const isModels = route === 'models';
  const isCloud = route === 'cloud';
  const isAbout = route === 'about';
  const homeHref = getLocalizedPath(locale, 'home');
  const downloadHref = getLocalizedPath(locale, 'home', '#download');
  const translateHref = getLocalizedPath(locale, 'translate');
  const modelsHref = getLocalizedPath(locale, 'models');
  const cloudHref = getLocalizedPath(locale, 'cloud');
  const aboutHref = getLocalizedPath(locale, 'about');

  const navItems: ReadonlyArray<{
    id: 'download' | 'translate' | 'models' | 'cloud' | 'about';
    href: string;
    label: string;
    shortLabel: string;
    active: boolean;
  }> = [
    {
      id: 'download',
      href: downloadHref,
      label: t(locale, 'nav.download'),
      shortLabel: t(locale, 'nav.download'),
      active: false,
    },
    {
      id: 'translate',
      href: translateHref,
      label: t(locale, 'nav.translate'),
      shortLabel: t(locale, 'nav.translateShort'),
      active: isTranslate,
    },
    {
      id: 'models',
      href: modelsHref,
      label: t(locale, 'nav.models'),
      shortLabel: t(locale, 'nav.modelsShort'),
      active: isModels,
    },
    {
      id: 'cloud',
      href: cloudHref,
      label: t(locale, 'nav.cloud'),
      shortLabel: t(locale, 'nav.cloudShort'),
      active: isCloud,
    },
    {
      id: 'about',
      href: aboutHref,
      label: t(locale, 'nav.about'),
      shortLabel: t(locale, 'nav.aboutShort'),
      active: isAbout,
    },
  ];

  return (
    <header className="mx-auto max-w-[1100px] px-3 pt-4 sm:px-8 sm:pt-6">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <a
          href={homeHref}
          onClick={handleLinkClick(homeHref)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-0.5 text-white transition-opacity hover:opacity-90 sm:gap-2.5 sm:pr-2"
        >
          <KomzMark size={26} className="shadow-sm sm:h-[30px] sm:w-[30px]" />
          <span className="text-[16px] font-semibold tracking-[-0.028em] sm:text-[19px]">
            Komz
          </span>
        </a>

        {/* Desktop primary navigation (exact same order as NavPill) */}
        <nav
          aria-label="Navigation"
          data-header-nav=""
          className="flex min-w-0 items-center gap-1 sm:gap-1.5"
        >
          <div className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={handleLinkClick(item.href)}
                aria-current={item.active ? 'page' : undefined}
                data-nav-link={item.id}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors ${
                  item.active
                    ? 'bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-md'
                    : 'text-white/88 hover:bg-white/12 hover:text-white'
                }`}
              >
                {item.label}
              </a>
            ))}
          </div>

          <a
            href={LINKS.cloudConsole}
            target="_blank"
            rel="noopener noreferrer"
            data-nav-link="console"
            className="group hidden items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-white/14 px-3.5 py-1.5 text-[13.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/24 lg:inline-flex"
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
      </div>

      {/* Mobile (< 768px) 1-tap compact navigation bar — all links fit cleanly at 390px */}
      <nav
        aria-label={t(locale, 'nav.floatingLabel')}
        data-mobile-nav=""
        className="mt-3 flex flex-wrap items-center justify-center gap-1 pb-0.5 sm:gap-1.5 md:hidden"
      >
        {navItems.map((item) => (
          <a
            key={item.id}
            href={item.href}
            onClick={handleLinkClick(item.href)}
            aria-current={item.active ? 'page' : undefined}
            data-mobile-nav-link={item.id}
            className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-[12px] ${
              item.active
                ? 'bg-white text-[#0A0A0B] font-semibold shadow-xs'
                : 'border border-white/20 bg-black/18 text-white/95 backdrop-blur-md hover:bg-white/18'
            }`}
          >
            {item.shortLabel}
          </a>
        ))}
      </nav>
    </header>
  );
}
