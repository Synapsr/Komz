import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { t, type Locale } from '../i18n/translations';
import { getReducedMotionPreference } from '../lib/skyShader';
import {
  AudioFileIcon,
  CheckIcon,
  ClockHistoryIcon,
  CopyIcon,
  DesktopIcon,
  MicIcon,
  PhoneIcon,
  ShareIcon,
  ShieldOfflineIcon,
} from './Icons';
import { KomzMark } from './KomzLogo';

export interface AppPreviewProps {
  locale: Locale;
}

type PreviewDevice = 'desktop' | 'phone';
type NoticeKind = 'import' | 'share' | null;

// Organic multi-bar audio VU meter profiles (desktop: 17 bars, phone: 13 bars)
const DESKTOP_VU_BARS = [
  { height: 10, delay: '0.00s', duration: '1.15s', opacity: 0.45 },
  { height: 16, delay: '0.14s', duration: '1.35s', opacity: 0.6 },
  { height: 24, delay: '0.28s', duration: '1.05s', opacity: 0.78 },
  { height: 18, delay: '0.08s', duration: '1.45s', opacity: 0.72 },
  { height: 30, delay: '0.32s', duration: '1.18s', opacity: 0.9 },
  { height: 22, delay: '0.20s', duration: '1.32s', opacity: 0.85 },
  { height: 34, delay: '0.42s', duration: '1.08s', opacity: 1 },
  { height: 28, delay: '0.12s', duration: '1.28s', opacity: 0.95 },
  { height: 38, delay: '0.26s', duration: '1.12s', opacity: 1 },
  { height: 26, delay: '0.38s', duration: '1.30s', opacity: 0.95 },
  { height: 34, delay: '0.18s', duration: '1.10s', opacity: 1 },
  { height: 20, delay: '0.46s', duration: '1.38s', opacity: 0.85 },
  { height: 28, delay: '0.06s', duration: '1.22s', opacity: 0.9 },
  { height: 18, delay: '0.34s', duration: '1.42s', opacity: 0.72 },
  { height: 22, delay: '0.22s', duration: '1.08s', opacity: 0.78 },
  { height: 14, delay: '0.40s', duration: '1.34s', opacity: 0.6 },
  { height: 10, delay: '0.10s', duration: '1.18s', opacity: 0.45 },
] as const;

const PHONE_VU_BARS = [
  { height: 10, delay: '0.05s', duration: '1.20s', opacity: 0.48 },
  { height: 18, delay: '0.18s', duration: '1.32s', opacity: 0.68 },
  { height: 24, delay: '0.30s', duration: '1.08s', opacity: 0.84 },
  { height: 19, delay: '0.12s', duration: '1.40s', opacity: 0.78 },
  { height: 30, delay: '0.24s', duration: '1.14s', opacity: 0.95 },
  { height: 26, delay: '0.38s', duration: '1.26s', opacity: 0.96 },
  { height: 34, delay: '0.16s', duration: '1.06s', opacity: 1 },
  { height: 26, delay: '0.34s', duration: '1.24s', opacity: 0.96 },
  { height: 30, delay: '0.08s', duration: '1.16s', opacity: 0.95 },
  { height: 19, delay: '0.28s', duration: '1.38s', opacity: 0.78 },
  { height: 24, delay: '0.42s', duration: '1.10s', opacity: 0.84 },
  { height: 16, delay: '0.20s', duration: '1.30s', opacity: 0.68 },
  { height: 10, delay: '0.36s', duration: '1.18s', opacity: 0.48 },
] as const;

const PROVISIONAL_WINDOW = 3;

function getInitialDevice(): PreviewDevice {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 639px)').matches ? 'phone' : 'desktop';
  }
  return 'desktop';
}

