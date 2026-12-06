import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { t, type Locale } from '../i18n/translations';
import { getReducedMotionPreference } from '../lib/skyShader';
import {
  ArrowRightIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
  SpeakerWaveIcon,
  SwapIcon,
  TranslateIcon,
} from './Icons';

export type ModelPillar = 'stt' | 'tts' | 'troer';

export const MODEL_PILLARS: readonly ModelPillar[] = ['stt', 'tts', 'troer'] as const;

export interface ModelsPillarSelectorProps {
  locale: Locale;
  activePillar: ModelPillar;
  onSelect: (pillar: ModelPillar) => void;
}

/**
 * Single Apple/Linear-style segmented control with sliding pill, integrated at
 * the base of the /models Hero. Replaces both the old 340px card grid and the
 * duplicate sync bar.
 */
export function ModelsPillarSelector({
  locale,
  activePillar,
  onSelect,
}: ModelsPillarSelectorProps) {
  const activeIndex = MODEL_PILLARS.indexOf(activePillar);

  const tabs: ReadonlyArray<{
    id: ModelPillar;
    icon: typeof MicIcon;
    label: string;
  }> = [
    { id: 'stt', icon: MicIcon, label: t(locale, 'models.pillars.stt.title') },
    { id: 'tts', icon: SpeakerWaveIcon, label: t(locale, 'models.pillars.tts.title') },
    { id: 'troer', icon: TranslateIcon, label: t(locale, 'models.pillars.troer.title') },
  ];

  return (
    <div className="mx-auto mt-6 flex max-w-[560px] justify-center">
      <div
        role="tablist"
        aria-label={t(locale, 'models.families.navLabel')}
        data-pillar-selector=""
        className="relative grid w-full grid-cols-3 rounded-full border border-white/25 bg-black/32 p-1 text-[12px] font-semibold text-white shadow-[var(--shadow-sm)] backdrop-blur-xl sm:text-[13.5px]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: 'calc((100% - 8px) / 3)',
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        />

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activePillar === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`pillar-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`pillar-panel-${tab.id}`}
              data-pillar-tab={tab.id}
              onClick={() => onSelect(tab.id)}
              className={`relative z-10 inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 py-2 text-center transition-colors duration-200 sm:gap-2 sm:px-4 ${
                selected ? 'text-[#0A0A0B]' : 'text-white/90 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface TtsDemoClip {
  id: 'kerneveg' | 'leoneg' | 'tregerieg';
  label: string;
  region: string;
  src: string;
  durationSec: number;
  text: string;
  /** Exact 40-bin RMS acoustic envelope extracted from the 24 kHz WAV source. */
  envelope: readonly number[];
}

export const TTS_DEMO_CLIPS: readonly TtsDemoClip[] = [
  {
    id: 'kerneveg',
    label: 'Kerneveg',
    region: 'Bro-Gerne',
    src: '/audio/demos/kerneveg.mp3',
    durationSec: 8.82,
    text: "N'eus ket kalz a dud er straed hiziv, glav a ra abaoe ar mintin e Bro-Gerne. Deuit e-barzh da evañ ur banne kafe tomm.",
    envelope: [
      53, 46, 66, 88, 67, 93, 66, 72, 37, 48, 44, 12, 12, 18, 77, 96, 69, 67, 87, 88, 100, 65, 73,
      77, 50, 70, 50, 12, 12, 76, 77, 83, 55, 73, 55, 61, 44, 39, 52, 12,
    ],
  },
  {
    id: 'leoneg',
    label: 'Leoneg',
    region: 'Bro-Leon',
    src: '/audio/demos/leoneg.mp3',
    durationSec: 8.05,
    text: "E Bro-Leon e vez komzet ur brezhoneg flour ha sklaer gant an dud gozh. Me a gred e vo brav an amzer warc'hoazh.",
    envelope: [
      36, 82, 91, 100, 37, 77, 54, 25, 26, 35, 18, 29, 24, 12, 12, 12, 15, 60, 41, 22, 27, 22, 12,
      27, 12, 12, 12, 20, 87, 23, 54, 35, 38, 50, 31, 25, 24, 12, 12, 12,
    ],
  },
  {
    id: 'tregerieg',
    label: 'Tregerieg',
    region: 'Bro-Dreger',
    src: '/audio/demos/tregerieg.mp3',
    durationSec: 9.93,
    text: "Pegeit amzer a zo abaoe ma n'hon eus ket gwelet ac'hanout e Treger? A-hed ar bloaz e vez aozet festoù-noz e Kreiz-Breizh.",
    envelope: [
      79, 92, 79, 70, 32, 91, 84, 42, 100, 82, 22, 80, 87, 46, 75, 73, 12, 40, 62, 65, 12, 12, 42,
      81, 26, 12, 49, 71, 83, 63, 66, 64, 24, 32, 64, 25, 40, 39, 12, 12,
    ],
  },
] as const;

interface TroerSample {
  id: 'breton' | 'gwenedeg' | 'gallo';
  chipLabel: string;
  shortCode: string;
  sourceChunks: readonly { text: string; highlight?: boolean }[];
  frenchChunks: readonly { text: string; highlight?: boolean }[];
}

const TROER_SAMPLES: readonly TroerSample[] = [
  {
    id: 'breton',
    chipLabel: 'Breton',
    shortCode: 'BR',
    sourceChunks: [
      { text: 'Deuit e-barzh', highlight: true },
      { text: 'da evañ' },
      { text: 'ur banne kafe tomm', highlight: true },
      { text: 'e Bro-Gerne.' },
    ],
    frenchChunks: [
      { text: 'Entrez donc', highlight: true },
      { text: 'boire' },
      { text: 'un bon café chaud', highlight: true },
      { text: 'en Cornouaille.' },
    ],
  },
  {
    id: 'gwenedeg',
    chipLabel: 'Gwenedeg',
    shortCode: 'GW',
    sourceChunks: [
      { text: 'Demat deoh,', highlight: true },
      { text: 'penaos emañ' },
      { text: 'an amzer e Gwened', highlight: true },
      { text: 'hirio ?' },
    ],
    frenchChunks: [
      { text: 'Bonjour à vous,', highlight: true },
      { text: 'comment est' },
      { text: 'le temps à Vannes', highlight: true },
      { text: "aujourd'hui ?" },
    ],
  },
  {
    id: 'gallo',
    chipLabel: 'Gallo',
    shortCode: 'GAL',
    sourceChunks: [
      { text: 'Boune journée tertous,', highlight: true },
      { text: "il fait biau temps d'amès" },
      { text: 'en Haute-Bertègne.', highlight: true },
    ],
    frenchChunks: [
      { text: 'Bonne journée à tous,', highlight: true },
      { text: 'il fait beau maintenant' },
      { text: 'en Haute-Bretagne.', highlight: true },
    ],
  },
];

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* ── SCENE 1: Parler → Écrire (Komz STT v4) ── */
function SttNarrativeStage({
  locale,
  reducedMotion,
}: {
  locale: Locale;
  reducedMotion: boolean;
}) {
  const clip = TTS_DEMO_CLIPS[0];
  const words = useMemo(() => clip.text.split(' '), [clip.text]);
  const [progress, setProgress] = useState<number>(reducedMotion ? 1 : 0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [runId, setRunId] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number>(0);

  // One-shot 2.2s playhead sweep when mounted or replayed (rests calmly at 1.0)
  useEffect(() => {
    if (reducedMotion) {
      setProgress(1);
      return;
    }
    if (isPlayingAudio) return;

    let startMs: number | null = null;
    const durationMs = 2200;

    const tick = (now: number) => {
      if (startMs === null) startMs = now;
      const p = Math.min(1, (now - startMs) / durationMs);
      setProgress(p);
      if (p < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    setProgress(0);
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [runId, reducedMotion, isPlayingAudio]);

  // Sync playhead & transcript to real audio when user clicks "Écouter l’audio"
  const handleToggleAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlayingAudio) {
      audio.pause();
      setIsPlayingAudio(false);
      return;
    }

    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    audio.currentTime = 0;
    setProgress(0);
    setIsPlayingAudio(true);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setIsPlayingAudio(false);
      });
    }
  };

  const handleReplay = () => {
    const audio = audioRef.current;
    if (audio && isPlayingAudio) {
      audio.pause();
      audio.currentTime = 0;
      setIsPlayingAudio(false);
    }
    setRunId((n) => n + 1);
  };

  const visibleWords =
    progress >= 0.99 ? words.length : Math.max(0, Math.ceil(progress * words.length));
  const consumedBars = Math.round(progress * clip.envelope.length);

  return (
    <div
      data-pillar-stage="stt"
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-md)] sm:p-7"
    >
      <audio
        ref={audioRef}
        src={clip.src}
        preload="metadata"
        data-stt-audio=""
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur = el.duration || clip.durationSec;
          if (dur > 0) setProgress(Math.min(1, el.currentTime / dur));
        }}
        onEnded={() => {
          setIsPlayingAudio(false);
          setProgress(1);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--signature)]">
          <MicIcon className="h-4 w-4" />
          <span>{t(locale, 'models.pillars.stt.title')} · Komz STT v4</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAudio}
            data-stt-listen=""
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--signature)] px-3.5 py-1 text-[12px] font-semibold text-[var(--text-on-signature)] transition-opacity hover:opacity-90"
          >
            {isPlayingAudio ? (
              <>
                <PauseIcon className="h-3 w-3" />
                <span>{t(locale, 'models.stage.stt.pause')}</span>
              </>
            ) : (
              <>
                <PlayIcon className="h-3 w-3" />
                <span>{t(locale, 'models.stage.stt.listen')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            data-stage-replay="stt"
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <ReplayIcon className="h-3.5 w-3.5" />
            <span>{t(locale, 'models.stage.stt.replay')}</span>
          </button>
        </div>
      </div>

      {/* Physical Left -> Right flow: [ Breton Voice Waveform ] --> [ Breton Text ] */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1.15fr] lg:items-center">
        {/* Left: Real acoustic waveform with left-to-right playhead */}
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--text-secondary)]">
            <span>{t(locale, 'models.stage.stt.inputLabel')}</span>
            <span className="font-mono tabular-nums">{formatSeconds(clip.durationSec)}</span>
          </div>

          <div
            aria-hidden="true"
            className="relative mt-4 flex h-[76px] items-center justify-between gap-[3px] px-1"
          >
            {/* Moving playhead line */}
            {progress > 0 && progress < 1 && (
              <span
                className="pointer-events-none absolute top-0 bottom-0 z-10 w-[2px] rounded-full bg-[var(--signature)] shadow-[0_0_8px_var(--signature-bright)]"
                style={{ left: `${progress * 100}%` }}
              />
            )}

            {clip.envelope.map((level, idx) => {
              const consumed = idx < consumedBars;
              const isHead = idx === consumedBars && progress < 1;
              return (
                <span
                  key={idx}
                  className={`block flex-1 rounded-full transition-colors duration-150 ${
                    isHead
                      ? 'bg-[var(--signature-bright)]'
                      : consumed
                        ? 'bg-[var(--text-secondary)]/30'
                        : 'bg-[var(--signature)]'
                  }`}
                  style={{ height: `${Math.max(14, Math.round(level * 0.72))}px` }}
                />
              );
            })}
          </div>
        </div>

        {/* Center arrow */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center text-[var(--signature)]"
        >
          <span className="flex h-9 w-9 rotate-90 items-center justify-center rounded-full bg-[var(--signature-subtle)] lg:rotate-0">
            <ArrowRightIcon className="h-4 w-4" />
          </span>
        </div>

        {/* Right: Materializing Breton transcript */}
        <div className="flex min-h-[132px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <span className="text-[11.5px] font-semibold text-[var(--signature)]">
            {t(locale, 'models.stage.stt.outputLabel')}
          </span>

          <p
            data-stt-transcript=""
            className="mt-2.5 text-[15px] leading-[1.58] font-medium text-[var(--text-primary)] sm:text-[16px]"
          >
            {words.map((word, idx) => {
              const visible = idx < visibleWords;
              return (
                <span
                  key={idx}
                  data-word-visible={visible ? 'true' : 'false'}
                  className={`inline-block transition-all duration-150 ease-out ${
                    visible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
                  }`}
                >
                  {word}
                  {idx < words.length - 1 ? '\u00A0' : ''}
                </span>
              );
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── SCENE 2: Écrire → Parler (Komz-TTS v1 with real 24 kHz audio) ── */
function TtsNarrativeStage({
  locale,
  reducedMotion,
}: {
  locale: Locale;
  reducedMotion: boolean;
}) {
  const [clipId, setClipId] = useState<TtsDemoClip['id']>('kerneveg');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(TTS_DEMO_CLIPS[0].durationSec);
  const [liveBars, setLiveBars] = useState<number[] | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceAttachedRef = useRef(false);
  const rafRef = useRef<number>(0);

  const activeClip = TTS_DEMO_CLIPS.find((c) => c.id === clipId) ?? TTS_DEMO_CLIPS[0];
  const words = useMemo(() => activeClip.text.split(' '), [activeClip.text]);

  const stopVisualizer = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setLiveBars(null);
  }, []);

  useEffect(() => {
    return () => {
      stopVisualizer();
      audioCtxRef.current?.close?.().catch?.(() => {});
    };
  }, [stopVisualizer]);

  const startAnalyserLoop = useCallback(() => {
    if (reducedMotion || !analyserRef.current) return;
    const analyser = analyserRef.current;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const barCount = 28;

    const frame = () => {
      analyser.getByteFrequencyData(data);
      const next: number[] = [];
      const stride = Math.max(1, Math.floor(data.length / barCount));
      for (let i = 0; i < barCount; i += 1) {
        const val = data[i * stride] ?? 0;
        next.push(Math.max(14, Math.round((val / 255) * 100)));
      }
      setLiveBars(next);
      rafRef.current = window.requestAnimationFrame(frame);
    };

    rafRef.current = window.requestAnimationFrame(frame);
  }, [reducedMotion]);

  const handleSelectDialect = (nextId: TtsDemoClip['id']) => {
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
      } catch {
        // JSDOM does not implement HTMLMediaElement.prototype.pause
      }
      audio.currentTime = 0;
    }
    stopVisualizer();
    setIsPlaying(false);
    setCurrentTime(0);
    const nextClip = TTS_DEMO_CLIPS.find((c) => c.id === nextId) ?? TTS_DEMO_CLIPS[0];
    setDuration(nextClip.durationSec);
    setClipId(nextId);
  };

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      stopVisualizer();
      setIsPlaying(false);
      return;
    }

    // Attach Web Audio AnalyserNode lazily when supported (graceful fallback in restricted envs)
    if (!sourceAttachedRef.current && typeof window !== 'undefined') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        try {
          const ctx = new Ctx();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
          sourceAttachedRef.current = true;
        } catch {
          // Fallback to exact pre-extracted envelope
        }
      }
    }

    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    setIsPlaying(true);
    startAnalyserLoop();
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        stopVisualizer();
        setIsPlaying(false);
      });
    }
  };

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const activeWordIndex = isPlaying
    ? Math.min(words.length - 1, Math.floor(progress * words.length))
    : -1;

  // Build 28 display bars: live AnalyserNode if active, else real clip envelope
  const fallbackBars = useMemo(() => {
    const out: number[] = [];
    const env = activeClip.envelope;
    for (let i = 0; i < 28; i += 1) {
      const srcIdx = Math.min(env.length - 1, Math.floor((i / 28) * env.length));
      out.push(env[srcIdx] ?? 24);
    }
    return out;
  }, [activeClip.envelope]);

  const bars = liveBars ?? fallbackBars;
  const activeBarCutoff = Math.round(progress * bars.length);

  return (
    <div
      data-pillar-stage="tts"
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-md)] sm:p-7"
    >
      <audio
        ref={audioRef}
        src={activeClip.src}
        preload="metadata"
        data-tts-audio={activeClip.id}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => {
          stopVisualizer();
          setIsPlaying(false);
          setCurrentTime(0);
        }}
      />

      {/* Top toolbar: dialect selector + real Play button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div
          role="group"
          aria-label={t(locale, 'models.stage.tts.dialectsAria')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {TTS_DEMO_CLIPS.map((clip) => {
            const selected = clip.id === activeClip.id;
            return (
              <button
                key={clip.id}
                type="button"
                data-tts-dialect={clip.id}
                aria-pressed={selected}
                onClick={() => handleSelectDialect(clip.id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  selected
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {clip.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleTogglePlay}
          data-tts-play-button=""
          aria-pressed={isPlaying}
          className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full bg-[var(--signature)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-on-signature)] shadow-[var(--shadow-sm)] transition-opacity hover:opacity-90"
        >
          {isPlaying ? (
            <>
              <PauseIcon className="h-3 w-3" />
              <span>{t(locale, 'models.stage.tts.pause')}</span>
            </>
          ) : (
            <>
              <PlayIcon className="h-3 w-3" />
              <span>{t(locale, 'models.stage.tts.play')}</span>
            </>
          )}
        </button>
      </div>

      {/* Physical Left -> Right reverse flow: [ Breton Text ] --> [ Real 24 kHz Voice ] */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.15fr_auto_1fr] lg:items-center">
        {/* Left: Breton text with live word-by-word highlight following audio.currentTime */}
        <div className="flex min-h-[136px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[var(--text-secondary)]">
            <span>{t(locale, 'models.stage.tts.inputLabel')}</span>
            <span className="rounded-full bg-[var(--surface-variant)] px-2 py-0.5 text-[11px] text-[var(--text-primary)]">
              {activeClip.label} · {activeClip.region}
            </span>
          </div>

          <p
            data-tts-text=""
            className="mt-2.5 text-[15px] leading-[1.6] font-medium text-[var(--text-primary)] sm:text-[16px]"
          >
            {words.map((word, idx) => {
              const isActiveWord = idx === activeWordIndex;
              const isSpoken = isPlaying && idx < activeWordIndex;
              return (
                <span
                  key={idx}
                  data-tts-word-active={isActiveWord ? 'true' : 'false'}
                  className={`inline-block rounded-[5px] px-[1px] transition-colors duration-150 ${
                    isActiveWord
                      ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] font-semibold'
                      : isSpoken
                        ? 'text-[var(--signature)]'
                        : 'text-[var(--text-primary)]'
                  }`}
                >
                  {word}
                  {idx < words.length - 1 ? '\u00A0' : ''}
                </span>
              );
            })}
          </p>
        </div>

        {/* Center arrow */}
        <div
          aria-hidden="true"
          className="flex items-center justify-center text-[var(--signature)]"
        >
          <span className="flex h-9 w-9 rotate-90 items-center justify-center rounded-full bg-[var(--signature-subtle)] lg:rotate-0">
            <ArrowRightIcon className="h-4 w-4" />
          </span>
        </div>

        {/* Right: 24 kHz Voice Output Visualizer */}
        <div className="flex min-h-[136px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[var(--signature)]">
              <SpeakerWaveIcon className="h-3.5 w-3.5" />
              <span>{t(locale, 'models.stage.tts.outputLabel')}</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {formatSeconds(currentTime)} / {formatSeconds(duration)}
            </span>
          </div>

          <div
            aria-hidden="true"
            className="mt-3 flex h-[64px] items-center justify-between gap-[3px] px-1"
          >
            {bars.map((level, idx) => {
              const highlighted = isPlaying && (liveBars !== null || idx <= activeBarCutoff);
              return (
                <span
                  key={idx}
                  className={`block flex-1 rounded-full transition-all duration-100 ${
                    highlighted
                      ? 'bg-[var(--signature)]'
                      : 'bg-[var(--text-secondary)]/30'
                  }`}
                  style={{ height: `${Math.max(12, Math.round(level * 0.6))}px` }}
                />
              );
            })}
          </div>

          <p className="mt-2 text-[11.5px] text-[var(--text-secondary)]">
            {t(locale, 'models.stage.tts.readyHint')}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── SCENE 3: Traduire (Troer v3 / Mini v2) ── */
