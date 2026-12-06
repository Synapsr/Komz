'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  AudioLines,
  Clock,
  Cpu,
  ExternalLink,
  Globe,
  Mic,
  Sparkles,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { fetchModels } from '@/lib/api';
import { getKomzWebUrl } from '@/lib/config';
import {
  FALLBACK_MODELS,
  getLocalizedModelDescription,
  getLocalizedModelSpeed,
} from '@/lib/models-fallback';
import type { ModelObject } from '@/lib/types';

export function ModelsCatalog() {
  const { t, locale } = useConsole();
  const [models, setModels] = useState<readonly ModelObject[]>(FALLBACK_MODELS);
  const [source, setSource] = useState<'live' | 'fallback'>('fallback');

  useEffect(() => {
    let active = true;
    void fetchModels()
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          setModels(res.data);
          setSource('live');
        }
      })
      .catch(() => {
        if (active) {
          setSource('fallback');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const benchmarksUrl = `${getKomzWebUrl()}/${locale}/models/`;

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('models.title')}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('models.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium ${
              source === 'live'
                ? 'border-[var(--success)]/30 bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                source === 'live' ? 'bg-[var(--success)]' : 'bg-[var(--text-secondary)]/50'
              }`}
            />
            {source === 'live' ? t('models.source.live') : t('models.source.fallback')}
          </span>
          <a
            href={benchmarksUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="komz-pill-secondary px-3.5 py-1.5 text-xs"
          >
            <span>{t('models.benchmarksLink')}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Model Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {models.map((item) => {
          const meta = item.komz;
          const isTts = meta.capability === 'tts';
          const isAvailable = meta.status === 'available';
          const benchmarks = meta.benchmarks ?? {};
          const localizedDescription = getLocalizedModelDescription(
            item.id,
            locale,
            meta.description
          );
          const localizedSpeed = getLocalizedModelSpeed(item.id, locale, meta.speed_note);
          const languagesLabel =
            meta.languages.length > 4 ? t('models.card.languagesMany') : meta.languages.join(', ');

          return (
            <article
              key={item.id}
              className="komz-card flex flex-col justify-between space-y-5 p-5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="space-y-3.5">
                {/* Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      {isTts ? (
                        <AudioLines className="h-3 w-3 text-[var(--signature)]" />
                      ) : (
                        <Mic className="h-3 w-3 text-[var(--signature)]" />
                      )}
                      {isTts ? t('models.capability.tts') : t('models.capability.asr')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isAvailable
                          ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                          : 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                      }`}
                    >
                      {!isAvailable && <Clock className="h-3 w-3" />}
                      {isAvailable ? t('common.available') : t('common.comingSoon')}
                    </span>
                  </div>
                  <code className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)]">
                    {item.id}
                  </code>
                </div>

                {/* Title & localized description */}
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                    {meta.name}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {localizedDescription}
                  </p>
                </div>

                {/* Highlighted WER/CER benchmarks */}
                {(benchmarks.selaou_gold_wer_int8 !== undefined ||
                  benchmarks.selaou_gold_cer_int8 !== undefined ||
                  benchmarks.cv22_wer_int8 !== undefined ||
                  benchmarks.public_gold_wer !== undefined) && (
                  <div className="flex flex-wrap gap-2">
                    {benchmarks.selaou_gold_wer_int8 !== undefined && (
                      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--signature-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {t('models.card.selaouWer')}: {benchmarks.selaou_gold_wer_int8}%
                      </span>
                    )}
                    {benchmarks.selaou_gold_cer_int8 !== undefined && (
                      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                        {t('models.card.selaouCer')}: {benchmarks.selaou_gold_cer_int8}%
                      </span>
                    )}
                    {benchmarks.cv22_wer_int8 !== undefined && (
                      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                        {t('models.card.cv22Wer')}: {benchmarks.cv22_wer_int8}%
                      </span>
                    )}
                    {benchmarks.public_gold_wer !== undefined && (
                      <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--signature-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {t('models.card.publicGoldWer')}: {benchmarks.public_gold_wer}%
                      </span>
                    )}
                  </div>
                )}

                {/* Specs Grid — zero truncation */}
                <dl className="grid grid-cols-2 gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                  <div>
                    <dt className="text-[var(--text-secondary)]">{t('models.card.parameters')}</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                      {meta.parameters_m ? `${meta.parameters_m}M` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">{t('models.card.size')}</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                      {meta.size_mb ? `${meta.size_mb} MB` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-[var(--text-secondary)]">
                      <Globe className="h-3 w-3" />
                      {t('models.card.languages')}
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                      {languagesLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-[var(--text-secondary)]">
                      <Cpu className="h-3 w-3" />
                      {t('models.card.speed')}
                    </dt>
                    <dd className="mt-0.5 whitespace-nowrap font-mono font-semibold text-[var(--text-primary)]">
                      {localizedSpeed}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Card Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
                {isTts ? (
                  <Link href="/tts" className="komz-pill-primary px-4 py-2 text-xs">
                    <span>{t('models.card.previewTts')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link
                    href={`/?model=${encodeURIComponent(item.id)}`}
                    className="komz-pill-primary px-4 py-2 text-xs"
                  >
                    <span>{t('models.card.tryStt')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}

                {meta.huggingface_url && (
                  <a
                    href={meta.huggingface_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="komz-pill-secondary px-3.5 py-2 text-xs"
                  >
                    <span>{t('models.card.huggingface')}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
