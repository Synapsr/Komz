import { useState } from 'react';
import {
  COMPARISON_MODELS,
  TROER_COMPARISON_SYSTEMS,
  TROER_TRACK_BENCHMARKS,
  formatChartNumber,
  formatChartPercent,
  formatChartSize,
  formatChartSpeed,
  getCpuSpeedModels,
  getDialectModels,
  getEffectiveCv22Cer,
  getEffectiveCv22Wer,
  getEffectivePublicGoldCer,
  getEffectivePublicGoldWer,
  getEffectiveSelaouCer,
  getEffectiveSelaouWer,
  getGpuSpeedModels,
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

type ComparisonTab = 'selaou' | 'pareto' | 'cpu' | 'gpu' | 'dialects';
type ErrorMetric = 'wer' | 'cer';

interface VerticalBarItem {
  model: ComparisonModel;
  value: number;
  displayValue: string;
  secondaryValue?: string;
}

interface VerticalBarChartProps {
  locale: Locale;
  items: readonly VerticalBarItem[];
  maxValue: number;
  ticks: readonly number[];
  formatTick: (value: number) => string;
  selectedId: string;
  onSelect: (id: string) => void;
}

function VerticalBarChart({
  locale,
  items,
  maxValue,
  ticks,
  formatTick,
  selectedId,
  onSelect,
}: VerticalBarChartProps) {
  return (
    <div>
      {/* Desktop / tablet: Anthropic / OpenAI-style vertical column chart */}
      <div className="hidden sm:block">
        <div className="relative pt-8 pb-2 pl-12">
          {/* Dotted horizontal gridlines + Y-axis labels */}
          <div className="relative h-[260px]">
            {ticks.map((tick) => {
              const bottomPct = (tick / maxValue) * 100;
              return (
                <div
                  key={tick}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 left-0 flex items-center"
                  style={{ bottom: `${bottomPct}%` }}
                >
                  <span className="-ml-12 w-10 pr-2 text-right text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                    {formatTick(tick)}
                  </span>
                  <div
                    className={`w-full border-t ${
                      tick === 0
                        ? 'border-[var(--border)]'
                        : 'border-dashed border-[var(--border)]/80'
                    }`}
                  />
                </div>
              );
            })}

            {/* Columns */}
            <div
              className="relative z-10 grid h-full items-end gap-3 px-2"
              style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
            >
              {items.map((item) => {
                const { model, value, displayValue } = item;
                const isKomz = model.family === 'komz';
                const isSelected = model.id === selectedId;
                const heightPct = Math.max(3, Math.min(100, (value / maxValue) * 100));

                return (
                  <button
                    key={model.id}
                    type="button"
                    data-comparison-bar={model.id}
                    onMouseEnter={() => onSelect(model.id)}
                    onFocus={() => onSelect(model.id)}
                    onClick={() => onSelect(model.id)}
                    aria-pressed={isSelected}
                    className="group flex h-full cursor-pointer flex-col items-center justify-end focus:outline-none"
                  >
                    <span
                      className={`mb-1.5 text-[12px] font-semibold tracking-[-0.015em] whitespace-nowrap tabular-nums transition-transform group-hover:-translate-y-0.5 ${
                        isKomz
                          ? 'text-[var(--signature)]'
                          : isSelected
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {displayValue}
                    </span>
                    <div
                      className={`komz-bar-rise w-full max-w-[68px] rounded-t-[12px] transition-all duration-200 ${
                        isKomz
                          ? 'bg-gradient-to-t from-[var(--signature)] to-[var(--signature-mid)] shadow-[0_8px_22px_-8px_rgba(30,136,128,0.45)]'
                          : 'bg-[var(--text-secondary)]/26 group-hover:bg-[var(--text-secondary)]/40'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[var(--signature)] ring-offset-2 ring-offset-[var(--surface)]'
                          : ''
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* X-axis model labels */}
          <div
            className="mt-3 grid gap-3 px-2"
            style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
          >
            {items.map(({ model }) => {
              const isKomz = model.family === 'komz';
              const isSelected = model.id === selectedId;
              return (
                <button
                  key={model.id}
                  type="button"
                  onMouseEnter={() => onSelect(model.id)}
                  onClick={() => onSelect(model.id)}
                  className="flex cursor-pointer flex-col items-center text-center focus:outline-none"
                >
                  <span
                    className={`text-[11.5px] leading-[1.25] tracking-[-0.01em] ${
                      isKomz || isSelected
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {model.shortName}
                  </span>
                  {isKomz && (
                    <span className="mt-1 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                      {t(locale, 'models.compare.badgeKomz')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile (< 640px): spacious horizontal ranked bars, zero label overlap */}
      <div className="space-y-3 sm:hidden">
        {items.map(({ model, value, displayValue }) => {
          const isKomz = model.family === 'komz';
          const isSelected = model.id === selectedId;
          const widthPct = Math.max(4, Math.min(100, (value / maxValue) * 100));

          return (
            <button
              key={model.id}
              type="button"
              data-comparison-bar-mobile={model.id}
              onClick={() => onSelect(model.id)}
              aria-pressed={isSelected}
              className={`block w-full cursor-pointer rounded-[16px] px-3.5 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'bg-[var(--surface-variant)] ring-1 ring-[var(--signature)]/60'
                  : 'bg-[var(--surface-variant)]/55'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`truncate ${
                      isKomz
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {model.name}
                  </span>
                  {isKomz && (
                    <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                      {t(locale, 'models.compare.badgeKomz')}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    isKomz ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {displayValue}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className={`h-full rounded-full ${
                    isKomz
                      ? 'bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]'
                      : 'bg-[var(--text-secondary)]/38'
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ParetoLabelPlacement {
  dx: number;
  dy: number;
  anchor: 'start' | 'end' | 'middle';
}

const PARETO_LABEL_PLACEMENTS: Record<string, ParetoLabelPlacement> = {
  'vosk-br': { dx: 12, dy: 4, anchor: 'start' },
  'komz-mini-v4': { dx: 14, dy: 22, anchor: 'start' },
  'komz-pro-v4': { dx: -12, dy: 26, anchor: 'end' },
  'komz-max-v4': { dx: -14, dy: -16, anchor: 'end' },
  'bretagne-whisper-ct2': { dx: 20, dy: 28, anchor: 'end' },
  'whisper-small-br': { dx: -12, dy: -8, anchor: 'end' },
  'w2v-bert-br': { dx: -12, dy: -10, anchor: 'end' },
  'wav2vec2-xlsr-br': { dx: -12, dy: 4, anchor: 'end' },
};

interface ParetoScatterPlotProps {
  locale: Locale;
  selectedId: string;
  onSelect: (id: string) => void;
}

function ParetoScatterPlot({ locale, selectedId, onSelect }: ParetoScatterPlotProps) {
  const width = 760;
  const height = 372;
  const padLeft = 74;
  const padRight = 32;
  const padTop = 42;
  const padBottom = 60;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minLog = Math.log10(60);
  const maxLog = Math.log10(2400);
  const minWer = 10;
  const maxWer = 60;

  const toX = (sizeMb: number) =>
    padLeft + ((Math.log10(sizeMb) - minLog) / (maxLog - minLog)) * plotW;
  const toY = (wer: number) => padTop + ((wer - minWer) / (maxWer - minWer)) * plotH;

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
    .map((m) => `${toX(m.sizeMb).toFixed(1)},${toY(getEffectiveSelaouWer(m)).toFixed(1)}`)
    .join(' ');

  return (
    <div data-pareto-chart className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t(locale, 'models.compare.paretoCallout')}
        className="h-auto w-full min-w-[520px] select-none"
      >
        <defs>
          <radialGradient id="komz-pareto-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--signature)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--signature)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle optimal quadrant highlight (top-left: light & accurate) */}
        <rect
          x={padLeft}
          y={padTop}
          width={toX(320) - padLeft}
          height={toY(28) - padTop}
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
          const y = toY(tick);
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
          const x = toX(tick.val);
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

        {/* Data points */}
        {COMPARISON_MODELS.map((model) => {
          const wer = getEffectiveSelaouWer(model);
          const cx = toX(model.sizeMb);
          const cy = toY(wer);
          const isKomz = model.family === 'komz';
          const isFrontierStar = model.id === 'komz-mini-v4' || model.id === 'komz-max-v4';
          const isSelected = model.id === selectedId;
          const placement = PARETO_LABEL_PLACEMENTS[model.id] ?? {
            dx: 10,
            dy: -8,
            anchor: 'start',
          };

          return (
            <g
              key={model.id}
              data-pareto-point={model.id}
              className="cursor-pointer"
              onMouseEnter={() => onSelect(model.id)}
              onClick={() => onSelect(model.id)}
            >
              {isFrontierStar && <circle cx={cx} cy={cy} r={24} fill="url(#komz-pareto-glow)" />}
              {isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isFrontierStar ? 14 : 12}
                  fill="none"
                  stroke="var(--signature)"
                  strokeWidth={2}
                  strokeOpacity={0.75}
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
          );
        })}
      </svg>

      {/* Subtle legend note for frontier line */}
      <div className="mt-1 flex flex-wrap items-center justify-end gap-4 text-[11.5px] text-[var(--text-secondary)]">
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

interface DialectsGroupedChartProps {
  locale: Locale;
  selectedId: string;
  onSelect: (id: string) => void;
}

function DialectsGroupedChart({ locale, selectedId, onSelect }: DialectsGroupedChartProps) {
  const models = getDialectModels();

  const groups: ReadonlyArray<{
    id: string;
    labelKey: TranslationKey;
    max: number;
    getValue: (m: ComparisonModel) => number;
  }> = [
    {
      id: 'public-wer',
      labelKey: 'models.compare.groupPublicWer',
      max: 60,
      getValue: (m) => getEffectivePublicGoldWer(m) ?? 0,
    },
    {
      id: 'public-cer',
      labelKey: 'models.compare.groupPublicCer',
      max: 35,
      getValue: (m) => getEffectivePublicGoldCer(m) ?? 0,
    },
    {
      id: 'cv22-wer',
      labelKey: 'models.compare.groupCv22Wer',
      max: 35,
      getValue: (m) => getEffectiveCv22Wer(m) ?? 0,
    },
    {
      id: 'cv22-cer',
      labelKey: 'models.compare.groupCv22Cer',
      max: 16,
      getValue: (m) => getEffectiveCv22Cer(m) ?? 0,
    },
  ];

  return (
    <div data-dialects-chart>
      <p className="mb-4 text-[12.5px] font-medium text-[var(--text-secondary)]">
        {t(locale, 'models.compare.dialectsNote')}
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {groups.map((group) => {
          const values = models.map((m) => ({ model: m, value: group.getValue(m) }));
          const bestVal = Math.min(...values.map((v) => v.value));

          return (
            <div
              key={group.id}
              className="rounded-[20px] bg-[var(--surface-variant)] p-4 sm:p-5"
            >
              <p className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                {t(locale, group.labelKey)}
              </p>

              <div className="mt-4 flex h-[170px] items-end justify-around gap-3 border-b border-[var(--border)] pb-1">
                {values.map(({ model, value }) => {
                  const isKomz = model.family === 'komz';
                  const isFlagship =
                    model.id === 'komz-max-v4' ||
                    model.id === 'komz-mini-v4' ||
                    model.id === 'komz-pro-v4';
                  const isBest = value === bestVal;
                  const isSelected = model.id === selectedId;
                  const heightPct = Math.max(8, Math.min(100, (value / group.max) * 100));

                  return (
                    <button
                      key={model.id}
                      type="button"
                      data-dialect-bar={`${group.id}-${model.id}`}
                      onMouseEnter={() => onSelect(model.id)}
                      onClick={() => onSelect(model.id)}
                      className="group flex h-full flex-1 cursor-pointer flex-col items-center justify-end focus:outline-none"
                    >
                      <span
                        className={`mb-1 text-[11.5px] font-semibold whitespace-nowrap tabular-nums ${
                          isBest && isKomz
                            ? 'text-[var(--signature)]'
                            : isBest
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {formatChartPercent(value, locale, 1)}
                      </span>
                      <div
                        className={`w-full max-w-[48px] rounded-t-[10px] transition-all ${
                          isFlagship
                            ? 'bg-gradient-to-t from-[var(--signature)] to-[var(--signature-mid)]'
                            : isKomz
                              ? 'bg-[var(--signature)]/55'
                              : 'bg-[var(--text-secondary)]/30'
                        } ${
                          isSelected
                            ? 'ring-2 ring-[var(--signature)] ring-offset-2 ring-offset-[var(--surface-variant)]'
                            : ''
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-2.5 grid gap-1 text-center"
                style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}
              >
                {values.map(({ model }) => (
                  <span
                    key={model.id}
                    className={`text-[11px] leading-[1.2] ${
                      model.family === 'komz'
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {model.id === 'komz-max-v4'
                      ? 'Max v4'
                      : model.id === 'komz-mini-v4'
                        ? 'Mini v4'
                        : model.id === 'komz-pro-v4'
                          ? 'Pro v4'
                          : 'Whisper'}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ModelComparisonCharts({ locale }: ModelComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<ComparisonTab>('selaou');
  const [selaouMetric, setSelaouMetric] = useState<ErrorMetric>('wer');
  const [selectedModelId, setSelectedModelId] = useState<string>('komz-max-v4');

  const selectedModel =
    COMPARISON_MODELS.find((m) => m.id === selectedModelId) ?? COMPARISON_MODELS[0];

  const tabs: ReadonlyArray<{ id: ComparisonTab; labelKey: TranslationKey }> = [
    { id: 'selaou', labelKey: 'models.compare.tab.selaou' },
    { id: 'pareto', labelKey: 'models.compare.tab.pareto' },
    { id: 'cpu', labelKey: 'models.compare.tab.cpu' },
    { id: 'gpu', labelKey: 'models.compare.tab.gpu' },
    { id: 'dialects', labelKey: 'models.compare.tab.dialects' },
  ];

  const selaouItems: VerticalBarItem[] = getSelaouRankedModels(selaouMetric).map((model) => {
    const val =
      selaouMetric === 'wer' ? getEffectiveSelaouWer(model) : getEffectiveSelaouCer(model);
    return {
      model,
      value: val,
      displayValue: formatChartPercent(val, locale, 1),
    };
  });

  const cpuItems: VerticalBarItem[] = getCpuSpeedModels().map((model) => ({
    model,
    value: model.speedCpuX!,
    displayValue: formatChartSpeed(model.speedCpuX!, locale),
  }));

  const gpuItems: VerticalBarItem[] = getGpuSpeedModels().map((model) => ({
    model,
    value: model.speedGpuX!,
    displayValue: formatChartSpeed(model.speedGpuX!, locale),
  }));

  const calloutByTab: Record<ComparisonTab, { badge: string; direction: string }> = {
    selaou: {
      badge: t(locale, 'models.compare.selaouCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
    pareto: {
      badge: t(locale, 'models.compare.paretoCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
    cpu: {
      badge: t(locale, 'models.compare.cpuCallout'),
      direction: t(locale, 'models.compare.higherBetter'),
    },
    gpu: {
      badge: t(locale, 'models.compare.gpuCallout'),
      direction: t(locale, 'models.compare.higherBetter'),
    },
    dialects: {
      badge: t(locale, 'models.compare.dialectsCallout'),
      direction: t(locale, 'models.compare.lowerBetter'),
    },
  };

  return (
    <div
      data-model-comparison-module
      className="mt-8 rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:mt-10 sm:p-8"
    >
      {/* Editorial header + legend */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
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
              className="h-3 w-3 rounded-[4px] bg-gradient-to-t from-[var(--signature)] to-[var(--signature-mid)]"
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

      {/* Anthropic / OpenAI-style segmented tab bar (full row) + dynamic sub-toolbar */}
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

        {/* Dynamic callout + metric toggle for Selaou */}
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
        className="mt-6"
      >
        {activeTab === 'selaou' && (
          <VerticalBarChart
            locale={locale}
            items={selaouItems}
            maxValue={selaouMetric === 'wer' ? 60 : 30}
            ticks={selaouMetric === 'wer' ? [0, 15, 30, 45, 60] : [0, 10, 20, 30]}
            formatTick={(v) => formatChartPercent(v, locale, 0)}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}

        {activeTab === 'pareto' && (
          <ParetoScatterPlot
            locale={locale}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}

        {activeTab === 'cpu' && (
          <VerticalBarChart
            locale={locale}
            items={cpuItems}
            maxValue={150}
            ticks={[0, 50, 100, 150]}
            formatTick={(v) => `${v}×`}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}

        {activeTab === 'gpu' && (
          <VerticalBarChart
            locale={locale}
            items={gpuItems}
            maxValue={1600}
            ticks={[0, 400, 800, 1200, 1600]}
            formatTick={(v) => formatChartSpeed(v, locale)}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}

        {activeTab === 'dialects' && (
          <DialectsGroupedChart
            locale={locale}
            selectedId={selectedModel.id}
            onSelect={setSelectedModelId}
          />
        )}
      </div>

      {/* Interactive Model Inspector Panel (always visible & SSR-safe) */}
      <div
        data-model-inspector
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
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              {selectedModel.architecture}
              {selectedModel.paramsM !== null ? ` · ${selectedModel.paramsM}M` : ''}
              {' · '}
              <span className="font-mono text-[11.5px]">{selectedModel.repo}</span>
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
              {selectedModel.sizeMbFp16 !== undefined && (
                <span className="block text-[10.5px] font-normal text-[var(--text-secondary)]">
                  FP16: {formatChartSize(selectedModel.sizeMbFp16, locale)}
                </span>
              )}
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
              {selectedModel.speedGpuInt8X !== undefined && (
                <span className="block text-[10.5px] font-normal text-[var(--text-secondary)]">
                  INT8: {formatChartSpeed(selectedModel.speedGpuInt8X, locale)} RT
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--text-secondary)]">
              {t(locale, 'models.compare.specSelaou')}
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
              {formatChartPercent(getEffectiveSelaouWer(selectedModel), locale, 2)} WER ·{' '}
              {formatChartPercent(getEffectiveSelaouCer(selectedModel), locale, 2)} CER
              {selectedModel.preferBf16 && selectedModel.selaouWerBf16 !== undefined && (
                <span className="block text-[10.5px] font-normal text-[var(--text-secondary)]">
                  INT8: {formatChartPercent(selectedModel.selaouWer, locale, 2)} WER /{' '}
                  {formatChartPercent(selectedModel.selaouCer, locale, 2)} CER
                </span>
              )}
              {!selectedModel.preferBf16 && selectedModel.selaouWerBf16 !== undefined && (
                <span className="block text-[10.5px] font-normal text-[var(--text-secondary)]">
                  BF16: {formatChartPercent(selectedModel.selaouWerBf16, locale, 2)} WER /{' '}
                  {formatChartPercent(
                    selectedModel.selaouCerBf16 ?? selectedModel.selaouCer,
                    locale,
                    2
                  )}{' '}
                  CER
                </span>
              )}
              {selectedModel.selaouWerFp16 !== undefined && (
                <span className="block text-[10.5px] font-normal text-[var(--text-secondary)]">
                  FP16: {formatChartPercent(selectedModel.selaouWerFp16, locale, 2)} WER /{' '}
                  {formatChartPercent(selectedModel.selaouCerFp16 ?? selectedModel.selaouCer, locale, 2)} CER
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {/* Methodology footnote */}
      <p className="mt-4 text-[12px] leading-[1.55] text-[var(--text-secondary)]">
        {t(locale, 'models.compare.methodology')}
      </p>
    </div>
  );
}

type TroerCompareTab = 'global' | 'breton' | 'brFr' | 'frBr' | 'gallo' | 'tracks';

interface TroerBarItem {
  system: TroerComparisonSystem;
  value: number;
  displayValue: string;
}

function TroerVerticalBarChart({
  locale,
  items,
  maxValue,
  ticks,
  selectedId,
  onSelect,
}: {
  locale: Locale;
  items: readonly TroerBarItem[];
  maxValue: number;
  ticks: readonly number[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      {/* Desktop / tablet vertical column chart */}
      <div className="hidden sm:block">
        <div className="relative pt-8 pb-2 pl-12">
          <div className="relative h-[260px]">
            {ticks.map((tick) => {
              const bottomPct = (tick / maxValue) * 100;
              return (
                <div
                  key={tick}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 left-0 flex items-center"
                  style={{ bottom: `${bottomPct}%` }}
                >
                  <span className="-ml-12 w-10 pr-2 text-right text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
                    {formatChartNumber(tick, locale, 0)}
                  </span>
                  <div
                    className={`w-full border-t ${
                      tick === 0
                        ? 'border-[var(--border)]'
                        : 'border-dashed border-[var(--border)]/80'
                    }`}
                  />
                </div>
              );
            })}

            <div
              className="relative z-10 grid h-full items-end gap-2.5 px-2"
              style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
            >
              {items.map(({ system, value, displayValue }) => {
                const isSynapsr = system.family === 'synapsr';
                const isSelected = system.id === selectedId;
                const heightPct =
                  value <= 0 ? 2 : Math.max(4, Math.min(100, (value / maxValue) * 100));

                return (
                  <button
                    key={system.id}
                    type="button"
                    data-troer-bar={system.id}
                    onMouseEnter={() => onSelect(system.id)}
                    onFocus={() => onSelect(system.id)}
                    onClick={() => onSelect(system.id)}
                    aria-pressed={isSelected}
                    className="group flex h-full cursor-pointer flex-col items-center justify-end focus:outline-none"
                  >
                    <span
                      className={`mb-1.5 text-[11.5px] font-semibold tracking-[-0.015em] whitespace-nowrap tabular-nums transition-transform group-hover:-translate-y-0.5 ${
                        isSynapsr
                          ? 'text-[var(--signature)]'
                          : isSelected
                            ? 'text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {displayValue}
                    </span>
                    <div
                      className={`komz-bar-rise w-full max-w-[64px] rounded-t-[12px] transition-all duration-200 ${
                        isSynapsr
                          ? 'bg-gradient-to-t from-[var(--signature)] to-[var(--signature-mid)] shadow-[0_8px_22px_-8px_rgba(30,136,128,0.45)]'
                          : value <= 0
                            ? 'border border-dashed border-[var(--border)] bg-[var(--surface-variant)]'
                            : 'bg-[var(--text-secondary)]/26 group-hover:bg-[var(--text-secondary)]/40'
                      } ${
                        isSelected
                          ? 'ring-2 ring-[var(--signature)] ring-offset-2 ring-offset-[var(--surface)]'
                          : ''
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="mt-3 grid gap-2.5 px-2"
            style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
          >
            {items.map(({ system }) => {
              const isSynapsr = system.family === 'synapsr';
              const isSelected = system.id === selectedId;
              return (
                <button
                  key={system.id}
                  type="button"
                  onMouseEnter={() => onSelect(system.id)}
                  onClick={() => onSelect(system.id)}
                  className="flex cursor-pointer flex-col items-center text-center focus:outline-none"
                >
                  <span
                    className={`text-[11px] leading-[1.25] tracking-[-0.01em] ${
                      isSynapsr || isSelected
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {system.shortName}
                  </span>
                  {isSynapsr && (
                    <span className="mt-1 rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                      {t(locale, 'models.troer.compare.badgeSynapsr')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobile horizontal bars */}
      <div className="space-y-3 sm:hidden">
        {items.map(({ system, value, displayValue }) => {
          const isSynapsr = system.family === 'synapsr';
          const isSelected = system.id === selectedId;
          const widthPct = value <= 0 ? 0 : Math.max(5, Math.min(100, (value / maxValue) * 100));

          return (
            <button
              key={system.id}
              type="button"
              data-troer-bar-mobile={system.id}
              onClick={() => onSelect(system.id)}
              aria-pressed={isSelected}
              className={`block w-full cursor-pointer rounded-[16px] px-3.5 py-2.5 text-left transition-colors ${
                isSelected
                  ? 'bg-[var(--surface-variant)] ring-1 ring-[var(--signature)]/60'
                  : 'bg-[var(--surface-variant)]/55'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`truncate ${
                      isSynapsr
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'font-medium text-[var(--text-secondary)]'
                    }`}
                  >
                    {system.name}
                  </span>
                  {isSynapsr && (
                    <span className="shrink-0 rounded-full bg-[var(--signature-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-on-signature-subtle)]">
                      {t(locale, 'models.troer.compare.badgeSynapsr')}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 font-semibold tabular-nums ${
                    isSynapsr ? 'text-[var(--signature)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {displayValue}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                <div
                  className={`h-full rounded-full ${
                    isSynapsr
                      ? 'bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]'
                      : 'bg-[var(--text-secondary)]/38'
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TroerComparisonCharts({ locale }: ModelComparisonChartsProps) {
  const [activeTab, setActiveTab] = useState<TroerCompareTab>('global');
  const [selectedSystemId, setSelectedSystemId] = useState<string>('troer-max-v3-peak');

  const selectedSystem =
    TROER_COMPARISON_SYSTEMS.find((s) => s.id === selectedSystemId) ?? TROER_COMPARISON_SYSTEMS[0];

  const tabs: ReadonlyArray<{ id: TroerCompareTab; labelKey: TranslationKey }> = [
    { id: 'global', labelKey: 'models.troer.compare.tab.global' },
    { id: 'breton', labelKey: 'models.troer.compare.tab.breton' },
    { id: 'brFr', labelKey: 'models.troer.compare.tab.brFr' },
    { id: 'frBr', labelKey: 'models.troer.compare.tab.frBr' },
    { id: 'gallo', labelKey: 'models.troer.compare.tab.gallo' },
    { id: 'tracks', labelKey: 'models.troer.compare.tab.tracks' },
  ];

  const formatScore = (val: number | null, decimals = 2): string => {
    if (val === null) return '—';
    return formatChartNumber(val, locale, decimals);
  };

  const buildItems = (axis: Exclude<TroerCompareTab, 'tracks'>): TroerBarItem[] => {
    if (axis === 'gallo') {
      const galloRows: TroerBarItem[] = [
        ...getTroerRankedSystems('gallo')
          .filter((s) => s.galloChrf !== null)
          .map((system) => ({
            system,
            value: system.galloChrf!,
            displayValue: formatChartNumber(system.galloChrf!, locale, 1),
          })),
        ...TROER_COMPARISON_SYSTEMS.filter((s) =>
          ['opab-2026', 'google-translate', 'madlad-400-3b', 'deepl-nllb'].includes(s.id)
        ).map((system) => ({
          system,
          value: 0,
          displayValue: t(locale, 'models.troer.compare.unsupportedShort'),
        })),
      ];
      return galloRows;
    }

    const decimals = axis === 'global' || axis === 'breton' ? 2 : 1;
    return getTroerRankedSystems(axis).map((system) => {
      const rawVal =
        axis === 'global'
          ? system.globalChrf
          : axis === 'breton'
            ? system.bretonChrf
            : axis === 'brFr'
              ? system.brFrChrf
              : system.frBrChrf;
      const val = rawVal ?? 0;
      return {
        system,
        value: val,
        displayValue: system.unsupported
          ? t(locale, 'models.troer.compare.unsupportedShort')
          : formatChartNumber(val, locale, decimals),
      };
    });
  };

  const calloutByTab: Record<TroerCompareTab, { badge: string; direction: string }> = {
    global: {
      badge: t(locale, 'models.troer.compare.callout.global'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    breton: {
      badge: t(locale, 'models.troer.compare.callout.breton'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    brFr: {
      badge: t(locale, 'models.troer.compare.callout.brFr'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    frBr: {
      badge: t(locale, 'models.troer.compare.callout.frBr'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    gallo: {
      badge: t(locale, 'models.troer.compare.callout.gallo'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
    tracks: {
      badge: t(locale, 'models.troer.compare.callout.tracks'),
      direction: t(locale, 'models.troer.compare.higherBetter'),
    },
  };

  const trackLabelKey: Record<(typeof TROER_TRACK_BENCHMARKS)[number]['id'], TranslationKey> = {
    mutations: 'models.troer.track.mutations',
    terminology: 'models.troer.track.terminology',
    peurunvan: 'models.troer.track.peurunvan',
    oral: 'models.troer.track.oral',
    gwenedeg: 'models.troer.track.gwenedeg',
    gallo: 'models.troer.track.gallo',
  };

  const trackNoteKey: Partial<
    Record<(typeof TROER_TRACK_BENCHMARKS)[number]['id'], TranslationKey>
  > = {
    oral: 'models.troer.track.oralNote',
    gallo: 'models.troer.track.galloNote',
  };

  return (
    <div
      data-troer-comparison-module
      className="mt-8 rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:mt-10 sm:p-8"
    >
      {/* Header + Legend */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[640px]">
          <h3 className="text-[20px] leading-[1.2] font-semibold tracking-[-0.024em] text-[var(--text-primary)] sm:text-[24px]">
            {t(locale, 'models.troer.compare.title')}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.55] text-[var(--text-secondary)]">
            {t(locale, 'models.troer.compare.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3 w-3 rounded-[4px] bg-gradient-to-t from-[var(--signature)] to-[var(--signature-mid)]"
            />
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

      {/* Segmented tab bar */}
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

      {/* Active panel */}
      <div
        role="tabpanel"
        id={`troer-panel-${activeTab}`}
        aria-labelledby={`troer-tab-${activeTab}`}
        className="mt-6"
      >
        {activeTab === 'tracks' ? (
          <div data-troer-tracks className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {TROER_TRACK_BENCHMARKS.map((track) => {
              const noteKey = trackNoteKey[track.id];
              return (
                <div
                  key={track.id}
                  className="rounded-[20px] bg-[var(--surface-variant)] p-4 sm:p-5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {t(locale, trackLabelKey[track.id])}
                    </span>
                    <span className="text-[15px] font-semibold text-[var(--signature)] tabular-nums">
                      {formatChartNumber(track.maxV3, locale, 2)} chrF++
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--signature)] to-[var(--signature-mid)]"
                      style={{ width: `${Math.min(100, (track.maxV3 / 90) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                    <span>
                      {track.miniV2 !== null
                        ? `Troer Mini v2 : ${formatChartNumber(track.miniV2, locale, 2)} chrF++`
                        : 'Troer Max v3 (Peak)'}
                    </span>
                    {noteKey && (
                      <span className="font-medium text-[var(--signature)]">
                        {t(locale, noteKey)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <TroerVerticalBarChart
            locale={locale}
            items={buildItems(activeTab)}
            maxValue={activeTab === 'gallo' ? 50 : 80}
            ticks={activeTab === 'gallo' ? [0, 10, 20, 30, 40, 50] : [0, 20, 40, 60, 80]}
            selectedId={selectedSystem.id}
            onSelect={setSelectedSystemId}
          />
        )}
      </div>

      {/* Inspector panel */}
      <div
        data-troer-inspector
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
            <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
              {selectedSystem.architecture}
            </p>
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
