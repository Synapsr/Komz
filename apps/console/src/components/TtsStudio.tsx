'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, AudioLines, Clock, Code2, Sparkles, Volume2 } from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs } from './CodeSnippetTabs';
import { TTS_BRETON_SAMPLES } from '@/lib/i18n';
import { buildTtsSnippet } from '@/lib/snippets';
import type { TtsFormatOption } from '@/lib/types';

const TTS_FORMATS: readonly TtsFormatOption[] = ['mp3', 'wav', 'opus'];

export function TtsStudio() {
  const { t } = useConsole();
  const [text, setText] = useState<string>(TTS_BRETON_SAMPLES[0]?.text ?? "Demat deoc'h, penaos emañ ar bed ?");
  const [format, setFormat] = useState<TtsFormatOption>('mp3');
  const [speed, setSpeed] = useState<number>(1.0);
  const voice = 'breizh-default';

  const snippets = useMemo(
    () => ({
      curl: buildTtsSnippet('curl', { text, voice, format, speed }),
      python: buildTtsSnippet('python', { text, voice, format, speed }),
      javascript: buildTtsSnippet('javascript', { text, voice, format, speed }),
    }),
    [text, voice, format, speed]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-on-signature-subtle)]">
          <Clock className="h-3.5 w-3.5" />
          <span>{t('tts.eyebrow')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('tts.title')}</h1>
          <span className="rounded-full bg-[var(--signature-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
            {t('common.comingSoon')}
          </span>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          {t('tts.subtitle')}
        </p>
      </div>

      {/* Honest Coming Soon Banner */}
      <div className="komz-card overflow-hidden">
        <div className="h-1.5 w-full komz-coastal-accent" />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
              <AudioLines className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('tts.banner.title')}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {t('tts.banner.body')}
              </p>
            </div>
          </div>
          <Link
            href="/keys?request=tts"
            className="komz-pill-primary shrink-0 px-4 py-2.5 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('tts.action.earlyAccess')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Studio Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Text Composer */}
        <div className="komz-card flex flex-col justify-between space-y-5 p-5 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tts-input-text"
                className="text-sm font-semibold text-[var(--text-primary)]"
              >
                {t('tts.editor.label')}
              </label>
              <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {text.length} / 4096 {t('tts.editor.chars')}
              </span>
            </div>

            <textarea
              id="tts-input-text"
              rows={6}
              maxLength={4096}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('tts.editor.placeholder')}
              className="komz-input resize-y p-4 text-base leading-relaxed"
            />

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {t('tts.editor.samples')}
              </p>
              <div className="flex flex-wrap gap-2">
                {TTS_BRETON_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => setText(sample.text)}
                    className="komz-pill-secondary px-3 py-1.5 text-xs"
                  >
                    {sample.label} — « {sample.text.slice(0, 30)}
                    {sample.text.length > 30 ? '…' : ''} »
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              disabled
              className="komz-pill-secondary px-5 py-2.5 text-xs"
              aria-disabled="true"
            >
              <Volume2 className="h-4 w-4" />
              <span>{t('tts.action.generateDisabled')}</span>
            </button>
            <Link href="/keys?request=tts" className="komz-pill-primary px-5 py-2.5 text-xs">
              <span>{t('tts.action.earlyAccess')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Voice Controls */}
        <div className="komz-card space-y-5 p-5 lg:col-span-5">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('tts.controls.model')}
            </span>
            <div className="flex items-center justify-between rounded-[12px] border border-[var(--signature)]/40 bg-[var(--signature-subtle)]/40 px-3.5 py-2.5">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {t('tts.controls.modelValue')}
              </span>
              <code className="rounded bg-[var(--bg)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                TTS
              </code>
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

          <div className="space-y-2">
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
                    className={`rounded-[12px] border py-2 font-mono text-xs font-semibold uppercase transition-colors ${
                      selected
                        ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="tts-speed-slider" className="font-medium text-[var(--text-secondary)]">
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
              <span>0.50×</span>
              <span>1.00×</span>
              <span>2.00×</span>
            </div>
          </div>
        </div>
      </div>

      {/* Live API Contract Preview */}
      <section className="komz-card space-y-3 p-5">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Code2 className="h-4 w-4 text-[var(--signature)]" />
            <span>{t('tts.snippet.title')}</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">{t('tts.snippet.subtitle')}</p>
        </div>
        <CodeSnippetTabs snippets={snippets} />
      </section>
    </div>
  );
}
