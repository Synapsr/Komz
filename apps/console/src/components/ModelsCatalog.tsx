'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  AudioLines,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  Globe,
  Languages,
  Mic,
  Scale,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs } from './CodeSnippetTabs';
import { fetchModels } from '@/lib/api';
import { getKomzWebUrl } from '@/lib/config';
import type { TranslationKey } from '@/lib/i18n';
import {
  FALLBACK_MODELS,
  getLocalizedModelDescription,
  getLocalizedModelSpeed,
} from '@/lib/models-fallback';
import { buildTranslateSnippet } from '@/lib/snippets';
import type { Locale, ModelCapability, ModelObject } from '@/lib/types';

function formatParameters(parametersM: number | null): string {
  if (parametersM === null || parametersM === undefined) return '—';
  if (parametersM >= 1000) {
    const billions = parametersM / 1000;
    return Number.isInteger(billions) ? `${billions}B` : `${billions.toFixed(2)}B`;
  }
  return `${parametersM}M`;
}

function formatSize(sizeMb: number | null, locale: Locale): string {
  if (sizeMb === null || sizeMb === undefined) return '—';
  const mbUnit = locale === 'en' ? 'MB' : 'Mo';
  const gbUnit = locale === 'en' ? 'GB' : 'Go';
  if (sizeMb >= 1024) {
    return `${(sizeMb / 1024).toFixed(2)} ${gbUnit}`;
  }
  return `${sizeMb} ${mbUnit}`;
}

interface FamilySectionDef {
  capability: ModelCapability;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const FAMILY_SECTIONS: readonly FamilySectionDef[] = [
  {
    capability: 'asr',
    titleKey: 'models.family.asr.title',
    subtitleKey: 'models.family.asr.subtitle',
    icon: Mic,
  },
  {
    capability: 'tts',
    titleKey: 'models.family.tts.title',
    subtitleKey: 'models.family.tts.subtitle',
    icon: AudioLines,
  },
  {
    capability: 'translation',
    titleKey: 'models.family.translation.title',
    subtitleKey: 'models.family.translation.subtitle',
    icon: Languages,
  },
];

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

