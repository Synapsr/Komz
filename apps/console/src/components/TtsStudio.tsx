'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Code2, Volume2 } from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs } from './CodeSnippetTabs';
import { TTS_BRETON_SAMPLES } from '@/lib/i18n';
import { buildTtsSnippet } from '@/lib/snippets';
import type { TtsFormatOption } from '@/lib/types';

const TTS_FORMATS: readonly TtsFormatOption[] = ['mp3', 'wav', 'opus'];

export function TtsStudio() {
  const { t } = useConsole();
  const [text, setText] = useState<string>(
    TTS_BRETON_SAMPLES[0]?.text ?? "Demat deoc'h, penaos emañ ar bed ?"
  );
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
    <div className="space-y-5">
      {/* Compact Header — single Coming Soon badge, zero redundant banner */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('tts.title')}
          </h1>
          <span className="rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
            {t('common.comingSoon')}
          </span>
        </div>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('tts.subtitle')}</p>
      </div>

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
            <div className="flex items-center justify-between rounded-[11px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2">
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {t('tts.controls.modelValue')}
              </span>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                TTS
              </span>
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
