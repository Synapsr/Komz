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

export type ShowcaseScene = 'desktop' | 'app' | 'keyboard';
type NoticeKind = 'import' | 'share' | null;
type KeyboardPhase = 'tap-mic' | 'listening' | 'dictating' | 'tap-send' | 'sent';

const SHOWCASE_SCENES: readonly ShowcaseScene[] = ['desktop', 'app', 'keyboard'] as const;
const SCENE_CYCLE_MS = 7600;
const PROVISIONAL_WINDOW = 3;

const DESKTOP_VU_BARS = [
  { height: 10, delay: '0.00s', duration: '1.15s', opacity: 0.45 },
  { height: 16, delay: '0.14s', duration: '1.35s', opacity: 0.62 },
  { height: 24, delay: '0.28s', duration: '1.05s', opacity: 0.78 },
  { height: 18, delay: '0.08s', duration: '1.42s', opacity: 0.72 },
  { height: 30, delay: '0.32s', duration: '1.18s', opacity: 0.9 },
  { height: 22, delay: '0.20s', duration: '1.30s', opacity: 0.85 },
  { height: 36, delay: '0.42s', duration: '1.08s', opacity: 1 },
  { height: 28, delay: '0.12s', duration: '1.26s', opacity: 0.95 },
  { height: 40, delay: '0.26s', duration: '1.12s', opacity: 1 },
  { height: 30, delay: '0.38s', duration: '1.28s', opacity: 0.96 },
  { height: 36, delay: '0.18s', duration: '1.10s', opacity: 1 },
  { height: 22, delay: '0.46s', duration: '1.36s', opacity: 0.85 },
  { height: 30, delay: '0.06s', duration: '1.20s', opacity: 0.9 },
  { height: 18, delay: '0.34s', duration: '1.40s', opacity: 0.72 },
  { height: 24, delay: '0.22s', duration: '1.08s', opacity: 0.78 },
  { height: 14, delay: '0.40s', duration: '1.32s', opacity: 0.6 },
  { height: 10, delay: '0.10s', duration: '1.18s', opacity: 0.45 },
] as const;

const PHONE_VU_BARS = [
  { height: 10, delay: '0.05s', duration: '1.18s', opacity: 0.48 },
  { height: 16, delay: '0.18s', duration: '1.30s', opacity: 0.68 },
  { height: 24, delay: '0.30s', duration: '1.08s', opacity: 0.86 },
  { height: 18, delay: '0.12s', duration: '1.38s', opacity: 0.78 },
  { height: 28, delay: '0.24s', duration: '1.14s', opacity: 0.95 },
  { height: 24, delay: '0.38s', duration: '1.24s', opacity: 0.96 },
  { height: 32, delay: '0.16s', duration: '1.06s', opacity: 1 },
  { height: 24, delay: '0.34s', duration: '1.22s', opacity: 0.96 },
  { height: 28, delay: '0.08s', duration: '1.16s', opacity: 0.95 },
  { height: 18, delay: '0.28s', duration: '1.36s', opacity: 0.78 },
  { height: 22, delay: '0.42s', duration: '1.10s', opacity: 0.84 },
  { height: 14, delay: '0.20s', duration: '1.28s', opacity: 0.66 },
  { height: 10, delay: '0.36s', duration: '1.18s', opacity: 0.48 },
] as const;

const KEYBOARD_SIDE_BARS_LEFT = [
  { height: 10, delay: '0.32s', duration: '1.16s', opacity: 0.5 },
  { height: 16, delay: '0.18s', duration: '1.28s', opacity: 0.72 },
  { height: 22, delay: '0.06s', duration: '1.06s', opacity: 0.88 },
  { height: 28, delay: '0.24s', duration: '1.14s', opacity: 0.98 },
  { height: 20, delay: '0.12s', duration: '1.22s', opacity: 0.92 },
] as const;

const KEYBOARD_SIDE_BARS_RIGHT = [
  { height: 20, delay: '0.20s', duration: '1.20s', opacity: 0.92 },
  { height: 28, delay: '0.08s', duration: '1.12s', opacity: 0.98 },
  { height: 22, delay: '0.28s', duration: '1.08s', opacity: 0.88 },
  { height: 16, delay: '0.14s', duration: '1.30s', opacity: 0.72 },
  { height: 10, delay: '0.36s', duration: '1.18s', opacity: 0.5 },
] as const;

const ISLAND_BARS = [
  { height: 7, delay: '0.00s', duration: '0.78s' },
  { height: 11, delay: '0.14s', duration: '0.68s' },
  { height: 9, delay: '0.28s', duration: '0.82s' },
  { height: 6, delay: '0.10s', duration: '0.74s' },
] as const;

function getInitialScene(): ShowcaseScene {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(max-width: 639px)').matches ? 'app' : 'desktop';
  }
  return 'desktop';
}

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

interface DynamicIslandProps {
  active: boolean;
  reducedMotion: boolean;
}

