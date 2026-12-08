import { useState } from 'react';
import {
  COMPARISON_MODELS,
  TROER_COMPARISON_SYSTEMS,
  formatChartNumber,
  formatChartPercent,
  formatChartSize,
  formatChartSpeed,
  getCpuSpeedModels,
  getEffectiveSelaouCer,
  getEffectiveSelaouWer,
  getParetoFrontierModels,
  getSelaouRankedModels,
  getTroerRankedSystems,
  type ComparisonModel,
  type TroerComparisonSystem,
} from '../data/benchmarksComparison';
import { t, type Locale, type TranslationKey } from '../i18n/translations';
import { ArrowUpRightIcon } from './Icons';

export interface ModelComparisonChartsProps {
  locale: Locale;
}

type ComparisonTab = 'selaou' | 'cpu' | 'size' | 'pareto';
type ErrorMetric = 'wer' | 'cer';

interface RankedBarItem {
  id: string;
  name: string;
  isOurs: boolean;
  value: number;
  widthPct: number;
  displayValue: string;
  badge?: string;
  subText?: string;
  unsupported?: boolean;
}

interface ProportionalHorizontalBarsProps {
  items: readonly RankedBarItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  oursLabel: string;
  barAttr: 'comparison' | 'troer';
  accentTone?: 'signature' | 'twilight';
}

/**
 * 100% proportional ranked horizontal bars — identical across desktop and mobile
 * (390px), zero horizontal scroll, zero truncated labels, zero visual distortion.
 */
