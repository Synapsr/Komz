import type { MouseEvent } from 'react';
import { t, type Locale } from '../i18n/translations';
import type { AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import { MoonIcon, SunIcon } from './Icons';
import { KomzMark } from './KomzLogo';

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

  const isModels = route === 'models';

  return (
    <header className="mx-auto flex max-w-[1100px] items-center justify-between gap-2 px-4 pt-4 sm:gap-3 sm:px-8 sm:pt-6">
      <a
        href="/"
        onClick={handleLinkClick('/')}
        className="inline-flex shrink-0 items-center gap-2 rounded-full py-1 pr-1.5 text-white transition-opacity hover:opacity-90 sm:gap-2.5 sm:pr-2"
      >
        <KomzMark size={30} className="shadow-sm" />
        <span className="text-[18px] font-semibold tracking-[-0.028em] sm:text-[19px]">Komz</span>
      </a>

      <nav aria-label="Navigation" className="flex items-center gap-1.5 sm:gap-2">
        <a
          href="/#download"
          onClick={handleLinkClick('/#download')}
          className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-white/88 transition-colors hover:bg-white/12 hover:text-white md:inline-flex"
        >
          {t(locale, 'nav.download')}
        </a>

        {/* Always-accessible Models link (compact pill on mobile, full label on sm+) */}
        <a
          href="/models"
          onClick={handleLinkClick('/models')}
          aria-current={isModels ? 'page' : undefined}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors sm:px-3.5 sm:text-[14px] ${
            isModels
              ? 'bg-white/20 text-white ring-1 ring-white/30 backdrop-blur-md'
              : 'border border-white/20 bg-black/15 text-white/95 backdrop-blur-md hover:bg-white/18 hover:text-white sm:border-transparent sm:bg-transparent sm:text-white/88 sm:backdrop-blur-none sm:hover:bg-white/12'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.modelsShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.models')}</span>
        </a>

        <a
          href="/#open-source"
          onClick={handleLinkClick('/#open-source')}
          className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-white/88 transition-colors hover:bg-white/12 hover:text-white lg:inline-flex"
        >
          {t(locale, 'nav.openSource')}
        </a>
        <a
          href="/#about"
          onClick={handleLinkClick('/#about')}
          className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14px] font-medium text-white/88 transition-colors hover:bg-white/12 hover:text-white lg:inline-flex"
        >
          {t(locale, 'nav.about')}
        </a>

        {/* FR / EN language switcher (FR default, no machine-translated Breton) */}
        <div
          role="group"
          aria-label={t(locale, 'nav.switchLang')}
          className="ml-0.5 inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/15 p-0.5 text-[12px] font-semibold backdrop-blur-md sm:ml-1"
        >
          <button
            type="button"
            onClick={() => setLocale('fr')}
            aria-pressed={locale === 'fr'}
            className={`cursor-pointer rounded-full px-2 py-1 transition-colors sm:px-2.5 ${
              locale === 'fr' ? 'bg-white text-[#0A0A0B]' : 'text-white/85 hover:text-white'
            }`}
          >
            FR
          </button>
          <button
            type="button"
            onClick={() => setLocale('en')}
            aria-pressed={locale === 'en'}
            className={`cursor-pointer rounded-full px-2 py-1 transition-colors sm:px-2.5 ${
              locale === 'en' ? 'bg-white text-[#0A0A0B]' : 'text-white/85 hover:text-white'
            }`}
          >
            EN
          </button>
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
