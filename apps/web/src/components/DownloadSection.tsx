import type { MouseEvent } from 'react';
import { t, type Locale } from '../i18n/translations';
import {
  DESKTOP_DOWNLOAD_OPTIONS,
  DOWNLOAD_URLS,
  getDefaultDesktopDownload,
} from '../lib/downloads';
import { platformToDownloadGroup, type DetectedPlatform } from '../lib/platform';
import { getLocalizedPath } from '../lib/router';
import {
  AndroidIcon,
  AppleIcon,
  ArrowRightIcon,
  DesktopIcon,
  DownloadIcon,
} from './Icons';

export interface DownloadSectionProps {
  locale: Locale;
  platform: DetectedPlatform;
  onNavigate?: (target: string) => void;
}

export function DownloadSection({ locale, platform, onNavigate }: DownloadSectionProps) {
  const detectedGroup = platformToDownloadGroup(platform);
  const defaultDesktop = getDefaultDesktopDownload(platform);

  const modelsHref = getLocalizedPath(locale, 'models');

  const handleModelsClick = (event: MouseEvent<HTMLAnchorElement>) => {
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
    onNavigate(modelsHref);
  };

  const desktopPrimaryLabel = t(locale, 'hero.ctaDownloadPlatform', {
    platform: t(locale, `platform.${defaultDesktop.platform}`),
  });

  return (
    <section
      id="download"
      aria-labelledby="download-heading"
      className="mx-auto max-w-[1060px] scroll-mt-10 px-6 py-14 sm:py-20"
    >
      <div data-reveal="" className="max-w-[640px]">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
          {t(locale, 'download.eyebrow')}
        </p>
        <h2
          id="download-heading"
          className="mt-2.5 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
        >
          {t(locale, 'download.title')}
        </h2>
        <p className="mt-3 text-[16px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
          {t(locale, 'download.subtitle')}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
        {/* iPhone card — TestFlight / App Store status, no raw GitHub link */}
        <article
          data-platform-card="ios"
          data-detected={detectedGroup === 'ios' ? 'true' : 'false'}
          data-reveal=""
          data-reveal-delay="1"
          className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-7 transition-shadow ${
            detectedGroup === 'ios'
              ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
              : 'bg-[var(--surface-variant)]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#edeafd] text-[#4738b8] shadow-[var(--shadow-sm)] dark:bg-[#231e47] dark:text-[#c4b5fd]">
                <AppleIcon className="h-5 w-5" />
              </div>
              {detectedGroup === 'ios' && (
                <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                  {t(locale, 'download.detectedBadge')}
                </span>
              )}
            </div>

            <h3 className="mt-5 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
              {t(locale, 'download.ios.name')}
            </h3>
            <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.ios.subtitle')}
            </p>

            <p className="mt-3 inline-flex rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.ios.status')}
            </p>

            <p className="mt-4 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
              {t(locale, 'download.ios.description')}
            </p>
          </div>

          <div className="mt-7">
            <span className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--bg)] px-5 py-2.5 text-center text-[13.5px] font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border)]">
              {t(locale, 'download.ios.comingSoonCta')}
            </span>
          </div>
        </article>

        {/* Android card — direct Google Play Store CTA */}
        <article
          data-platform-card="android"
          data-detected={detectedGroup === 'android' ? 'true' : 'false'}
          data-reveal=""
          data-reveal-delay="2"
          className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-7 transition-shadow ${
            detectedGroup === 'android'
              ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
              : 'bg-[var(--surface-variant)]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e6f7ee] text-[#0b6e56] shadow-[var(--shadow-sm)] dark:bg-[#0e3026] dark:text-[#5eead4]">
                <AndroidIcon className="h-5 w-5" />
              </div>
              {detectedGroup === 'android' && (
                <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                  {t(locale, 'download.detectedBadge')}
                </span>
              )}
            </div>

            <h3 className="mt-5 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
              {t(locale, 'download.android.name')}
            </h3>
            <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.android.subtitle')}
            </p>

            <p className="mt-3 inline-flex rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.android.status')}
            </p>

            <p className="mt-4 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
              {t(locale, 'download.android.description')}
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-2.5">
            <a
              href={DOWNLOAD_URLS.androidGooglePlay}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-center text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <DownloadIcon className="h-4 w-4 shrink-0" />
              <span>{t(locale, 'download.android.primaryCta')}</span>
            </a>
          </div>
        </article>

        {/* Desktop card — 1-click direct binary download for detected OS + all 4 installer pills */}
        <article
          data-platform-card="desktop"
          data-detected={detectedGroup === 'desktop' ? 'true' : 'false'}
          data-reveal=""
          data-reveal-delay="3"
          className={`komz-card-hover flex flex-col justify-between rounded-[26px] p-7 transition-shadow ${
            detectedGroup === 'desktop'
              ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
              : 'bg-[var(--surface-variant)]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fef0e2] text-[#c25b19] shadow-[var(--shadow-sm)] dark:bg-[#382315] dark:text-[#f5b36d]">
                <DesktopIcon className="h-5 w-5" />
              </div>
              {detectedGroup === 'desktop' && (
                <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                  {t(locale, 'download.detectedBadge')}
                </span>
              )}
            </div>

            <h3 className="mt-5 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
              {t(locale, 'download.desktop.name')}
            </h3>
            <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.desktop.subtitle')}
            </p>

            <p className="mt-3 inline-flex rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'download.desktop.status')}
            </p>

            <p className="mt-4 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
              {t(locale, 'download.desktop.description')}
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-3">
            <a
              href={defaultDesktop.url}
              download={defaultDesktop.filename}
              data-desktop-primary-download
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-center text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <DownloadIcon className="h-4 w-4 shrink-0" />
              <span>{desktopPrimaryLabel}</span>
            </a>

            <div>
              <p className="text-[11px] font-semibold tracking-[0.03em] text-[var(--text-secondary)] uppercase">
                {t(locale, 'download.desktop.directLinksLabel')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DESKTOP_DOWNLOAD_OPTIONS.map((option) => (
                  <a
                    key={option.id}
                    href={option.url}
                    download={option.filename}
                    data-direct-download={option.id}
                    className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                      option.id === defaultDesktop.id
                        ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-1 ring-[var(--signature)]/30 hover:opacity-90'
                        : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-pressed)]'
                    }`}
                  >
                    <DownloadIcon className="h-3 w-3 shrink-0 opacity-75" />
                    <span>{t(locale, option.labelKey)}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Public Breton v3 models highlight with discreet link to /models */}
      <div className="mt-7 rounded-[22px] bg-[var(--surface-variant)] px-6 py-5 sm:px-7 sm:py-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--signature)]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[var(--text-primary)]">
              {t(locale, 'download.transparencyTitle')}
            </p>
            <p className="mt-1 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
              {t(locale, 'download.transparencyBody')}
            </p>
            <a
              href={modelsHref}
              onClick={handleModelsClick}
              className="group mt-3.5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--signature)] transition-opacity hover:opacity-85"
            >
              <span>{t(locale, 'download.modelsCta')}</span>
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
