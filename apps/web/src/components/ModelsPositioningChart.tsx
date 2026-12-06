import { useState } from 'react';
import {
  COMPARISON_MODELS,
  TROER_COMPARISON_SYSTEMS,
  formatChartNumber,
  formatChartPercent,
  formatChartSize,
  formatChartSpeed,
  getEffectiveSelaouCer,
  getEffectiveSelaouWer,
} from '../data/benchmarksComparison';
import { MODELS_CATALOG, TTS_MAX_V1, TTS_MINI_V1 } from '../data/modelsData';
import { t, type Locale } from '../i18n/translations';
import { ArrowUpRightIcon } from './Icons';
import type { ModelPillar } from './ModelsPillarCards';

export interface ModelsPositioningChartProps {
  locale: Locale;
  pillar: ModelPillar;
}

interface QuadrantPoint {
  id: string;
  name: string;
  shortName: string;
  isOurs: boolean;
  isHero?: boolean;
  /** Normalized X in [0..100] where 100 = lightest / fastest / most local & versatile (RIGHT = BETTER). */
  xPct: number;
  /** Normalized Y in [0..100] where 100 = highest precision (TOP = BETTER). */
  yPct: number;
  subLabel: string;
  badge: string;
  architecture: string;
  huggingfaceUrl?: string;
  metrics: ReadonlyArray<{ label: string; value: string }>;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'end' | 'middle';
}

function buildSttPoints(locale: Locale): readonly QuadrantPoint[] {
  // X-axis: inverted log10(sizeMb) from 2200 MB (left=0) to 75 MB (right=100)
  const maxLog = Math.log10(2200);
  const minLog = Math.log10(75);
  const sizeToX = (sizeMb: number) =>
    Math.max(4, Math.min(96, ((maxLog - Math.log10(sizeMb)) / (maxLog - minLog)) * 100));

  // Y-axis: accuracy = 100 - WER, scaled from 40% (bottom=0) to 90% (top=100)
  const accToY = (wer: number) =>
    Math.max(4, Math.min(96, ((100 - wer - 40) / 50) * 100));

  const placements: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = {
    'komz-mini-v4': { dx: -14, dy: -16, anchor: 'end' },
    'komz-max-v4': { dx: 14, dy: -12, anchor: 'start' },
    'komz-pro-v4': { dx: 14, dy: 24, anchor: 'start' },
    'bretagne-whisper-ct2': { dx: 12, dy: 4, anchor: 'start' },
    'vosk-br': { dx: -12, dy: 4, anchor: 'end' },
    'whisper-small-br': { dx: 12, dy: -8, anchor: 'start' },
    'w2v-bert-br': { dx: 12, dy: 4, anchor: 'start' },
    'wav2vec2-xlsr-br': { dx: 12, dy: 4, anchor: 'start' },
  };

  return COMPARISON_MODELS.map((model) => {
    const wer = getEffectiveSelaouWer(model);
    const cer = getEffectiveSelaouCer(model);
    const p = placements[model.id] ?? { dx: 12, dy: -8, anchor: 'start' };

    return {
      id: model.id,
      name: model.name,
      shortName: model.shortName,
      isOurs: model.family === 'komz',
      isHero: model.id === 'komz-mini-v4' || model.id === 'komz-max-v4',
      xPct: sizeToX(model.sizeMb),
      yPct: accToY(wer),
      subLabel: `${formatChartPercent(wer, locale, 1)} WER · ${formatChartSize(model.sizeMb, locale)}`,
      badge:
        model.family === 'komz'
          ? t(locale, 'models.compare.badgeKomz')
          : t(locale, 'models.compare.badgeExternal'),
      architecture: model.architecture,
      huggingfaceUrl: model.huggingfaceUrl,
      metrics: [
        { label: t(locale, 'models.compare.specSize'), value: formatChartSize(model.sizeMb, locale) },
        {
          label: t(locale, 'models.compare.specCpu'),
          value:
            model.speedCpuX !== null
              ? `${formatChartSpeed(model.speedCpuX, locale)} RT`
              : t(locale, 'models.compare.notMeasured'),
        },
        {
          label: t(locale, 'models.compare.specGpu'),
          value:
            model.speedGpuX !== null
              ? `${formatChartSpeed(model.speedGpuX, locale)} RT`
              : t(locale, 'models.compare.notMeasured'),
        },
        {
          label: t(locale, 'models.compare.specSelaou'),
          value: `${formatChartPercent(wer, locale, 2)} WER · ${formatChartPercent(cer, locale, 2)} CER`,
        },
      ],
      labelDx: p.dx,
      labelDy: p.dy,
      labelAnchor: p.anchor,
    };
  });
}

