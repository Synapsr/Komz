import { APP_LINKS, t, type Locale } from '../i18n/translations';
import {
  AndroidIcon,
  AppleIcon,
  CheckIcon,
  ExternalLinkIcon,
  LaptopIcon,
} from './Icons';

export interface AppDownloadSectionProps {
  locale: Locale;
}

export function AppDownloadSection({ locale }: AppDownloadSectionProps) {
  const highlights = [
    t(locale, 'app.point1'),
    t(locale, 'app.point2'),
    t(locale, 'app.point3'),
  ];

  const cards = [
    {
      id: 'ios',
      title: t(locale, 'app.iosTitle'),
      desc: t(locale, 'app.iosDesc'),
      cta: t(locale, 'app.iosCta'),
      href: APP_LINKS.appStore,
      icon: <AppleIcon size={22} />,
    },
    {
      id: 'android',
      title: t(locale, 'app.androidTitle'),
      desc: t(locale, 'app.androidDesc'),
      cta: t(locale, 'app.androidCta'),
      href: APP_LINKS.googlePlay,
      icon: <AndroidIcon size={22} />,
    },
    {
      id: 'desktop',
      title: t(locale, 'app.desktopTitle'),
      desc: t(locale, 'app.desktopDesc'),
      cta: t(locale, 'app.desktopCta'),
      href: APP_LINKS.desktopRelease,
      icon: <LaptopIcon size={22} />,
    },
  ];

  return (
    <section
      id="application"
      className="scroll-mt-20 border-t border-[var(--border)] bg-[var(--surface)] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[var(--signature)] uppercase">
            {t(locale, 'app.eyebrow')}
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            {t(locale, 'app.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            {t(locale, 'app.subtitle')}
          </p>
        </div>

        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          {highlights.map((text) => (
            <li
              key={text}
              className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-relaxed text-[var(--text-primary)]"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]">
                <CheckIcon size={12} />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {cards.map((card) => (
            <a
              key={card.id}
              href={card.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-6 no-underline transition hover:-translate-y-0.5 hover:border-[var(--signature)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signature)]"
            >
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]">
                  {card.icon}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
                  {card.title}
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{card.desc}</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--signature)] group-hover:underline">
                {card.cta}
                <ExternalLinkIcon size={14} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