function getWordDelayMs(word: string): number {
  const cleanLength = word.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length;
  let base = 225;
  if (cleanLength <= 2) base = 155;
  else if (cleanLength <= 4) base = 195;
  else if (cleanLength >= 8) base = 290;

  if (/[.!?…]$/.test(word)) return base + 340;
  if (/[,;:]$/.test(word)) return base + 230;
  return base;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Interactive, accessible preview of Komz on both Computer and Phone.
 * - Defaults to Phone on narrow mobile screens (< 640px) and Computer on desktop.
 * - Streams everyday dictation word-by-word with natural vocal pacing, smooth CSS entry,
 *   and progressive color crystallization from provisional to committed text.
 * - Lets visitors pause/resume recording, copy the text with "Copied!" feedback, or
 *   preview the audio import/share affordances.
 * - Renders a calm static snapshot immediately when `prefers-reduced-motion: reduce` is set.
 */
export function AppPreview({ locale }: AppPreviewProps) {
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(true);
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  const samples = useMemo(
    () => [t(locale, 'preview.sample1'), t(locale, 'preview.sample2')],
    [locale]
  );

  const activeSample = samples[sampleIndex] ?? samples[0];
  const words = useMemo(() => activeSample.split(' '), [activeSample]);

  // Start partway through sentence 1 so first paint immediately shows both committed and
  // provisional text, then smoothly streams the remaining words. Under reduced motion, show all.
  const initialCount = Math.min(words.length, 13);
  const [visibleCount, setVisibleCount] = useState<number>(initialCount);
  const [isSettled, setIsSettled] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<NoticeKind>(null);

  const copyTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Sync initial device once on mount (never overwrite manual tab selection on sample change)
  useEffect(() => {
    const initialDev = getInitialDevice();
    if (initialDev !== 'desktop') {
      setDevice(initialDev);
    }
  }, []);

  // Sync reduced-motion preference after mount so SSR and initial hydration match cleanly
  useEffect(() => {
    const reduced = getReducedMotionPreference();
    if (reduced) {
      setReducedMotion(true);
      setIsRecording(false);
      setIsFadingOut(false);
      setIsSettled(true);
      setVisibleCount(words.length);
    }
  }, [words.length]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
      if (event.matches) {
        setIsRecording(false);
        setIsFadingOut(false);
        setIsSettled(true);
        setVisibleCount(words.length);
      }
    };
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, [words.length]);

  // Keep word count within bounds when switching FR <-> EN
  useEffect(() => {
    if (reducedMotion || !isRecording || isSettled) {
      setVisibleCount(words.length);
    } else {
      setVisibleCount((prev) => Math.min(Math.max(prev, 1), words.length));
    }
  }, [locale, words.length, reducedMotion, isRecording, isSettled]);

  // Cleanup feedback timers on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Natural word-by-word streaming + smooth settle + gentle loop to next everyday phrase
  useEffect(() => {
    if (reducedMotion || !isRecording) return;

    if (isFadingOut) {
      const fadeTimer = window.setTimeout(() => {
        setSampleIndex((prev) => (prev + 1) % samples.length);
        setVisibleCount(1);
        setIsSettled(false);
        setIsFadingOut(false);
      }, 320);
      return () => window.clearTimeout(fadeTimer);
    }

    if (visibleCount < words.length) {
      const lastWord = words[Math.max(0, visibleCount - 1)] ?? '';
      const timer = window.setTimeout(() => {
        setVisibleCount((prev) => Math.min(prev + 1, words.length));
      }, getWordDelayMs(lastWord));
      return () => window.clearTimeout(timer);
    }

    if (!isSettled) {
      const settleTimer = window.setTimeout(() => {
        setIsSettled(true);
      }, 420);
      return () => window.clearTimeout(settleTimer);
    }

    const pauseTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, 2600);
    return () => window.clearTimeout(pauseTimer);
  }, [reducedMotion, isRecording, isFadingOut, visibleCount, words, isSettled, samples.length]);

  const handleToggleRecording = () => {
    setNotice(null);
    if (isRecording) {
      setIsRecording(false);
      setIsFadingOut(false);
      setVisibleCount(words.length);
      setIsSettled(true);
      return;
    }

    if (reducedMotion) {
      setVisibleCount(words.length);
      setIsSettled(true);
      setIsRecording(true);
      return;
    }

    setIsFadingOut(false);
    setIsSettled(false);
    setVisibleCount(1);
    setIsRecording(true);
  };

  const handleCopy = () => {
    const textToCopy = activeSample;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(textToCopy);
      }
    } catch {
      // Clipboard may be unavailable in restricted or non-secure contexts
    }
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const handleShowNotice = (kind: Exclude<NoticeKind, null>) => {
    setNotice(kind);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3400);
  };

  const isActivelyStreaming = isRecording && !isSettled && !isFadingOut;
  const committedCount =
    reducedMotion || !isActivelyStreaming
      ? words.length
      : Math.max(0, visibleCount - PROVISIONAL_WINDOW);

  const elapsedSeconds = Math.max(
    4,
    Math.min(18, Math.round((visibleCount / Math.max(words.length, 1)) * 16))
  );
  const timerDisplay = formatTimer(elapsedSeconds);
  const showReadyState = !isRecording || isSettled;

  const historyItems = [
    { title: t(locale, 'preview.history1.title'), time: t(locale, 'preview.history1.time') },
    { title: t(locale, 'preview.history2.title'), time: t(locale, 'preview.history2.time') },
    { title: t(locale, 'preview.history3.title'), time: t(locale, 'preview.history3.time') },
  ];

  const renderTranscript = (textSizeClass: string, minHeightClass: string) => (
    <p
      data-testid="preview-transcript"
      className={`${minHeightClass} ${textSizeClass} leading-[1.55] tracking-[-0.01em] transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {words.slice(0, visibleCount).map((word, index) => {
        const isProvisional = index >= committedCount;
        return (
          <Fragment key={`${sampleIndex}-${index}`}>
            <span
              data-word-state={isProvisional ? 'provisional' : 'committed'}
              className={`komz-word ${reducedMotion ? '' : 'komz-word-enter'} ${
                isProvisional ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {word}
            </span>
            {index < visibleCount - 1 ? ' ' : ''}
          </Fragment>
        );
      })}
      {isActivelyStreaming && !reducedMotion && (
        <span
          aria-hidden="true"
          className="komz-live-dot ml-1.5 inline-block h-2 w-2 rounded-full bg-[var(--signature)] align-middle"
          style={{ boxShadow: '0 0 8px color-mix(in srgb, var(--signature) 65%, transparent)' }}
        />
      )}
    </p>
  );

  const renderVuMeter = (bars: typeof DESKTOP_VU_BARS | typeof PHONE_VU_BARS) => (
    <div
      aria-hidden="true"
      className="flex h-11 items-center justify-center gap-[5px]"
    >
      {bars.map((bar, index) => {
        const animateBar = isActivelyStreaming && !reducedMotion;
        const style: CSSProperties = {
          height: `${bar.height}px`,
          opacity: isActivelyStreaming ? bar.opacity : 0.35,
          animationDelay: bar.delay,
          ['--wave-duration' as string]: bar.duration,
        };
        return (
          <span
            key={index}
            className={`block w-[3.5px] rounded-full bg-[var(--signature)] transition-all duration-300 ${
              animateBar ? 'komz-wave-bar' : isActivelyStreaming ? '' : 'komz-wave-bar-idle'
            }`}
            style={style}
          />
        );
      })}
    </div>
  );

  const noticeText =
    notice === 'import'
      ? t(locale, 'preview.demoImportNotice')
      : notice === 'share'
        ? t(locale, 'preview.demoShareNotice')
        : null;

  return (
    <div
      className="mx-auto w-full max-w-[840px]"
      aria-label={t(locale, 'preview.ariaLabel')}
      data-preview-mode={device}
      data-recording={isRecording ? 'true' : 'false'}
    >
      {/* Clear Computer / Phone switcher */}
      <div className="mb-3.5 flex justify-center">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.ariaLabel')}
          className="inline-flex items-center gap-0.5 rounded-full border border-white/25 bg-black/30 p-1 text-[13px] font-medium text-white backdrop-blur-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={device === 'desktop'}
            onClick={() => setDevice('desktop')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              device === 'desktop'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-white/90 hover:text-white'
            }`}
          >
            <DesktopIcon className="h-3.5 w-3.5" />
            <span>{t(locale, 'preview.modeDesktop')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={device === 'phone'}
            onClick={() => setDevice('phone')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
              device === 'phone'
                ? 'bg-white text-[#0A0A0B] shadow-xs'
                : 'text-white/90 hover:text-white'
            }`}
          >
            <PhoneIcon className="h-3.5 w-3.5" />
            <span>{t(locale, 'preview.modePhone')}</span>
          </button>
        </div>
      </div>

      {device === 'desktop' ? (
        /* Genuine desktop window with title bar, realistic history sidebar, live VU meter & actions */
        <div
          data-testid="desktop-preview"
          className="overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow-lg)] sm:rounded-[26px]"
        >
          {/* Discreet desktop title bar */}
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]/80" />
            </div>
            <span className="text-[12px] font-semibold tracking-[-0.01em] text-[var(--text-secondary)]">
              Komz
            </span>
            <span className="w-10" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[232px_1fr]">
            {/* Left sidebar: Record, realistic everyday history, clear offline badge */}
            <aside className="hidden flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] p-4 md:flex">
              <div>
                <div className="mb-4 flex items-center gap-2.5 px-1">
                  <KomzMark size={24} />
                  <span className="text-[16px] font-semibold tracking-[-0.024em] text-[var(--text-primary)]">
                    Komz
                  </span>
                </div>

                <div className="space-y-1 text-[13px] font-medium">
                  <div className="flex items-center gap-2.5 rounded-[12px] bg-[var(--surface-variant)] px-3 py-2 text-[var(--text-primary)]">
                    <MicIcon className="h-4 w-4 shrink-0 text-[var(--signature)]" />
                    <span>{t(locale, 'preview.navRecord')}</span>
                  </div>

                  <div className="flex items-center gap-2 px-3 pt-3 pb-1 text-[12px] font-semibold text-[var(--text-secondary)]">
                    <ClockHistoryIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t(locale, 'preview.navHistory')}</span>
                  </div>

                  <ul className="space-y-1">
                    {historyItems.map((item) => (
                      <li
                        key={item.title}
                        className="flex items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 text-[12.5px]"
                      >
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-[var(--text-secondary)]">
                          {item.time}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-[12px] bg-[var(--signature-subtle)] px-3 py-2 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                <ShieldOfflineIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{t(locale, 'preview.offlineFull')}</span>
              </div>
            </aside>

            {/* Main dictation canvas */}
            <div className="flex min-h-[328px] flex-col justify-between bg-[var(--bg)] p-5 sm:p-7">
              <div>
                {/* Clear status banner */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]"
                  >
                    {showReadyState ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]"
                        >
                          <CheckIcon className="h-3 w-3" />
                        </span>
                        <span>{t(locale, 'preview.statusReady')}</span>
                      </>
                    ) : (
                      <>
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full bg-[var(--recording-dot)]"
                        />
                        <span>
                          {t(locale, 'preview.statusRecording')} ·{' '}
                          <span className="tabular-nums">{timerDisplay}</span>
                        </span>
                      </>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[12px] font-semibold text-[var(--text-on-signature-subtle)]">
                    <ShieldOfflineIcon className="h-3.5 w-3.5" />
                    <span>{t(locale, 'preview.offlineBadge')}</span>
                  </span>
                </div>

                {/* Fluid word-by-word dictation text with stable reserved height */}
                <div className="mt-5">
                  {renderTranscript('text-[19px] sm:text-[21px]', 'min-h-[104px] sm:min-h-[98px]')}
                </div>
              </div>

              <div>
                {/* Lively organic VU meter */}
                <div className="my-2">{renderVuMeter(DESKTOP_VU_BARS)}</div>

                {noticeText && (
                  <p className="mb-3 rounded-[12px] bg-[var(--surface-variant)] px-3.5 py-2 text-center text-[12.5px] font-medium text-[var(--text-secondary)]">
                    {noticeText}
                  </p>
                )}

                {/* Concrete everyday action buttons */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border)] pt-4">
                  <button
                    type="button"
                    onClick={handleToggleRecording}
                    data-testid="preview-record-toggle"
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--signature)] px-5 py-2 text-[14px] font-semibold text-[var(--text-on-signature)] shadow-[var(--shadow-sm)] transition-transform active:scale-[0.98]"
                  >
                    {isRecording ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-[3px] bg-[var(--text-on-signature)]"
                        />
                        <span>{t(locale, 'preview.actionStop')}</span>
                      </>
                    ) : (
                      <>
                        <MicIcon className="h-4 w-4" />
                        <span>{t(locale, 'preview.actionSpeak')}</span>
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopy}
                      data-testid="preview-copy-button"
                      className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors active:scale-[0.98] ${
                        copied
                          ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                          : showReadyState
                            ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                            : 'bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                      }`}
                    >
                      {copied ? (
                        <CheckIcon className="h-4 w-4 shrink-0" />
                      ) : (
                        <CopyIcon className="h-4 w-4 shrink-0" />
                      )}
                      <span>
                        {copied
                          ? t(locale, 'preview.actionCopied')
                          : t(locale, 'preview.actionCopyDesktop')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShowNotice('import')}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-4 py-2 text-[13.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
                    >
                      <AudioFileIcon className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                      <span>{t(locale, 'preview.actionImportDesktop')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Authentic centered smartphone frame with clear status bar, generous text & big round mic/stop orb */
        <div
          data-testid="phone-preview"
          className="mx-auto w-full max-w-[336px] overflow-hidden rounded-[44px] border-[6px] border-[var(--device-bezel)] bg-[var(--bg)] shadow-[var(--shadow-lg)] ring-1 ring-black/10"
        >
          {/* Smartphone top status bar with speaker pill */}
          <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
            <span className="tabular-nums">09:41</span>
            <span
              aria-hidden="true"
              className="h-[18px] w-[78px] rounded-full bg-[var(--device-bezel)]"
            />
            <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
              />
              <span>{t(locale, 'preview.phoneStatusOffline')}</span>
            </span>
          </div>

          {/* Mobile app header */}
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-2.5">
            <div className="flex items-center gap-2">
              <KomzMark size={24} />
              <span className="text-[16px] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                Komz
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
              <ShieldOfflineIcon className="h-3 w-3" />
              <span>{t(locale, 'preview.offlineBadge')}</span>
            </span>
          </div>

          {/* Mobile live dictation workspace */}
          <div className="flex min-h-[372px] flex-col justify-between px-5 pt-4 pb-3">
            <div>
              {/* Recording / Ready status */}
              <div
                role="status"
                aria-live="polite"
                className="mb-3 inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]"
              >
                {showReadyState ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]"
                    >
                      <CheckIcon className="h-3 w-3" />
                    </span>
                    <span>{t(locale, 'preview.statusReady')}</span>
                  </>
                ) : (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-[var(--recording-dot)]"
                    />
                    <span>
                      {t(locale, 'preview.statusRecording')} ·{' '}
                      <span className="tabular-nums">{timerDisplay}</span>
                    </span>
                  </>
                )}
              </div>

              {/* Generous, easy-to-read dictation text with stable reserved height */}
              {renderTranscript('text-[18px]', 'min-h-[146px]')}
            </div>

            <div>
              {noticeText && (
                <p className="mb-2.5 rounded-[12px] bg-[var(--surface-variant)] px-3 py-2 text-center text-[12px] font-medium text-[var(--text-secondary)]">
                  {noticeText}
                </p>
              )}

              {/* Simple 3-button action bar */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  data-testid="preview-copy-button"
                  className={`inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-2.5 py-2 text-[12.5px] font-semibold transition-colors active:scale-[0.98] ${
                    copied
                      ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                      : showReadyState
                        ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                        : 'bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                  }`}
                >
                  {copied ? (
                    <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {copied
                      ? t(locale, 'preview.actionCopied')
                      : t(locale, 'preview.actionCopyMobile')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleShowNotice('share')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] bg-[var(--surface-variant)] px-2.5 py-2 text-[12.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
                >
                  <ShareIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                  <span>{t(locale, 'preview.actionShare')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleShowNotice('import')}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] bg-[var(--surface-variant)] px-2.5 py-2 text-[12.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
                >
                  <AudioFileIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                  <span>{t(locale, 'preview.actionImportMobile')}</span>
                </button>
              </div>

              {/* Centered wave + unmistakable big round Mic/Stop button */}
              <div className="mt-4 flex flex-col items-center gap-2.5">
                {renderVuMeter(PHONE_VU_BARS)}

                <div className="relative flex items-center justify-center">
                  {isActivelyStreaming && (
                    <span
                      aria-hidden="true"
                      className="absolute h-20 w-20 rounded-full"
                      style={{
                        background:
                          'radial-gradient(circle, color-mix(in srgb, var(--signature) 28%, transparent) 0%, transparent 72%)',
                      }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleToggleRecording}
                    data-testid="preview-record-toggle"
                    aria-label={
                      isRecording
                        ? t(locale, 'preview.hintStop')
                        : t(locale, 'preview.hintSpeak')
                    }
                    className="relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full bg-[var(--signature)] text-[var(--text-on-signature)] shadow-[var(--shadow-md)] transition-transform active:scale-[0.96]"
                  >
                    {isRecording ? (
                      <span
                        aria-hidden="true"
                        className="h-4.5 w-4.5 rounded-[4px] bg-[var(--text-on-signature)]"
                      />
                    ) : (
                      <MicIcon className="h-7 w-7" />
                    )}
                  </button>
                </div>

                <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                  {isRecording
                    ? t(locale, 'preview.hintStop')
                    : t(locale, 'preview.hintSpeak')}
                </span>
              </div>
            </div>
          </div>

          {/* Home indicator */}
          <div className="flex justify-center pt-1 pb-2.5" aria-hidden="true">
            <span className="h-1 w-28 rounded-full bg-[var(--text-secondary)]/30" />
          </div>
        </div>
      )}
    </div>
  );
}
