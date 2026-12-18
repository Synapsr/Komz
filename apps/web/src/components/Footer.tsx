import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { KomzMark } from './KomzLogo';

export interface FooterProps {
  locale: Locale;
  onNavigate: (target: string) => void;
}

export function Footer({ locale, onNavigate }: FooterProps) {
  const studyPath = getLocalizedPath(locale, 'study');
  const adminPath = getLocalizedPath(locale, 'study-admin');

  const handleLink = (event: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <KomzMark size={20} />
            <span>{t(locale, 'footer.tagline')}</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{t(locale, 'footer.privacy')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--text-secondary)]">
          <a
            href={studyPath}
            onClick={(e) => handleLink(e, studyPath)}
            className="transition hover:text-[var(--text-primary)]"
          >
            {t(locale, 'footer.studyLink')}
          </a>
          <a
            href={adminPath}
            onClick={(e) => handleLink(e, adminPath)}
            className="opacity-75 transition hover:text-[var(--text-primary)] hover:opacity-100"
          >
            {t(locale, 'footer.adminLink')}
          </a>
        </div>
      </div>
    </footer>
  );
}
