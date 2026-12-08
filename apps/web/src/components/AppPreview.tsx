import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { t, type Locale } from '../i18n/translations';
import { getReducedMotionPreference } from '../lib/skyShader';
import { LaptopFrame, PhoneFrame } from './DeviceFrames';
import {
  AudioFileIcon,
  BackspaceIcon,
  CheckIcon,
  ClockHistoryIcon,
  CopyIcon,
  DesktopIcon,
  GlobeIcon,
  KeyboardIcon,
  MicIcon,
  PauseIcon,
  PhoneIcon,
  PlayIcon,
  ReplayIcon,
  SendArrowIcon,
  ShareIcon,
  ShieldOfflineIcon,
} from './Icons';
import { KomzMark } from './KomzLogo';

export interface AppPreviewProps {
  locale: Locale;
  onNavigate?: (target: string) => void;
}

export type ShowcaseScene = 'keyboard' | 'app' | 'desktop';
type NoticeKind = 'import' | 'share' | null;
type KeyboardPhase = 'tap-mic' | 'listening' | 'dictating' | 'tap-send' | 'sent';
type StreamPhase = 'streaming' | 'done';

const SHOWCASE_SCENES: readonly ShowcaseScene[] = ['keyboard', 'app', 'desktop'] as const;
/** Paint order on the composite stage: laptop behind, phones in front. */
const DEVICE_PAINT_ORDER: readonly ShowcaseScene[] = ['desktop', 'keyboard', 'app'] as const;
const SCENE_CYCLE_MS = 7600;
const PROVISIONAL_WINDOW = 3;

type Bar = { height: number; delay: string; duration: string; opacity: number };

const DESKTOP_VU_BARS: readonly Bar[] = [
  { height: 8, delay: '0.00s', duration: '1.15s', opacity: 0.4 },
  { height: 12, delay: '0.14s', duration: '1.35s', opacity: 0.55 },
  { height: 18, delay: '0.28s', duration: '1.05s', opacity: 0.7 },
  { height: 14, delay: '0.08s', duration: '1.42s', opacity: 0.68 },
  { height: 24, delay: '0.32s', duration: '1.18s', opacity: 0.85 },
  { height: 18, delay: '0.20s', duration: '1.30s', opacity: 0.8 },
  { height: 30, delay: '0.42s', duration: '1.08s', opacity: 0.95 },
  { height: 22, delay: '0.12s', duration: '1.26s', opacity: 0.92 },
  { height: 34, delay: '0.26s', duration: '1.12s', opacity: 1 },
  { height: 26, delay: '0.38s', duration: '1.28s', opacity: 0.96 },
  { height: 32, delay: '0.18s', duration: '1.10s', opacity: 1 },
  { height: 20, delay: '0.46s', duration: '1.36s', opacity: 0.9 },
  { height: 28, delay: '0.06s', duration: '1.20s', opacity: 0.94 },
  { height: 16, delay: '0.34s', duration: '1.40s', opacity: 0.75 },
  { height: 22, delay: '0.22s', duration: '1.08s', opacity: 0.8 },
  { height: 12, delay: '0.40s', duration: '1.32s', opacity: 0.58 },
  { height: 18, delay: '0.16s', duration: '1.22s', opacity: 0.66 },
  { height: 10, delay: '0.30s', duration: '1.18s', opacity: 0.46 },
  { height: 7, delay: '0.10s', duration: '1.26s', opacity: 0.38 },
] as const;

const PHONE_VU_BARS: readonly Bar[] = [
  { height: 8, delay: '0.05s', duration: '1.18s', opacity: 0.45 },
  { height: 14, delay: '0.18s', duration: '1.30s', opacity: 0.66 },
  { height: 20, delay: '0.30s', duration: '1.08s', opacity: 0.84 },
  { height: 16, delay: '0.12s', duration: '1.38s', opacity: 0.78 },
  { height: 26, delay: '0.24s', duration: '1.14s', opacity: 0.95 },
  { height: 20, delay: '0.38s', duration: '1.24s', opacity: 0.94 },
  { height: 30, delay: '0.16s', duration: '1.06s', opacity: 1 },
  { height: 22, delay: '0.34s', duration: '1.22s', opacity: 0.96 },
  { height: 26, delay: '0.08s', duration: '1.16s', opacity: 0.95 },
  { height: 16, delay: '0.28s', duration: '1.36s', opacity: 0.78 },
  { height: 20, delay: '0.42s', duration: '1.10s', opacity: 0.84 },
  { height: 12, delay: '0.20s', duration: '1.28s', opacity: 0.64 },
  { height: 8, delay: '0.36s', duration: '1.18s', opacity: 0.45 },
] as const;

const KEYBOARD_SIDE_BARS_LEFT: readonly Bar[] = [
  { height: 8, delay: '0.32s', duration: '1.16s', opacity: 0.45 },
  { height: 14, delay: '0.18s', duration: '1.28s', opacity: 0.7 },
  { height: 20, delay: '0.06s', duration: '1.06s', opacity: 0.86 },
  { height: 26, delay: '0.24s', duration: '1.14s', opacity: 0.98 },
  { height: 18, delay: '0.12s', duration: '1.22s', opacity: 0.92 },
] as const;

const KEYBOARD_SIDE_BARS_RIGHT: readonly Bar[] = [
  { height: 18, delay: '0.20s', duration: '1.20s', opacity: 0.92 },
  { height: 26, delay: '0.08s', duration: '1.12s', opacity: 0.98 },
  { height: 20, delay: '0.28s', duration: '1.08s', opacity: 0.86 },
  { height: 14, delay: '0.14s', duration: '1.30s', opacity: 0.7 },
  { height: 8, delay: '0.36s', duration: '1.18s', opacity: 0.45 },
] as const;

