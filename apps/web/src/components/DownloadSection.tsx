import type { MouseEvent } from 'react';
import { LINKS, t, type Locale } from '../i18n/translations';
import { platformToDownloadGroup, type DetectedPlatform } from '../lib/platform';
import {
  AndroidIcon,
  AppleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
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
    onNavigate('/models');
  };

  const cards = [
    {
      id: 'ios' as const,
      icon: AppleIcon,
      name: t(locale, 'download.ios.name'),
      subtitle: t(locale, 'download.ios.subtitle'),
      status: t(locale, 'download.ios.status'),
      description: t(locale, 'download.ios.description'),
      primary: {
        label: t(locale, 'download.ios.primaryCta'),
        href: LINKS.ios,
      },
      secondary: null,
    },
    {
      id: 'android' as const,
      icon: AndroidIcon,
      name: t(locale, 'download.android.name'),
      subtitle: t(locale, 'download.android.subtitle'),
      status: t(locale, 'download.android.status'),
      description: t(locale, 'download.android.description'),
      primary: {
        label: t(locale, 'download.android.primaryCta'),
        href: LINKS.androidPlayTest,
      },
      secondary: {
        label: t(locale, 'download.android.secondaryCta'),
        href: LINKS.releases,
      },
    },
    {
      id: 'desktop' as const,
      icon: DesktopIcon,
      name: t(locale, 'download.desktop.name'),
      subtitle: t(locale, 'download.desktop.subtitle'),
      status: t(locale, 'download.desktop.status'),
      description: t(locale, 'download.desktop.description'),
      primary: {
        label: t(locale, 'download.desktop.primaryCta'),
        href: LINKS.releases,
      },
      secondary: {
        label: t(locale, 'download.desktop.secondaryCta'),
        href: LINKS.buildGuide,
      },
    },
  ];

  return (
    <section
      id="download"
      aria-labelledby="download-heading"
      className="mx-auto max-w-[1060px] scroll-mt-10 px-6 py-14 sm:py-20"
    >
      <div className="max-w-[640px]">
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
        {cards.map((card) => {
          const Icon = card.icon;
          const isDetected = detectedGroup === card.id;

          return (
            <article
              key={card.id}
              data-platform-card={card.id}
              data-detected={isDetected ? 'true' : 'false'}
              className={`flex flex-col justify-between rounded-[26px] p-7 transition-shadow ${
                isDetected
                  ? 'bg-[var(--surface)] shadow-[var(--shadow-md)] ring-2 ring-[var(--signature)]'
                  : 'bg-[var(--surface-variant)]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  {isDetected && (
                    <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                      {t(locale, 'download.detectedBadge')}
                    </span>
                  )}
                </div>

                <h3 className="mt-5 text-[21px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                  {card.name}
                </h3>
                <p className="mt-1 text-[13px] font-medium text-[var(--text-secondary)]">
                  {card.subtitle}
                </p>

                <p className="mt-3 inline-flex rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
                  {card.status}
                </p>

                <p className="mt-4 text-[15px] leading-[1.58] text-[var(--text-secondary)]">
                  {card.description}
                </p>
              </div>

              <div className="mt-7 flex flex-col gap-2.5">
                <a
                  href={card.primary.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-center text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
                >
                  <DownloadIcon className="h-4 w-4 shrink-0" />
                  <span>{card.primary.label}</span>
                </a>

                {card.secondary && (
                  <a
                    href={card.secondary.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[14px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
                  >
                    <span>{card.secondary.label}</span>
                    <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Honest transparency note about temporary French voice and upcoming Breton voice */}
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
              href="/models"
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