  const renderCard = (item: ModelObject) => {
    const meta = item.komz;
    const isTts = meta.capability === 'tts';
    const isTranslation = meta.capability === 'translation';
    const isAvailable = meta.status === 'available';
    const isOpenWeights = meta.status === 'open_weights';
    const isGpuOnly = meta.status === 'gpu_only';
    const benchmarks = meta.benchmarks ?? {};
    const localizedDescription = getLocalizedModelDescription(item.id, locale, meta.description);
    const localizedSpeed = getLocalizedModelSpeed(item.id, locale, meta.speed_note);
    const languagesLabel =
      meta.languages.length > 4 ? t('models.card.languagesMany') : meta.languages.join(', ');

    const isTroerMax = item.id === 'troer-max-v4';
    const isTroerPro = item.id === 'troer-pro-v1';
    const isTroerMini = item.id === 'troer-mini-v2';

    const capabilityLabel = isTranslation
      ? t('models.capability.translation')
      : isTts
        ? t('models.capability.tts')
        : t('models.capability.asr');

    const statusLabel = isAvailable
      ? isTranslation
        ? t('common.liveCpu')
        : t('common.available')
      : isGpuOnly
        ? t('common.gpuSoon')
        : isOpenWeights
          ? t('common.openWeights')
          : t('common.comingSoon');

    const hasAsrBenchmarks =
      benchmarks.selaou_gold_wer_int8 !== undefined ||
      benchmarks.selaou_gold_cer_int8 !== undefined ||
      benchmarks.cv22_wer_int8 !== undefined ||
      benchmarks.public_gold_wer !== undefined;

    const hasTtsBenchmarks =
      benchmarks.composite_score !== undefined ||
      benchmarks.wer !== undefined ||
      benchmarks.secs !== undefined ||
      benchmarks.dnsmos_ovrl !== undefined;

    const hasTranslationBenchmarks =
      benchmarks.brezhbench_chrf_pp !== undefined ||
      benchmarks.breton_chrf_pp !== undefined ||
      benchmarks.br_to_fr_chrf_pp !== undefined ||
      benchmarks.symbolic_grammar_fidelity_pct !== undefined;

    return (
      <article
        key={item.id}
        className="komz-card flex flex-col justify-between space-y-5 p-5 transition-colors hover:border-[var(--border-strong)]"
      >
        <div className="space-y-3.5">
          {/* Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                {isTranslation ? (
                  <Languages className="h-3 w-3 text-[var(--signature)]" />
                ) : isTts ? (
                  <AudioLines className="h-3 w-3 text-[var(--signature)]" />
                ) : (
                  <Mic className="h-3 w-3 text-[var(--signature)]" />
                )}
                {capabilityLabel}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isAvailable || isOpenWeights
                    ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                    : 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                }`}
              >
                {isOpenWeights ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : !isAvailable ? (
                  <Clock className="h-3 w-3" />
                ) : null}
                {statusLabel}
              </span>
              {isTroerMax && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <Trophy className="h-3 w-3" />
                  {t('models.card.badge.rank1Benchmarks')}
                </span>
              )}
              {isTroerPro && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <Scale className="h-3 w-3" />
                  {t('models.card.badge.apache2')}
                </span>
              )}
              {isTroerMini && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                  <Zap className="h-3 w-3" />
                  {t('models.card.badge.mitFast')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {meta.license && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-secondary)]">
                  <Scale className="h-2.5 w-2.5" />
                  {meta.license}
                </span>
              )}
              <code className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono text-xs text-[var(--text-secondary)]">
                {item.id}
              </code>
            </div>
          </div>

          {/* Title & localized description */}
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              {meta.name}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {localizedDescription}
            </p>
          </div>

          {/* Highlighted ASR benchmarks */}
          {hasAsrBenchmarks && (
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

          {/* Highlighted TTS benchmarks */}
          {hasTtsBenchmarks && (
            <div className="flex flex-wrap gap-2">
              {benchmarks.composite_score !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--signature-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('models.card.composite')}: {benchmarks.composite_score}/100
                </span>
              )}
              {benchmarks.wer !== undefined && benchmarks.cer !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.wer')} {benchmarks.wer}% · {t('models.card.cer')}{' '}
                  {benchmarks.cer}%
                </span>
              )}
              {benchmarks.secs !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.secs')}: {benchmarks.secs}
                </span>
              )}
              {benchmarks.dnsmos_ovrl !== undefined && benchmarks.dnsmos_sig !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.dnsmos')}: {benchmarks.dnsmos_ovrl} / {benchmarks.dnsmos_sig}
                </span>
              )}
            </div>
          )}

          {/* Highlighted Translation benchmarks */}
          {hasTranslationBenchmarks && (
            <div className="flex flex-wrap gap-2">
              {benchmarks.brezhbench_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--signature-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
                  <Trophy className="h-3.5 w-3.5" />
                  {benchmarks.brezhbench_rank === 1
                    ? t('models.card.brezhbenchRank1')
                    : t('models.card.brezhbench')}
                  : {benchmarks.brezhbench_chrf_pp} chrF++
                </span>
              )}
              {benchmarks.breton_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.bretonChrf')}: {benchmarks.breton_chrf_pp}
                </span>
              )}
              {benchmarks.peurunvan_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.peurunvanChrf')}: {benchmarks.peurunvan_chrf_pp}
                </span>
              )}
              {benchmarks.br_to_fr_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.brToFr')}: {benchmarks.br_to_fr_chrf_pp}
                </span>
              )}
              {benchmarks.fr_to_br_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.frToBr')}: {benchmarks.fr_to_br_chrf_pp}
                </span>
              )}
              {benchmarks.vannetais_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.vannetais')}: {benchmarks.vannetais_chrf_pp}
                </span>
              )}
              {benchmarks.mutations_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.mutations')}: {benchmarks.mutations_chrf_pp}
                </span>
              )}
              {benchmarks.oral_radio_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.oralRadio')}: {benchmarks.oral_radio_chrf_pp}
                </span>
              )}
              {benchmarks.gallo_chrf_pp !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.gallo')}: {benchmarks.gallo_chrf_pp}
                </span>
              )}
              {benchmarks.symbolic_grammar_fidelity_pct !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]">
                  {t('models.card.grammar')}: {benchmarks.symbolic_grammar_fidelity_pct}%
                </span>
              )}
            </div>
          )}

          {/* Specs Grid — zero truncation */}
          <dl className="grid grid-cols-2 gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
            <div>
              <dt className="text-[var(--text-secondary)]">{t('models.card.parameters')}</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                {formatParameters(meta.parameters_m)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--text-secondary)]">{t('models.card.size')}</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                {formatSize(meta.size_mb, locale)}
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
              <dd className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                {localizedSpeed}
              </dd>
            </div>
          </dl>
        </div>

        {/* Card Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4">
          {isTranslation ? (
            <>
              {isAvailable ? (
                <Link
                  href={`/translate?model=${encodeURIComponent(item.id)}`}
                  className="komz-pill-primary px-4 py-2 text-xs"
                >
                  <span>{t('models.card.tryTranslate')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                meta.huggingface_url && (
                  <a
                    href={meta.huggingface_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="komz-pill-primary px-4 py-2 text-xs"
                  >
                    <span>{t('models.card.huggingface')}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )
              )}
              {isAvailable && meta.huggingface_url ? (
                <a
                  href={meta.huggingface_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="komz-pill-secondary px-3.5 py-2 text-xs"
                >
                  <span>{t('models.card.huggingface')}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <Link
                  href={`/translate?model=${encodeURIComponent(item.id)}`}
                  className="komz-pill-secondary px-3.5 py-2 text-xs"
                >
                  <span>{t('models.card.openTranslate')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </>
          ) : isTts ? (
            <>
              <Link
                href={`/tts?model=${encodeURIComponent(item.id)}`}
                className="komz-pill-primary px-4 py-2 text-xs"
              >
                <span>{t('models.card.previewTts')}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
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
            </>
          ) : (
            <>
              <Link
                href={`/?model=${encodeURIComponent(item.id)}`}
                className="komz-pill-primary px-4 py-2 text-xs"
              >
                <span>{t('models.card.tryStt')}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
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
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-7">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('models.title')}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('models.subtitle')}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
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

      {/* 3 Synapsr Families */}
      {FAMILY_SECTIONS.map((section) => {
        const familyModels = models.filter(
          (m) => m.komz.capability === section.capability && m.komz.status !== 'legacy'
        );
        if (familyModels.length === 0) return null;
        const SectionIcon = section.icon;
        return (
          <section key={section.capability} className="space-y-3.5">
            <div className="space-y-0.5">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                <SectionIcon className="h-4 w-4 text-[var(--signature)]" />
                <span>{t(section.titleKey)}</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{t(section.subtitleKey)}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">{familyModels.map(renderCard)}</div>
            {section.capability === 'translation' && (
              <div className="komz-card space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Code2 className="h-4 w-4 text-[var(--signature)]" />
                    <span>{t('models.docs.translateTitle')}</span>
                  </h3>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {t('models.docs.translateSubtitle')}
                  </span>
                </div>
                <CodeSnippetTabs
                  snippets={{
                    curl: buildTranslateSnippet('curl', {
                      text: "Demat deoc'h holl, setu keloù an deiz e Breizh.",
                      sourceLang: 'br',
                      targetLang: 'fr',
                      model: 'troer-mini-v2',
                    }),
                    python: buildTranslateSnippet('python', {
                      text: "Demat deoc'h holl, setu keloù an deiz e Breizh.",
                      sourceLang: 'br',
                      targetLang: 'fr',
                      model: 'troer-mini-v2',
                    }),
                    javascript: buildTranslateSnippet('javascript', {
                      text: "Demat deoc'h holl, setu keloù an deiz e Breizh.",
                      sourceLang: 'br',
                      targetLang: 'fr',
                      model: 'troer-mini-v2',
                    }),
                  }}
                />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
