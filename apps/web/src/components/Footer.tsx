import type { MouseEvent } from 'react';
import { LINKS, SUPPORTED_LOCALES, t, type Locale } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import { DownloadIcon, GitHubIcon, MoonIcon, StarIcon, SunIcon } from './Icons';
import { KomzMark } from './KomzLogo';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

const LOCALE_TITLES: Record<Locale, string> = {
  fr: 'Français',
  br: 'Brezhoneg',
  en: 'English',
};

export interface FooterProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route?: AppRoute;
  onNavigate?: (target: string) => void;
}

export function Footer({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route = 'home',
  onNavigate,
}: FooterProps) {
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

  const homeHref = getLocalizedPath(locale, 'home');
  const downloadHref = getLocalizedPath(locale, 'home', '#download');
  const translateHref = getLocalizedPath(locale, 'translate');
  const modelsHref = getLocalizedPath(locale, 'models');
  const cloudHref = getLocalizedPath(locale, 'cloud');
  const aboutHref = getLocalizedPath(locale, 'about');
  const faqHref = getLocalizedPath(locale, 'home', '#faq');

  // Compact footer on /about, /cloud, and /translate
  const isCompact = route === 'about' || route === 'cloud' || route === 'translate';

  const footerLinksBar = (darkText: boolean) => (
    <div
      className={`mx-auto max-w-[1100px] px-6 py-6 sm:px-8 ${
        darkText ? '' : 'border-t border-white/15'
      }`}
    >
      <div className="flex flex-col items-center justify-between gap-5 md:flex-row">
        <a
          href={homeHref}
          onClick={handleInternalClick(homeHref)}
          className={`inline-flex items-center gap-2.5 transition-opacity hover:opacity-85 ${
            darkText ? 'text-[var(--text-primary)]' : 'text-white'
          }`}
        >
          <KomzMark size={26} />
          <span className="text-[17px] font-semibold tracking-[-0.025em]">Komz</span>
        </a>

        <div
          className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13.5px] font-medium ${
            darkText ? 'text-[var(--text-secondary)]' : 'text-white/85'
          }`}
        >
          <a
            href={translateHref}
            onClick={handleInternalClick(translateHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkTranslate')}
          </a>
          <a
            href={modelsHref}
            onClick={handleInternalClick(modelsHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkModels')}
          </a>
          <a
            href={cloudHref}
            onClick={handleInternalClick(cloudHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkCloud')}
          </a>
          <a
            href={LINKS.cloudConsole}
            target="_blank"
            rel="noopener noreferrer"
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkConsole')}
          </a>
          <a
            href={aboutHref}
            onClick={handleInternalClick(aboutHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkAbout')}
          </a>
          <a
            href={faqHref}
            onClick={handleInternalClick(faqHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkFaq')}
          </a>
          <a
            href={LINKS.github}
            target="_blank"
            rel="noopener noreferrer"
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkGithub')}
          </a>
          <a
            href={LINKS.privacy}
            target="_blank"
            rel="noopener noreferrer"
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkPrivacy')}
          </a>
          <a
            href={LINKS.contributing}
            target="_blank"
            rel="noopener noreferrer"
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkContributing')}
          </a>
          <a
            href="/llms.txt"
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.linkLlms')}
          </a>
          <a
            href={aboutHref}
            onClick={handleInternalClick(aboutHref)}
            className={`transition-colors ${darkText ? 'hover:text-[var(--text-primary)]' : 'hover:text-white'}`}
          >
            {t(locale, 'footer.madeBy')}
          </a>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={t(locale, 'nav.switchLang')}
            className={`inline-flex items-center rounded-full p-0.5 text-[12px] font-semibold ${
              darkText
                ? 'border border-[var(--border)] bg-[var(--surface-variant)]'
                : 'border border-white/20 bg-black/15 backdrop-blur-md'
            }`}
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
                  className={`rounded-full px-2.5 py-1 uppercase transition-colors ${
                    active
                      ? darkText
                        ? 'bg-[var(--bg)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                        : 'bg-white text-[#0A0A0B]'
                      : darkText
                        ? 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        : 'text-white/85 hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </a>
              );
            })}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark'
                ? t(locale, 'nav.toggleThemeToLight')
                : t(locale, 'nav.toggleThemeToDark')
            }
            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
              darkText
                ? 'border border-[var(--border)] bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                : 'border border-white/20 bg-black/15 text-white backdrop-blur-md hover:bg-white/20'
            }`}
          >
            {theme === 'dark' ? (
              <SunIcon className="h-[17px] w-[17px]" />
            ) : (
              <MoonIcon className="h-[17px] w-[17px]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (isCompact) {
    return (
      <footer
        data-footer-mode="compact"
        className="mt-8 border-t border-[var(--border)] bg-[var(--surface)]"
      >
        {footerLinksBar(true)}
      </footer>
    );
  }

  return (
    <footer
      data-footer-mode="full"
      className="px-3 pt-6 pb-3 sm:px-5 sm:pt-10 sm:pb-5 lg:px-7 lg:pb-6"
    >
      <div className="mx-auto max-w-[1280px]">
        <SkySurface
          theme={theme}
          maxFps={15}
          initialTime={7.4}
          className="rounded-[28px] shadow-[var(--shadow-lg)] sm:rounded-[35px]"
        >
          {/* Closing CTA band */}
          <div
            data-footer-cta=""
            className="mx-auto max-w-[740px] px-6 pt-14 pb-12 text-center sm:px-8 sm:pt-18 sm:pb-14"
          >
            <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.034em] text-white sm:text-[44px]">
              {t(locale, 'footer.titleBefore')}
              <SkyWord theme={theme}>{t(locale, 'footer.titleHighlight')}</SkyWord>
              {t(locale, 'footer.titleAfter')}
            </h2>

            <p className="mx-auto mt-3.5 max-w-[500px] text-[15.5px] leading-[1.58] text-white/88 sm:text-[17.5px]">
              {t(locale, 'footer.subtitle')}
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <span className="sky-glow w-full sm:w-auto">
                <span aria-hidden="true" className="sky-glow-ring" />
                <a
                  href={downloadHref}
                  onClick={handleInternalClick(downloadHref)}
                  className="inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-7 text-[15px] font-semibold tracking-[-0.01em] text-[#0A0A0B] shadow-[var(--shadow-md)] transition-transform hover:bg-[#F5F5F7] active:scale-[0.98] sm:w-auto"
                >
                  <DownloadIcon className="h-[18px] w-[18px]" />
                  <span>{t(locale, 'footer.ctaDownload')}</span>
                </a>
              </span>

              <a
                href={LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-btn star-pop inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-medium tracking-[-0.01em] sm:w-auto"
              >
                <GitHubIcon className="h-[18px] w-[18px]" />
                <span>{t(locale, 'footer.ctaGithub')}</span>
                <StarIcon className="star-pop-icon h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {footerLinksBar(false)}
        </SkySurface>
      </div>
    </footer>
  );
}
