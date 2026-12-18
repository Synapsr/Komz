import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from '../lib/router';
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
  const homePath = getLocalizedPath(locale, 'home');

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, target: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a
          href={homePath}
          onClick={(e) => handleLinkClick(e, homePath)}
          aria-label={t(locale, 'nav.homeAria')}
          className="flex items-center gap-2.5 text-[var(--text-primary)] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--signature)]"
        >
          <KomzMark size={30} />
          <span className="text-lg font-semibold tracking-tight">Komz</span>
        </a>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 sm:flex">
          <a
            href={`${homePath}#tester`}
            onClick={(e) => handleLinkClick(e, `${homePath}#tester`)}
            className="rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]"
          >
            {t(locale, 'nav.try')}
          </a>
          <a
            href={`${homePath}#application`}
            onClick={(e) => handleLinkClick(e, `${homePath}#application`)}
            className="rounded-full px-3.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]"
          >
            {t(locale, 'nav.app')}
          </a>
          <a
            href={route === 'home' ? `${homePath}#etude` : getLocalizedPath(locale, 'study')}
            onClick={(e) =>
              handleLinkClick(
                e,
                route === 'home' ? `${homePath}#etude` : getLocalizedPath(locale, 'study')
              )
            }
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              route === 'study'
                ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--surface-variant)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t(locale, 'nav.study')}
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={t(locale, 'nav.langLabel')}
            className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs font-medium"
          >
            {(['fr', 'en'] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLocale(lang)}
                aria-pressed={locale === lang}
                className={`cursor-pointer rounded-full px-2.5 py-1 uppercase transition ${
                  locale === lang
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t(locale, 'nav.themeLight') : t(locale, 'nav.themeDark')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
}
