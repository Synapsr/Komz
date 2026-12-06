import { useEffect, useState, type CSSProperties } from 'react';
import { CATALOG_METRICS } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';
import { CheckIcon, MicIcon, SpeakerWaveIcon, TranslateIcon } from './Icons';

export type ModelPillar = 'stt' | 'tts' | 'troer';

export interface ModelsPillarCardsProps {
  locale: Locale;
  activePillar: ModelPillar;
  onSelect: (pillar: ModelPillar) => void;
}

const STT_WAVE_DURATIONS = ['1.15s', '0.92s', '1.35s', '0.84s', '1.22s', '0.98s', '1.28s', '0.9s', '1.12s'];
const STT_WAVE_HEIGHTS = [14, 24, 34, 42, 30, 44, 28, 36, 18];

const TTS_WAVE_DURATIONS = ['1.05s', '1.3s', '0.88s', '1.18s', '0.95s', '1.26s', '0.86s', '1.12s', '1.22s', '0.92s', '1.14s'];
const TTS_WAVE_HEIGHTS = [12, 22, 34, 26, 40, 32, 42, 28, 36, 20, 14];

const KLTG_DIALECTS = ['Léon', 'Kernev', 'Treger', 'Gwened', 'Peurunvan'] as const;

const TROER_SAMPLES: ReadonlyArray<{
  sourceLang: string;
  source: string;
  target: string;
}> = [
  {
    sourceLang: 'BR',
    source: 'Mat an traoù ganeoc’h ?',
    target: 'Tout va bien pour vous ?',
  },
  {
    sourceLang: 'Gallo',
    source: 'Boune journée tertous !',
    target: 'Bonne journée à tous !',
  },
  {
    sourceLang: 'Gwenedeg',
    source: 'Demat deoh, penaos emañ ?',
    target: 'Bonjour, comment ça va ?',
  },
];

const STT_WORDS = ['Demat !', 'Mont', 'a', 'ran', 'da', 'Vrest…'] as const;

