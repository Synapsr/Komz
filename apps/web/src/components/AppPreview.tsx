import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import { t, type Locale } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import { getReducedMotionPreference } from '../lib/skyShader';
import {
  ArrowRightIcon,
  AudioFileIcon,
  CheckIcon,
  ClockHistoryIcon,
  CloudIcon,
  CopyIcon,
  DesktopIcon,
  MicIcon,
  PhoneIcon,
  ShareIcon,
  ShieldOfflineIcon,
  TerminalCodeIcon,
} from './Icons';
import { KomzMark } from './KomzLogo';

export interface AppPreviewProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

type PreviewDevice = 'desktop' | 'phone' | 'api';
type NoticeKind = 'import' | 'share' | null;

const PREVIEW_MODES: readonly PreviewDevice[] = ['desktop', 'phone', 'api'] as const;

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
 * Clean, effortless interactive preview of Komz across Computer, Phone, and Cloud API.
 * Keeps UI calm and jargon-free while letting visitors try 3 everyday phrases live.
 */
export function AppPreview({ locale, onNavigate }: AppPreviewProps) {
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(true);
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  const sampleItems = useMemo(
    () => [
      {
        id: 'sample1',
        label: t(locale, 'preview.sample1Label'),
        file: 'brest.wav',
        text: t(locale, 'preview.sample1'),
      },
      {
        id: 'sample2',
        label: t(locale, 'preview.sample2Label'),
        file: 'mor.wav',
        text: t(locale, 'preview.sample2'),
      },
      {
        id: 'sample3',
        label: t(locale, 'preview.sample3Label'),
        file: 'radio.wav',
        text: t(locale, 'preview.sample3'),
      },
    ],
    [locale]
  );

  const activeSampleItem = sampleItems[sampleIndex] ?? sampleItems[0];
  const activeSample = activeSampleItem.text;
  const words = useMemo(() => activeSample.split(' '), [activeSample]);

  const initialCount = Math.min(words.length, 13);
  const [visibleCount, setVisibleCount] = useState<number>(initialCount);
  const [isSettled, setIsSettled] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<NoticeKind>(null);

  const copyTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const initialDev = getInitialDevice();
    if (initialDev !== 'desktop') {
      setDevice(initialDev);
    }
  }, []);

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

  useEffect(() => {
    if (reducedMotion || !isRecording || isSettled) {
      setVisibleCount(words.length);
    } else {
      setVisibleCount((prev) => Math.min(Math.max(prev, 1), words.length));
    }
  }, [locale, words.length, reducedMotion, isRecording, isSettled]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || !isRecording) return;

    if (isFadingOut) {
      const fadeTimer = window.setTimeout(() => {
        setSampleIndex((prev) => (prev + 1) % sampleItems.length);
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
  }, [reducedMotion, isRecording, isFadingOut, visibleCount, words, isSettled, sampleItems.length]);

  const handleSelectSample = (index: number) => {
    setSampleIndex(index);
    setNotice(null);
    setIsFadingOut(false);
    if (reducedMotion) {
      const nextWords = (sampleItems[index]?.text ?? '').split(' ');
      setVisibleCount(nextWords.length);
      setIsSettled(true);
      setIsRecording(false);
      return;
    }
    setVisibleCount(1);
    setIsSettled(false);
    setIsRecording(true);
  };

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

  const handleCopy = (overrideText?: string) => {
    const textToCopy = overrideText ?? activeSample;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(textToCopy);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts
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

  const handleCloudLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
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
    onNavigate(getLocalizedPath(locale, 'cloud'));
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
  const activeModeIndex = PREVIEW_MODES.indexOf(device);
  const cloudHref = getLocalizedPath(locale, 'cloud');

  const historyItems = [
    { title: t(locale, 'preview.history1.title'), time: t(locale, 'preview.history1.time') },
    { title: t(locale, 'preview.history2.title'), time: t(locale, 'preview.history2.time') },
    { title: t(locale, 'preview.history3.title'), time: t(locale, 'preview.history3.time') },
  ];

  const apiResponseJson = JSON.stringify(
    {
      model: 'komz-max-v4',
      language: 'br',
      text: words.slice(0, visibleCount).join(' '),
    },
    null,
    2
  );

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

  const renderSampleChips = (compact = false) => (
    <div
      role="group"
      aria-label={t(locale, 'preview.samplesAria')}
      className={`flex flex-wrap items-center gap-1.5 ${compact ? 'mt-2' : 'mt-3.5'}`}
    >
      {sampleItems.map((item, idx) => {
        const active = idx === sampleIndex;
        return (
          <button
            key={item.id}
            type="button"
            data-preview-sample={item.id}
            aria-pressed={active}
            onClick={() => handleSelectSample(idx)}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-all ${
              active
                ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-1 ring-[var(--signature)]/35'
                : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:bg-[var(--surface-pressed)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );

  const renderVuMeter = (bars: typeof DESKTOP_VU_BARS | typeof PHONE_VU_BARS) => (
    <div aria-hidden="true" className="flex h-11 items-center justify-center gap-[5px]">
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
      {/* Clean 3-mode switcher with sliding indicator pill */}
      <div className="mb-4 flex justify-center">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.ariaLabel')}
          className="relative grid grid-cols-3 rounded-full border border-white/25 bg-black/32 p-1 text-[12.5px] font-medium text-white shadow-[var(--shadow-sm)] backdrop-blur-md sm:text-[13px]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-white shadow-xs transition-transform duration-300 ease-out"
            style={{
              width: 'calc((100% - 8px) / 3)',
              transform: `translateX(${activeModeIndex * 100}%)`,
            }}
          />
          <button
            type="button"
            role="tab"
            aria-selected={device === 'desktop'}
            onClick={() => setDevice('desktop')}
            className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors sm:px-4 ${
              device === 'desktop' ? 'text-[#0A0A0B]' : 'text-white/88 hover:text-white'
            }`}
          >
            <DesktopIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{t(locale, 'preview.modeDesktop')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={device === 'phone'}
            onClick={() => setDevice('phone')}
            className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors sm:px-4 ${
              device === 'phone' ? 'text-[#0A0A0B]' : 'text-white/88 hover:text-white'
            }`}
          >
            <PhoneIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{t(locale, 'preview.modePhone')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={device === 'api'}
            onClick={() => setDevice('api')}
            className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors sm:px-4 ${
              device === 'api' ? 'text-[#0A0A0B]' : 'text-white/88 hover:text-white'
            }`}
          >
            <CloudIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{t(locale, 'preview.modeApi')}</span>
          </button>
        </div>
      </div>

      {device === 'desktop' ? (
        <div
          data-testid="desktop-preview"
          className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow-lg)] sm:rounded-[28px]"
        >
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

          <div className="grid grid-cols-1 md:grid-cols-[224px_1fr]">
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
                    {historyItems.map((item, idx) => (
                      <li key={item.title}>
                        <button
                          type="button"
                          onClick={() => handleSelectSample(idx % sampleItems.length)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 text-left text-[12.5px] transition-colors ${
                            idx === sampleIndex
                              ? 'bg-[var(--signature-subtle)]/65 text-[var(--text-primary)]'
                              : 'hover:bg-[var(--surface-variant)]'
                          }`}
                        >
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {item.title}
                          </span>
                          <span className="shrink-0 text-[11px] text-[var(--text-secondary)]">
                            {item.time}
                          </span>
                        </button>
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

            <div className="flex min-h-[332px] flex-col justify-between bg-[var(--bg)] p-5 sm:p-7">
              <div>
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

                {renderSampleChips(false)}

                <div className="mt-4">
                  {renderTranscript('text-[19px] sm:text-[21px]', 'min-h-[100px] sm:min-h-[92px]')}
                </div>
              </div>

              <div>
                <div className="my-2">{renderVuMeter(DESKTOP_VU_BARS)}</div>

                {noticeText && (
                  <p className="mb-3 rounded-[12px] bg-[var(--surface-variant)] px-3.5 py-2 text-center text-[12.5px] font-medium text-[var(--text-secondary)]">
                    {noticeText}
                  </p>
                )}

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
                      onClick={() => handleCopy()}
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
      ) : device === 'phone' ? (
        <div
          data-testid="phone-preview"
          className="mx-auto w-full max-w-[340px] overflow-hidden rounded-[44px] border-[6px] border-[var(--device-bezel)] bg-[var(--bg)] shadow-[var(--shadow-lg)] ring-1 ring-black/10"
        >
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

          <div className="flex min-h-[380px] flex-col justify-between px-5 pt-4 pb-3">
            <div>
              <div
                role="status"
                aria-live="polite"
                className="mb-2 inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]"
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

              {renderSampleChips(true)}

              <div className="mt-3">{renderTranscript('text-[17.5px]', 'min-h-[130px]')}</div>
            </div>

            <div>
              {noticeText && (
                <p className="mb-2.5 rounded-[12px] bg-[var(--surface-variant)] px-3 py-2 text-center text-[12px] font-medium text-[var(--text-secondary)]">
                  {noticeText}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy()}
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

          <div className="flex justify-center pt-1 pb-2.5" aria-hidden="true">
            <span className="h-1 w-28 rounded-full bg-[var(--text-secondary)]/30" />
          </div>
        </div>
      ) : (
        /* Clean, minimalist 3-line Cloud API preview */
        <div
          data-testid="api-preview"
          className="overflow-hidden rounded-[24px] border border-[#272930] bg-[#111317] text-white shadow-[var(--shadow-lg)] sm:rounded-[28px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-5 py-3">
            <div className="flex items-center gap-2">
              <TerminalCodeIcon className="h-4 w-4 text-[#5fd4c4]" />
              <code className="font-mono text-[12.5px] font-semibold text-white/90">
                api.komz.bzh/v1
              </code>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0e3330] px-3 py-1 text-[11.5px] font-semibold text-[#99e6d8]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#5fd4c4]" />
              <span>{t(locale, 'preview.apiFreeNote')}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.06em] text-[#5fd4c4] uppercase">
                  {t(locale, 'preview.apiRequestLabel')}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sampleItems.map((item, idx) => {
                    const active = idx === sampleIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-preview-sample={item.id}
                        aria-pressed={active}
                        onClick={() => handleSelectSample(idx)}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                          active
                            ? 'bg-[#5fd4c4] text-[#06211e] font-semibold'
                            : 'bg-white/8 text-white/75 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <pre className="mt-4 overflow-x-auto rounded-[16px] border border-white/10 bg-black/35 p-4 font-mono text-[12.5px] leading-[1.68] text-[#d9f2ee]">
                  <code>{`client = OpenAI(base_url="https://api.komz.bzh/v1")
res = client.audio.transcriptions.create(
  model="komz-max-v4",
  file=open("${activeSampleItem.file}", "rb"),
)`}</code>
                </pre>
              </div>

              <div className="mt-4 flex items-center justify-end pt-1">
                <a
                  href={cloudHref}
                  onClick={handleCloudLinkClick}
                  className="group inline-flex items-center gap-1 text-[13px] font-semibold text-[#5fd4c4] hover:underline"
                >
                  <span>{t(locale, 'preview.apiCta')}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between bg-white/[0.015] p-5 sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-[0.06em] text-white/60 uppercase">
                    {t(locale, 'preview.apiResponseLabel')}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(apiResponseJson)}
                    data-testid="preview-copy-button"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-white/16"
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5 text-[#5fd4c4]" />
                        <span>{t(locale, 'preview.actionCopied')}</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3.5 w-3.5 text-white/75" />
                        <span>{t(locale, 'preview.actionCopyMobile')}</span>
                      </>
                    )}
                  </button>
                </div>

                <pre
                  data-testid="preview-transcript"
                  className="mt-4 min-h-[152px] overflow-x-auto rounded-[16px] border border-white/10 bg-black/45 p-4 font-mono text-[12.5px] leading-[1.68] whitespace-pre-wrap text-[#e8f5f3]"
                >
                  <code>{apiResponseJson}</code>
                </pre>
              </div>

              <div className="mt-4 flex items-center justify-end border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  data-testid="preview-record-toggle"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white transition-colors hover:bg-white/20"
                >
                  {isRecording ? t(locale, 'preview.actionStop') : t(locale, 'preview.actionSpeak')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
