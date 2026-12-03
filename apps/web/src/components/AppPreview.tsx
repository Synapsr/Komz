import { useEffect, useState } from 'react';
import { t, type Locale } from '../i18n/translations';
import { getReducedMotionPreference } from '../lib/skyShader';
import { ClockHistoryIcon, GearIcon, MicIcon } from './Icons';
import { KomzMark } from './KomzLogo';

export interface AppPreviewProps {
  locale: Locale;
}

type PreviewDevice = 'desktop' | 'iphone';

// 5-bar Komz waveform proportions matching design/icon/komz-icon.svg
const WAVE_BARS = [
  { height: 18, delay: '0s' },
  { height: 30, delay: '0.18s' },
  { height: 42, delay: '0.36s' },
  { height: 30, delay: '0.54s' },
  { height: 18, delay: '0.72s' },
] as const;

/**
 * Floating Komz v2 app window preview overlapping the bottom edge of the Hero panel.
 * Displays the 5 gently breathing sound-wave bars, a realistic live dictation transcript
 * (committed text + lighter provisional preview that commits cleanly), and a discreet
 * Desktop / iPhone switcher synchronized with the site's light/dark theme.
 */
export function AppPreview({ locale }: AppPreviewProps) {
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [phase, setPhase] = useState<number>(2);
  const [reducedMotion, setReducedMotion] = useState<boolean>(getReducedMotionPreference);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setPhase(2);
      return;
    }
    const timer = window.setInterval(() => {
      setPhase((current) => (current + 1) % 3);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  const committed1 = t(locale, 'preview.committed1');
  const committed2 = t(locale, 'preview.committed2');
  const provisional = t(locale, 'preview.provisional');

  // Subtle two-tier live transcription progression: provisional text stabilizes into committed text
  const committedText = phase === 0 ? committed1 : `${committed1}${committed2}`;
  const provisionalText = phase === 0 ? committed2 : phase === 1 ? provisional : '';
  const timerDisplay = phase === 0 ? '00:08' : phase === 1 ? '00:14' : '00:18';

  const waveCluster = (
    <div className="flex flex-col items-center gap-4 pt-3">
      <div className="flex h-11 items-center justify-center gap-2" aria-hidden="true">
        {WAVE_BARS.map((bar, index) => (
          <span
            key={index}
            className="komz-wave-bar block w-[5px] rounded-full bg-[var(--signature)]"
            style={{
              height: `${bar.height}px`,
              animationDelay: bar.delay,
              opacity: index === 0 || index === 4 ? 0.65 : 1,
            }}
          />
        ))}
      </div>

      {/* Komz v2 atmospheric sea-glass Stop orb */}
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute h-16 w-16 rounded-full"
          style={{
            background:
              'radial-gradient(circle, color-mix(in srgb, var(--signature) 26%, transparent) 0%, transparent 72%)',
          }}
        />
        <span
          aria-hidden="true"
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[var(--signature)] shadow-[var(--shadow-sm)]"
        >
          <span className="h-3.5 w-3.5 rounded-[4px] bg-[var(--bg)] dark:bg-[#06211E]" />
        </span>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-[780px]" aria-label={t(locale, 'preview.ariaLabel')}>
      {/* Discreet Desktop / iPhone view toggle */}
      <div className="mb-3 flex justify-center">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.ariaLabel')}
          className="inline-flex items-center rounded-full border border-white/25 bg-black/25 p-1 text-xs font-medium text-white backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={device === 'desktop'}
            onClick={() => setDevice('desktop')}
            className={`cursor-pointer rounded-full px-3.5 py-1 transition-colors ${
              device === 'desktop'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-white/85 hover:text-white'
            }`}
          >
            {t(locale, 'preview.modeDesktop')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={device === 'iphone'}
            onClick={() => setDevice('iphone')}
            className={`cursor-pointer rounded-full px-3.5 py-1 transition-colors ${
              device === 'iphone'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-white/85 hover:text-white'
            }`}
          >
            {t(locale, 'preview.modeIphone')}
          </button>
        </div>
      </div>

      {device === 'desktop' ? (
        <div
          className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow-lg)] sm:rounded-[28px]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-[196px_1fr]">
            {/* Frameless Komz v2 desktop sidebar */}
            <div className="hidden flex-col justify-between bg-[var(--surface)] p-5 sm:flex">
              <div>
                <div className="mb-6 flex items-center gap-2.5">
                  <KomzMark size={26} />
                  <span className="text-[17px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
                    Komz
                  </span>
                </div>
                <div className="space-y-1 text-[14px] font-medium">
                  <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--surface-variant)] px-3 py-2 text-[var(--text-primary)]">
                    <MicIcon className="h-4 w-4 text-[var(--signature)]" />
                    <span>{t(locale, 'preview.navRecord')}</span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[var(--text-secondary)]">
                    <ClockHistoryIcon className="h-4 w-4" />
                    <span>{t(locale, 'preview.navHistory')}</span>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[var(--text-secondary)]">
                    <GearIcon className="h-4 w-4" />
                    <span>{t(locale, 'preview.navSettings')}</span>
                  </div>
                </div>
              </div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                {t(locale, 'preview.packLabel')}
              </div>
            </div>

            {/* Editorial live dictation canvas */}
            <div className="flex min-h-[290px] flex-col justify-between bg-[var(--bg)] p-6 sm:min-h-[320px] sm:p-8">
              <div>
                <div className="mb-6 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full bg-[var(--recording-dot)]"
                    />
                    <span className="font-semibold tabular-nums tracking-[-0.03em] text-[var(--text-primary)] text-[20px]">
                      {timerDisplay}
                    </span>
                  </div>
                  <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-medium text-[var(--text-on-signature-subtle)]">
                    {t(locale, 'preview.statusLive')}
                  </span>
                </div>

                {/* Live transcript: committed text + lighter provisional preview */}
                <p className="min-h-[78px] text-[19px] leading-[1.58] tracking-[-0.008em] text-[var(--text-primary)] sm:text-[21px]">
                  <span>{committedText}</span>
                  {provisionalText && (
                    <span className="text-[var(--text-secondary)]">{provisionalText}</span>
                  )}
                  <span
                    aria-hidden="true"
                    className="komz-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.14em] rounded-full bg-[var(--signature)]"
                  />
                </p>
              </div>

              {waveCluster}
            </div>
          </div>
        </div>
      ) : (
        /* Centered iPhone preview faithful to Komz v2 mobile layout */
        <div className="mx-auto max-w-[336px] overflow-hidden rounded-[34px] border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow-lg)]">
          <div className="flex justify-center pt-3 pb-1">
            <span aria-hidden="true" className="h-1.5 w-16 rounded-full bg-[var(--surface-pressed)]" />
          </div>

          <div className="flex min-h-[315px] flex-col justify-between px-6 pt-4 pb-5">
            <div>
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-[var(--recording-dot)]"
                  />
                  <span className="text-[19px] font-semibold tabular-nums tracking-[-0.03em] text-[var(--text-primary)]">
                    {timerDisplay}
                  </span>
                </div>
                <span className="rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-on-signature-subtle)]">
                  {t(locale, 'preview.statusLive')}
                </span>
              </div>

              <p className="min-h-[104px] text-[18px] leading-[1.55] tracking-[-0.008em] text-[var(--text-primary)]">
                <span>{committedText}</span>
                {provisionalText && (
                  <span className="text-[var(--text-secondary)]">{provisionalText}</span>
                )}
                <span
                  aria-hidden="true"
                  className="komz-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.14em] rounded-full bg-[var(--signature)]"
                />
              </p>
            </div>

            {waveCluster}
          </div>

          {/* Komz v2 3-tab mobile bar */}
          <div className="grid grid-cols-3 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center text-[11px] font-medium">
            <div className="flex flex-col items-center gap-1 text-[var(--text-primary)]">
              <MicIcon className="h-4 w-4 text-[var(--signature)]" />
              <span>{t(locale, 'preview.navRecord')}</span>
            </div>
            <div className="flex flex-col items-center gap-1 text-[var(--text-secondary)]">
              <ClockHistoryIcon className="h-4 w-4" />
              <span>{t(locale, 'preview.navHistory')}</span>
            </div>
            <div className="flex flex-col items-center gap-1 text-[var(--text-secondary)]">
              <GearIcon className="h-4 w-4" />
              <span>{t(locale, 'preview.navSettings')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
