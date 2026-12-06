import { LINKS, t, type Locale } from '../i18n/translations';
import type { AppRoute } from '../lib/router';
import type { ThemeMode } from '../lib/theme';
import {
  ArrowUpRightIcon,
  GitHubIcon,
  HeartCommunityIcon,
  RadioWaveIcon,
  ShieldOfflineIcon,
} from './Icons';
import { SiteHeader } from './SiteHeader';
import { SkySurface } from './SkySurface';
import { SkyWord } from './SkyWord';

export interface AboutPageProps {
  locale: Locale;
  setLocale: (next: Locale) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  route: AppRoute;
  onNavigate: (target: string) => void;
}

export function AboutPage({
  locale,
  setLocale,
  theme,
  toggleTheme,
  route,
  onNavigate,
}: AboutPageProps) {
  const storySteps = [
    {
      id: 'observation',
      number: '01',
      eyebrow: t(locale, 'aboutPage.story.step1.eyebrow'),
      title: t(locale, 'aboutPage.story.step1.title'),
      body: t(locale, 'aboutPage.story.step1.body'),
    },
    {
      id: 'vision',
      number: '02',
      eyebrow: t(locale, 'aboutPage.story.step2.eyebrow'),
      title: t(locale, 'aboutPage.story.step2.title'),
      body: t(locale, 'aboutPage.story.step2.body'),
    },
    {
      id: 'complement',
      number: '03',
      eyebrow: t(locale, 'aboutPage.story.step3.eyebrow'),
      title: t(locale, 'aboutPage.story.step3.title'),
      body: t(locale, 'aboutPage.story.step3.body'),
    },
  ];

  const commitments = [
    {
      id: 'open',
      icon: GitHubIcon,
      badgeBg: 'komz-frame-ocean text-white',
      glow: 'radial-gradient(circle at 84% 14%, rgba(45, 212, 191, 0.18), transparent 64%)',
      title: t(locale, 'aboutPage.commitments.c1.title'),
      body: t(locale, 'aboutPage.commitments.c1.body'),
      tag: t(locale, 'aboutPage.commitments.c1.tag'),
    },
    {
      id: 'sovereign',
      icon: ShieldOfflineIcon,
      badgeBg: 'komz-frame-sunset text-white',
      glow: 'radial-gradient(circle at 84% 14%, rgba(180, 76, 18, 0.14), transparent 64%)',
      title: t(locale, 'aboutPage.commitments.c2.title'),
      body: t(locale, 'aboutPage.commitments.c2.body'),
      tag: t(locale, 'aboutPage.commitments.c2.tag'),
    },
    {
      id: 'collective',
      icon: RadioWaveIcon,
      badgeBg: 'komz-frame-twilight text-white',
      glow: 'radial-gradient(circle at 84% 14%, rgba(109, 92, 224, 0.16), transparent 64%)',
      title: t(locale, 'aboutPage.commitments.c3.title'),
      body: t(locale, 'aboutPage.commitments.c3.body'),
      tag: t(locale, 'aboutPage.commitments.c3.tag'),
    },
  ];

  const ecosystemCards = [
    {
      id: 'synapsr',
      name: t(locale, 'about.synapsr.name'),
      domain: t(locale, 'about.synapsr.domain'),
      href: LINKS.synapsrSite,
      badge: t(locale, 'about.synapsr.badge'),
      description: t(locale, 'about.synapsr.description'),
      links: [{ label: t(locale, 'about.synapsr.github'), href: LINKS.synapsr }],
    },
    {
      id: 'lumy',
      name: t(locale, 'about.lumy.name'),
      domain: t(locale, 'about.lumy.domain'),
      href: LINKS.lumySite,
      badge: t(locale, 'about.lumy.badge'),
      description: t(locale, 'about.lumy.description'),
      links: [
        { label: t(locale, 'about.lumy.radio'), href: LINKS.lumyRadio },
        { label: t(locale, 'about.lumy.cloud'), href: LINKS.lumyCloud },
      ],
    },
    {
      id: 'synapse',
      name: t(locale, 'aboutPage.eco.synapse.name'),
      domain: 'synapse.radios.bzh',
      href: LINKS.synapseBreton,
      badge: t(locale, 'aboutPage.eco.synapse.badge'),
      description: t(locale, 'aboutPage.eco.synapse.description'),
      links: [{ label: t(locale, 'about.initiative.synapseCta'), href: LINKS.synapseBreton }],
    },
    {
      id: 'selaou',
      name: t(locale, 'aboutPage.eco.selaou.name'),
      domain: 'selaou.radios.bzh',
      href: LINKS.selaou,
      badge: t(locale, 'aboutPage.eco.selaou.badge'),
      description: t(locale, 'aboutPage.eco.selaou.description'),
      links: [{ label: t(locale, 'about.initiative.selaouCta'), href: LINKS.selaou }],
    },
  ];

  return (
    <div data-about-page="">
      {/* Hero panel with generous bottom bleed for the overlapping team portrait */}
      <section className="px-3 pt-3 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6">
        <div className="relative mx-auto max-w-[1280px]">
          <SkySurface
            theme={theme}
            maxFps={15}
            initialTime={5.1}
            className="land-sky-in rounded-[28px] shadow-[var(--shadow-lg)] sm:rounded-[35px]"
          >
            <SiteHeader
              locale={locale}
              setLocale={setLocale}
              theme={theme}
              toggleTheme={toggleTheme}
              route={route}
              onNavigate={onNavigate}
            />

            <div className="mx-auto max-w-[820px] px-5 pt-10 pb-24 text-center sm:px-8 sm:pt-14 sm:pb-34">
              <p className="land-rise inline-flex items-center gap-2 rounded-full border border-white/22 bg-black/20 px-3.5 py-1 text-[11px] font-semibold tracking-[0.09em] text-white/95 uppercase backdrop-blur-md sm:text-[12px]">
                <HeartCommunityIcon className="h-3.5 w-3.5 text-[#99e6d8]" />
                <span>{t(locale, 'aboutPage.hero.eyebrow')}</span>
              </p>

              <h1 className="land-rise land-delay-1 mx-auto mt-5 max-w-[760px] text-[34px] leading-[1.08] font-semibold tracking-[-0.036em] text-white sm:text-[52px] md:text-[58px]">
                {t(locale, 'aboutPage.hero.titleBefore')}
                <SkyWord theme={theme}>{t(locale, 'aboutPage.hero.titleHighlight')}</SkyWord>
                {t(locale, 'aboutPage.hero.titleAfter')}
              </h1>

              <p className="land-rise land-delay-2 mx-auto mt-4 max-w-[600px] text-[16px] leading-[1.6] text-white/90 sm:mt-5 sm:text-[18.5px]">
                {t(locale, 'aboutPage.hero.subtitle')}
              </p>
            </div>
          </SkySurface>
        </div>
      </section>

      {/* Official Team Photo overlapping the bottom of the Hero */}
      <section
        aria-label={t(locale, 'aboutPage.photo.sectionLabel')}
        className="relative z-20 mx-auto -mt-16 max-w-[980px] px-5 pb-8 sm:-mt-24 sm:px-6 sm:pb-12"
      >
        <figure
          data-reveal=""
          className="overflow-hidden rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-[var(--shadow-lg)] sm:p-3.5"
        >
          <div className="overflow-hidden rounded-[22px] bg-[var(--surface-variant)]">
            <img
              src="/images/team.jpg"
              alt={t(locale, 'aboutPage.photo.alt')}
              width={1200}
              height={798}
              loading="eager"
              decoding="async"
              className="block aspect-[1200/798] w-full object-cover"
            />
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3.5 pb-1.5 text-[13.5px] font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[var(--signature)]"
              />
              <span>{t(locale, 'aboutPage.photo.caption')}</span>
            </span>
            <span className="text-[12.5px] text-[var(--text-secondary)]">
              {t(locale, 'aboutPage.photo.location')}
            </span>
          </figcaption>
        </figure>
      </section>

      {/* Editorial Founder's Letter Column (max-w-[660px]) */}
      <section
        aria-labelledby="about-story-heading"
        data-editorial-letter=""
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-16"
      >
        <div className="mx-auto max-w-[660px]">
          <div data-reveal="">
            <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
              {t(locale, 'aboutPage.story.eyebrow')}
            </p>
            <h2
              id="about-story-heading"
              className="mt-2.5 text-[30px] leading-[1.12] font-semibold tracking-[-0.034em] text-[var(--text-primary)] sm:text-[42px]"
            >
              {t(locale, 'aboutPage.story.title')}
            </h2>
            <p className="mt-3 text-[16.5px] leading-[1.6] text-[var(--text-secondary)] sm:text-[18px]">
              {t(locale, 'aboutPage.story.subtitle')}
            </p>
          </div>

          <ol className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {storySteps.map((step, idx) => (
              <li
                key={step.id}
                data-story-step={step.id}
                data-reveal=""
                data-reveal-delay={String(idx + 1)}
                className="grid grid-cols-1 gap-3 py-8 sm:grid-cols-[56px_minmax(0,1fr)] sm:gap-6 sm:py-9"
              >
                <div className="flex items-baseline gap-3 sm:block">
                  <span className="komz-step-num font-mono text-[22px] leading-none font-bold tracking-[-0.03em] sm:text-[26px]">
                    {step.number}
                  </span>
                  <span className="text-[11.5px] font-semibold tracking-[0.04em] text-[var(--text-secondary)] uppercase sm:hidden">
                    {step.eyebrow}
                  </span>
                </div>

                <div>
                  <p className="hidden text-[11.5px] font-semibold tracking-[0.04em] text-[var(--signature)] uppercase sm:block">
                    {step.eyebrow}
                  </p>
                  <h3 className="text-[21px] leading-[1.24] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:mt-1.5 sm:text-[24px]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-[17.5px] leading-[1.72] text-[var(--text-secondary)] sm:text-[19px]">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {/* Manifesto pull-quote */}
          <blockquote
            data-reveal=""
            data-manifesto=""
            className="mt-10 border-l-3 border-[var(--signature)] pl-5 text-[20px] leading-[1.45] font-semibold tracking-[-0.022em] text-[var(--text-primary)] sm:pl-7 sm:text-[24px]"
          >
            {t(locale, 'aboutPage.manifesto')}
          </blockquote>
        </div>
      </section>

      {/* 3 Concrete commitments */}
      <section
        aria-labelledby="about-commitments-heading"
        className="mx-auto max-w-[1060px] px-5 py-10 sm:px-6 sm:py-14"
      >
        <div data-reveal="" className="max-w-[660px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'aboutPage.commitments.eyebrow')}
          </p>
          <h2
            id="about-commitments-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'aboutPage.commitments.title')}
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
          {commitments.map((item, idx) => {
            const Icon = item.icon;
            return (
              <article
                key={item.id}
                data-commitment={item.id}
                data-reveal=""
                data-reveal-delay={String(idx + 1)}
                className="komz-card-hover relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7"
                style={{ backgroundImage: item.glow }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[var(--shadow-sm)] ${item.badgeBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                    {item.tag}
                  </span>
                </div>

                <h3 className="mt-5 text-[20px] leading-[1.24] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-[14.5px] leading-[1.62] text-[var(--text-secondary)]">
                  {item.body}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4 Ecosystem cards */}
      <section
        aria-labelledby="about-ecosystem-heading"
        className="mx-auto max-w-[1060px] px-5 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-16"
      >
        <div data-reveal="" className="max-w-[660px]">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
            {t(locale, 'aboutPage.eco.eyebrow')}
          </p>
          <h2
            id="about-ecosystem-heading"
            className="mt-2.5 text-[28px] leading-[1.14] font-semibold tracking-[-0.032em] text-[var(--text-primary)] sm:text-[38px]"
          >
            {t(locale, 'aboutPage.eco.title')}
          </h2>
          <p className="mt-3 text-[15.5px] leading-[1.6] text-[var(--text-secondary)]">
            {t(locale, 'aboutPage.eco.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
          {ecosystemCards.map((org, idx) => (
            <article
              key={org.id}
              data-ecosystem-card={org.id}
              data-reveal=""
              data-reveal-delay={String((idx % 2) + 1)}
              className="komz-card-hover flex flex-col justify-between rounded-[24px] bg-[var(--surface-variant)] p-6 sm:p-7"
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
      </section>
    </div>
  );
}
