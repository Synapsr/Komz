import type { CSSProperties } from 'react';
import { t, type Locale } from '../i18n/translations';
import type { SkyPalette } from '../lib/skyShader';
import type { ThemeMode } from '../lib/theme';
import { ArrowRightIcon, MicIcon, SpeakerWaveIcon, TranslateIcon } from './Icons';
import type { ModelPillar } from './ModelsPillarStage';
import { SkySurface } from './SkySurface';

export interface ModelsConceptCardsProps {
  locale: Locale;
  theme: ThemeMode;
  activePillar: ModelPillar;
  onSelect: (pillar: ModelPillar) => void;
}

const STT_WAVE_BARS = [
  { height: 12, delay: '0.00s', dur: '1.15s' },
  { height: 22, delay: '0.14s', dur: '1.30s' },
  { height: 30, delay: '0.28s', dur: '1.05s' },
  { height: 18, delay: '0.08s', dur: '1.36s' },
  { height: 34, delay: '0.22s', dur: '1.12s' },
  { height: 24, delay: '0.36s', dur: '1.26s' },
  { height: 16, delay: '0.16s', dur: '1.18s' },
  { height: 10, delay: '0.30s', dur: '1.22s' },
] as const;

const TTS_VOICE_BARS = [
  { height: 12, delay: '0.05s', dur: '1.10s' },
  { height: 24, delay: '0.20s', dur: '1.22s' },
  { height: 30, delay: '0.10s', dur: '1.04s' },
  { height: 20, delay: '0.32s', dur: '1.18s' },
  { height: 12, delay: '0.18s', dur: '1.28s' },
] as const;

/**
 * Three ultra-clean concept cards introducing STT, TTS, and Translator at the top of /models.
 * Uses the exact same WebGL2 fBm + TPDF film-grain SkySurface engine as the Hero,
 * with 3 distinct Sondine palettes (cobalt, sunset, twilight) that contrast cleanly with the ocean Hero.
 */