function TroerNarrativeStage({
  locale,
  reducedMotion,
}: {
  locale: Locale;
  reducedMotion: boolean;
}) {
  const [sampleId, setSampleId] = useState<TroerSample['id']>('breton');
  const [reversed, setReversed] = useState(false);
  // phase 1: source highlights (0-500ms), phase 2: center pulse (500-900ms), phase 3: translation chunks appear (900-1600ms)
  const [phase, setPhase] = useState<1 | 2 | 3>(reducedMotion ? 3 : 1);
  const [visibleChunks, setVisibleChunks] = useState<number>(reducedMotion ? 10 : 0);
  const [runId, setRunId] = useState(0);

  const sample = TROER_SAMPLES.find((s) => s.id === sampleId) ?? TROER_SAMPLES[0];
  const leftChunks = reversed ? sample.frenchChunks : sample.sourceChunks;
  const rightChunks = reversed ? sample.sourceChunks : sample.frenchChunks;
  const leftLabel = reversed ? t(locale, 'models.stage.troer.outputFrench') : sample.chipLabel;
  const rightLabel = reversed ? sample.chipLabel : t(locale, 'models.stage.troer.outputFrench');

  useEffect(() => {
    if (reducedMotion) {
      setPhase(3);
      setVisibleChunks(rightChunks.length);
      return;
    }

    setPhase(1);
    setVisibleChunks(0);

    const t1 = window.setTimeout(() => setPhase(2), 500);
    const t2 = window.setTimeout(() => {
      setPhase(3);
      setVisibleChunks(1);
    }, 900);

    const chunkTimers: number[] = [];
    for (let i = 1; i < rightChunks.length; i += 1) {
      chunkTimers.push(
        window.setTimeout(() => setVisibleChunks(i + 1), 900 + i * 210)
      );
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      for (const id of chunkTimers) window.clearTimeout(id);
    };
  }, [sampleId, reversed, runId, reducedMotion, rightChunks.length]);

  const handleSelectSample = (id: TroerSample['id']) => {
    setSampleId(id);
    setRunId((n) => n + 1);
  };

  const handleSwap = () => {
    setReversed((r) => !r);
    setRunId((n) => n + 1);
  };

  return (
    <div
      data-pillar-stage="troer"
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-md)] sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div
          role="group"
          aria-label={t(locale, 'models.stage.troer.sourceAria')}
          className="flex flex-wrap items-center gap-1.5"
        >
          {TROER_SAMPLES.map((item) => {
            const selected = item.id === sample.id;
            return (
              <button
                key={item.id}
                type="button"
                data-troer-dialect={item.id}
                aria-pressed={selected}
                onClick={() => handleSelectSample(item.id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                  selected
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.chipLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSwap}
            data-troer-swap=""
            aria-label={t(locale, 'models.stage.troer.swap')}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <SwapIcon className="h-3.5 w-3.5 text-[var(--signature)]" />
            <span>
              {reversed ? `FR ↔ ${sample.shortCode}` : `${sample.shortCode} ↔ FR`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setRunId((n) => n + 1)}
            data-stage-replay="troer"
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
          >
            <ReplayIcon className="h-3.5 w-3.5" />
            <span>{t(locale, 'models.stage.troer.replay')}</span>
          </button>
        </div>
      </div>

      {/* 2-column split: [ Source ] --( -> 0,04 s )--> [ Target ] */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        <div className="flex min-h-[124px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
            {leftLabel}
          </span>
          <p
            data-troer-source=""
            className="mt-2.5 text-[15.5px] leading-[1.58] font-medium text-[var(--text-primary)] sm:text-[16.5px]"
          >
            {leftChunks.map((chunk, idx) => (
              <span
                key={idx}
                className={`inline-block rounded-[6px] px-0.5 transition-colors duration-300 ${
                  chunk.highlight && phase >= 1
                    ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                    : ''
                }`}
              >
                {chunk.text}
                {idx < leftChunks.length - 1 ? '\u00A0' : ''}
              </span>
            ))}
          </p>
        </div>

        {/* Center pulse bridge */}
        <div className="flex flex-row items-center justify-center gap-1.5 lg:flex-col">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-mono text-[11.5px] font-semibold transition-all duration-300 ${
              phase === 2
                ? 'scale-105 bg-[var(--signature)] text-[var(--text-on-signature)] shadow-[0_0_16px_rgba(17,138,128,0.45)]'
                : 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
            }`}
          >
            <ArrowRightIcon className="h-3.5 w-3.5 rotate-90 lg:rotate-0" />
            <span>{t(locale, 'models.stage.troer.speedLabel')}</span>
          </span>
        </div>

        <div className="flex min-h-[124px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4">
          <span className="text-[11.5px] font-semibold text-[var(--signature)]">
            {rightLabel} · Troer v3
          </span>
          <p
            data-troer-target=""
            className="mt-2.5 text-[15.5px] leading-[1.58] font-medium text-[var(--text-primary)] sm:text-[16.5px]"
          >
            {rightChunks.map((chunk, idx) => {
              const visible = idx < visibleChunks;
              return (
                <span
                  key={idx}
                  className={`inline-block rounded-[6px] px-0.5 transition-all duration-200 ease-out ${
                    visible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
                  } ${
                    chunk.highlight && visible
                      ? 'bg-[#edeafd] text-[#3f31a8] dark:bg-[#231e47] dark:text-[#c4b5fd]'
                      : ''
                  }`}
                >
                  {chunk.text}
                  {idx < rightChunks.length - 1 ? '\u00A0' : ''}
                </span>
              );
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface ModelsPillarStageProps {
  locale: Locale;
  activePillar: ModelPillar;
}

/**
 * Single active interactive narrative demonstration stage mounted directly below
 * the /models Hero (above the fold on desktop and mobile).
 */
export function ModelsPillarStage({ locale, activePillar }: ModelsPillarStageProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(getReducedMotionPreference());
  }, []);

  if (activePillar === 'tts') {
    return <TtsNarrativeStage locale={locale} reducedMotion={reducedMotion} />;
  }
  if (activePillar === 'troer') {
    return <TroerNarrativeStage locale={locale} reducedMotion={reducedMotion} />;
  }
  return <SttNarrativeStage locale={locale} reducedMotion={reducedMotion} />;
}
