import type { MouseEvent } from 'react';
import { LINKS, t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { ArrowRightIcon, ArrowUpRightIcon } from './Icons';

export interface AboutSectionProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

export function AboutSection({ locale, onNavigate }: AboutSectionProps) {
  const aboutPageHref = getLocalizedPath(locale, 'about');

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

  const organizations = [
    {
      id: 'synapsr' as const,
      name: t(locale, 'about.synapsr.name'),
      domain: t(locale, 'about.synapsr.domain'),
      href: LINKS.synapsrSite,
      badge: t(locale, 'about.synapsr.badge'),
      description: t(locale, 'about.synapsr.description'),
      links: [
        {
          label: t(locale, 'about.synapsr.github'),
          href: LINKS.synapsr,
        },
      ],
    },
    {
      id: 'lumy' as const,
      name: t(locale, 'about.lumy.name'),
      domain: t(locale, 'about.lumy.domain'),
      href: LINKS.lumySite,
      badge: t(locale, 'about.lumy.badge'),
      description: t(locale, 'about.lumy.description'),
      links: [
        {
          label: t(locale, 'about.lumy.radio'),
          href: LINKS.lumyRadio,
        },
        {
          label: t(locale, 'about.lumy.cloud'),
          href: LINKS.lumyCloud,
        },
      ],
    },
  ];

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="mx-auto max-w-[1060px] scroll-mt-24 px-6 py-14 sm:py-18"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div data-reveal="" className="max-w-[660px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'about.eyebrow')}
          </p>
          <h2
            id="about-heading"
            className="mt-2.5 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'about.title')}
          </h2>
          <p className="mt-3 text-[16px] leading-[1.6] text-[var(--text-secondary)] sm:text-[17px]">
            {t(locale, 'about.subtitle')}
          </p>
        </div>

        <a
          href={aboutPageHref}
          onClick={handleInternalClick(aboutPageHref)}
          data-about-page-cta=""
          className="group inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] sm:self-end"
        >
          <span>{t(locale, 'about.learnMoreCta')}</span>
          <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
        {organizations.map((org, idx) => (
          <article
            key={org.id}
            data-reveal=""
            data-reveal-delay={String(idx + 1)}
            className="komz-card-hover flex flex-col justify-between rounded-[24px] bg-[var(--surface-variant)] p-7 transition-colors"
          >
            <div>
              <a
                href={org.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group -mx-1 flex items-baseline justify-between gap-4 rounded-[12px] px-1 transition-colors"
              >
                <h3 className="text-[22px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] transition-colors group-hover:text-[var(--signature)]">
                  {org.name}
                </h3>
                <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--text-primary)]">
                  <span>{org.domain}</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </a>

              <p className="mt-3 inline-flex rounded-full bg-[var(--bg)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)]">
                {org.badge}
              </p>

              <p className="mt-4 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                {org.description}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {org.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
                >
                  <span>{link.label}</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text-primary)]" />
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Discreet initiative banner linking the parent Breton open-source AI project */}
      <div className="mt-6 rounded-[22px] bg-[var(--surface-variant)] px-6 py-5 sm:px-7 sm:py-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--signature)]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[var(--text-primary)]">
              {t(locale, 'about.initiative.title')}
            </p>
            <p className="mt-1 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
              {t(locale, 'about.initiative.body')}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href={LINKS.synapseBreton}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'about.initiative.synapseCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text-primary)]" />
              </a>
              <a
                href={LINKS.selaou}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)]"
              >
                <span>{t(locale, 'about.initiative.selaouCta')}</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text-primary)]" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