export function ModelsPillarCards({ locale, activePillar, onSelect }: ModelsPillarCardsProps) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setTick((prev) => (prev + 1) % 120);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const visibleSttWords = (tick % STT_WORDS.length) + 1;
  const activeDialect = KLTG_DIALECTS[tick % KLTG_DIALECTS.length];
  const activeTroerSample = TROER_SAMPLES[tick % TROER_SAMPLES.length];

  const pillars: ReadonlyArray<{
    id: ModelPillar;
    icon: typeof MicIcon;
    frameClass: string;
    ringClass: string;
    badgeAccentClass: string;
    title: string;
    modelTag: string;
    description: string;
    pills: readonly string[];
  }> = [
    {
      id: 'stt',
      icon: MicIcon,
      frameClass: 'komz-frame-ocean',
      ringClass: 'ring-2 ring-[var(--signature)] shadow-[var(--shadow-md)]',
      badgeAccentClass: 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]',
      title: t(locale, 'models.pillars.stt.title'),
      modelTag: t(locale, 'models.pillars.stt.tag'),
      description: t(locale, 'models.pillars.stt.desc'),
      pills: [
        t(locale, 'models.pillars.stt.pill1'),
        t(locale, 'models.pillars.stt.pill2', { ratio: String(CATALOG_METRICS.cpuRatio) }),
        t(locale, 'models.pillars.stt.pill3', { ratio: String(CATALOG_METRICS.sizeRatio) }),
      ],
    },
    {
      id: 'tts',
      icon: SpeakerWaveIcon,
      frameClass: 'komz-frame-sunset',
      ringClass: 'ring-2 ring-[#e28336] shadow-[var(--shadow-md)]',
      badgeAccentClass:
        'bg-[#fef0e2] text-[#9a4612] dark:bg-[#382315] dark:text-[#fbd093]',
      title: t(locale, 'models.pillars.tts.title'),
      modelTag: t(locale, 'models.pillars.tts.tag'),
      description: t(locale, 'models.pillars.tts.desc'),
      pills: [
        t(locale, 'models.pillars.tts.pill1'),
        t(locale, 'models.pillars.tts.pill2'),
        t(locale, 'models.pillars.tts.pill3'),
      ],
    },
    {
      id: 'troer',
      icon: TranslateIcon,
      frameClass: 'komz-frame-twilight',
      ringClass: 'ring-2 ring-[#6d5ce0] shadow-[var(--shadow-md)]',
      badgeAccentClass:
        'bg-[#edeafd] text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]',
      title: t(locale, 'models.pillars.troer.title'),
      modelTag: t(locale, 'models.pillars.troer.tag'),
      description: t(locale, 'models.pillars.troer.desc'),
      pills: [
        t(locale, 'models.pillars.troer.pill1'),
        t(locale, 'models.pillars.troer.pill2'),
        t(locale, 'models.pillars.troer.pill3'),
      ],
    },
  ];

  return (
    <div
      role="tablist"
      aria-label={t(locale, 'models.families.navLabel')}
      className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5"
    >
      {pillars.map((pillar) => {
        const Icon = pillar.icon;
        const isActive = activePillar === pillar.id;

        return (
          <button
            key={pillar.id}
            type="button"
            role="tab"
            id={`pillar-tab-${pillar.id}`}
            aria-selected={isActive}
            aria-controls={`pillar-panel-${pillar.id}`}
            data-pillar-card={pillar.id}
            onClick={() => onSelect(pillar.id)}
            className={`komz-card-hover group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-[28px] border bg-[var(--surface)] p-5 text-left transition-all sm:p-6 ${
              isActive
                ? `border-transparent ${pillar.ringClass}`
                : 'border-[var(--border)] shadow-[var(--shadow-sm)] hover:border-[var(--signature)]/45'
            }`}
          >
            {/* Top gradient ribbon */}
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-1.5 transition-opacity ${pillar.frameClass} ${
                isActive ? 'opacity-100' : 'opacity-45 group-hover:opacity-85'
              }`}
            />

            <div>
              {/* Header row: icon + active state */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-[var(--shadow-sm)] ${pillar.frameClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11.5px] font-semibold tracking-[0.02em] text-[var(--text-secondary)]">
                      {pillar.modelTag}
                    </p>
                    <h2 className="text-[21px] leading-[1.15] font-semibold tracking-[-0.028em] text-[var(--text-primary)] sm:text-[23px]">
                      {pillar.title}
                    </h2>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    isActive
                      ? `${pillar.frameClass} text-white shadow-[var(--shadow-sm)]`
                      : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && <CheckIcon className="h-3 w-3 shrink-0" />}
                  <span>
                    {isActive
                      ? t(locale, 'models.pillars.selectedLabel')
                      : t(locale, 'models.pillars.exploreLabel')}
                  </span>
                </span>
              </div>

              {/* Plain-language human description */}
              <p className="mt-3.5 text-[14.5px] leading-[1.55] text-[var(--text-secondary)]">
                {pillar.description}
              </p>

              {/* Embedded mini motion-design stage (fixed height -> zero CLS) */}
              <div
                aria-hidden="true"
                className="relative mt-4 flex h-[112px] flex-col justify-between overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-variant)]/80 p-3.5"
              >
                {pillar.id === 'stt' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-9 items-center gap-1">
                        {STT_WAVE_HEIGHTS.map((h, idx) => (
                          <span
                            key={idx}
                            className="komz-wave-bar w-1 rounded-full bg-gradient-to-t from-[var(--signature)] to-[var(--signature-bright)]"
                            style={
                              {
                                height: `${Math.round(h * 0.72)}px`,
                                '--wave-duration': STT_WAVE_DURATIONS[idx],
                                animationDelay: `${idx * 90}ms`,
                              } as CSSProperties
                            }
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--signature)] ring-1 ring-[var(--border)]">
                        <span className="komz-live-dot h-1.5 w-1.5 rounded-full bg-[var(--signature)]" />
                        <span>{t(locale, 'models.pillars.stt.stagePill')}</span>
                      </span>
                    </div>
                    <div className="rounded-[12px] bg-[var(--bg)] px-3 py-2 text-[12.5px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
                      {STT_WORDS.slice(0, visibleSttWords).map((word, idx) => (
                        <span key={`${word}-${idx}`} className="komz-word mr-1">
                          {word}
                        </span>
                      ))}
                    </div>
                  </>
                )}

                {pillar.id === 'tts' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate rounded-[10px] bg-[var(--bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
                        « Kenavo ar wech all ! »
                      </span>
                      <span className="shrink-0 rounded-full bg-[#fef0e2] px-2 py-0.5 text-[10.5px] font-semibold text-[#9a4612] dark:bg-[#382315] dark:text-[#fbd093]">
                        {activeDialect}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg)] px-3 py-2 shadow-[var(--shadow-sm)]">
                      <div className="flex h-7 items-center gap-1">
                        {TTS_WAVE_HEIGHTS.map((h, idx) => (
                          <span
                            key={idx}
                            className="komz-wave-bar w-1 rounded-full bg-gradient-to-t from-[#d96b27] via-[#ea933c] to-[#1787ad]"
                            style={
                              {
                                height: `${Math.round(h * 0.62)}px`,
                                '--wave-duration': TTS_WAVE_DURATIONS[idx],
                                animationDelay: `${idx * 75}ms`,
                              } as CSSProperties
                            }
                          />
                        ))}
                      </div>
                      <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        24 kHz · 3 s
                      </span>
                    </div>
                  </>
                )}

                {pillar.id === 'troer' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#4738b8] ring-1 ring-[var(--border)] dark:text-[#c4b5fd]">
                        <span>{activeTroerSample.sourceLang} → FR</span>
                      </span>
                      <span className="rounded-full bg-[#edeafd] px-2 py-0.5 text-[10.5px] font-semibold text-[#4738b8] dark:bg-[#231e47] dark:text-[#c4b5fd]">
                        {t(locale, 'models.pillars.troer.stagePill')}
                      </span>
                    </div>
                    <div className="space-y-1 rounded-[12px] bg-[var(--bg)] px-3 py-2 shadow-[var(--shadow-sm)]">
                      <p className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                        {activeTroerSample.source}
                      </p>
                      <p className="truncate text-[11.5px] font-medium text-[var(--signature)]">
                        → {activeTroerSample.target}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 3 crisp human pills */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {pillar.pills.map((pill) => (
                <span
                  key={pill}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                    isActive
                      ? pillar.badgeAccentClass
                      : 'bg-[var(--surface-variant)] text-[var(--text-secondary)]'
                  }`}
                >
                  {pill}
                </span>
              ))}
            </div>
          </button>
        );
      })}
    </div>
  );
}