function ProportionalHorizontalBars({
  items,
  selectedId,
  onSelect,
  oursLabel,
  barAttr,
  accentTone = 'signature',
}: ProportionalHorizontalBarsProps) {
  const fillClass =
    accentTone === 'twilight'
      ? 'komz-frame-twilight'
      : 'bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]';

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        const barWidth = item.unsupported ? 0 : Math.max(0, Math.min(100, item.widthPct));
        const dataProps =
          barAttr === 'comparison'
            ? { 'data-comparison-bar': item.id }
            : { 'data-troer-bar': item.id };

        return (
          <button
            key={item.id}
            type="button"
            {...dataProps}
            data-bar-pct={barWidth.toFixed(1)}
            onMouseEnter={() => onSelect(item.id)}
            onFocus={() => onSelect(item.id)}
            onClick={() => onSelect(item.id)}
            aria-pressed={isSelected}
            className={`group block w-full cursor-pointer rounded-[18px] px-4 py-3 text-left transition-all ${
              isSelected
                ? 'bg-[var(--surface-variant)] ring-1 ring-[var(--signature)]/65'
                : 'bg-[var(--surface-variant)]/50 hover:bg-[var(--surface-variant)]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span
                  className={`text-[13.5px] leading-[1.3] sm:text-[14px] ${
                    item.isOurs || isSelected
                      ? 'font-semibold text-[var(--text-primary)]'
                      : 'font-medium text-[var(--text-secondary)]'
                  }`}
                >
                  {item.name}
                </span>
                {item.isOurs && (
                  <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                    {oursLabel}
                  </span>
                )}
                {item.badge && (
                  <span className="shrink-0 rounded-full bg-[var(--bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--signature)] ring-1 ring-[var(--signature)]/30">
                    {item.badge}
                  </span>
                )}
              </div>

              {item.unsupported ? (
                <span
                  data-unsupported-badge=""
                  className="shrink-0 rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] ring-1 ring-[var(--border)]"
                >
                  {item.displayValue}
                </span>
              ) : (
                <span
                  className={`shrink-0 text-[13.5px] font-semibold tabular-nums sm:text-[14px] ${
                    item.isOurs ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {item.displayValue}
                </span>
              )}
            </div>

            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
              {!item.unsupported && (
                <div
                  className={`komz-bar-expand h-full rounded-full transition-[width] duration-300 ${
                    item.isOurs
                      ? fillClass
                      : 'bg-[var(--text-secondary)]/34 group-hover:bg-[var(--text-secondary)]/48'
                  }`}
                  style={{ width: `${barWidth.toFixed(1)}%` }}
                />
              )}
            </div>

            {item.subText && (
              <p className="mt-1 text-[11.5px] text-[var(--text-secondary)]">{item.subText}</p>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ParetoLabelPlacement {
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
  permanent: boolean;
}

const PARETO_VIEWBOX = {
  width: 760,
  height: 372,
  padLeft: 72,
  padRight: 34,
  padTop: 40,
  padBottom: 58,
  minLog: Math.log10(60),
  maxLog: Math.log10(2400),
  minWer: 10,
  maxWer: 60,
} as const;

/**
 * Max 5 permanent labels spread across the scatter plot with guaranteed zero
 * pairwise overlap; the other 3 appear on hover/click and in the inspector.
 */
const PARETO_LABEL_PLACEMENTS: Record<string, ParetoLabelPlacement> = {
  'vosk-br': { dx: 12, dy: 4, anchor: 'start', permanent: true },
  'komz-mini-v4': { dx: 12, dy: 16, anchor: 'start', permanent: true },
  'komz-max-v5': { dx: -14, dy: -6, anchor: 'end', permanent: true },
  'bretagne-whisper-ct2': { dx: -12, dy: 24, anchor: 'end', permanent: true },
  'wav2vec2-xlsr-br': { dx: -14, dy: 4, anchor: 'end', permanent: true },
  'komz-pro-v4': { dx: -12, dy: 22, anchor: 'end', permanent: false },
  'whisper-small-br': { dx: 12, dy: 4, anchor: 'start', permanent: false },
  'w2v-bert-br': { dx: -12, dy: -10, anchor: 'end', permanent: false },
};

export interface LabelBoundingBox {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function paretoToX(sizeMb: number): number {
  const plotW = PARETO_VIEWBOX.width - PARETO_VIEWBOX.padLeft - PARETO_VIEWBOX.padRight;
  return (
    PARETO_VIEWBOX.padLeft +
    ((Math.log10(sizeMb) - PARETO_VIEWBOX.minLog) /
      (PARETO_VIEWBOX.maxLog - PARETO_VIEWBOX.minLog)) *
      plotW
  );
}

function paretoToY(wer: number): number {
  const plotH = PARETO_VIEWBOX.height - PARETO_VIEWBOX.padTop - PARETO_VIEWBOX.padBottom;
  return (
    PARETO_VIEWBOX.padTop +
    ((wer - PARETO_VIEWBOX.minWer) / (PARETO_VIEWBOX.maxWer - PARETO_VIEWBOX.minWer)) * plotH
  );
}

/**
 * Pure geometry helper exported for automated unit-test verification of zero
 * label collisions on the 2D STT Size / Accuracy scatter plot.
 */
export function computeParetoPermanentLabelBoxes(): LabelBoundingBox[] {
  const boxes: LabelBoundingBox[] = [];
  for (const model of COMPARISON_MODELS) {
    const placement = PARETO_LABEL_PLACEMENTS[model.id];
    if (!placement?.permanent) continue;

    const cx = paretoToX(model.sizeMb);
    const cy = paretoToY(getEffectiveSelaouWer(model));
    const estWidth = Math.max(model.shortName.length * 7.2, 86);
    const estHeight = 28;
    const anchorX = cx + placement.dx;
    const topY = cy + placement.dy - 11;

    const x1 =
      placement.anchor === 'end'
        ? anchorX - estWidth
        : placement.anchor === 'middle'
          ? anchorX - estWidth / 2
          : anchorX;
    const x2 = x1 + estWidth;

    boxes.push({
      id: model.id,
      x1,
      y1: topY,
      x2,
      y2: topY + estHeight,
    });
  }
  return boxes;
}

interface ParetoScatterPlotProps {
  locale: Locale;
  selectedId: string;
  onSelect: (id: string) => void;
}

function ParetoScatterPlot({ locale, selectedId, onSelect }: ParetoScatterPlotProps) {
  const { width, height, padLeft, padRight, padTop, padBottom } = PARETO_VIEWBOX;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xTicks = [
    { val: 100, label: locale === 'en' ? '100 MB' : '100 Mo' },
    { val: 250, label: locale === 'en' ? '250 MB' : '250 Mo' },
    { val: 500, label: locale === 'en' ? '500 MB' : '500 Mo' },
    { val: 1000, label: locale === 'en' ? '1 GB' : '1 Go' },
    { val: 2000, label: locale === 'en' ? '2 GB' : '2 Go' },
  ];
  const yTicks = [10, 20, 30, 40, 50, 60];

  const frontier = getParetoFrontierModels();
  const frontierPoints = frontier
    .map((m) => `${paretoToX(m.sizeMb).toFixed(1)},${paretoToY(getEffectiveSelaouWer(m)).toFixed(1)}`)
    .join(' ');

  return (
    <div data-pareto-chart="" className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t(locale, 'models.compare.paretoCallout')}
        className="h-auto w-full select-none"
      >
        <defs>
          <radialGradient id="komz-pareto-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--signature)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--signature)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Optimal quadrant highlight (top-left: light & accurate) */}
        <rect
          x={padLeft}
          y={padTop}
          width={paretoToX(320) - padLeft}
          height={paretoToY(28) - padTop}
          rx={14}
          fill="var(--signature)"
          fillOpacity={0.07}
        />
        <text
          x={padLeft + 12}
          y={padTop + 20}
          fill="var(--signature)"
          fontSize="11.5"
          fontWeight="600"
        >
          ★ {t(locale, 'models.compare.paretoZone')}
        </text>

        {/* Horizontal gridlines (WER %) */}
        {yTicks.map((tick) => {
          const y = paretoToY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={tick === 60 ? undefined : '4 4'}
                strokeOpacity={tick === 60 ? 1 : 0.75}
              />
              <text
                x={padLeft - 12}
                y={y + 4}
                textAnchor="end"
                fill="var(--text-secondary)"
                fontSize="11"
                fontWeight="500"
              >
                {formatChartPercent(tick, locale, 0)}
              </text>
            </g>
          );
        })}

        {/* Vertical log-scale gridlines (Size MB) */}
        {xTicks.map((tick) => {
          const x = paretoToX(tick.val);
          return (
            <g key={tick.val}>
              <line
                x1={x}
                x2={x}
                y1={padTop}
                y2={height - padBottom}
                stroke="var(--border)"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
              <text
                x={x}
                y={height - padBottom + 20}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="11"
                fontWeight="500"
              >
                {tick.label}
              </text>
            </g>
          );
        })}

        {/* Axis titles */}
        <text
          x={padLeft + plotW / 2}
          y={height - 12}
          textAnchor="middle"
          fill="var(--text-secondary)"
          fontSize="12"
          fontWeight="600"
        >
          {t(locale, 'models.compare.paretoAxisX')}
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
          {t(locale, 'models.compare.paretoAxisY')}
        </text>

        {/* Dashed Pareto frontier curve */}
        <polyline
          points={frontierPoints}
          fill="none"
          stroke="var(--signature)"
          strokeWidth={2}
          strokeDasharray="6 5"
          strokeOpacity={0.8}
        />

        {/* Data points (max 5 permanent labels, others revealed on hover/click) */}
        {COMPARISON_MODELS.map((model) => {
          const wer = getEffectiveSelaouWer(model);
          const cx = paretoToX(model.sizeMb);
          const cy = paretoToY(wer);
          const isKomz = model.family === 'komz';
          const isFrontierStar = model.id === 'komz-mini-v4' || model.id === 'komz-max-v5';
          const isSelected = model.id === selectedId;
          const placement = PARETO_LABEL_PLACEMENTS[model.id] ?? {
            dx: 10,
            dy: -8,
            anchor: 'start',
            permanent: false,
          };
          const showLabel = placement.permanent || isSelected;

          return (
            <g
              key={model.id}
              data-pareto-point={model.id}
              className="cursor-pointer"
              onMouseEnter={() => onSelect(model.id)}
              onClick={() => onSelect(model.id)}
            >
              {isFrontierStar && <circle cx={cx} cy={cy} r={22} fill="url(#komz-pareto-glow)" />}
              {isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isFrontierStar ? 14 : 12}
                  fill="none"
                  stroke="var(--signature)"
                  strokeWidth={2}
                  strokeOpacity={0.8}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isFrontierStar ? 9 : isKomz ? 7.5 : 6.5}
                fill={isKomz ? 'var(--signature)' : 'var(--text-secondary)'}
                fillOpacity={isKomz ? 1 : 0.72}
                stroke="var(--surface)"
                strokeWidth={2.5}
              />
              {showLabel && (
                <g data-pareto-label={model.id} data-permanent={placement.permanent ? 'true' : 'false'}>
                  <text
                    x={cx + placement.dx}
                    y={cy + placement.dy}
                    textAnchor={placement.anchor}
                    fill={isKomz || isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                    stroke="var(--surface)"
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fontSize={isKomz ? '12.5' : '11.5'}
                    fontWeight={isKomz || isSelected ? '700' : '500'}
                  >
                    {model.shortName}
                  </text>
                  <text
                    x={cx + placement.dx}
                    y={cy + placement.dy + 14}
                    textAnchor={placement.anchor}
                    fill={isKomz ? 'var(--signature)' : 'var(--text-secondary)'}
                    stroke="var(--surface)"
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    fontSize="10.5"
                    fontWeight={isKomz ? '600' : '500'}
                  >
                    {formatChartPercent(wer, locale, 1)} · {formatChartSize(model.sizeMb, locale)}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {COMPARISON_MODELS.filter((m) => !PARETO_LABEL_PLACEMENTS[m.id]?.permanent).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelect(m.id)}
              className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                selectedId === m.id
                  ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                  : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {m.shortName}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block w-6 border-t-2 border-dashed border-[var(--signature)]"
          />
          <span>{t(locale, 'models.compare.paretoFrontierLegend')}</span>
        </span>
      </div>
    </div>
  );
}

export function ModelComparisonCharts({ locale }: ModelComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<ComparisonTab>('selaou');
  const [selaouMetric, setSelaouMetric] = useState<ErrorMetric>('wer');
  const [selectedModelId, setSelectedModelId] = useState<string>('komz-max-v5');

  const selectedModel =
    COMPARISON_MODELS.find((m) => m.id === selectedModelId) ?? COMPARISON_MODELS[0];

  const tabs: ReadonlyArray<{ id: ComparisonTab; labelKey: TranslationKey }> = [
    { id: 'selaou', labelKey: 'models.compare.tab.selaou' },
    { id: 'cpu', labelKey: 'models.compare.tab.cpu' },
    { id: 'size', labelKey: 'models.compare.tab.size' },
    { id: 'pareto', labelKey: 'models.compare.tab.pareto' },
  ];

  // 1. Précision · Radio réelle (Selaou Gold) — strictly proportional to 60% WER / 30% CER
  const selaouMax = selaouMetric === 'wer' ? 60 : 30;
  const selaouItems: RankedBarItem[] = getSelaouRankedModels(selaouMetric).map((model, idx) => {
    const val =
      selaouMetric === 'wer' ? getEffectiveSelaouWer(model) : getEffectiveSelaouCer(model);
    return {
      id: model.id,
      name: model.name,
      isOurs: model.family === 'komz',
      value: val,
      widthPct: (val / selaouMax) * 100,
      displayValue: formatChartPercent(val, locale, 1),
      badge: idx === 0 ? t(locale, 'models.compare.bestBadge') : undefined,
    };
  });

  // 2. Vitesse sans GPU (CPU) — only 4 real CPU-measured models, strictly proportional to 125.5x
  const cpuModels = getCpuSpeedModels();
  const maxCpu = cpuModels[0]?.speedCpuX ?? 125.5;
  const whisperCpu =
    COMPARISON_MODELS.find((m) => m.id === 'bretagne-whisper-ct2')?.speedCpuX ?? 2.6;
  const cpuItems: RankedBarItem[] = cpuModels.map((model) => {
    const cpuSpeed = model.speedCpuX ?? 0;
    const ratioVsWhisper = Math.round(cpuSpeed / whisperCpu);
    return {
      id: model.id,
      name: model.name,
      isOurs: model.family === 'komz',
      value: cpuSpeed,
      widthPct: (cpuSpeed / maxCpu) * 100,
      displayValue: `${formatChartSpeed(cpuSpeed, locale)} RT`,
      badge:
        model.family === 'komz'
          ? t(locale, 'models.compare.fasterBadge', { ratio: String(ratioVsWhisper) })
          : undefined,
    };
  });

  // 3. Taille sur l'appareil — all 8 models sorted smallest to largest, proportional to 1620 MB
  const sizeModels: readonly ComparisonModel[] = [...COMPARISON_MODELS].sort(
    (a, b) => a.sizeMb - b.sizeMb
  );
  const maxSizeMb = Math.max(...sizeModels.map((m) => m.sizeMb));
  const whisperSizeMb =
    COMPARISON_MODELS.find((m) => m.id === 'bretagne-whisper-ct2')?.sizeMb ?? 1620;
  const sizeItems: RankedBarItem[] = sizeModels.map((model) => {
    const lighterRatio = Math.round(whisperSizeMb / model.sizeMb);
    return {
      id: model.id,
      name: model.name,
      isOurs: model.family === 'komz',
      value: model.sizeMb,
      widthPct: (model.sizeMb / maxSizeMb) * 100,
      displayValue: formatChartSize(model.sizeMb, locale),
      badge:
        model.family === 'komz' && lighterRatio >= 2
          ? t(locale, 'models.compare.lighterBadge', { ratio: String(lighterRatio) })
          : undefined,
    };
  });

  const calloutByTab: Record<ComparisonTab, { badge: string; direction: string }> = {
    selaou: {
      badge: t(locale, 'models.compare.selaouCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
    cpu: {
      badge: t(locale, 'models.compare.cpuCallout'),
      direction: t(locale, 'models.compare.higherBetter'),
    },
    size: {
      badge: t(locale, 'models.compare.sizeCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
    pareto: {
      badge: t(locale, 'models.compare.paretoCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
  };

  return (
    <div
      data-model-comparison-module=""
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
    >
      {/* Header + Legend */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[600px]">
          <h3 className="text-[20px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[24px]">
            {t(locale, 'models.compare.title')}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
            {t(locale, 'models.compare.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[4px] bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]"
            />
            <span className="font-semibold text-[var(--text-primary)]">
              {t(locale, 'models.compare.legendKomz')}
            </span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[4px] bg-[var(--text-secondary)]/35"
            />
            <span>{t(locale, 'models.compare.legendExternal')}</span>
          </span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="mt-6 flex flex-col gap-3 border-b border-[var(--border)] pb-4">
        <div
          role="tablist"
          aria-label={t(locale, 'models.compare.tablistLabel')}
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`compare-tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`compare-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, tab.labelKey)}
              </button>
            );
          })}
        </div>

        {/* Dynamic callout + WER/CER toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
              {calloutByTab[activeTab].badge}
            </span>
            <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              {calloutByTab[activeTab].direction}
            </span>
          </div>

          {activeTab === 'selaou' && (
            <div
              role="group"
              aria-label="WER / CER"
              className="inline-flex items-center rounded-full bg-[var(--surface-variant)] p-0.5 text-[11.5px] font-semibold"
            >
              <button
                type="button"
                onClick={() => setSelaouMetric('wer')}
                aria-pressed={selaouMetric === 'wer'}
                className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                  selaouMetric === 'wer'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, 'models.compare.metricWer')}
              </button>
              <button
                type="button"
                onClick={() => setSelaouMetric('cer')}
                aria-pressed={selaouMetric === 'cer'}
                className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                  selaouMetric === 'cer'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, 'models.compare.metricCer')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Active chart panel */}
      <div
        role="tabpanel"
        id={`compare-panel-${activeTab}`}
        aria-labelledby={`compare-tab-${activeTab}`}
        className="mt-5"
      >
        {activeTab === 'selaou' && (
          <ProportionalHorizontalBars
            items={selaouItems}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
            oursLabel={t(locale, 'models.compare.badgeKomz')}
            barAttr="comparison"
          />
        )}

        {activeTab === 'cpu' && (
          <ProportionalHorizontalBars
            items={cpuItems}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
            oursLabel={t(locale, 'models.compare.badgeKomz')}
            barAttr="comparison"
          />
        )}

        {activeTab === 'size' && (
          <ProportionalHorizontalBars
            items={sizeItems}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
            oursLabel={t(locale, 'models.compare.badgeKomz')}
            barAttr="comparison"
          />
        )}

        {activeTab === 'pareto' && (
          <ParetoScatterPlot
            locale={locale}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}
      </div>

      {/* Model Inspector Panel */}
      <div
        data-model-inspector=""
        className="mt-6 rounded-[20px] bg-[var(--surface-variant)] px-4 py-4 sm:px-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {selectedModel.name}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  selectedModel.family === 'komz'
                    ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                    : 'bg-[var(--bg)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]'
                }`}
              >
                {selectedModel.family === 'komz'
                  ? t(locale, 'models.compare.badgeKomz')
                  : t(locale, 'models.compare.badgeExternal')}
              </span>
              {selectedModel.hallucinationLoops === 0 && (
                <span className="rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--signature)] ring-1 ring-[var(--signature)]/30">
                  {t(locale, 'models.table.hallucinationsZero')}
                </span>
              )}
            </div>
            <p className="mt-0.5 font-mono text-[11.5px] text-[var(--text-secondary)]">
              {selectedModel.repo}
            </p>
          </div>

          <a
            href={selectedModel.huggingfaceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)] sm:self-center"
          >
            <span>{t(locale, 'models.compare.openHfRepo')}</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>

        <dl className="mt-3.5 grid grid-cols-2 gap-2.5 border-t border-[var(--border)] pt-3.5 text-[12.5px] tabular-nums sm:grid-cols-4">
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.compare.specSize')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatChartSize(selectedModel.sizeMb, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.compare.specCpu')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {selectedModel.speedCpuX !== null
                ? `${formatChartSpeed(selectedModel.speedCpuX, locale)} RT`
                : t(locale, 'models.compare.notMeasured')}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.compare.specGpu')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {selectedModel.speedGpuX !== null
                ? `${formatChartSpeed(selectedModel.speedGpuX, locale)} RT`
                : t(locale, 'models.compare.notMeasured')}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.compare.specSelaou')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatChartPercent(getEffectiveSelaouWer(selectedModel), locale, 2)} ·{' '}
              {formatChartPercent(getEffectiveSelaouCer(selectedModel), locale, 2)}
            </dd>
          </div>
        </dl>
      </div>

      <p className="mt-4 text-[12px] leading-[1.55] text-[var(--text-secondary)]">
        {t(locale, 'models.compare.methodology')}
      </p>
    </div>
  );
}

type TroerCompareTab = 'global' | 'brFr' | 'gallo';

export function TroerComparisonCharts({ locale }: ModelComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<TroerCompareTab>('global');
  const [selectedSystemId, setSelectedSystemId] = useState<string>('troer-max-v4-peak');

  const selectedSystem =
    TROER_COMPARISON_SYSTEMS.find((s) => s.id === selectedSystemId) ?? TROER_COMPARISON_SYSTEMS[0];

  const tabs: ReadonlyArray<{ id: TroerCompareTab; labelKey: TranslationKey }> = [
    { id: 'global', labelKey: 'models.troer.compare.tab.global' },
    { id: 'brFr', labelKey: 'models.troer.compare.tab.brFr' },
    { id: 'gallo', labelKey: 'models.troer.compare.tab.gallo' },
  ];

  const formatScore = (val: number | null, decimals = 2): string => {
    if (val === null) return '—';
    return formatChartNumber(val, locale, decimals);
  };

  const buildItems = (axis: TroerCompareTab): RankedBarItem[] => {
    if (axis === 'gallo') {
      const supported = getTroerRankedSystems('gallo')
        .filter((s) => s.galloChrf !== null)
        .map((system, idx): RankedBarItem => ({
          id: system.id,
          name: system.name,
          isOurs: system.family === 'synapsr',
          value: system.galloChrf!,
          widthPct: system.galloChrf!,
          displayValue: `${formatChartNumber(system.galloChrf!, locale, 1)} / 100`,
          badge: idx === 0 ? t(locale, 'models.compare.bestBadge') : undefined,
        }));

      const unsupported = TROER_COMPARISON_SYSTEMS.filter((s) =>
        ['opab-2026', 'google-translate', 'madlad-400-3b', 'deepl-nllb'].includes(s.id)
      ).map(
        (system): RankedBarItem => ({
          id: system.id,
          name: system.name,
          isOurs: false,
          value: 0,
          widthPct: 0,
          displayValue: t(locale, 'models.troer.compare.unsupportedShort'),
          unsupported: true,
        })
      );

      return [...supported, ...unsupported];
    }

    const decimals = axis === 'global' ? 2 : 1;
    return getTroerRankedSystems(axis).map((system: TroerComparisonSystem, idx): RankedBarItem => {
      const rawVal = axis === 'global' ? system.globalChrf : system.brFrChrf;
      const val = rawVal ?? 0;
      const isUnsupported = Boolean(system.unsupported) || rawVal === null;

      let badge: string | undefined;
      if (idx === 0 && (system.id === 'troer-max-v4-peak' || system.id === 'troer-max-v4-fast')) {
        badge =
          axis === 'global'
            ? locale === 'en'
              ? '+9.4 pts vs OPAB · +13.6 vs Google'
              : '+9,4 pts vs OPAB · +13,6 vs Google'
            : locale === 'en'
              ? '+17.7 pts vs OPAB · +26.8 vs Google'
              : '+17,7 pts vs OPAB · +26,8 vs Google';
      }

      return {
        id: system.id,
        name: system.name,
        isOurs: system.family === 'synapsr',
        value: val,
        widthPct: isUnsupported ? 0 : val,
        displayValue: isUnsupported
          ? t(locale, 'models.troer.compare.unsupportedShort')
          : `${formatChartNumber(val, locale, decimals)} / 100`,
        badge,
        unsupported: isUnsupported,
      };
    });
  };

  const calloutByTab: Record<TroerCompareTab, { badge: string; direction: string }> = {
    global: {
      badge: t(locale, 'models.troer.compare.callout.global'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    brFr: {
      badge: t(locale, 'models.troer.compare.callout.brFr'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    gallo: {
      badge: t(locale, 'models.troer.compare.callout.gallo'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
  };

  return (
    <div
      data-troer-comparison-module=""
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8"
    >
      {/* Header + Legend */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <h3 className="text-[20px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[24px]">
            {t(locale, 'models.troer.compare.title')}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
            {t(locale, 'models.troer.compare.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="komz-frame-twilight h-3 w-3 rounded-[4px]" />
            <span className="font-semibold text-[var(--text-primary)]">
              {t(locale, 'models.troer.compare.legendSynapsr')}
            </span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[4px] bg-[var(--text-secondary)]/35"
            />
            <span>{t(locale, 'models.troer.compare.legendExternal')}</span>
          </span>
        </div>
      </div>

      {/* 3 clean filters */}
      <div className="mt-6 flex flex-col gap-3 border-b border-[var(--border)] pb-4">
        <div
          role="tablist"
          aria-label={t(locale, 'models.troer.compare.tablistLabel')}
          className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`troer-tab-${tab.id}`}
                aria-selected={active}
                aria-controls={`troer-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)]'
                    : 'bg-[var(--surface-variant)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t(locale, tab.labelKey)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-[11.5px] font-semibold text-[var(--text-on-signature-subtle)]">
            {calloutByTab[activeTab].badge}
          </span>
          <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
            {calloutByTab[activeTab].direction}
          </span>
        </div>
      </div>

      {/* Proportional horizontal bars on 0-100 scale */}
      <div
        role="tabpanel"
        id={`troer-panel-${activeTab}`}
        aria-labelledby={`troer-tab-${activeTab}`}
        className="mt-5"
      >
        <ProportionalHorizontalBars
          items={buildItems(activeTab)}
          selectedId={selectedSystem.id}
          onSelect={setSelectedSystemId}
          oursLabel={t(locale, 'models.troer.compare.badgeSynapsr')}
          barAttr="troer"
          accentTone="twilight"
        />
      </div>

      {/* Inspector panel */}
      <div
        data-troer-inspector=""
        className="mt-6 rounded-[20px] bg-[var(--surface-variant)] px-4 py-4 sm:px-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                {selectedSystem.name}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  selectedSystem.family === 'synapsr'
                    ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                    : 'bg-[var(--bg)] text-[var(--text-secondary)] ring-1 ring-[var(--border)]'
                }`}
              >
                {selectedSystem.family === 'synapsr'
                  ? t(locale, 'models.troer.compare.badgeSynapsr')
                  : t(locale, 'models.troer.compare.badgeExternal')}
              </span>
            </div>
          </div>

          {selectedSystem.huggingfaceUrl && (
            <a
              href={selectedSystem.huggingfaceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)] sm:self-center"
            >
              <span>{t(locale, 'models.compare.openHfRepo')}</span>
              <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          )}
        </div>

        <dl className="mt-3.5 grid grid-cols-2 gap-2.5 border-t border-[var(--border)] pt-3.5 text-[12.5px] tabular-nums sm:grid-cols-5">
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.troer.table.global')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {selectedSystem.unsupported
                ? t(locale, 'models.troer.compare.unsupportedShort')
                : formatScore(selectedSystem.globalChrf, 2)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.troer.table.breton')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {selectedSystem.unsupported
                ? t(locale, 'models.troer.compare.unsupportedShort')
                : formatScore(selectedSystem.bretonChrf, 2)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">BR → FR</dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatScore(selectedSystem.brFrChrf, 1)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">FR → BR</dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatScore(selectedSystem.frBrChrf, 1)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.troer.table.gallo')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {selectedSystem.galloChrf !== null
                ? formatScore(selectedSystem.galloChrf, 1)
                : t(locale, 'models.troer.compare.unsupportedShort')}
            </dd>
          </div>
        </dl>
      </div>

      <p className="mt-4 text-[12px] leading-[1.55] text-[var(--text-secondary)]">
        {t(locale, 'models.troer.compare.methodology')}
      </p>
    </div>
  );
}