export function ModelsConceptCards({
  locale,
  theme,
  activePillar,
  onSelect,
}: ModelsConceptCardsProps) {
  const sttWords = t(locale, 'models.concept.stt.sample').split(' ');
  const ttsWords = t(locale, 'models.concept.tts.sample').split(' ');
  const troerSourceWords = t(locale, 'models.concept.troer.source').split(' ');
  const troerTargetWords = t(locale, 'models.concept.troer.target').split(' ');

  const cards: ReadonlyArray<{
    id: ModelPillar;
    palette: SkyPalette;
    initialTime: number;
    dotColor: string;
    icon: typeof MicIcon;
    kicker: string;
    title: string;
    desc: string;
  }> = [
    {
      id: 'stt',
      palette: 'cobalt',
      initialTime: 1.6,
      dotColor: 'bg-[#60A5FA]',
      icon: MicIcon,
      kicker: t(locale, 'models.concept.stt.kicker'),
      title: t(locale, 'models.pillars.stt.title'),
      desc: t(locale, 'models.pillars.stt.desc'),
    },
    {
      id: 'tts',
      palette: 'sunset',
      initialTime: 5.2,
      dotColor: 'bg-[#F7C988]',
      icon: SpeakerWaveIcon,
      kicker: t(locale, 'models.concept.tts.kicker'),
      title: t(locale, 'models.pillars.tts.title'),
      desc: t(locale, 'models.pillars.tts.desc'),
    },
    {
      id: 'troer',
      palette: 'twilight',
      initialTime: 9.1,
      dotColor: 'bg-[#C084FC]',
      icon: TranslateIcon,
      kicker: t(locale, 'models.concept.troer.kicker'),
      title: t(locale, 'models.pillars.troer.title'),
      desc: t(locale, 'models.pillars.troer.desc'),
    },
  ];

  const renderConceptVisual = (id: ModelPillar) => {
    if (id === 'stt') {
      return (
        <div
          aria-hidden="true"
          className="flex h-[96px] items-center justify-between gap-2.5 rounded-[18px] border border-white/20 bg-black/20 px-3.5 py-3 backdrop-blur-md"
        >
          {/* Voice waveform */}
          <div className="flex h-10 shrink-0 items-center gap-[3px]">
            {STT_WAVE_BARS.map((bar, idx) => (
              <span
                key={idx}
                className="komz-concept-wave-bar block w-[3px] rounded-full bg-white/95"
                style={
                  {
                    height: `${bar.height}px`,
                    animationDelay: bar.delay,
                    '--c-dur': bar.dur,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/14 text-white/85">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>

          {/* Materializing Breton text */}
          <div className="min-w-0 flex-1 rounded-[12px] border border-white/15 bg-white/10 px-2.5 py-2">
            <p className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-white">
              {sttWords.map((word, idx) => (
                <span
                  key={idx}
                  className="komz-concept-word mr-1"
                  style={{ animationDelay: `${idx * 0.34}s` }}
                >
                  {word}
                </span>
              ))}
              <span className="komz-live-dot inline-block h-3 w-[2px] translate-y-[1px] rounded-full bg-[#93C5FD]" />
            </p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="h-1.5 w-12 rounded-full bg-white/35" />
              <span className="h-1.5 w-7 rounded-full bg-white/20" />
            </div>
          </div>
        </div>
      );
    }

    if (id === 'tts') {
      return (
        <div
          aria-hidden="true"
          className="flex h-[96px] items-center justify-between gap-2.5 rounded-[18px] border border-white/20 bg-black/20 px-3.5 py-3 backdrop-blur-md"
        >
          {/* Breton text source */}
          <div className="min-w-0 flex-1 rounded-[12px] border border-white/15 bg-white/10 px-2.5 py-2">
            <p className="line-clamp-2 text-[12px] leading-[1.35] font-semibold tracking-[-0.01em] text-white">
              {ttsWords.map((word, idx) => (
                <span
                  key={idx}
                  className="komz-concept-scan mr-1 inline-block"
                  style={{ animationDelay: `${idx * 0.42}s` }}
                >
                  {word}
                </span>
              ))}
            </p>
          </div>

          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/14 text-white/85">
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </span>

          {/* Radiating 24 kHz voice halo + acoustic bars */}
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="relative flex h-9 w-9 items-center justify-center">
              <span className="komz-concept-ripple pointer-events-none absolute inset-0 rounded-full border border-white/65" />
              <span className="komz-concept-ripple-delay pointer-events-none absolute inset-0 rounded-full border border-white/45" />
              <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white shadow-xs backdrop-blur-sm">
                <SpeakerWaveIcon className="h-4 w-4" />
              </span>
            </div>

            <div className="flex h-8 items-center gap-[2.5px]">
              {TTS_VOICE_BARS.map((bar, idx) => (
                <span
                  key={idx}
                  className="komz-concept-wave-bar block w-[2.5px] rounded-full bg-white/90"
                  style={
                    {
                      height: `${bar.height}px`,
                      animationDelay: bar.delay,
                      '--c-dur': bar.dur,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    /* Translator (Troer): clean luminous beam + kinetic word-by-word translation (zero clunky arrows) */
    return (
      <div
        aria-hidden="true"
        className="flex h-[96px] flex-col justify-between rounded-[18px] border border-white/20 bg-black/20 px-3.5 py-2.5 backdrop-blur-md"
      >
        {/* Source Breton line with gentle reading wave */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-md bg-white/18 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.04em] text-white/95">
            BR
          </span>
          <p className="truncate text-[12px] font-medium tracking-[-0.01em] text-white/90">
            {troerSourceWords.map((word, idx) => (
              <span
                key={idx}
                className="komz-translate-source mr-1"
                style={{ animationDelay: `${idx * 0.14}s` }}
              >
                {word}
              </span>
            ))}
          </p>
        </div>

        {/* Hairline luminous translation beam sweeping smoothly across */}
        <div className="relative h-[1.5px] w-full overflow-hidden rounded-full bg-white/15">
          <span
            className="komz-translate-beam absolute inset-y-0 left-0 w-2/5 rounded-full"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(245, 173, 224, 0.85) 45%, #ffffff 78%, transparent 100%)',
            }}
          />
        </div>

        {/* Target translated line materializing word-by-word */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-md bg-white/28 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.04em] text-white shadow-2xs">
            {t(locale, 'models.concept.troer.targetLang')}
          </span>
          <p className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-white">
            {troerTargetWords.map((word, idx) => (
              <span
                key={idx}
                className="komz-translate-word mr-1"
                style={{ animationDelay: `${idx * 0.16}s` }}
              >
                {word}
              </span>
            ))}
            <span className="komz-live-dot inline-block h-2.5 w-[2px] translate-y-[1px] rounded-full bg-[#F5ADE0]" />
          </p>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label={t(locale, 'models.concept.sectionAria')}
      data-models-concept-cards=""
      className="relative z-20 mx-auto -mt-6 max-w-[1060px] px-4 sm:-mt-8 sm:px-6"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        {cards.map((card) => {
          const Icon = card.icon;
          const selected = activePillar === card.id;
          return (
            <button
              key={card.id}
              type="button"
              data-concept-card={card.id}
              aria-pressed={selected}
              onClick={() => onSelect(card.id)}
              className={`komz-sondine-card group block cursor-pointer rounded-[26px] text-left text-white shadow-[var(--shadow-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signature)] ${
                selected
                  ? 'ring-2 ring-[var(--text-primary)]/85 ring-offset-2 ring-offset-[var(--bg)] shadow-[var(--shadow-lg)]'
                  : 'ring-1 ring-white/20 opacity-[0.95] hover:opacity-100 hover:ring-white/45'
              }`}
            >
              <SkySurface
                theme={theme}
                palette={card.palette}
                maxFps={15}
                grain={0.046}
                initialTime={card.initialTime}
                className="h-full rounded-[26px]"
                contentClassName="flex h-full flex-col justify-between p-5"
              >
                {/* Top row: frosted pill tag + active indicator */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em] text-white backdrop-blur-md">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{card.kicker}</span>
                  </span>

                  {selected ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#0A0A0B] shadow-xs">
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${card.dotColor}`}
                      />
                      <span>{t(locale, 'models.pillars.selectedLabel')}</span>
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-white/12 text-white/85 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-white/20"
                    >
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                {/* Middle: animated conceptual mini-stage */}
                <div className="my-4">{renderConceptVisual(card.id)}</div>

                {/* Bottom: crisp minimal title & one-liner */}
                <div>
                  <h2 className="text-[19px] leading-[1.18] font-semibold tracking-[-0.024em] text-white sm:text-[20.5px]">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-[13px] leading-[1.45] text-white/90">{card.desc}</p>
                </div>
              </SkySurface>
            </button>
          );
        })}
      </div>
    </section>
  );
}
