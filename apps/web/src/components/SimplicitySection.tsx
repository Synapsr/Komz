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
      iconTone: 'komz-frame-ocean text-white',
      glow: 'radial-gradient(circle at 90% 10%, rgba(45, 212, 191, 0.16), transparent 60%)',
    },
    {
      icon: ShieldOfflineIcon,
      title: t(locale, 'simplicity.p2.title'),
      body: t(locale, 'simplicity.p2.body'),
      iconTone: 'komz-frame-sunset text-white',
      glow: 'radial-gradient(circle at 90% 10%, rgba(235, 134, 48, 0.16), transparent 60%)',
    },
    {
      icon: HeartCommunityIcon,
      title: t(locale, 'simplicity.p3.title'),
      body: t(locale, 'simplicity.p3.body'),
      iconTone: 'komz-frame-twilight text-white',
      glow: 'radial-gradient(circle at 90% 10%, rgba(109, 92, 224, 0.16), transparent 60%)',
    },
  ];

  return (
    <section
      aria-labelledby="simplicity-heading"
      className="mx-auto max-w-[1060px] px-6 pt-14 pb-14 sm:pt-20 sm:pb-20"
    >
      <div data-reveal="" className="max-w-[620px]">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
          {t(locale, 'simplicity.eyebrow')}
        </p>
        <h2
          id="simplicity-heading"
          className="mt-2.5 text-[30px] leading-[1.12] font-semibold tracking-[-0.034em] text-[var(--text-primary)] sm:text-[40px]"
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
              className="komz-card-hover relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow-sm)]"
              style={{ backgroundImage: pillar.glow }}
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${pillar.iconTone}`}
              >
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
