import { t, type Locale } from '../i18n/translations';

export interface DraftWorkBannerProps {
  locale: Locale;
}

export function DraftWorkBanner({ locale }: DraftWorkBannerProps) {
  return (
    <div
      role="note"
      data-testid="draft-work-banner"
      className="w-full border-b-2 border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-50"
    >
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-0.5 px-4 py-2.5 text-center sm:px-6">
        <p className="text-xs font-bold tracking-tight sm:text-sm">
          {t(locale, 'draft.bannerTitle')}
        </p>
        <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200 sm:text-xs">
          {t(locale, 'draft.bannerSubtitle')}
        </p>
      </div>
    </div>
  );
}
