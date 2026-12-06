'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  ExternalLink,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs } from './CodeSnippetTabs';
import { TTS_BRETON_SAMPLES, type TranslationKey } from '@/lib/i18n';
import type { TtsModelId } from '@/lib/models-fallback';
import { buildTtsSnippet } from '@/lib/snippets';
import type { TtsFormatOption } from '@/lib/types';

const TTS_FORMATS: readonly TtsFormatOption[] = ['mp3', 'wav', 'opus'];

interface TtsModelOptionDef {
  id: TtsModelId;
  name: string;
  license: string;
  huggingfaceUrl: string;
  highlightsKey: TranslationKey;
  descKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const TTS_MODELS: readonly TtsModelOptionDef[] = [
  {
    id: 'komz-tts-max-v1',
    name: 'Komz-TTS Max v1',
    license: 'Apache-2.0',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-tts-max-v1',
    highlightsKey: 'tts.model.max.highlights',
    descKey: 'tts.model.max.desc',
    icon: Sparkles,
  },
  {
    id: 'komz-tts-mini-v1',
    name: 'Komz-TTS Mini v1',
    license: 'CC-BY-4.0',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/komz-tts-mini-v1',
    highlightsKey: 'tts.model.mini.highlights',
    descKey: 'tts.model.mini.desc',
    icon: Cpu,
  },
];

function normalizeRequestedTtsModel(value: string | null): TtsModelId | null {
  if (value === 'komz-tts-mini-v1' || value === 'komz-tts-mini') return 'komz-tts-mini-v1';
  if (
    value === 'komz-tts-max-v1' ||
    value === 'komz-tts-max' ||
    value === 'komz-tts-v1' ||
    value === 'komz-tts'
  ) {
    return 'komz-tts-max-v1';
  }
  return null;
}

export function TtsStudio() {
  const { t } = useConsole();
  const searchParams = useSearchParams();
  const requestedModel = searchParams.get('model');

  const [model, setModel] = useState<TtsModelId>(
    normalizeRequestedTtsModel(requestedModel) ?? 'komz-tts-max-v1'
  );
  const [text, setText] = useState<string>(
    TTS_BRETON_SAMPLES[0]?.text ?? "Demat deoc'h, penaos emañ ar bed ?"
  );
  const [format, setFormat] = useState<TtsFormatOption>('mp3');
  const [speed, setSpeed] = useState<number>(1.0);
  const voice = 'breizh-default';

  useEffect(() => {
    const normalized = normalizeRequestedTtsModel(requestedModel);
    if (normalized) {
      setModel(normalized);
    }
  }, [requestedModel]);

  const activeModelDef = TTS_MODELS.find((item) => item.id === model) ?? TTS_MODELS[0]!;

  const snippets = useMemo(
    () => ({
      curl: buildTtsSnippet('curl', { model, text, voice, format, speed }),
      python: buildTtsSnippet('python', { model, text, voice, format, speed }),
      javascript: buildTtsSnippet('javascript', { model, text, voice, format, speed }),
    }),
    [model, text, voice, format, speed]
  );

  return (
    <div className="space-y-5">
      {/* Compact Header with clear Open-weights / Cloud deploying mention */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('tts.title')}
          </h1>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-success-subtle)]">
            <CheckCircle2 className="h-3 w-3" />
            {t('common.openWeights')}
          </span>
        </div>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('tts.subtitle')}</p>
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs">
          <span className="font-medium text-[var(--text-primary)]">{t('tts.statusBanner')}</span>
          <div className="flex flex-wrap items-center gap-2">
            {TTS_MODELS.map((item) => (
              <a
                key={item.id}
                href={item.huggingfaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="komz-pill-secondary px-3 py-1 text-[11px]"
              >
                <span>{item.name} · HF</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Model Selector: Komz-TTS Max v1 vs Komz-TTS Mini v1 */}
      <section className="space-y-2" aria-label={t('tts.modelSection')}>
        <p className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          {t('tts.modelSection')}
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {TTS_MODELS.map((item) => {
            const Icon = item.icon;
            const selected = model === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setModel(item.id)}
                aria-pressed={selected}
                className={`flex flex-col justify-between gap-2.5 rounded-[16px] border p-4 text-left transition-colors ${
                  selected
                    ? 'border-[var(--signature)] bg-[var(--signature-tint)] shadow-[0_0_0_1px_var(--signature)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                      <Icon className="h-4 w-4 text-[var(--signature)]" />
                      {item.name}
                    </span>
                    <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-secondary)]">
                      {item.license}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[var(--signature)]">
                    {t(item.highlightsKey)}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t(item.descKey)}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <code className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {item.id}
                  </code>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Studio 2-Column Layout */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Text Composer */}
        <div className="komz-card flex flex-col justify-between space-y-4 p-5 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tts-input-text"
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                {t('tts.editor.label')}
              </label>
              <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {text.length} / 4096
              </span>
            </div>

            <textarea
              id="tts-input-text"
              rows={5}
              maxLength={4096}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('tts.editor.placeholder')}
              className="komz-input resize-y p-3.5 text-sm leading-relaxed sm:text-base"
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('tts.editor.samples')} :
              </span>
              {TTS_BRETON_SAMPLES.map((sample) => {
                const isSelected = text === sample.text;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    title={sample.text}
                    onClick={() => setText(sample.text)}
                    aria-pressed={isSelected}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {sample.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <Link href="/keys?request=tts" className="komz-pill-primary px-5 py-2 text-xs">
              <span>{t('tts.action.earlyAccess')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              disabled
              className="komz-pill-secondary px-4 py-2 text-xs"
              aria-disabled="true"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>{t('tts.action.generateDisabled')}</span>
            </button>
          </div>
        </div>

        {/* Right: Voice Controls */}
        <div className="komz-card space-y-4 p-5 lg:col-span-5">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('tts.controls.model')}
            </span>
            <div className="flex items-center justify-between gap-2 rounded-[11px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {activeModelDef.id}
              </span>
              <a
                href={activeModelDef.huggingfaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                <span>{t('tts.action.huggingface')}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('tts.controls.voice')}
            </span>
            <select value={voice} disabled className="komz-input px-3 py-2 text-sm opacity-75">
              <option value="breizh-default">{t('tts.controls.voiceDefault')}</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('tts.controls.format')}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TTS_FORMATS.map((fmt) => {
                const selected = format === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    aria-pressed={selected}
                    className={`rounded-[11px] border py-2 font-mono text-xs font-semibold uppercase transition-colors ${
                      selected
                        ? 'border-[var(--signature)] bg-[var(--signature-tint)] text-[var(--signature)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="tts-speed-slider"
                className="font-medium text-[var(--text-secondary)]"
              >
                {t('tts.controls.speed')}
              </label>
              <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                {speed.toFixed(2)}×
              </span>
            </div>
            <input
              id="tts-speed-slider"
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full accent-[var(--signature)]"
            />
            <div className="flex justify-between font-mono text-[10px] text-[var(--text-secondary)]">
              <span>0.5×</span>
              <span>1.0×</span>
              <span>2.0×</span>
            </div>
          </div>
        </div>
      </div>

      {/* Compact API Contract Card */}
      <section className="komz-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Code2 className="h-4 w-4 text-[var(--signature)]" />
            <span>{t('tts.snippet.title')}</span>
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">{t('tts.snippet.subtitle')}</span>
        </div>
        <CodeSnippetTabs snippets={snippets} />
      </section>
    </div>
  );
}