function DynamicIsland({ active, reducedMotion }: DynamicIslandProps) {
  const showActive = active && !reducedMotion;
  return (
    <div
      aria-hidden="true"
      data-dynamic-island-active={showActive ? 'true' : 'false'}
      className={`flex items-center justify-between rounded-full bg-[#09090B] px-2.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        showActive ? 'h-[23px] w-[124px] shadow-[0_0_0_1px_rgba(95,212,196,0.28)]' : 'h-[20px] w-[78px]'
      }`}
    >
      <span
        className={`flex items-center gap-1.5 transition-opacity duration-300 ${
          showActive ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span
          className="h-2 w-2 rounded-full bg-[#5FD4C4]"
          style={{ boxShadow: '0 0 8px rgba(95, 212, 196, 0.9)' }}
        />
      </span>
      <span
        className={`flex items-center gap-[2.5px] transition-opacity duration-300 ${
          showActive ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {ISLAND_BARS.map((bar, idx) => (
          <span
            key={idx}
            className={`block w-[2px] rounded-full bg-gradient-to-t from-[#118A80] to-[#5FD4C4] ${
              showActive ? 'komz-island-bar' : ''
            }`}
            style={
              {
                height: `${bar.height}px`,
                animationDelay: bar.delay,
                '--island-duration': bar.duration,
              } as CSSProperties
            }
          />
        ))}
      </span>
    </div>
  );
}

/**
 * Choreographed motion-design Hero showcase presenting the 3 ways to use Komz:
 * 1. Computer (`desktop`) — macOS / Windows / Linux desktop app
 * 2. Mobile App (`app`) — iPhone / Android standalone app with animated Dynamic Island
 * 3. Voice Keyboard (`keyboard`) — dictating Breton directly inside Messages / WhatsApp
 */
export function AppPreview({ locale }: AppPreviewProps) {
  const [scene, setScene] = useState<ShowcaseScene>('desktop');
  const [sceneRunKey, setSceneRunKey] = useState<number>(0);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [autoPlay, setAutoPlay] = useState<boolean>(true);
  const [sampleIndex, setSampleIndex] = useState<number>(0);

  const sampleItems = useMemo(
    () => [
      {
        id: 'sample1',
        label: t(locale, 'preview.sample1Label'),
        text: t(locale, 'preview.sample1'),
      },
      {
        id: 'sample2',
        label: t(locale, 'preview.sample2Label'),
        text: t(locale, 'preview.sample2'),
      },
      {
        id: 'sample3',
        label: t(locale, 'preview.sample3Label'),
        text: t(locale, 'preview.sample3'),
      },
    ],
    [locale]
  );

  const activeSampleItem = sampleItems[sampleIndex] ?? sampleItems[0];
  const activeSample = activeSampleItem.text;
  const words = useMemo(() => activeSample.split(' '), [activeSample]);

  const keyboardDictation = t(locale, 'preview.keyboardDictation');
  const kbWords = useMemo(() => keyboardDictation.split(' '), [keyboardDictation]);

  const initialCount = Math.min(words.length, 6);
  const [isRecording, setIsRecording] = useState<boolean>(true);
  const [visibleCount, setVisibleCount] = useState<number>(initialCount);
  const [isSettled, setIsSettled] = useState<boolean>(false);
  const [autoCopyFlash, setAutoCopyFlash] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<NoticeKind>(null);

  const [kbPhase, setKbPhase] = useState<KeyboardPhase>('tap-mic');
  const [kbWordCount, setKbWordCount] = useState<number>(0);

  const copyTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Switch to mobile app scene by default on narrow mobile screens (< 640px)
  useEffect(() => {
    const initial = getInitialScene();
    if (initial !== 'desktop') {
      setScene(initial);
    }
  }, []);

  // Respect prefers-reduced-motion on mount and when system preference changes
  useEffect(() => {
    const applyReduced = (reduced: boolean) => {
      setReducedMotion(reduced);
      if (reduced) {
        setAutoPlay(false);
        setIsRecording(false);
        setIsSettled(true);
        setAutoCopyFlash(false);
        setVisibleCount(words.length);
        setKbPhase('sent');
        setKbWordCount(kbWords.length);
      }
    };

    const initialReduced = getReducedMotionPreference();
    if (initialReduced) {
      applyReduced(true);
    }

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      applyReduced(event.matches);
    };
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, [words.length, kbWords.length]);

  // Keep visible word counts synchronized if locale or settled state changes
  useEffect(() => {
    if (reducedMotion || !isRecording || isSettled) {
      setVisibleCount(words.length);
    } else {
      setVisibleCount((prev) => Math.min(Math.max(prev, 1), words.length));
    }
  }, [locale, words.length, reducedMotion, isRecording, isSettled]);

  useEffect(() => {
    if (reducedMotion || kbPhase === 'sent') {
      setKbWordCount(kbWords.length);
    }
  }, [locale, kbWords.length, reducedMotion, kbPhase]);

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

      if (reducedMotion) {
        if (preferredSampleIndex !== undefined) {
          setSampleIndex(preferredSampleIndex);
        }
        setIsRecording(false);
        setIsSettled(true);
        setVisibleCount(words.length);
        setKbPhase('sent');
        setKbWordCount(kbWords.length);
        return;
      }

      if (targetScene === 'keyboard') {
        setKbPhase('tap-mic');
        setKbWordCount(0);
      } else {
        if (preferredSampleIndex !== undefined) {
          setSampleIndex(preferredSampleIndex);
        }
        setVisibleCount(1);
        setIsSettled(false);
        setIsRecording(true);
      }
    },
    [reducedMotion, words.length, kbWords.length]
  );

  // Auto-cycle between the 3 scenes every SCENE_CYCLE_MS unless paused or reduced-motion
  useEffect(() => {
    if (!autoPlay || reducedMotion) return;

    const timer = window.setTimeout(() => {
      const nextIndex = (SHOWCASE_SCENES.indexOf(scene) + 1) % SHOWCASE_SCENES.length;
      const nextScene = SHOWCASE_SCENES[nextIndex] ?? 'desktop';
      setScene(nextScene);
      setSceneRunKey((k) => k + 1);
      const nextSample = nextScene === 'app' ? 2 : nextScene === 'desktop' ? 0 : undefined;
      startSceneChoreography(nextScene, nextSample);
    }, SCENE_CYCLE_MS);

    return () => window.clearTimeout(timer);
  }, [autoPlay, reducedMotion, scene, sceneRunKey, startSceneChoreography]);

  // Word-by-word kinetic streaming for Scene 1 (desktop) & Scene 2 (app)
  useEffect(() => {
    if (reducedMotion || scene === 'keyboard' || !isRecording) return;

    if (visibleCount < words.length) {
      const lastWord = words[Math.max(0, visibleCount - 1)] ?? '';
      const timer = window.setTimeout(() => {
        setVisibleCount((prev) => Math.min(prev + 1, words.length));
      }, getWordDelayMs(lastWord, 'standard'));
      return () => window.clearTimeout(timer);
    }

    if (!isSettled) {
      const settleTimer = window.setTimeout(() => {
        setIsSettled(true);
      }, 360);
      return () => window.clearTimeout(settleTimer);
    }

    return undefined;
  }, [reducedMotion, scene, isRecording, visibleCount, words, isSettled]);

  // Brief celebratory Copy highlight on Desktop once the sentence settles cleanly
  useEffect(() => {
    if (reducedMotion || scene !== 'desktop' || !isSettled || !isRecording) {
      setAutoCopyFlash(false);
      return;
    }

    const startFlash = window.setTimeout(() => {
      setAutoCopyFlash(true);
    }, 340);

    const endFlash = window.setTimeout(() => {
      setAutoCopyFlash(false);
    }, 2200);

    return () => {
      window.clearTimeout(startFlash);
      window.clearTimeout(endFlash);
    };
  }, [reducedMotion, scene, isSettled, isRecording, sampleIndex, sceneRunKey]);

  // Step-by-step choreography for Scene 3 (keyboard):
  // 1. Tap halo on keyboard mic -> 2. Dynamic Island + wave wake up ->
  // 3. Real-time Breton dictation into message field -> 4. Tap halo on Send -> 5. Sent bubble + caption
  useEffect(() => {
    if (reducedMotion || scene !== 'keyboard') return;

    if (kbPhase === 'tap-mic') {
      const timer = window.setTimeout(() => {
        setKbPhase('listening');
      }, 650);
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

      const sendPrepTimer = window.setTimeout(() => {
        setKbPhase('tap-send');
      }, 340);
      return () => window.clearTimeout(sendPrepTimer);
    }

    if (kbPhase === 'tap-send') {
      const sendTimer = window.setTimeout(() => {
        setKbPhase('sent');
      }, 620);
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
    setAutoPlay(false);
    setNotice(null);
    setAutoCopyFlash(false);
    if (isRecording && !isSettled) {
      setIsRecording(false);
      setVisibleCount(words.length);
      setIsSettled(true);
      return;
    }

    if (isRecording && isSettled) {
      setIsRecording(false);
      setVisibleCount(words.length);
      return;
    }

    if (reducedMotion) {
      setVisibleCount(words.length);
      setIsSettled(true);
      setIsRecording(true);
      return;
    }

    setIsSettled(false);
    setVisibleCount(1);
    setIsRecording(true);
  };

  const handleCopy = (overrideText?: string) => {
    setAutoPlay(false);
    setAutoCopyFlash(false);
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
    setAutoPlay(false);
    setNotice(kind);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 3400);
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

  const isActivelyStreaming = isRecording && !isSettled;
  const committedCount =
    reducedMotion || !isActivelyStreaming
      ? words.length
      : Math.max(0, visibleCount - PROVISIONAL_WINDOW);

  const elapsedSeconds = Math.max(
    3,
    Math.min(14, Math.round((visibleCount / Math.max(words.length, 1)) * 12))
  );
  const timerDisplay = formatTimer(elapsedSeconds);
  const showReadyState = !isRecording || isSettled;
  const showCopiedVisual = copied || autoCopyFlash;

  const isAutoActive = autoPlay && !reducedMotion;
  const activeSceneIndex = SHOWCASE_SCENES.indexOf(scene);

  const kbIsListening = kbPhase === 'listening' || kbPhase === 'dictating';
  const kbHasComposerText = (kbPhase === 'dictating' || kbPhase === 'tap-send') && kbWordCount > 0;
  const kbCommittedCount =
    reducedMotion || kbPhase !== 'dictating'
      ? kbWordCount
      : Math.max(0, kbWordCount - PROVISIONAL_WINDOW);

  const historyItems = [
    { title: t(locale, 'preview.history1.title'), time: t(locale, 'preview.history1.time') },
    { title: t(locale, 'preview.history2.title'), time: t(locale, 'preview.history2.time') },
    { title: t(locale, 'preview.history3.title'), time: t(locale, 'preview.history3.time') },
  ];

  const renderTranscript = (textSizeClass: string, minHeightClass: string) => (
    <p
      data-testid="preview-transcript"
      className={`${minHeightClass} ${textSizeClass} leading-[1.52] tracking-[-0.012em]`}
    >
      {words.slice(0, visibleCount).map((word, index) => {
        const isProvisional = index >= committedCount;
        return (
          <Fragment key={`${scene}-${sampleIndex}-${index}`}>
            <span
              data-word-state={isProvisional ? 'provisional' : 'committed'}
              className={`komz-word ${reducedMotion ? '' : 'komz-word-enter'} ${
                isProvisional
                  ? 'text-[var(--text-secondary)] opacity-75'
                  : 'text-[var(--text-primary)] opacity-100'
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
          className="komz-live-dot ml-1.5 inline-block h-2 w-2 rounded-full bg-gradient-to-tr from-[#118A80] to-[#5FD4C4] align-middle"
          style={{ boxShadow: '0 0 10px rgba(95, 212, 196, 0.75)' }}
        />
      )}
    </p>
  );

  const renderSampleChips = (compact = false) => (
    <div
      role="group"
      aria-label={t(locale, 'preview.samplesAria')}
      className={`flex flex-wrap items-center gap-1.5 ${compact ? 'mt-2' : 'mt-3'}`}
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

  const renderWaveform = (
    bars: readonly { height: number; delay: string; duration: string; opacity: number }[],
    active: boolean,
    barWidthClass = 'w-[3.5px]',
    gapClass = 'gap-[5px]',
    heightClass = 'h-11',
    withHalo = false
  ) => (
    <div className="relative flex items-center justify-center">
      {withHalo && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-4 h-12 rounded-full transition-opacity duration-500 ${
            active ? 'opacity-100' : 'opacity-0'
          } ${active && !reducedMotion ? 'komz-ocean-glow' : ''}`}
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 50% 50%, rgba(17, 138, 128, 0.22) 0%, rgba(95, 212, 196, 0.14) 48%, transparent 76%)',
            filter: 'blur(10px)',
          }}
        />
      )}
      <div
        aria-hidden="true"
        className={`relative z-10 flex ${heightClass} items-center justify-center ${gapClass}`}
      >
        {bars.map((bar, index) => {
          const animateBar = active && !reducedMotion;
          const style: CSSProperties = {
            height: `${bar.height}px`,
            opacity: active ? bar.opacity : 0.28,
            animationDelay: bar.delay,
            backgroundImage: 'linear-gradient(180deg, #5FD4C4 0%, #118A80 100%)',
            ['--wave-duration' as string]: bar.duration,
          };
          return (
            <span
              key={index}
              className={`block ${barWidthClass} rounded-full transition-all duration-400 ${
                animateBar ? 'komz-wave-bar' : active ? '' : 'komz-wave-bar-idle'
              }`}
              style={style}
            />
          );
        })}
      </div>
    </div>
  );

  const noticeText =
    notice === 'import'
      ? t(locale, 'preview.demoImportNotice')
      : notice === 'share'
        ? t(locale, 'preview.demoShareNotice')
        : null;

  const sceneTabs: Array<{
    id: ShowcaseScene;
    label: string;
    Icon: typeof DesktopIcon;
  }> = [
    { id: 'desktop', label: t(locale, 'preview.modeDesktop'), Icon: DesktopIcon },
    { id: 'app', label: t(locale, 'preview.modeApp'), Icon: PhoneIcon },
    { id: 'keyboard', label: t(locale, 'preview.modeKeyboard'), Icon: KeyboardIcon },
  ];

  return (
    <div
      className="mx-auto w-full max-w-[840px]"
      aria-label={t(locale, 'preview.ariaLabel')}
      data-preview-mode={scene}
      data-auto-play={isAutoActive ? 'true' : 'false'}
      data-recording={scene === 'keyboard' ? (kbIsListening ? 'true' : 'false') : isRecording ? 'true' : 'false'}
    >
      {/* Choreographed frosted-glass 3-scene selector with sliding pill & progress bar */}
      <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
        <div
          role="tablist"
          aria-label={t(locale, 'preview.ariaLabel')}
          className="relative grid grid-cols-3 rounded-full border border-white/25 bg-black/32 p-1 text-[12.5px] font-medium text-white shadow-[var(--shadow-sm)] backdrop-blur-xl sm:text-[13px]"
        >
          {/* Sliding active pill with animated bottom progress bar */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 overflow-hidden rounded-full bg-white shadow-sm transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: 'calc((100% - 8px) / 3)',
              transform: `translateX(${activeSceneIndex * 100}%)`,
            }}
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
                className={`relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors duration-250 sm:px-4.5 ${
                  selected ? 'text-[#0A0A0B]' : 'text-white/88 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Discreet auto-play / replay control */}
        {!reducedMotion && (
          <div className="inline-flex items-center gap-1 rounded-full border border-white/22 bg-black/28 p-1 backdrop-blur-xl">
            <button
              type="button"
              onClick={handleToggleAutoPlay}
              data-testid="preview-autoplay-toggle"
              aria-label={
                autoPlay
                  ? t(locale, 'preview.autoPlayPause')
                  : t(locale, 'preview.autoPlayResume')
              }
              title={
                autoPlay
                  ? t(locale, 'preview.autoPlayPause')
                  : t(locale, 'preview.autoPlayResume')
              }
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

      {/* Stable-height stage container (zero CLS across desktop, app, and keyboard scenes) */}
      <div className="flex min-h-[544px] items-center justify-center sm:min-h-[556px]">
        <div
          key={scene}
          className={`w-full ${reducedMotion ? '' : 'komz-scene-enter'}`}
        >
          {scene === 'desktop' ? (
            /* ── SCENE 1: Desktop macOS Komz App ── */
            <div
              data-testid="desktop-preview"
              className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--bg)] shadow-[var(--shadow-lg)] sm:rounded-[28px]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]/85" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]/85" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]/85" />
                </div>
                <span className="text-[12px] font-semibold tracking-[-0.01em] text-[var(--text-secondary)]">
                  Komz
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)] md:w-12 md:opacity-0">
                  <ShieldOfflineIcon className="h-3 w-3" />
                  <span className="md:hidden">100 %</span>
                </span>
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
                                  ? 'bg-[var(--signature-subtle)]/70 text-[var(--text-primary)]'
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

                <div className="flex min-h-[396px] flex-col justify-between bg-[var(--bg)] p-5 sm:p-7">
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
                              className="komz-live-dot h-2.5 w-2.5 rounded-full bg-[var(--recording-dot)]"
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
                      {renderTranscript(
                        'text-[18.5px] sm:text-[21px]',
                        'min-h-[108px] sm:min-h-[102px]'
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="my-3">
                      {renderWaveform(
                        DESKTOP_VU_BARS,
                        isActivelyStreaming,
                        'w-[3.5px]',
                        'gap-[5px]',
                        'h-12',
                        true
                      )}
                    </div>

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
                          data-copied={showCopiedVisual ? 'true' : 'false'}
                          className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-semibold transition-all duration-300 active:scale-[0.98] ${
                            showCopiedVisual
                              ? `bg-[#0F8A7B] text-white ${reducedMotion ? '' : 'komz-copy-glow'}`
                              : showReadyState
                                ? 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                                : 'bg-[var(--surface-variant)] text-[var(--text-primary)] hover:bg-[var(--surface-pressed)]'
                          }`}
                        >
                          {showCopiedVisual ? (
                            <CheckIcon className="h-4 w-4 shrink-0" />
                          ) : (
                            <CopyIcon className="h-4 w-4 shrink-0" />
                          )}
                          <span>
                            {showCopiedVisual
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
          ) : scene === 'app' ? (
            /* ── SCENE 2: Mobile App (iPhone with animated Dynamic Island) ── */
            <div
              data-testid="app-preview"
              className="mx-auto w-full max-w-[338px] overflow-hidden rounded-[46px] border-[6px] border-[var(--device-bezel)] bg-[var(--bg)] shadow-[var(--shadow-lg)] ring-1 ring-black/10 dark:ring-white/10"
            >
              {/* Status bar with animated Dynamic Island */}
              <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
                <span className="w-11 tabular-nums">09:41</span>
                <DynamicIsland active={isActivelyStreaming} reducedMotion={reducedMotion} />
                <span className="inline-flex w-14 items-center justify-end gap-1 text-[var(--text-secondary)]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                  />
                  <span className="truncate">{t(locale, 'preview.phoneStatusOffline')}</span>
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-2.5">
                <div className="flex items-center gap-2">
                  <KomzMark size={22} />
                  <span className="text-[15.5px] font-semibold tracking-[-0.022em] text-[var(--text-primary)]">
                    Komz
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <ShieldOfflineIcon className="h-3 w-3" />
                  <span>{t(locale, 'preview.offlineBadge')}</span>
                </span>
              </div>

              <div className="flex min-h-[430px] flex-col justify-between px-4 pt-3.5 pb-3">
                <div>
                  <div className="flex items-center justify-between px-1">
                    <div
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--text-primary)]"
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
                            className="komz-live-dot h-2 w-2 rounded-full bg-[var(--recording-dot)]"
                          />
                          <span>
                            {t(locale, 'preview.statusRecording')} ·{' '}
                            <span className="tabular-nums">{timerDisplay}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="px-1">{renderSampleChips(true)}</div>

                  {/* Elevated transcription card */}
                  <div className="mt-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-sm)]">
                    {renderTranscript('text-[16.5px]', 'min-h-[126px]')}
                  </div>
                </div>

                <div>
                  {noticeText && (
                    <p className="mb-2 rounded-[12px] bg-[var(--surface-variant)] px-3 py-1.5 text-center text-[11.5px] font-medium text-[var(--text-secondary)]">
                      {noticeText}
                    </p>
                  )}

                  {/* Copy / Share / Audio actions smoothly reveal & highlight when text settles */}
                  <div
                    data-actions-ready={showReadyState ? 'true' : 'false'}
                    className={`grid grid-cols-3 gap-2 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      showReadyState || reducedMotion
                        ? 'translate-y-0 opacity-100'
                        : 'translate-y-1 opacity-55'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleCopy()}
                      data-testid="preview-copy-button"
                      className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-2.5 py-2 text-[12px] font-semibold transition-colors active:scale-[0.98] ${
                        copied
                          ? 'bg-[#0F8A7B] text-white'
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
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] bg-[var(--surface-variant)] px-2.5 py-2 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
                    >
                      <ShareIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                      <span>{t(locale, 'preview.actionShare')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShowNotice('import')}
                      className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] bg-[var(--surface-variant)] px-2.5 py-2 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-pressed)] active:scale-[0.98]"
                    >
                      <AudioFileIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                      <span>{t(locale, 'preview.actionImportMobile')}</span>
                    </button>
                  </div>

                  {/* Floating Komz mic with silky breathing rings */}
                  <div className="mt-3.5 flex flex-col items-center gap-2">
                    {renderWaveform(
                      PHONE_VU_BARS,
                      isActivelyStreaming,
                      'w-[3px]',
                      'gap-[4.5px]',
                      'h-8',
                      true
                    )}

                    <div className="relative flex items-center justify-center py-1">
                      {isActivelyStreaming && !reducedMotion && (
                        <>
                          <span
                            aria-hidden="true"
                            className="komz-mic-ring pointer-events-none absolute h-16 w-16 rounded-full border border-[#5FD4C4]/65 bg-[#118A80]/15"
                          />
                          <span
                            aria-hidden="true"
                            className="komz-mic-ring-delay pointer-events-none absolute h-16 w-16 rounded-full border border-[#5FD4C4]/45"
                          />
                        </>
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
                        className="relative z-10 flex h-15 w-15 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#118A80] to-[#0B5E58] text-white shadow-[0_10px_24px_-6px_rgba(11,94,88,0.55)] transition-transform active:scale-[0.95]"
                      >
                        {isRecording && !isSettled ? (
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 rounded-[4px] bg-white"
                          />
                        ) : (
                          <MicIcon className="h-6 w-6" />
                        )}
                      </button>
                    </div>

                    <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                      {isRecording && !isSettled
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
            /* ── SCENE 3: Komz Voice Keyboard inside Messages / WhatsApp ── */
            <div
              data-testid="keyboard-preview"
              data-keyboard-phase={kbPhase}
              className="mx-auto w-full max-w-[338px] overflow-hidden rounded-[46px] border-[6px] border-[var(--device-bezel)] bg-[var(--bg)] shadow-[var(--shadow-lg)] ring-1 ring-black/10 dark:ring-white/10"
            >
              {/* Status bar with Dynamic Island */}
              <div className="flex items-center justify-between px-5 pt-3 pb-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
                <span className="w-11 tabular-nums">09:41</span>
                <DynamicIsland active={kbIsListening} reducedMotion={reducedMotion} />
                <span className="inline-flex w-14 items-center justify-end gap-1 text-[var(--text-secondary)]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]"
                  />
                  <span className="truncate">{t(locale, 'preview.phoneStatusOffline')}</span>
                </span>
              </div>

              {/* Clean messaging app header */}
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/80 px-4 py-2 backdrop-blur-sm">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#e28336] via-[#118A80] to-[#0B4F4C] text-[13px] font-semibold text-white shadow-xs"
                  >
                    K
                  </span>
                  <div className="leading-tight">
                    <p className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                      {t(locale, 'preview.keyboardContactName')}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {t(locale, 'preview.keyboardAppLabel')}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <ShieldOfflineIcon className="h-3 w-3" />
                  <span>{t(locale, 'preview.phoneStatusOffline')}</span>
                </span>
              </div>

              {/* Messaging thread + composer */}
              <div className="flex min-h-[212px] flex-col justify-between bg-[var(--bg)] px-3.5 pt-3 pb-2.5">
                <div className="space-y-2.5">
                  <p className="text-center text-[10.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                    {t(locale, 'preview.keyboardReceivedTime')}
                  </p>

                  {/* Incoming received bubble */}
                  <div className="flex justify-start">
                    <div className="max-w-[82%] rounded-[18px] rounded-bl-[5px] bg-[var(--surface-variant)] px-3.5 py-2 text-[13px] leading-[1.4] text-[var(--text-primary)]">
                      {t(locale, 'preview.keyboardReceived')}
                    </div>
                  </div>

                  {/* Outgoing dictated bubble (pops in with spring bounce on phase 'sent') */}
                  {kbPhase === 'sent' && (
                    <div className="flex flex-col items-end gap-1">
                      <div
                        data-testid="keyboard-sent-bubble"
                        className={`max-w-[88%] rounded-[18px] rounded-br-[5px] bg-gradient-to-br from-[#118A80] to-[#0B5E58] px-3.5 py-2 text-[13px] leading-[1.42] font-medium text-white shadow-[0_8px_20px_-8px_rgba(11,94,88,0.65)] ${
                          reducedMotion ? '' : 'komz-bubble-pop'
                        }`}
                      >
                        {keyboardDictation}
                      </div>
                      <p
                        data-testid="keyboard-sent-caption"
                        className={`inline-flex items-center gap-1 pr-0.5 text-[10.5px] font-semibold text-[var(--text-on-signature-subtle)] ${
                          reducedMotion ? '' : 'komz-caption-rise'
                        }`}
                      >
                        <ShieldOfflineIcon className="h-3 w-3 text-[var(--signature)]" />
                        <span>{t(locale, 'preview.keyboardSentCaption')}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Live message input bar + Send button */}
                <div className="mt-3 flex items-end gap-2">
                  <div
                    data-testid="keyboard-composer"
                    className={`min-h-[38px] flex-1 rounded-[20px] border px-3.5 py-2 text-[12.5px] leading-[1.38] transition-all duration-300 ${
                      kbIsListening || kbPhase === 'tap-send'
                        ? 'border-[#118A80]/65 bg-[var(--surface)] ring-2 ring-[#5FD4C4]/25'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    {kbHasComposerText ? (
                      <span data-testid="keyboard-composer-text">
                        {kbWords.slice(0, kbWordCount).map((word, index) => {
                          const isProvisional = index >= kbCommittedCount;
                          return (
                            <Fragment key={`kb-${sceneRunKey}-${index}`}>
                              <span
                                data-word-state={isProvisional ? 'provisional' : 'committed'}
                                className={`komz-word ${reducedMotion ? '' : 'komz-word-enter'} ${
                                  isProvisional
                                    ? 'text-[var(--text-secondary)] opacity-75'
                                    : 'text-[var(--text-primary)] opacity-100'
                                }`}
                              >
                                {word}
                              </span>
                              {index < kbWordCount - 1 ? ' ' : ''}
                            </Fragment>
                          );
                        })}
                        {kbPhase === 'dictating' && !reducedMotion && (
                          <span
                            aria-hidden="true"
                            className="komz-live-dot ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#118A80] align-middle"
                          />
                        )}
                      </span>
                    ) : kbPhase === 'listening' ? (
                      <span className="inline-flex items-center gap-1.5 text-[var(--signature)]">
                        <span
                          aria-hidden="true"
                          className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[#118A80]"
                        />
                        <span>{t(locale, 'preview.keyboardListening')}</span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-secondary)]/75">
                        {t(locale, 'preview.keyboardPlaceholder')}
                      </span>
                    )}
                  </div>

                  {/* Send button with animated tap halo in step 4 */}
                  <div className="relative flex shrink-0 items-center justify-center">
                    {kbPhase === 'tap-send' && !reducedMotion && (
                      <span
                        aria-hidden="true"
                        data-testid="keyboard-send-tap-halo"
                        className="komz-tap-halo pointer-events-none absolute h-9 w-9 rounded-full border-2 border-[#5FD4C4] bg-[#5FD4C4]/25"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleKeyboardSendClick}
                      data-testid="keyboard-send-button"
                      aria-label={t(locale, 'preview.keyboardSendAria')}
                      className={`relative z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200 ${
                        kbHasComposerText
                          ? 'bg-gradient-to-br from-[#118A80] to-[#0B5E58] text-white shadow-sm'
                          : 'bg-[var(--surface-variant)] text-[var(--text-secondary)]'
                      } ${kbPhase === 'tap-send' && !reducedMotion ? 'scale-90' : 'scale-100'}`}
                    >
                      <SendArrowIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Integrated Komz Voice Keyboard Sheet */}
              <div
                data-testid="keyboard-stage"
                className={`border-t border-[var(--border)] bg-[var(--surface)] px-3.5 pt-2.5 pb-2 ${
                  reducedMotion ? '' : 'komz-kb-slide'
                }`}
              >
                {/* Keyboard header */}
                <div className="flex items-center justify-between px-0.5">
                  <div className="inline-flex items-center gap-1.5">
                    <KomzMark size={16} />
                    <span className="text-[11.5px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                      {t(locale, 'preview.keyboardHeader')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleKeyboardMicClick}
                    aria-label={t(locale, 'preview.replayScene')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--surface-variant)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-pressed)] hover:text-[var(--text-primary)]"
                  >
                    <ReplayIcon className="h-2.5 w-2.5" />
                    <span>{t(locale, 'preview.replayScene')}</span>
                  </button>
                </div>

                {/* Central Komz Mic + flanking organic ocean waveforms */}
                <div className="relative my-3 flex items-center justify-center gap-4">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-6 h-14 rounded-full transition-opacity duration-500 ${
                      kbIsListening ? 'opacity-100' : 'opacity-0'
                    } ${kbIsListening && !reducedMotion ? 'komz-ocean-glow' : ''}`}
                    style={{
                      background:
                        'radial-gradient(ellipse 70% 70% at 50% 50%, rgba(17, 138, 128, 0.24) 0%, rgba(95, 212, 196, 0.14) 52%, transparent 78%)',
                      filter: 'blur(10px)',
                    }}
                  />

                  {renderWaveform(
                    KEYBOARD_SIDE_BARS_LEFT,
                    kbIsListening,
                    'w-[3px]',
                    'gap-[4px]',
                    'h-8',
                    false
                  )}

                  <div className="relative flex items-center justify-center">
                    {kbPhase === 'tap-mic' && !reducedMotion && (
                      <span
                        aria-hidden="true"
                        data-testid="keyboard-mic-tap-halo"
                        className="komz-tap-halo pointer-events-none absolute h-14 w-14 rounded-full border-2 border-[#5FD4C4] bg-[#5FD4C4]/22"
                      />
                    )}
                    {kbIsListening && !reducedMotion && (
                      <span
                        aria-hidden="true"
                        className="komz-mic-ring pointer-events-none absolute h-14 w-14 rounded-full border border-[#5FD4C4]/60 bg-[#118A80]/12"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleKeyboardMicClick}
                      data-testid="keyboard-mic-button"
                      aria-label={t(locale, 'preview.keyboardMicAria')}
                      className={`relative z-10 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#118A80] to-[#0B5E58] text-white shadow-[0_10px_22px_-6px_rgba(11,94,88,0.58)] transition-transform duration-200 ${
                        kbPhase === 'tap-mic' && !reducedMotion ? 'scale-[0.92]' : 'scale-100'
                      }`}
                    >
                      <MicIcon className="h-6 w-6" />
                    </button>
                  </div>

                  {renderWaveform(
                    KEYBOARD_SIDE_BARS_RIGHT,
                    kbIsListening,
                    'w-[3px]',
                    'gap-[4px]',
                    'h-8',
                    false
                  )}
                </div>

                <p className="mb-2 text-center text-[10.5px] font-medium text-[var(--text-secondary)]">
                  {kbIsListening
                    ? t(locale, 'preview.keyboardListening')
                    : t(locale, 'preview.keyboardTapHint')}
                </p>

                {/* Discreet keyboard bottom action keys (Globe, Space, Backspace, Send) */}
                <div className="grid grid-cols-[38px_1fr_38px_68px] gap-1.5 pt-1 text-[11px] font-medium">
                  <span
                    aria-hidden="true"
                    className="flex h-8 items-center justify-center rounded-[9px] border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                  >
                    <GlobeIcon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    aria-hidden="true"
                    className="flex h-8 items-center justify-center rounded-[9px] border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                  >
                    {t(locale, 'preview.keyboardKeySpace')}
                  </span>
                  <span
                    aria-hidden="true"
                    className="flex h-8 items-center justify-center rounded-[9px] border border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                  >
                    <BackspaceIcon className="h-3.5 w-3.5" />
                  </span>
                  <button
                    type="button"
                    onClick={handleKeyboardSendClick}
                    className={`flex h-8 cursor-pointer items-center justify-center rounded-[9px] font-semibold transition-all duration-200 ${
                      kbHasComposerText
                        ? 'bg-[#118A80] text-white shadow-xs'
                        : 'border border-[var(--border)] bg-[var(--surface-variant)] text-[var(--text-primary)]'
                    }`}
                  >
                    {t(locale, 'preview.keyboardKeySend')}
                  </button>
                </div>

                {/* Home indicator */}
                <div className="flex justify-center pt-2.5 pb-0.5" aria-hidden="true">
                  <span className="h-1 w-28 rounded-full bg-[var(--text-secondary)]/30" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
