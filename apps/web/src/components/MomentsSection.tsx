import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { getReducedMotionPreference } from '../lib/skyShader';
import {
  ArrowRightIcon,
  AudioFileIcon,
  CloudIcon,
  MicIcon,
  PhoneIcon,
  RadioWaveIcon,
  ShieldOfflineIcon,
  TerminalCodeIcon,
} from './Icons';

export interface MomentsSectionProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

type MomentId = 'field' | 'radio' | 'media' | 'cloud';

const MOMENT_IDS: readonly MomentId[] = ['field', 'radio', 'media', 'cloud'] as const;
const AUTO_ADVANCE_MS = 6000;

/**
 * Sondine-inspired interactive Moments showcase.
 * - Each tab renders inside its own vibrant grainy Breton color frame (Ocean, Sunset, Twilight, Emerald).
 * - Auto-advances every 6 seconds with a sliding pill and animated progress bar (`land-progress`).
 * - Anchored by a crisp Sondine-style 01 / 02 / 03 numbered strip below.
 */
export function MomentsSection({ locale, onNavigate }: MomentsSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [userLocked, setUserLocked] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setReducedMotion(getReducedMotionPreference());
  }, []);

  // Only advance tabs while MomentsSection is actually visible in the viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    setIsInView(false);
    const observer = new IntersectionObserver(
      (entries) => {
        setIsInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const effectivelyPaused = isPaused || userLocked || reducedMotion || !isInView;

  useEffect(() => {
    if (effectivelyPaused) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % MOMENT_IDS.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex, effectivelyPaused]);

  const handleSelectTab = (index: number) => {
    setActiveIndex(index);
    setUserLocked(true);
  };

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

  const activeId = MOMENT_IDS[activeIndex] ?? 'field';

  const moments = [
    {
      id: 'field' as const,
      icon: PhoneIcon,
      frameClass: 'komz-frame-ocean',
      tabLabel: t(locale, 'moments.field.tab'),
      title: t(locale, 'moments.field.title'),
      body: t(locale, 'moments.field.body'),
      ctaLabel: t(locale, 'moments.field.cta'),
      ctaHref: getLocalizedPath(locale, 'home', '#download'),
    },
    {
      id: 'radio' as const,
      icon: RadioWaveIcon,
      frameClass: 'komz-frame-sunset',
      tabLabel: t(locale, 'moments.radio.tab'),
      title: t(locale, 'moments.radio.title'),
      body: t(locale, 'moments.radio.body'),
      ctaLabel: t(locale, 'moments.radio.cta'),
      ctaHref: getLocalizedPath(locale, 'home', '#download'),
    },
    {
      id: 'media' as const,
      icon: AudioFileIcon,
      frameClass: 'komz-frame-twilight',
      tabLabel: t(locale, 'moments.media.tab'),
      title: t(locale, 'moments.media.title'),
      body: t(locale, 'moments.media.body'),
      ctaLabel: t(locale, 'moments.media.cta'),
      ctaHref: getLocalizedPath(locale, 'home', '#models-overview'),
    },
    {
      id: 'cloud' as const,
      icon: CloudIcon,
      frameClass: 'komz-frame-emerald',
      tabLabel: t(locale, 'moments.cloud.tab'),
      title: t(locale, 'moments.cloud.title'),
      body: t(locale, 'moments.cloud.body'),
      ctaLabel: t(locale, 'moments.cloud.cta'),
      ctaHref: getLocalizedPath(locale, 'cloud'),
    },
  ];

  const activeMoment = moments[activeIndex] ?? moments[0];

  const numberedPillars = [
    {
      num: '01',
      title: t(locale, 'moments.step1.title'),
      body: t(locale, 'moments.step1.body'),
    },
    {
      num: '02',
      title: t(locale, 'moments.step2.title'),
      body: t(locale, 'moments.step2.body'),
    },
    {
      num: '03',
      title: t(locale, 'moments.step3.title'),
      body: t(locale, 'moments.step3.body'),
    },
  ];

  const renderFramedVisual = (id: MomentId, frameClass: string) => {
    const innerCard =
      id === 'field' ? (
        <div className="flex h-full flex-col justify-between rounded-tl-[22px] rounded-tr-[14px] rounded-br-[22px] rounded-bl-[14px] bg-[var(--bg)] p-6 shadow-[var(--shadow-lg)]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
              <ShieldOfflineIcon className="h-3.5 w-3.5" />
              <span>{t(locale, 'moments.field.visualBadge')}</span>
            </span>
          </div>

          <div className="my-5 rounded-[18px] bg-[var(--surface-variant)] p-5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--signature)]">
              <MicIcon className="h-3.5 w-3.5" />
              <span>Komz</span>
            </div>
            <p className="mt-2.5 text-[17px] leading-[1.52] font-medium text-[var(--text-primary)]">
              « {t(locale, 'moments.field.visualQuote')} »
            </p>
          </div>

          <p className="text-[13px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'moments.field.visualFooter')}
          </p>
        </div>
      ) : id === 'radio' ? (
        <div className="flex h-full flex-col justify-between rounded-tl-[22px] rounded-tr-[14px] rounded-br-[22px] rounded-bl-[14px] bg-[var(--bg)] p-6 shadow-[var(--shadow-lg)]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)]">
              <AudioFileIcon className="h-3.5 w-3.5 text-[#d96b27]" />
              <span>{t(locale, 'moments.radio.visualBadge')}</span>
            </span>
            <span className="rounded-full bg-[#fef0e2] px-2.5 py-1 text-[11.5px] font-semibold text-[#9a4612] dark:bg-[#382315] dark:text-[#f5b36d]">
              SRT · VTT · TXT
            </span>
          </div>

          <div className="my-5 space-y-2.5">
            <div className="rounded-[14px] bg-[var(--surface-variant)] px-4 py-3">
              <span className="font-mono text-[11.5px] font-semibold text-[#d96b27] dark:text-[#f5a25d]">
                00:04 → 00:09
              </span>
              <p className="mt-1 text-[14px] font-medium text-[var(--text-primary)]">
                {t(locale, 'moments.radio.visualLine1')}
              </p>
            </div>
            <div className="rounded-[14px] bg-[var(--surface-variant)] px-4 py-3">
              <span className="font-mono text-[11.5px] font-semibold text-[#1787ad] dark:text-[#6fd0eb]">
                00:09 → 00:14
              </span>
              <p className="mt-1 text-[14px] font-medium text-[var(--text-primary)]">
                {t(locale, 'moments.radio.visualLine2')}
              </p>
            </div>
          </div>

          <p className="text-[13px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'moments.radio.visualFooter')}
          </p>
        </div>
      ) : id === 'media' ? (
        <div className="flex h-full flex-col justify-between rounded-tl-[22px] rounded-tr-[14px] rounded-br-[22px] rounded-bl-[14px] bg-[var(--bg)] p-6 shadow-[var(--shadow-lg)]">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#edeafd] px-3 py-1 text-[12px] font-semibold text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]">
            {t(locale, 'moments.media.visualBadge')}
          </span>

          <div className="my-5 flex flex-wrap gap-2">
            {[
              { name: 'Leon', tone: 'bg-[#e6f6f3] text-[#0b4f4c] dark:bg-[#0e3330] dark:text-[#99e6d8]' },
              { name: 'Kernev', tone: 'bg-[#fef0e2] text-[#9a4612] dark:bg-[#382315] dark:text-[#fbd093]' },
              { name: 'Treger', tone: 'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]' },
              { name: 'Gwened', tone: 'bg-[#e2f4fa] text-[#0e5a74] dark:bg-[#102d38] dark:text-[#88d8f0]' },
              { name: 'Kreiz-Breizh', tone: 'bg-[#e6f7ee] text-[#0b5e43] dark:bg-[#0e3026] dark:text-[#86efac]' },
              { name: 'Bro-Naoned', tone: 'bg-[#fdece8] text-[#9e3325] dark:bg-[#3a1a16] dark:text-[#fca5a5]' },
            ].map((dialect) => (
              <span
                key={dialect.name}
                className={`rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold ${dialect.tone}`}
              >
                {dialect.name}
              </span>
            ))}
          </div>

          <p className="text-[13px] font-medium text-[var(--text-secondary)]">
            {t(locale, 'moments.media.visualFooter')}
          </p>
        </div>
      ) : (
        <div className="flex h-full flex-col justify-between rounded-tl-[22px] rounded-tr-[14px] rounded-br-[22px] rounded-bl-[14px] border border-white/10 bg-[#111317] p-6 text-white shadow-[var(--shadow-lg)]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#5fd4c4]">
              <TerminalCodeIcon className="h-4 w-4" />
              <span>api.komz.bzh</span>
            </span>
            <span className="rounded-full bg-[#0e3330] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#99e6d8]">
              {t(locale, 'moments.cloud.visualBadge')}
            </span>
          </div>

          <pre className="my-5 overflow-x-auto rounded-[16px] border border-white/10 bg-black/40 p-4 font-mono text-[12.5px] leading-[1.68] text-[#dff4f0]">
            <code>{`client = OpenAI(base_url="https://api.komz.bzh/v1")
out = client.audio.transcriptions.create(
  model="komz-max-v4",
  file=open("emgav.wav", "rb"),
)`}</code>
          </pre>

          <p className="text-[12.5px] text-white/75">{t(locale, 'moments.cloud.visualFooter')}</p>
        </div>
      );

    return (
      <div
        className={`komz-grain overflow-hidden rounded-[26px] pt-5 pr-2 pb-2 pl-5 shadow-[var(--shadow-md)] transition-all duration-500 sm:pt-7 sm:pr-3 sm:pb-3 sm:pl-7 ${frameClass}`}
      >
        <div className="relative z-10 h-full">{innerCard}</div>
      </div>
    );
  };

  return (
    <section
      ref={sectionRef}
      id="moments"
      data-moments-section=""
      data-in-view={isInView ? 'true' : 'false'}
      aria-labelledby="moments-heading"
      className="mx-auto max-w-[1060px] scroll-mt-24 px-6 py-12 sm:py-16"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      <div data-reveal="" className="max-w-[580px]">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-[var(--signature)] uppercase">
          {t(locale, 'moments.eyebrow')}
        </p>
        <h2
          id="moments-heading"
          className="mt-2.5 text-[30px] leading-[1.12] font-semibold tracking-[-0.034em] text-[var(--text-primary)] sm:text-[40px]"
        >
          {t(locale, 'moments.title')}
        </h2>
      </div>

      {/* 4 interactive tabs with sliding pill & animated progress bar */}
      <div data-reveal="" data-reveal-delay="1" className="mt-8">
        <div
          role="tablist"
          aria-label={t(locale, 'moments.tablistLabel')}
          className="relative grid grid-cols-2 gap-1.5 rounded-[22px] bg-[var(--surface-variant)] p-1.5 sm:grid-cols-4 sm:gap-1 sm:rounded-full"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 hidden rounded-full bg-[var(--bg)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)] transition-transform duration-300 ease-out sm:block"
            style={{
              width: 'calc((100% - 12px) / 4)',
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />

          {moments.map((moment, idx) => {
            const Icon = moment.icon;
            const selected = idx === activeIndex;
            return (
              <button
                key={moment.id}
                type="button"
                role="tab"
                id={`moment-tab-${moment.id}`}
                aria-selected={selected}
                aria-controls={`moment-panel-${moment.id}`}
                data-moment-tab={moment.id}
                onClick={() => handleSelectTab(idx)}
                className={`relative z-10 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[16px] px-3 py-2.5 text-center transition-colors sm:rounded-full ${
                  selected
                    ? 'bg-[var(--bg)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] ring-1 ring-[var(--border)] sm:bg-transparent sm:shadow-none sm:ring-0'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold sm:text-[13px]">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      selected ? 'text-[var(--signature)]' : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span className="truncate">{moment.tabLabel}</span>
                </span>

                <span
                  aria-hidden="true"
                  className="mt-1.5 block h-[2px] w-12 overflow-hidden rounded-full bg-[var(--border)]/60"
                >
                  {selected && (
                    <span
                      key={`${moment.id}-${activeIndex}-${userLocked ? 'locked' : 'auto'}`}
                      className={`block h-full w-full rounded-full bg-[var(--signature)] ${
                        effectivelyPaused ? 'land-progress-paused' : 'land-progress'
                      }`}
                      style={
                        {
                          ['--moment-duration']: `${AUTO_ADVANCE_MS}ms`,
                          transform: effectivelyPaused ? 'scaleX(1)' : undefined,
                        } as CSSProperties
                      }
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Moment panel with Sondine color-framed stage */}
      <div
        role="tabpanel"
        id={`moment-panel-${activeMoment.id}`}
        aria-labelledby={`moment-tab-${activeMoment.id}`}
        data-moment-panel={activeMoment.id}
        data-reveal=""
        data-reveal-delay="2"
        className="mt-6 grid grid-cols-1 gap-7 rounded-[30px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-10"
      >
        <div>
          <h3 className="text-[24px] leading-[1.16] font-semibold tracking-[-0.028em] text-[var(--text-primary)] sm:text-[30px]">
            {activeMoment.title}
          </h3>
          <p className="mt-3.5 text-[16px] leading-[1.64] text-[var(--text-secondary)]">
            {activeMoment.body}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={activeMoment.ctaHref}
              onClick={handleInternalClick(activeMoment.ctaHref)}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <span>{activeMoment.ctaLabel}</span>
              <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>

            {userLocked && !reducedMotion && (
              <button
                type="button"
                onClick={() => setUserLocked(false)}
                className="cursor-pointer rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-pressed)] hover:text-[var(--text-primary)]"
              >
                {t(locale, 'moments.resumeAuto')}
              </button>
            )}
          </div>
        </div>

        <div>{renderFramedVisual(activeId, activeMoment.frameClass)}</div>
      </div>

      {/* Sondine-style 01 / 02 / 03 numbered editorial row */}
      <ol
        data-reveal=""
        className="mt-9 grid grid-cols-1 gap-6 border-t border-[var(--border)] pt-7 sm:grid-cols-3 sm:gap-8"
      >
        {numberedPillars.map((step) => (
          <li key={step.num}>
            <div className="flex items-baseline gap-2.5">
              <span
                aria-hidden="true"
                className="komz-step-num font-mono text-[15px] font-bold tracking-[-0.02em]"
              >
                {step.num}
              </span>
              <span className="text-[16px] font-semibold tracking-[-0.018em] text-[var(--text-primary)]">
                {step.title}
              </span>
            </div>
            <p className="mt-1.5 text-[14.5px] leading-[1.55] text-[var(--text-secondary)]">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