function buildTtsPoints(locale: Locale): readonly QuadrantPoint[] {
  const scoreToY = (score: number) => Math.max(8, Math.min(94, ((score - 62) / 30) * 100));

  return [
    {
      id: 'komz-tts-max-v1-icl',
      name: 'Komz-TTS Max v1 (ICL 3 s)',
      shortName: 'Komz-TTS Max (ICL)',
      isOurs: true,
      isHero: true,
      xPct: 68,
      yPct: scoreToY(TTS_MAX_V1.benchmarks.composite_icl!),
      subLabel: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_icl!, locale, 1)} / 100 · 24 kHz`,
      badge: t(locale, 'models.compare.badgeKomz'),
      architecture: 'Qwen3-TTS 1.7B · Full SFT + Diamond Polish · Apache-2.0',
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
      metrics: [
        {
          label: t(locale, 'models.tts.table.composite'),
          value: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_icl!, locale, 1)} / 100`,
        },
        {
          label: t(locale, 'models.tts.table.werCer'),
          value: `${formatChartPercent(TTS_MAX_V1.benchmarks.wer_icl!, locale, 2)} / ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_icl!, locale, 2)}`,
        },
        {
          label: 'WeSpeaker SECS',
          value: formatChartNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, locale, 3),
        },
        {
          label: 'DNSMOS',
          value: `${formatChartNumber(TTS_MAX_V1.benchmarks.dnsmos_ovrl, locale, 2)} / ${formatChartNumber(TTS_MAX_V1.benchmarks.dnsmos_bak, locale, 2)}`,
        },
      ],
      labelDx: -14,
      labelDy: -12,
      labelAnchor: 'end',
    },
    {
      id: 'komz-tts-max-v1-xvec',
      name: 'Komz-TTS Max v1 (x-vector)',
      shortName: 'Komz-TTS Max (x-vec)',
      isOurs: true,
      xPct: 58,
      yPct: scoreToY(TTS_MAX_V1.benchmarks.composite_xvector!),
      subLabel: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_xvector!, locale, 1)} / 100 · ${formatChartPercent(TTS_MAX_V1.benchmarks.wer_xvector!, locale, 2)} WER`,
      badge: t(locale, 'models.compare.badgeKomz'),
      architecture:
        locale === 'en'
          ? 'Qwen3-TTS 1.7B · x-vector 24 kHz · 5 KLTG dialects'
          : locale === 'br'
            ? 'Qwen3-TTS 1.7B · x-vector 24 kHz · 5 rannyezh KLTG'
            : 'Qwen3-TTS 1.7B · x-vector 24 kHz · 5 dialectes KLTG',
      huggingfaceUrl: TTS_MAX_V1.huggingface_url,
      metrics: [
        {
          label: t(locale, 'models.tts.table.composite'),
          value: `${formatChartNumber(TTS_MAX_V1.benchmarks.composite_xvector!, locale, 1)} / 100`,
        },
        {
          label: t(locale, 'models.tts.table.werCer'),
          value: `${formatChartPercent(TTS_MAX_V1.benchmarks.wer_xvector!, locale, 2)} / ${formatChartPercent(TTS_MAX_V1.benchmarks.cer_xvector!, locale, 2)}`,
        },
        {
          label: 'WeSpeaker SECS',
          value: formatChartNumber(TTS_MAX_V1.benchmarks.secs_wespeaker, locale, 3),
        },
        {
          label: t(locale, 'models.tts.table.speed'),
          value: 'Studio 24 kHz GPU',
        },
      ],
      labelDx: -14,
      labelDy: 22,
      labelAnchor: 'end',
    },
    {
      id: 'komz-tts-mini-v1',
      name: 'Komz-TTS Mini v1',
      shortName: 'Komz-TTS Mini (CPU)',
      isOurs: true,
      isHero: true,
      xPct: 90,
      yPct: scoreToY(TTS_MINI_V1.benchmarks.composite!),
      subLabel: `${formatChartNumber(TTS_MINI_V1.benchmarks.composite!, locale, 1)} / 100 · ${formatChartSize(TTS_MINI_V1.size_mb!, locale)}`,
      badge: t(locale, 'models.compare.badgeKomz'),
      architecture: `Kyutai Pocket-TTS 100M · FlowLM · ${formatChartSize(TTS_MINI_V1.size_mb!, locale)} · CC-BY-4.0`,
      huggingfaceUrl: TTS_MINI_V1.huggingface_url,
      metrics: [
        {
          label: t(locale, 'models.tts.table.composite'),
          value: `${formatChartNumber(TTS_MINI_V1.benchmarks.composite!, locale, 1)} / 100`,
        },
        {
          label: t(locale, 'models.compare.specSize'),
          value: formatChartSize(TTS_MINI_V1.size_mb!, locale),
        },
        {
          label: t(locale, 'models.compare.specCpu'),
          value: `${formatChartNumber(TTS_MINI_V1.speed_cpu_4c_x!, locale, 2)}× RT`,
        },
        {
          label: t(locale, 'models.compare.specGpu'),
          value: `${formatChartNumber(TTS_MINI_V1.speed_gpu_rtx5080_x!, locale, 0)}× RT`,
        },
      ],
      labelDx: -14,
      labelDy: -14,
      labelAnchor: 'end',
    },
    {
      id: 'tts-baseline',
      name: MODELS_CATALOG.tts_benchmark_suite.baseline.name,
      shortName: 'Base Qwen3-TTS',
      isOurs: false,
      xPct: 24,
      yPct: scoreToY(MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score),
      subLabel: `${formatChartNumber(MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score, locale, 1)} / 100`,
      badge: t(locale, 'models.compare.badgeExternal'),
      architecture:
        locale === 'en'
          ? 'Qwen3-TTS 1.7B Base (zero-shot baseline)'
          : locale === 'br'
            ? 'Qwen3-TTS 1.7B Base (hep gourdonadur brezhoneg)'
            : 'Qwen3-TTS 1.7B Base (sans entraînement breton)',
      metrics: [
        {
          label: t(locale, 'models.tts.table.composite'),
          value: `${formatChartNumber(MODELS_CATALOG.tts_benchmark_suite.baseline.composite_score, locale, 1)} / 100`,
        },
        {
          label: t(locale, 'models.tts.table.mode'),
          value: locale === 'en' ? 'Zero-shot baseline' : locale === 'br' ? 'Dave hep SFT' : 'Référence sans SFT',
        },
        {
          label: locale === 'en' ? 'Komz Max gain' : locale === 'br' ? 'Gounid Komz Max' : 'Gain Komz Max',
          value: locale === 'en' ? '+17.1 pts' : '+17,1 pts',
        },
        {
          label: t(locale, 'models.tts.table.speed'),
          value: 'GPU',
        },
      ],
      labelDx: 12,
      labelDy: 4,
      labelAnchor: 'start',
    },
  ];
}

function buildTroerPoints(locale: Locale): readonly QuadrantPoint[] {
  // X-axis: local openness + dialect coverage (Breton + Gwenedeg + Gallo + local CPU/open weights)
  const xBySystem: Record<string, number> = {
    'troer-max-v3-peak': 86,
    'troer-max-v3-fast': 78,
    'troer-mini-v2': 93,
    'opab-2026': 34,
    'google-translate': 24,
    'lgrobol-m2m100': 46,
    'madlad-400-3b': 36,
    apertium: 42,
    'deepl-nllb': 12,
  };

  const placements: Record<string, { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }> = {
    'troer-max-v3-peak': { dx: -14, dy: -14, anchor: 'end' },
    'troer-max-v3-fast': { dx: -14, dy: 22, anchor: 'end' },
    'troer-mini-v2': { dx: -14, dy: 4, anchor: 'end' },
    'opab-2026': { dx: 12, dy: -6, anchor: 'start' },
    'google-translate': { dx: 12, dy: 16, anchor: 'start' },
    'lgrobol-m2m100': { dx: 12, dy: -4, anchor: 'start' },
    'madlad-400-3b': { dx: -12, dy: 12, anchor: 'end' },
    apertium: { dx: 12, dy: 4, anchor: 'start' },
    'deepl-nllb': { dx: 12, dy: -6, anchor: 'start' },
  };

  const scoreToY = (chrf: number) => Math.max(5, Math.min(95, (chrf / 70) * 100));

  return TROER_COMPARISON_SYSTEMS.map((sys) => {
    const p = placements[sys.id] ?? { dx: 12, dy: -6, anchor: 'start' };
    return {
      id: sys.id,
      name: sys.name,
      shortName: sys.shortName,
      isOurs: sys.family === 'synapsr',
      isHero: sys.id === 'troer-max-v3-peak' || sys.id === 'troer-mini-v2',
      xPct: xBySystem[sys.id] ?? 50,
      yPct: scoreToY(sys.globalChrf),
      subLabel: sys.unsupported
        ? t(locale, 'models.troer.compare.unsupportedShort')
        : `${formatChartNumber(sys.globalChrf, locale, 2)} chrF++`,
      badge:
        sys.family === 'synapsr'
          ? t(locale, 'models.troer.compare.badgeSynapsr')
          : t(locale, 'models.troer.compare.badgeExternal'),
      architecture: sys.architecture,
      huggingfaceUrl: sys.huggingfaceUrl,
      metrics: [
        {
          label: t(locale, 'models.troer.table.global'),
          value: sys.unsupported
            ? t(locale, 'models.troer.compare.unsupportedShort')
            : formatChartNumber(sys.globalChrf, locale, 2),
        },
        {
          label: t(locale, 'models.troer.table.breton'),
          value: sys.unsupported ? '—' : formatChartNumber(sys.bretonChrf, locale, 2),
        },
        {
          label: 'BR → FR',
          value: sys.brFrChrf !== null ? formatChartNumber(sys.brFrChrf, locale, 1) : '—',
        },
        {
          label: t(locale, 'models.troer.table.gallo'),
          value:
            sys.galloChrf !== null
              ? formatChartNumber(sys.galloChrf, locale, 1)
              : t(locale, 'models.troer.compare.unsupportedShort'),
        },
      ],
      labelDx: p.dx,
      labelDy: p.dy,
      labelAnchor: p.anchor,
    };
  });
}

export function ModelsPositioningChart({ locale, pillar }: ModelsPositioningChartProps) {
  const points =
    pillar === 'stt'
      ? buildSttPoints(locale)
      : pillar === 'tts'
        ? buildTtsPoints(locale)
        : buildTroerPoints(locale);

  const defaultId =
    pillar === 'stt'
      ? 'komz-mini-v4'
      : pillar === 'tts'
        ? 'komz-tts-max-v1-icl'
        : 'troer-max-v3-peak';

  const [selectedId, setSelectedId] = useState<string>(defaultId);
  const activePoint = points.find((pt) => pt.id === selectedId) ?? points[0];

  const width = 760;
  const height = 376;
  const padLeft = 64;
  const padRight = 30;
  const padTop = 34;
  const padBottom = 56;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toX = (pct: number) => padLeft + (pct / 100) * plotW;
  const toY = (pct: number) => padTop + ((100 - pct) / 100) * plotH;

  // Optimal top-right zone box
  const zoneX = toX(54);
  const zoneW = padLeft + plotW - zoneX;
  const zoneY = padTop;
  const zoneH = toY(58) - padTop;

  const xAxisLabel =
    pillar === 'stt'
      ? t(locale, 'models.quadrant.stt.axisX')
      : pillar === 'tts'
        ? t(locale, 'models.quadrant.tts.axisX')
        : t(locale, 'models.quadrant.troer.axisX');

  const yAxisLabel =
    pillar === 'stt'
      ? t(locale, 'models.quadrant.stt.axisY')
      : pillar === 'tts'
        ? t(locale, 'models.quadrant.tts.axisY')
        : t(locale, 'models.quadrant.troer.axisY');

  const zoneTitle =
    pillar === 'troer'
      ? t(locale, 'models.quadrant.zoneTroer')
      : t(locale, 'models.quadrant.zoneDefault');

  const glowId = `komz-quadrant-glow-${pillar}`;
  const accentColor =
    pillar === 'tts' ? '#e28336' : pillar === 'troer' ? '#6d5ce0' : 'var(--signature)';

  return (
    <div
      data-positioning-quadrant={pillar}
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[620px]">
          <p className="text-[12px] font-semibold tracking-[0.03em] text-[var(--signature)] uppercase">
            {t(locale, 'models.quadrant.eyebrow')}
          </p>
          <h3 className="mt-1 text-[20px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[24px]">
            {t(locale, `models.quadrant.${pillar}.title`)}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
            {t(locale, `models.quadrant.${pillar}.subtitle`)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span className="font-semibold text-[var(--text-primary)]">
              {t(locale, 'models.quadrant.legendOurs')}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-full bg-[var(--text-secondary)]/45"
            />
            <span>{t(locale, 'models.quadrant.legendOthers')}</span>
          </span>
        </div>
      </div>

      {/* Interactive 2D SVG positioning chart */}
      <div className="mt-5 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={t(locale, `models.quadrant.${pillar}.title`)}
          className="h-auto w-full min-w-[520px] select-none"
        >
          <defs>
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.38" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle gridlines */}
          {[20, 40, 60, 80, 100].map((pct) => (
            <g key={`grid-${pct}`}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={toY(pct)}
                y2={toY(pct)}
                stroke="var(--border)"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
              <line
                x1={toX(pct)}
                x2={toX(pct)}
                y1={padTop}
                y2={height - padBottom}
                stroke="var(--border)"
                strokeDasharray="4 4"
                strokeOpacity={0.5}
              />
            </g>
          ))}

          {/* Base axes */}
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={height - padBottom}
            y2={height - padBottom}
            stroke="var(--border)"
            strokeWidth={1.5}
          />
          <line
            x1={padLeft}
            x2={padLeft}
            y1={padTop}
            y2={height - padBottom}
            stroke="var(--border)"
            strokeWidth={1.5}
          />

          {/* Glowing top-right optimal zone: "État de l’art · Léger & Rapide" */}
          <rect
            x={zoneX}
            y={zoneY}
            width={zoneW}
            height={zoneH}
            rx={18}
            fill={accentColor}
            fillOpacity={0.09}
            stroke={accentColor}
            strokeOpacity={0.28}
            strokeDasharray="6 5"
          />
          <text
            x={width - padRight - 14}
            y={zoneY + 22}
            textAnchor="end"
            fill={accentColor}
            fontSize="11.5"
            fontWeight="700"
          >
            ★ {zoneTitle}
          </text>

          {/* Axis labels */}
          <text
            x={padLeft + plotW / 2}
            y={height - 14}
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontWeight="600"
          >
            {xAxisLabel}
          </text>
          <text
            x={18}
            y={padTop + plotH / 2}
            textAnchor="middle"
            fill="var(--text-secondary)"
            fontSize="12"
            fontWeight="600"
            transform={`rotate(-90 18 ${padTop + plotH / 2})`}
          >
            {yAxisLabel}
          </text>

          {/* Data points */}
          {points.map((pt) => {
            const cx = toX(pt.xPct);
            const cy = toY(pt.yPct);
            const isSelected = pt.id === activePoint.id;

            return (
              <g
                key={pt.id}
                data-quadrant-point={pt.id}
                className="cursor-pointer"
                onMouseEnter={() => setSelectedId(pt.id)}
                onClick={() => setSelectedId(pt.id)}
              >
                {pt.isHero && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={24}
                    fill={`url(#${glowId})`}
                    className="komz-point-pulse"
                  />
                )}
                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={pt.isHero ? 14 : 12}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth={2}
                    strokeOpacity={0.85}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={pt.isHero ? 9 : pt.isOurs ? 7.5 : 6.5}
                  fill={pt.isOurs ? accentColor : 'var(--text-secondary)'}
                  fillOpacity={pt.isOurs ? 1 : 0.65}
                  stroke="var(--surface)"
                  strokeWidth={2.5}
                />
                <text
                  x={cx + pt.labelDx}
                  y={cy + pt.labelDy}
                  textAnchor={pt.labelAnchor}
                  fill={pt.isOurs || isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                  stroke="var(--surface)"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize={pt.isOurs ? '12.5' : '11.5'}
                  fontWeight={pt.isOurs || isSelected ? '700' : '500'}
                >
                  {pt.shortName}
                </text>
                <text
                  x={cx + pt.labelDx}
                  y={cy + pt.labelDy + 14}
                  textAnchor={pt.labelAnchor}
                  fill={pt.isOurs ? accentColor : 'var(--text-secondary)'}
                  stroke="var(--surface)"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize="10.5"
                  fontWeight={pt.isOurs ? '600' : '500'}
                >
                  {pt.subLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live point inspector */}
      <div
        data-quadrant-inspector=""
        className="mt-4 rounded-[20px] bg-[var(--surface-variant)] px-4 py-4 sm:px-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {activePoint.name}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  activePoint.isOurs
                    ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                    : 'bg-[var(--bg)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]'
                }`}
              >
                {activePoint.badge}
              </span>
            </div>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              {activePoint.architecture}
            </p>
          </div>

          {activePoint.huggingfaceUrl && (
            <a
              href={activePoint.huggingfaceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)] sm:self-center"
            >
              <span>{t(locale, 'models.compare.openHfRepo')}</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          )}
        </div>

        <dl className="mt-3.5 grid grid-cols-2 gap-2.5 border-t border-[var(--border)] pt-3.5 text-[12.5px] tabular-nums sm:grid-cols-4">
          {activePoint.metrics.map((metric) => (
            <div key={metric.label}>
              <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
                {metric.label}
              </dt>
              <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
