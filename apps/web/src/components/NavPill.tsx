import { useEffect, useState, type MouseEvent } from 'react';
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

export interface NavPillProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

/**
 * Floating frosted-glass navigation pill matching SiteHeader's exact link order:
 * Download · Models · Cloud & API · About · Console.
 */
export function NavPill({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: NavPillProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateVisibility = () => {
      const threshold = window.innerWidth < 640 ? 280 : 380;
      setVisible(window.scrollY > threshold);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, [route]);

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

  return (
    <div
      data-nav-pill=""
      data-visible={visible ? 'true' : 'false'}
      aria-hidden={!visible}
      className={`fixed top-3.5 right-3 left-3 z-50 flex justify-center transition-all duration-300 ease-out sm:top-4 ${
        visible
          ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
          : 'pointer-events-none -translate-y-4 scale-[0.97] opacity-0'
      }`}
    >
      <nav
        aria-label={t(locale, 'nav.floatingLabel')}
        className="komz-nav-pill flex max-w-full items-center gap-1 rounded-full px-2 py-1.5 sm:gap-1.5 sm:px-2.5"
      >
        <a
          href={homeHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(homeHref)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-1.5 pl-1 text-[var(--text-primary)] transition-opacity hover:opacity-80 sm:pr-2"
        >
          <KomzMark size={24} />
          <span className="hidden text-[14.5px] font-semibold tracking-[-0.025em] sm:inline">
            Komz
          </span>
        </a>

        <span
          aria-hidden="true"
          className="hidden h-4 w-px bg-[var(--border)] sm:inline-block"
        />

        {/* Order strictly aligned with SiteHeader: Download -> Translate -> Models -> Cloud -> About -> Console */}
        <a
          href={downloadHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(downloadHref)}
          data-pill-link="download"
          className="hidden whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)] md:inline-flex"
        >
          {t(locale, 'nav.download')}
        </a>

        <a
          href={translateHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(translateHref)}
          aria-current={isTranslate ? 'page' : undefined}
          data-pill-link="translate"
          className={`whitespace-nowrap rounded-full px-1.5 py-1.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-[13px] ${
            isTranslate
              ? 'bg-[var(--signature-subtle)] font-semibold text-[var(--text-on-signature-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.translateShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.translate')}</span>
        </a>

        <a
          href={modelsHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(modelsHref)}
          aria-current={isModels ? 'page' : undefined}
          data-pill-link="models"
          className={`whitespace-nowrap rounded-full px-1.5 py-1.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-[13px] ${
            isModels
              ? 'bg-[var(--signature-subtle)] font-semibold text-[var(--text-on-signature-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.modelsShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.models')}</span>
        </a>

        <a
          href={cloudHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(cloudHref)}
          aria-current={isCloud ? 'page' : undefined}
          data-pill-link="cloud"
          className={`whitespace-nowrap rounded-full px-1.5 py-1.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-[13px] ${
            isCloud
              ? 'bg-[var(--signature-subtle)] font-semibold text-[var(--text-on-signature-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.cloudShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.cloud')}</span>
        </a>

        <a
          href={aboutHref}
          tabIndex={visible ? 0 : -1}
          onClick={handleLinkClick(aboutHref)}
          aria-current={isAbout ? 'page' : undefined}
          data-pill-link="about"
          className={`whitespace-nowrap rounded-full px-1.5 py-1.5 text-[11.5px] font-medium transition-colors sm:px-3 sm:text-[13px] ${
            isAbout
              ? 'bg-[var(--signature-subtle)] font-semibold text-[var(--text-on-signature-subtle)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="sm:hidden">{t(locale, 'nav.aboutShort')}</span>
          <span className="hidden sm:inline">{t(locale, 'nav.about')}</span>
        </a>

        <a
          href={LINKS.cloudConsole}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={visible ? 0 : -1}
          data-pill-link="console"
          className="group hidden items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] lg:inline-flex"
        >
          <span>{t(locale, 'nav.console')}</span>
          <ArrowUpRightIcon className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>

        {/* Compact FR · BR · EN language switcher */}
        <div
          role="group"
          aria-label={t(locale, 'nav.switchLang')}
          className="ml-0.5 inline-flex shrink-0 items-center rounded-full bg-[var(--surface-variant)] p-0.5 text-[10.5px] font-semibold sm:text-[11px]"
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
                tabIndex={visible ? 0 : -1}
                onClick={handleLocaleClick(code)}
                aria-current={active ? 'page' : undefined}
                data-pill-lang-switch={code}
                className={`rounded-full px-1.5 py-0.5 uppercase transition-colors sm:px-2 ${
                  active
                    ? 'bg-[var(--bg)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
          tabIndex={visible ? 0 : -1}
          onClick={toggleTheme}
          aria-label={
            theme === 'dark'
              ? t(locale, 'nav.toggleThemeToLight')
              : t(locale, 'nav.toggleThemeToDark')
          }
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--surface-variant)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] sm:h-8 sm:w-8"
        >
          {theme === 'dark' ? (
            <SunIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          ) : (
            <MoonIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          )}
        </button>
      </nav>
    </div>
  );
}
