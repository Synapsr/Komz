import { t, type Locale } from '../i18n/translations';
import { HeartCommunityIcon, MicIcon, ShieldOfflineIcon } from './Icons';

export interface SimplicitySectionProps {
  locale: Locale;
}

export function SimplicitySection({ locale }: SimplicitySectionProps) {
  const pillars = [
    {
      icon: MicIcon,
      title: t(locale, 'simplicity.p1.title'),
      body: t(locale, 'simplicity.p1.body'),
    },
    {
      icon: ShieldOfflineIcon,
      title: t(locale, 'simplicity.p2.title'),
      body: t(locale, 'simplicity.p2.body'),
    },
    {
      icon: HeartCommunityIcon,
      title: t(locale, 'simplicity.p3.title'),
      body: t(locale, 'simplicity.p3.body'),
    },
  ];

  return (
    <section
      aria-labelledby="simplicity-heading"
      className="mx-auto max-w-[1060px] px-6 pt-20 pb-14 sm:pt-28 sm:pb-20"
    >
      <div data-reveal="" className="max-w-[620px]">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
          {t(locale, 'simplicity.eyebrow')}
        </p>
        <h2
          id="simplicity-heading"
          className="mt-2.5 text-[30px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
        >
          {t(locale, 'simplicity.title')}
        </h2>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
        {pillars.map((pillar, idx) => {
          const Icon = pillar.icon;
          return (
            <article
              key={pillar.title}
              data-reveal=""
              data-reveal-delay={String(idx + 1)}
              className="komz-card-hover rounded-[24px] bg-[var(--surface-variant)] p-7 transition-colors"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-[19px] leading-[1.3] font-semibold tracking-[-0.018em] text-[var(--text-primary)]">
                {pillar.title}
              </h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-[var(--text-secondary)]">
                {pillar.body}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