function getWordDelayMs(word: string, pace: 'standard' | 'keyboard' = 'standard'): number {
  const cleanLength = word.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length;
  let base = pace === 'keyboard' ? 205 : 175;
  if (cleanLength <= 2) base = pace === 'keyboard' ? 145 : 125;
  else if (cleanLength <= 4) base = pace === 'keyboard' ? 175 : 150;
  else if (cleanLength >= 8) base = pace === 'keyboard' ? 250 : 215;

  if (/[.!?…]$/.test(word)) return base + (pace === 'keyboard' ? 240 : 220);
  if (/[,;:]$/.test(word)) return base + (pace === 'keyboard' ? 160 : 150);
  return base;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Hero showcase: the 3 ways to use Komz, shown together as one device family.
 *
 * - ≥1024px: a composite stage (laptop + two phones). Selecting a scene moves the
 *   "camera": the chosen device glides to the front while the others recede and
 *   dim (pure CSS transforms, see `.komz-stage` in index.css).
 * - <1024px: only the selected device is shown, full size and readable.
 *
 * Only the focused device runs its choreography; the others display a calm,
 * finished state so the stage never feels busy.
 */
export function AppPreview({ locale }: AppPreviewProps) {
  const [scene, setScene] = useState<ShowcaseScene>('keyboard');
  const [sceneRunKey, setSceneRunKey] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  const sampleItems = useMemo(
    () => [
      { id: 'sample1', label: t(locale, 'preview.sample1Label'), text: t(locale, 'preview.sample1') },
      { id: 'sample2', label: t(locale, 'preview.sample2Label'), text: t(locale, 'preview.sample2') },
      { id: 'sample3', label: t(locale, 'preview.sample3Label'), text: t(locale, 'preview.sample3') },
    ],
    [locale]
  );

  const activeSample = (sampleItems[sampleIndex] ?? sampleItems[0]).text;
  const words = useMemo(() => activeSample.split(' '), [activeSample]);

  const keyboardDictation = t(locale, 'preview.keyboardDictation');
  const kbWords = useMemo(() => keyboardDictation.split(' '), [keyboardDictation]);

  // Desktop & app dictation (only the focused device streams; the default scene is the keyboard).
  const [streamPhase, setStreamPhase] = useState<StreamPhase>('done');
  const [visibleCount, setVisibleCount] = useState<number>(words.length);
  const [autoCopyFlash, setAutoCopyFlash] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<NoticeKind>(null);

  const [kbPhase, setKbPhase] = useState<KeyboardPhase>('tap-mic');
  const [kbWordCount, setKbWordCount] = useState<number>(0);

  const copyTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Respect prefers-reduced-motion on mount and when the system preference changes
  useEffect(() => {
    const applyReduced = (reduced: boolean) => {
      setReducedMotion(reduced);
      if (reduced) {
        setAutoPlay(false);
        setStreamPhase('done');
        setAutoCopyFlash(false);
        setKbPhase('sent');
        setKbWordCount(kbWords.length);
      }
    };

    if (getReducedMotionPreference()) applyReduced(true);

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => applyReduced(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, [kbWords.length]);

  // Keep word counts valid when the locale or sample changes
  useEffect(() => {
    if (reducedMotion || streamPhase === 'done') {
      setVisibleCount(words.length);
    } else {
      setVisibleCount((prev) => Math.min(Math.max(prev, 1), words.length));
    }
  }, [words.length, reducedMotion, streamPhase]);

  useEffect(() => {
    if (reducedMotion || kbPhase === 'sent') setKbWordCount(kbWords.length);
  }, [kbWords.length, reducedMotion, kbPhase]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const startSceneChoreography = useCallback(
    (targetScene: ShowcaseScene, preferredSampleIndex?: number) => {
      setNotice(null);
      setAutoCopyFlash(false);
      if (preferredSampleIndex !== undefined) setSampleIndex(preferredSampleIndex);

      if (reducedMotion) {
        setStreamPhase('done');
        setKbPhase('sent');
        setKbWordCount(kbWords.length);
        return;
      }

      if (targetScene === 'keyboard') {
        setKbPhase('tap-mic');
        setKbWordCount(0);
      } else {
        setVisibleCount(1);
        setStreamPhase('streaming');
      }
    },
    [reducedMotion, kbWords.length]
  );

  // Single guided pass when auto-play is switched on (never loops endlessly)
  useEffect(() => {
    if (!autoPlay || reducedMotion) return;

    const timer = window.setTimeout(() => {
      const currentIdx = SHOWCASE_SCENES.indexOf(scene);
      if (currentIdx >= SHOWCASE_SCENES.length - 1) {
        setAutoPlay(false);
        return;
      }
      const nextScene = SHOWCASE_SCENES[currentIdx + 1] ?? 'keyboard';
      setScene(nextScene);
      setSceneRunKey((k) => k + 1);
      startSceneChoreography(nextScene, nextScene === 'app' ? 2 : nextScene === 'desktop' ? 0 : undefined);
    }, SCENE_CYCLE_MS);

    return () => window.clearTimeout(timer);
  }, [autoPlay, reducedMotion, scene, sceneRunKey, startSceneChoreography]);

  // Word-by-word kinetic streaming on the laptop & app phone
  useEffect(() => {
    if (reducedMotion || scene === 'keyboard' || streamPhase !== 'streaming') return;

    if (visibleCount < words.length) {
      const lastWord = words[Math.max(0, visibleCount - 1)] ?? '';
      const timer = window.setTimeout(() => {
        setVisibleCount((prev) => Math.min(prev + 1, words.length));
      }, getWordDelayMs(lastWord, 'standard'));
      return () => window.clearTimeout(timer);
    }

    // Sentence finished: the mic settles and, on the laptop, Copy lights up briefly
    const settleTimer = window.setTimeout(() => {
      setStreamPhase('done');
      if (scene === 'desktop') setAutoCopyFlash(true);
    }, 420);
    return () => window.clearTimeout(settleTimer);
  }, [reducedMotion, scene, streamPhase, visibleCount, words]);

  useEffect(() => {
    if (!autoCopyFlash) return;
    const timer = window.setTimeout(() => setAutoCopyFlash(false), 1900);
    return () => window.clearTimeout(timer);
  }, [autoCopyFlash]);

  // Keyboard choreography: tap mic → listening (Dynamic Island) → live dictation in
  // the message field → tap Send → sent bubble + reassuring caption
  useEffect(() => {
    if (reducedMotion || scene !== 'keyboard') return;

    if (kbPhase === 'tap-mic') {
      const timer = window.setTimeout(() => setKbPhase('listening'), 650);
      return () => window.clearTimeout(timer);
    }

    if (kbPhase === 'listening') {
      const timer = window.setTimeout(() => {
        setKbPhase('dictating');
        setKbWordCount(1);
      }, 380);
      return () => window.clearTimeout(timer);
    }

    if (kbPhase === 'dictating') {
      if (kbWordCount < kbWords.length) {
        const lastWord = kbWords[Math.max(0, kbWordCount - 1)] ?? '';
        const timer = window.setTimeout(() => {
          setKbWordCount((prev) => Math.min(prev + 1, kbWords.length));
        }, getWordDelayMs(lastWord, 'keyboard'));
        return () => window.clearTimeout(timer);
      }
      const sendPrepTimer = window.setTimeout(() => setKbPhase('tap-send'), 340);
      return () => window.clearTimeout(sendPrepTimer);
    }

    if (kbPhase === 'tap-send') {
      const sendTimer = window.setTimeout(() => setKbPhase('sent'), 620);
      return () => window.clearTimeout(sendTimer);
    }

    return undefined;
  }, [reducedMotion, scene, kbPhase, kbWordCount, kbWords]);

  const handleSelectScene = (nextScene: ShowcaseScene) => {
    setAutoPlay(false);
    setScene(nextScene);
    setSceneRunKey((k) => k + 1);
    startSceneChoreography(nextScene);
  };

  const handleToggleAutoPlay = () => {
    if (reducedMotion) return;
    if (autoPlay) {
      setAutoPlay(false);
      return;
    }
    setAutoPlay(true);
    setSceneRunKey((k) => k + 1);
    startSceneChoreography(scene);
  };

  const handleReplayScene = () => {
    setAutoPlay(false);
    setSceneRunKey((k) => k + 1);
    startSceneChoreography(scene);
  };

  const handleSelectSample = (index: number) => {
    setAutoPlay(false);
    setSampleIndex(index);
    setNotice(null);
    setAutoCopyFlash(false);
    if (reducedMotion) {
      setStreamPhase('done');
      return;
    }
    setVisibleCount(1);
    setStreamPhase('streaming');
  };

  const handleToggleRecording = () => {
    setAutoPlay(false);
    setNotice(null);
    setAutoCopyFlash(false);
    if (streamPhase === 'streaming' || reducedMotion) {
      setStreamPhase('done');
      setVisibleCount(words.length);
      return;
    }
    setVisibleCount(1);
    setStreamPhase('streaming');
  };

  const handleCopy = () => {
    setAutoPlay(false);
    setAutoCopyFlash(false);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(activeSample);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleShowNotice = (kind: Exclude<NoticeKind, null>) => {
    setAutoPlay(false);
    setNotice(kind);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3400);
  };

  const handleKeyboardMicClick = () => {
    setAutoPlay(false);
    if (reducedMotion) {
      setKbPhase('sent');
      setKbWordCount(kbWords.length);
      return;
    }
    setKbPhase('tap-mic');
    setKbWordCount(0);
  };

  const handleKeyboardSendClick = () => {
    setAutoPlay(false);
    if (kbPhase === 'dictating' || kbPhase === 'tap-send' || kbPhase === 'listening') {
      setKbWordCount(kbWords.length);
      setKbPhase('sent');
    } else if (kbPhase === 'sent' && !reducedMotion) {
      setKbPhase('tap-mic');
      setKbWordCount(0);
    }
  };

  /** What a device shows: live choreography when focused, a calm finished state otherwise. */
  const streamView = (live: boolean) => {
    const streaming = live && !reducedMotion && streamPhase === 'streaming';
    return {
      streaming,
      count: streaming ? visibleCount : words.length,
      committed: streaming ? Math.max(0, visibleCount - PROVISIONAL_WINDOW) : words.length,
    };
  };

  const kbView = (live: boolean) => {
    const phase: KeyboardPhase = live ? kbPhase : 'sent';
    const count = live ? kbWordCount : kbWords.length;
    const listening = phase === 'listening' || phase === 'dictating';
    return {
      phase,
      count,
      listening,
      hasComposerText: (phase === 'dictating' || phase === 'tap-send') && count > 0,
      committed: phase === 'dictating' && !reducedMotion ? Math.max(0, count - PROVISIONAL_WINDOW) : count,
    };
  };

  const elapsedSeconds = Math.max(
    3,
    Math.min(14, Math.round((visibleCount / Math.max(words.length, 1)) * 12))
  );
  const timerDisplay = formatTimer(elapsedSeconds);
  const isAutoActive = autoPlay && !reducedMotion;
  const activeSceneIndex = SHOWCASE_SCENES.indexOf(scene);
  const liveKb = kbView(scene === 'keyboard');

  const historyItems = [
    { title: t(locale, 'preview.history1.title'), time: t(locale, 'preview.history1.time') },
    { title: t(locale, 'preview.history2.title'), time: t(locale, 'preview.history2.time') },
    { title: t(locale, 'preview.history3.title'), time: t(locale, 'preview.history3.time') },
  ];

  const noticeText =
    notice === 'import'
      ? t(locale, 'preview.demoImportNotice')
      : notice === 'share'
        ? t(locale, 'preview.demoShareNotice')
        : null;

  const renderWords = (
    list: string[],
    count: number,
    committed: number,
    animate: boolean,
    keyPrefix: string
  ) =>
    list.slice(0, count).map((word, index) => {
      const isProvisional = index >= committed;
      return (
        <Fragment key={`${keyPrefix}-${index}`}>
          <span
            data-word-state={isProvisional ? 'provisional' : 'committed'}
            className={`komz-word ${animate ? 'komz-word-enter' : ''} ${
              isProvisional
                ? 'text-[var(--text-secondary)] opacity-75'
                : 'text-[var(--text-primary)] opacity-100'
            }`}
          >
            {word}
          </span>
          {index < count - 1 ? ' ' : ''}
        </Fragment>
      );
    });

  const renderTranscript = (live: boolean, textClass: string, extraClass = '') => {
    const { streaming, count, committed } = streamView(live);
    return (
      <p
        data-testid={live ? 'preview-transcript' : undefined}
        className={`${textClass} ${extraClass} leading-[1.5] tracking-[-0.012em]`}
      >
        {renderWords(
          words,
          count,
          committed,
          streaming,
          `${live ? 'live' : 'rest'}-${sceneRunKey}-${sampleIndex}`
        )}
        {streaming && (
          <span
            aria-hidden="true"
            className="komz-live-dot ml-1.5 inline-block h-2 w-2 rounded-full bg-gradient-to-tr from-[#118A80] to-[#5FD4C4] align-middle"
            style={{ boxShadow: '0 0 10px rgba(95, 212, 196, 0.75)' }}
          />
        )}
      </p>
    );
  };

  const renderSampleChips = (live: boolean, variant: 'desktop' | 'phone') => (
    <div
      role="group"
      aria-label={t(locale, 'preview.samplesAria')}
      className={`flex items-center gap-1.5 ${
        variant === 'phone' ? 'komz-chip-scroller flex-nowrap overflow-hidden' : 'flex-wrap'
      }`}
    >
      {sampleItems.map((item, idx) => {
        const active = idx === sampleIndex;
        return (
          <button
            key={item.id}
            type="button"
            data-preview-sample={live ? item.id : undefined}
            aria-pressed={active}
            tabIndex={live ? undefined : -1}
            onClick={() => handleSelectSample(idx)}
            className={`shrink-0 cursor-pointer rounded-full px-2.5 py-[5px] text-[11px] leading-none font-medium whitespace-nowrap transition-all ${
              active
                ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-1 ring-[var(--signature)]/30'
                : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:bg-[var(--surface-pressed)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );

  const renderWaveform = (
    bars: readonly Bar[],
    active: boolean,
    { barWidth = 'w-[3px]', gap = 'gap-[4px]', height = 'h-9', halo = false } = {}
  ) => (
    <div className="relative flex items-center justify-center">
      {halo && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-2 h-12 rounded-full transition-opacity duration-500 ${
            active ? 'opacity-100' : 'opacity-0'
          } ${active && !reducedMotion ? 'komz-ocean-glow' : ''}`}
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 50% 50%, rgba(17, 138, 128, 0.24) 0%, rgba(95, 212, 196, 0.14) 48%, transparent 76%)',
            filter: 'blur(10px)',
          }}
        />
      )}
      <div aria-hidden="true" className={`relative z-10 flex ${height} items-center justify-center ${gap}`}>
        {bars.map((bar, index) => {
          const animateBar = active && !reducedMotion;
          return (
            <span
              key={index}
              className={`block ${barWidth} rounded-full transition-all duration-500 ${
                animateBar ? 'komz-wave-bar' : active ? '' : 'komz-wave-bar-idle'
              }`}
              style={
                {
                  height: `${bar.height}px`,
                  opacity: active ? bar.opacity : 0.3,
                  animationDelay: bar.delay,
                  backgroundImage: 'linear-gradient(180deg, #5FD4C4 0%, #118A80 100%)',
                  '--wave-duration': bar.duration,
                } as CSSProperties
              }
            />
          );
        })}
      </div>
    </div>
  );

  const renderStatus = (streaming: boolean, size: 'desktop' | 'phone') => (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 font-semibold text-[var(--text-primary)] ${
        size === 'desktop' ? 'text-[12.5px]' : 'text-[11.5px]'
      }`}
    >
      {streaming ? (
        <>
          <span aria-hidden="true" className="komz-live-dot h-2 w-2 rounded-full bg-[var(--recording-dot)]" />
          <span>
            {t(locale, 'preview.statusRecording')} ·{' '}
            <span className="tabular-nums">{timerDisplay}</span>
          </span>
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]"
          >
            <CheckIcon className="h-3 w-3" />
          </span>
          <span>{t(locale, 'preview.statusReady')}</span>
        </>
      )}
    </div>
  );

  const offlinePill = (className = '') => (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--signature-subtle)] font-semibold text-[var(--text-on-signature-subtle)] ${className}`}
    >
      <ShieldOfflineIcon className="h-3 w-3" />
      <span>{t(locale, 'preview.offlineBadge')}</span>
    </span>
  );

  /* ── Laptop: Komz desktop app (macOS · Windows · Linux) ── */
  const renderDesktop = (live: boolean) => {
    const { streaming } = streamView(live);
    const showCopied = live && (copied || autoCopyFlash);
    return (
      <LaptopFrame recording={streaming} data-testid={live ? 'desktop-preview' : undefined}>
        <div className="komz-laptop-window">
          <div className="grid h-[30px] shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-[var(--border)] bg-[var(--surface)] px-3">
            <div className="flex items-center gap-[6px]" aria-hidden="true">
              <span className="h-[10px] w-[10px] rounded-full bg-[#FF5F57] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.15)]" />
              <span className="h-[10px] w-[10px] rounded-full bg-[#FEBC2E] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.15)]" />
              <span className="h-[10px] w-[10px] rounded-full bg-[#28C840] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.15)]" />
            </div>
            <span className="text-[12px] font-semibold tracking-[-0.01em] text-[var(--text-secondary)]">
              Komz
            </span>
            <span className="justify-self-end">{offlinePill('px-2 py-[3px] text-[10.5px]')}</span>
          </div>

          <div className="komz-laptop-window-body">
            <aside className="komz-laptop-sidebar flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)] p-2.5">
              <div className="space-y-0.5 text-[12px] font-medium">
                <div className="flex items-center gap-2 rounded-[9px] bg-[var(--surface-variant)] px-2.5 py-[7px] text-[var(--text-primary)]">
                  <MicIcon className="h-3.5 w-3.5 shrink-0 text-[var(--signature)]" />
                  <span>{t(locale, 'preview.navRecord')}</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 pt-3 pb-1 text-[10.5px] font-semibold tracking-[0.02em] text-[var(--text-secondary)] uppercase">
                  <ClockHistoryIcon className="h-3 w-3 shrink-0" />
                  <span>{t(locale, 'preview.navHistory')}</span>
                </div>
                <ul className="space-y-0.5">
                  {historyItems.map((item, idx) => (
                    <li key={item.title}>
                      <button
                        type="button"
                        tabIndex={live ? undefined : -1}
                        onClick={() => handleSelectSample(idx % sampleItems.length)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-[6px] text-left text-[11.5px] transition-colors ${
                          idx === sampleIndex
                            ? 'bg-[var(--signature-subtle)]/80 text-[var(--text-primary)]'
                            : 'hover:bg-[var(--surface-variant)]'
                        }`}
                      >
                        <span className="truncate font-medium text-[var(--text-primary)]">{item.title}</span>
                        <span className="shrink-0 text-[10px] text-[var(--text-secondary)]">{item.time}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-1.5 rounded-[9px] bg-[var(--signature-subtle)] px-2.5 py-[7px] text-[10.5px] leading-tight font-semibold text-[var(--text-on-signature-subtle)]">
                <ShieldOfflineIcon className="h-3 w-3 shrink-0" />
                <span>{t(locale, 'preview.offlineFull')}</span>
              </div>
            </aside>

            <div className="komz-laptop-main relative flex min-h-0 flex-col">
              <div className="flex items-center justify-between gap-2">{renderStatus(streaming, 'desktop')}</div>
              <div className="komz-laptop-chips mt-2.5">{renderSampleChips(live, 'desktop')}</div>
              <div className="mt-3 min-h-0 flex-1">
                {renderTranscript(live, 'komz-laptop-transcript', 'min-h-[4.5em]')}
              </div>

              <div className="komz-laptop-wave my-2">
                {renderWaveform(DESKTOP_VU_BARS, streaming, {
                  barWidth: 'w-[3px]',
                  gap: 'gap-[4px]',
                  height: 'h-9',
                  halo: true,
                })}
              </div>

              {live && noticeText && (
                <p className="pointer-events-none absolute inset-x-4 bottom-[64px] z-20 rounded-[10px] border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-1.5 text-center text-[11.5px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-sm)] backdrop-blur-sm">
                  {noticeText}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  data-testid={live ? 'preview-record-toggle' : undefined}
                  className="inline-flex h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--signature)] px-3.5 text-[12.5px] font-semibold text-[var(--text-on-signature)] shadow-[var(--shadow-sm)] transition-transform active:scale-[0.97]"
                >
                  {streaming ? (
                    <>
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2.5px] bg-[var(--text-on-signature)]" />
                      <span>{t(locale, 'preview.actionStop')}</span>
                    </>
                  ) : (
                    <>
                      <MicIcon className="h-3.5 w-3.5" />
                      <span>{t(locale, 'preview.actionSpeak')}</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    data-testid={live ? 'preview-copy-button' : undefined}
                    data-copied={showCopied ? 'true' : 'false'}
                    className={`inline-flex h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-all duration-300 active:scale-[0.97] ${
                      showCopied
                        ? `bg-[#0F8A7B] text-white ${reducedMotion ? '' : 'komz-copy-glow'}`
                        : !streaming
                          ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                          : 'bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                    }`}
                  >
                    {showCopied ? <CheckIcon className="h-3.5 w-3.5 shrink-0" /> : <CopyIcon className="h-3.5 w-3.5 shrink-0" />}
                    <span>{showCopied ? t(locale, 'preview.actionCopied') : t(locale, 'preview.actionCopyDesktop')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShowNotice('import')}
                    className="komz-laptop-import inline-flex h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-3.5 text-[12.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.97]"
                  >
                    <AudioFileIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                    <span>{t(locale, 'preview.actionImportDesktop')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </LaptopFrame>
    );
  };

  /* ── Phone: standalone Komz app (iPhone · Android) ── */
  const renderApp = (live: boolean) => {
    const { streaming } = streamView(live);
    const ready = !streaming;
    const showCopied = live && copied;
    return (
      <PhoneFrame islandActive={streaming} reducedMotion={reducedMotion} data-testid={live ? 'app-preview' : undefined}>
        <div className="flex shrink-0 items-center justify-between px-[18px] pt-1 pb-3">
          <div className="flex items-center gap-2">
            <KomzMark size={26} />
            <span className="text-[19px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">Komz</span>
          </div>
          {offlinePill('px-2.5 py-[5px] text-[10.5px]')}
        </div>

        <div className="shrink-0 pl-[18px]">{renderSampleChips(live, 'phone')}</div>

        <div className="mx-3 mt-3 flex min-h-0 flex-1 flex-col rounded-[22px] border border-[var(--border)] bg-[var(--surface)] px-4 pt-3.5 pb-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          {renderStatus(streaming, 'phone')}
          <div className="mt-2.5 min-h-0 flex-1 overflow-hidden">
            {renderTranscript(live, 'text-[15.5px]')}
          </div>
        </div>

        <div className="relative mx-3 mt-2.5 shrink-0">
          {live && noticeText && (
            <p className="pointer-events-none absolute inset-x-0 bottom-[calc(100%+8px)] z-20 rounded-[12px] border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-1.5 text-center text-[11px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-sm)] backdrop-blur-sm">
              {noticeText}
            </p>
          )}
          <div
            data-actions-ready={ready ? 'true' : 'false'}
            className={`grid grid-cols-3 gap-1.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              ready || reducedMotion ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-40'
            }`}
          >
            <button
              type="button"
              onClick={handleCopy}
              data-testid={live ? 'preview-copy-button' : undefined}
              tabIndex={live ? undefined : -1}
              className={`inline-flex h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[13px] text-[11.5px] font-semibold transition-colors active:scale-[0.97] ${
                showCopied
                  ? 'bg-[#0F8A7B] text-white'
                  : ready
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-primary)]'
              }`}
            >
              {showCopied ? <CheckIcon className="h-3.5 w-3.5 shrink-0" /> : <CopyIcon className="h-3.5 w-3.5 shrink-0" />}
              <span>{showCopied ? t(locale, 'preview.actionCopied') : t(locale, 'preview.actionCopyMobile')}</span>
            </button>
            <button
              type="button"
              tabIndex={live ? undefined : -1}
              onClick={() => handleShowNotice('share')}
              className="inline-flex h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[13px] bg-[var(--surface-variant)] text-[11.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.97]"
            >
              <ShareIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
              <span>{t(locale, 'preview.actionShare')}</span>
            </button>
            <button
              type="button"
              tabIndex={live ? undefined : -1}
              onClick={() => handleShowNotice('import')}
              className="inline-flex h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[13px] bg-[var(--surface-variant)] text-[11.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.97]"
            >
              <AudioFileIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
              <span>{t(locale, 'preview.actionImportMobile')}</span>
            </button>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1.5 pt-3 pb-[26px]">
          {renderWaveform(PHONE_VU_BARS, streaming, { barWidth: 'w-[3px]', gap: 'gap-[4px]', height: 'h-8', halo: true })}
          <div className="relative flex items-center justify-center">
            {streaming && !reducedMotion && (
              <>
                <span aria-hidden="true" className="komz-mic-ring pointer-events-none absolute h-[60px] w-[60px] rounded-full border border-[#5FD4C4]/65 bg-[#118A80]/15" />
                <span aria-hidden="true" className="komz-mic-ring-delay pointer-events-none absolute h-[60px] w-[60px] rounded-full border border-[#5FD4C4]/45" />
              </>
            )}
            <button
              type="button"
              onClick={handleToggleRecording}
              data-testid={live ? 'preview-record-toggle' : undefined}
              tabIndex={live ? undefined : -1}
              aria-label={streaming ? t(locale, 'preview.hintStop') : t(locale, 'preview.hintSpeak')}
              className="komz-mic-button relative z-10 flex h-[60px] w-[60px] cursor-pointer items-center justify-center rounded-full text-white transition-transform active:scale-[0.95]"
            >
              {streaming ? (
                <span aria-hidden="true" className="h-[18px] w-[18px] rounded-[5px] bg-white" />
              ) : (
                <MicIcon className="h-6 w-6" />
              )}
            </button>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {streaming ? t(locale, 'preview.hintStop') : t(locale, 'preview.hintSpeak')}
          </span>
        </div>
      </PhoneFrame>
    );
  };

  /* ── Phone: Komz voice keyboard inside a Messages conversation ── */
  const renderKeyboard = (live: boolean) => {
    const kb = kbView(live);
    const animate = live && !reducedMotion;
    const contactName = t(locale, 'preview.keyboardContactName');
    return (
      <PhoneFrame
        islandActive={kb.listening}
        reducedMotion={reducedMotion}
        data-testid={live ? 'keyboard-preview' : undefined}
        data-keyboard-phase={kb.phase}
        statusBarClassName="bg-[var(--surface)]/85"
      >
        {/* Messages header */}
        <div className="relative grid shrink-0 grid-cols-[44px_1fr_44px] items-center border-b border-[var(--border)] bg-[var(--surface)]/85 px-2 pb-2">
          <span aria-hidden="true" className="flex items-center justify-center text-[var(--signature)]">
            <svg viewBox="0 0 12 20" className="h-[17px] w-[10px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 2 2 10l8 8" />
            </svg>
          </span>
          <div className="flex flex-col items-center gap-[3px]">
            <span
              aria-hidden="true"
              className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-gradient-to-br from-[#F0D5B8] via-[#E28336] to-[#B4532A] text-[14px] font-semibold text-white shadow-[inset_0_-2px_6px_rgba(0,0,0,0.12)]"
            >
              {contactName.charAt(0)}
            </span>
            <p className="flex items-center gap-0.5 text-[11px] leading-none font-medium text-[var(--text-primary)]">
              {contactName}
              <svg viewBox="0 0 8 12" aria-hidden="true" className="h-[8px] w-[5px] text-[var(--text-secondary)]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="m2 2 4 4-4 4" />
              </svg>
            </p>
          </div>
          <span aria-hidden="true" />
        </div>

        {/* Conversation */}
        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden px-3 pt-3 pb-2">
          <div className="space-y-2">
            <p className="text-center text-[10px] font-medium text-[var(--text-secondary)] tabular-nums">
              {t(locale, 'preview.keyboardReceivedTime')}
            </p>
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-[18px] rounded-bl-[6px] bg-[var(--surface-variant)] px-3 py-[7px] text-[12.5px] leading-[1.38] text-[var(--text-primary)]">
                {t(locale, 'preview.keyboardReceived')}
              </div>
            </div>
            {kb.phase === 'sent' && (
              <div className="flex flex-col items-end gap-1">
                <div
                  data-testid={live ? 'keyboard-sent-bubble' : undefined}
                  className={`max-w-[86%] rounded-[18px] rounded-br-[6px] bg-gradient-to-br from-[#14998E] to-[#0B5E58] px-3 py-[7px] text-[12.5px] leading-[1.4] font-medium text-white shadow-[0_8px_18px_-10px_rgba(11,94,88,0.7)] ${
                    animate ? 'komz-bubble-pop' : ''
                  }`}
                >
                  {keyboardDictation}
                </div>
                <p
                  data-testid={live ? 'keyboard-sent-caption' : undefined}
                  className={`inline-flex items-center gap-1 pr-0.5 text-[9.5px] font-semibold text-[var(--text-on-signature-subtle)] ${
                    animate ? 'komz-caption-rise' : ''
                  }`}
                >
                  <ShieldOfflineIcon className="h-2.5 w-2.5 text-[var(--signature)]" />
                  <span>{t(locale, 'preview.keyboardSentCaption')}</span>
                </p>
              </div>
            )}
          </div>

          {/* Message field with live dictation + inline Send */}
          <div
            data-testid={live ? 'keyboard-composer' : undefined}
            className={`mt-2 flex min-h-[34px] items-end gap-1.5 rounded-[18px] border py-[3px] pr-[3px] pl-3 text-[12px] leading-[1.38] transition-all duration-300 ${
              kb.listening || kb.phase === 'tap-send'
                ? 'border-[#118A80]/60 bg-[var(--bg)] ring-[3px] ring-[#5FD4C4]/20'
                : 'border-[var(--border)] bg-[var(--bg)]'
            }`}
          >
            <div className="min-w-0 flex-1 py-[5px]">
              {kb.hasComposerText ? (
                <span data-testid={live ? 'keyboard-composer-text' : undefined}>
                  {renderWords(kbWords, kb.count, kb.committed, animate, `kb-${sceneRunKey}`)}
                  {kb.phase === 'dictating' && animate && (
                    <span aria-hidden="true" className="komz-live-dot ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#118A80] align-middle" />
                  )}
                </span>
              ) : kb.phase === 'listening' ? (
                <span className="inline-flex items-center gap-1.5 text-[var(--signature)]">
                  <span aria-hidden="true" className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[#118A80]" />
                  <span>{t(locale, 'preview.keyboardListening')}</span>
                </span>
              ) : (
                <span className="text-[var(--text-secondary)]/70">{t(locale, 'preview.keyboardPlaceholder')}</span>
              )}
            </div>
            <div className="relative flex shrink-0 items-center justify-center">
              {live && kb.phase === 'tap-send' && !reducedMotion && (
                <span
                  aria-hidden="true"
                  data-testid="keyboard-send-tap-halo"
                  className="komz-tap-halo pointer-events-none absolute h-8 w-8 rounded-full border-2 border-[#5FD4C4] bg-[#5FD4C4]/25"
                />
              )}
              <button
                type="button"
                onClick={handleKeyboardSendClick}
                data-testid={live ? 'keyboard-send-button' : undefined}
                tabIndex={live ? undefined : -1}
                aria-label={t(locale, 'preview.keyboardSendAria')}
                className={`relative z-10 flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-full transition-all duration-200 ${
                  kb.hasComposerText
                    ? 'bg-gradient-to-br from-[#14998E] to-[#0B5E58] text-white'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)]'
                } ${live && kb.phase === 'tap-send' && !reducedMotion ? 'scale-90' : 'scale-100'}`}
              >
                <SendArrowIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Komz voice keyboard */}
        <div
          data-testid={live ? 'keyboard-stage' : undefined}
          className={`komz-ios-keyboard shrink-0 px-[5px] pt-2 pb-[24px] ${animate ? 'komz-kb-slide' : ''}`}
        >
          <div className="flex items-center justify-between px-1.5">
            <div className="inline-flex items-center gap-1.5">
              <KomzMark size={16} />
              <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-[var(--kb-key-text)]">
                {t(locale, 'preview.keyboardHeader')}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--signature-subtle)] px-1.5 py-[2px] text-[9px] font-semibold text-[var(--text-on-signature-subtle)]">
                <ShieldOfflineIcon className="h-2.5 w-2.5" />
                {t(locale, 'preview.offlineBadge')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleKeyboardMicClick}
              tabIndex={live ? undefined : -1}
              aria-label={t(locale, 'preview.replayScene')}
              title={t(locale, 'preview.replayScene')}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[var(--kb-key-text)]/60 transition-colors hover:bg-[var(--kb-key)] hover:text-[var(--kb-key-text)]"
            >
              <ReplayIcon className="h-3 w-3" />
            </button>
          </div>

          <div className="relative my-2.5 flex items-center justify-center gap-4">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-8 h-14 rounded-full transition-opacity duration-500 ${
                kb.listening ? 'opacity-100' : 'opacity-0'
              } ${kb.listening && animate ? 'komz-ocean-glow' : ''}`}
              style={{
                background:
                  'radial-gradient(ellipse 70% 70% at 50% 50%, rgba(17, 138, 128, 0.28) 0%, rgba(95, 212, 196, 0.16) 52%, transparent 78%)',
                filter: 'blur(10px)',
              }}
            />
            {renderWaveform(KEYBOARD_SIDE_BARS_LEFT, kb.listening, { height: 'h-8' })}
            <div className="relative flex items-center justify-center">
              {live && kb.phase === 'tap-mic' && !reducedMotion && (
                <span
                  aria-hidden="true"
                  data-testid="keyboard-mic-tap-halo"
                  className="komz-tap-halo pointer-events-none absolute h-[54px] w-[54px] rounded-full border-2 border-[#5FD4C4] bg-[#5FD4C4]/22"
                />
              )}
              {kb.listening && animate && (
                <span aria-hidden="true" className="komz-mic-ring pointer-events-none absolute h-[54px] w-[54px] rounded-full border border-[#5FD4C4]/60 bg-[#118A80]/12" />
              )}
              <button
                type="button"
                onClick={handleKeyboardMicClick}
                data-testid={live ? 'keyboard-mic-button' : undefined}
                tabIndex={live ? undefined : -1}
                aria-label={t(locale, 'preview.keyboardMicAria')}
                className={`komz-mic-button relative z-10 flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-full text-white transition-transform duration-200 ${
                  live && kb.phase === 'tap-mic' && !reducedMotion ? 'scale-[0.9]' : 'scale-100'
                }`}
              >
                <MicIcon className="h-[22px] w-[22px]" />
              </button>
            </div>
            {renderWaveform(KEYBOARD_SIDE_BARS_RIGHT, kb.listening, { height: 'h-8' })}
          </div>

          <p className="mb-2 text-center text-[10px] font-medium text-[var(--kb-key-text)]/60">
            {kb.listening ? t(locale, 'preview.keyboardListening') : t(locale, 'preview.keyboardTapHint')}
          </p>

          <div className="grid grid-cols-[36px_1fr_36px_66px] gap-[5px] text-[11px] font-medium">
            <span aria-hidden="true" className="komz-ios-key komz-ios-key-alt">
              <GlobeIcon className="h-3.5 w-3.5" />
            </span>
            <span aria-hidden="true" className="komz-ios-key">
              {t(locale, 'preview.keyboardKeySpace')}
            </span>
            <span aria-hidden="true" className="komz-ios-key komz-ios-key-alt">
              <BackspaceIcon className="h-3.5 w-3.5" />
            </span>
            <button
              type="button"
              onClick={handleKeyboardSendClick}
              tabIndex={live ? undefined : -1}
              className={`komz-ios-key cursor-pointer font-semibold transition-colors duration-200 ${
                kb.hasComposerText ? 'komz-ios-key-go' : 'komz-ios-key-alt'
              }`}
            >
              {t(locale, 'preview.keyboardKeySend')}
            </button>
          </div>
        </div>
      </PhoneFrame>
    );
  };

  const sceneTabs: Array<{ id: ShowcaseScene; label: string; Icon: typeof DesktopIcon }> = [
    { id: 'keyboard', label: t(locale, 'preview.modeKeyboard'), Icon: KeyboardIcon },
    { id: 'app', label: t(locale, 'preview.modeApp'), Icon: PhoneIcon },
    { id: 'desktop', label: t(locale, 'preview.modeDesktop'), Icon: DesktopIcon },
  ];
  const labelFor = (id: ShowcaseScene) => sceneTabs.find((tab) => tab.id === id)?.label ?? id;

  return (
    <div
      className="mx-auto w-full max-w-[1080px]"
      aria-label={t(locale, 'preview.ariaLabel')}
      data-preview-mode={scene}
      data-auto-play={isAutoActive ? 'true' : 'false'}
      data-recording={
        scene === 'keyboard' ? (liveKb.listening ? 'true' : 'false') : streamPhase === 'streaming' && !reducedMotion ? 'true' : 'false'
      }
    >
      {/* Frosted-glass scene selector with sliding pill & progress bar */}
      <div className="mb-6 flex flex-col items-center justify-center gap-2 sm:flex-row lg:mb-4">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.ariaLabel')}
          className="relative grid grid-cols-3 rounded-full border border-white/25 bg-black/30 p-1 text-[12.5px] font-medium text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:text-[13px]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 overflow-hidden rounded-full bg-white shadow-sm transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: 'calc((100% - 8px) / 3)', transform: `translateX(${activeSceneIndex * 100}%)` }}
          >
            {isAutoActive && (
              <span
                key={`${scene}-${sceneRunKey}`}
                data-testid="scene-progress-bar"
                className="komz-scene-progress absolute right-3 bottom-0 left-3 h-[2.5px] rounded-full bg-gradient-to-r from-[#118A80] to-[#5FD4C4]"
                style={{ '--scene-duration': `${SCENE_CYCLE_MS}ms` } as CSSProperties}
              />
            )}
          </span>

          {sceneTabs.map(({ id, label, Icon }) => {
            const selected = scene === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                data-preview-tab={id}
                aria-selected={selected}
                onClick={() => handleSelectScene(id)}
                className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors duration-300 sm:px-4.5 ${
                  selected ? 'text-[#0A0A0B]' : 'text-white/88 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>

        {!reducedMotion && (
          <div className="inline-flex items-center gap-1 rounded-full border border-white/22 bg-black/26 p-1 backdrop-blur-xl">
            <button
              type="button"
              onClick={handleToggleAutoPlay}
              data-testid="preview-autoplay-toggle"
              aria-label={autoPlay ? t(locale, 'preview.autoPlayPause') : t(locale, 'preview.autoPlayResume')}
              title={autoPlay ? t(locale, 'preview.autoPlayPause') : t(locale, 'preview.autoPlayResume')}
              className="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white"
            >
              {autoPlay ? (
                <PauseIcon className="h-2.5 w-2.5 shrink-0" />
              ) : (
                <>
                  <PlayIcon className="h-2.5 w-2.5 shrink-0 text-[#5FD4C4]" />
                  <span className="hidden sm:inline">{t(locale, 'preview.autoPlayResume')}</span>
                </>
              )}
            </button>
            {!autoPlay && (
              <button
                type="button"
                onClick={handleReplayScene}
                data-testid="preview-replay-button"
                aria-label={t(locale, 'preview.replayScene')}
                title={t(locale, 'preview.replayScene')}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ReplayIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Device family stage: composite camera moves on large screens, one device on small screens */}
      <div data-testid="preview-stage" className="komz-stage" data-focus={scene}>
        <div className="komz-stage-canvas">
          {DEVICE_PAINT_ORDER.map((device) => {
            const focused = device === scene;
            return (
              <div
                key={device}
                className={`komz-device komz-device-${device}`}
                data-device={device}
                data-focused={focused ? 'true' : 'false'}
                aria-hidden={focused ? undefined : true}
                title={focused ? undefined : labelFor(device)}
                onClick={focused ? undefined : () => handleSelectScene(device)}
              >
                <div className="komz-device-body" inert={!focused}>
                  {device === 'desktop'
                    ? renderDesktop(focused)
                    : device === 'app'
                      ? renderApp(focused)
                      : renderKeyboard(focused)}
                </div>
                <span aria-hidden="true" className="komz-device-floor" />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
