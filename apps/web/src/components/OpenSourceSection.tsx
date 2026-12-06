import type { MouseEvent } from 'react';
import { LINKS, t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { ArrowRightIcon, ArrowUpRightIcon, GitHubIcon } from './Icons';

export interface OpenSourceSectionProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

export function OpenSourceSection({ locale, onNavigate }: OpenSourceSectionProps) {
  const modelsHref = getLocalizedPath(locale, 'models');
  const cloudHref = getLocalizedPath(locale, 'cloud');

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
  const resources = [
    {
      title: t(locale, 'openSource.link1.title'),
      meta: t(locale, 'openSource.link1.meta'),
      href: LINKS.github,
    },
    {
      title: t(locale, 'openSource.link2.title'),
      meta: t(locale, 'openSource.link2.meta'),
      href: LINKS.modelContract,
    },
    {
      title: t(locale, 'openSource.link3.title'),
      meta: t(locale, 'openSource.link3.meta'),
      href: LINKS.privacy,
    },
    {
      title: t(locale, 'openSource.link4.title'),
      meta: t(locale, 'openSource.link4.meta'),
      href: LINKS.contributing,
    },
  ];

  return (
    <section
      id="open-source"
      aria-labelledby="open-source-heading"
      className="mx-auto max-w-[1060px] scroll-mt-10 px-6 py-14 sm:py-20"
    >
      <div data-reveal="" className="relative overflow-hidden rounded-[28px] bg-[var(--surface-variant)] p-7 sm:p-10 md:p-12">
        {/* Subtle multi-tone Breton sunset + sea-glass ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(235, 134, 48, 0.72) 0%, rgba(17, 138, 128, 0.55) 52%, transparent 78%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(109, 92, 224, 0.55) 0%, rgba(95, 212, 196, 0.45) 55%, transparent 78%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3.5 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>{t(locale, 'openSource.badge')}</span>
            </div>

            <h2
              id="open-source-heading"
              className="mt-4 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[36px]"
            >
              {t(locale, 'openSource.title')}
            </h2>

            <p className="mt-4 text-[16px] leading-[1.62] text-[var(--text-secondary)]">
              {t(locale, 'openSource.body')}
            </p>

            <div className="mt-6">
              <a
                href={modelsHref}
                onClick={handleInternalClick(modelsHref)}
                className="group inline-flex items-center gap-2 rounded-full bg-[var(--bg)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'openSource.modelsCta')}</span>
                <ArrowRightIcon className="h-4 w-4 text-[var(--signature)] transition-transform group-hover:translate-x-0.5" />
              </a>
            </div>

            <p className="mt-4 text-[13.5px] leading-[1.58] text-[var(--text-secondary)]">
              {t(locale, 'openSource.cloudNote')}{' '}
              <a
                href={cloudHref}
                onClick={handleInternalClick(cloudHref)}
                className="inline-flex items-center gap-1 font-semibold text-[var(--signature)] underline decoration-[var(--signature)]/35 underline-offset-4 transition-colors hover:decoration-[var(--signature)]"
              >
                <span>{t(locale, 'openSource.cloudCta')}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </a>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {resources.map((item) => (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-4 rounded-[18px] bg-[var(--bg)] px-5 py-4 transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--text-secondary)]">
                    {item.meta}
                  </p>
                </div>
                <ArrowUpRightIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text-primary)]" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
