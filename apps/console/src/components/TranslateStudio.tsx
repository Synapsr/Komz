'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  KeyRound,
  Languages,
  Loader2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs, CopyButton } from './CodeSnippetTabs';
import { KomzApiError, translateText } from '@/lib/api';
import { TROER_TRANSLATION_SAMPLES, type TranslationKey } from '@/lib/i18n';
import type { TranslationModelId } from '@/lib/models-fallback';
import { buildTranslateSnippet } from '@/lib/snippets';
import type { TranslateResultData, TranslationLanguageCode } from '@/lib/types';

interface TroerModelCardDef {
  id: TranslationModelId;
  name: string;
  available: boolean;
  license: string;
  huggingfaceUrl: string;
  badgeKey: TranslationKey;
  metricKey: TranslationKey;
  descKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const TROER_MODELS: readonly TroerModelCardDef[] = [
  {
    id: 'troer-mini-v2',
    name: 'Troer Mini v2',
    available: true,
    license: 'MIT',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-mini-v2',
    badgeKey: 'translate.model.mini.badge',
    metricKey: 'translate.model.mini.metric',
    descKey: 'translate.model.mini.desc',
    icon: Zap,
  },
  {
    id: 'troer-pro-v1',
    name: 'Troer Pro v1',
    available: false,
    license: 'Apache-2.0',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-pro-v1',
    badgeKey: 'translate.model.pro.badge',
    metricKey: 'translate.model.pro.metric',
    descKey: 'translate.model.pro.desc',
    icon: Cpu,
  },
  {
    id: 'troer-max-v4',
    name: 'Troer Max v4',
    available: false,
    license: 'Gemma',
    huggingfaceUrl: 'https://huggingface.co/Synapsr/troer-max-v4',
    badgeKey: 'translate.model.max.badge',
    metricKey: 'translate.model.max.metric',
    descKey: 'translate.model.max.desc',
    icon: Trophy,
  },
];

const LANGUAGE_OPTIONS: readonly {
  code: TranslationLanguageCode;
  labelKey: TranslationKey;
}[] = [
  { code: 'fr', labelKey: 'translate.lang.fr' },
  { code: 'br', labelKey: 'translate.lang.br' },
  { code: 'br-oral', labelKey: 'translate.lang.br-oral' },
  { code: 'br-gwenedeg', labelKey: 'translate.lang.br-gwenedeg' },
  { code: 'galo', labelKey: 'translate.lang.galo' },
];

const MAX_TRANSLATE_CHARS = 2000;

function normalizeRequestedTroerModel(value: string | null): TranslationModelId | null {
  if (value === 'troer-mini-v2' || value === 'troer-mini') return 'troer-mini-v2';
  if (value === 'troer-pro-v1' || value === 'troer-pro') return 'troer-pro-v1';
  if (value === 'troer-max-v4' || value === 'troer-max') return 'troer-max-v4';
  return null;
}

export function TranslateStudio() {
  const {
    t,
    apiKey,
    sessionToken,
    activeUserKeys,
    selectedKeyId,
    setSelectedKeyId,
    selfServeEnabled,
    createPersonalKey,
    refreshAccount,
  } = useConsole();
  const searchParams = useSearchParams();
  const requestedModel = searchParams.get('model');

  const [model, setModel] = useState<TranslationModelId>(
    normalizeRequestedTroerModel(requestedModel) ?? 'troer-mini-v2'
  );
  const [sourceLang, setSourceLang] = useState<TranslationLanguageCode>('br');
  const [targetLang, setTargetLang] = useState<TranslationLanguageCode>('fr');
  const [sourceText, setSourceText] = useState<string>(
    TROER_TRANSLATION_SAMPLES[0]?.text ?? "Demat deoc'h holl, setu keloù an deiz e Breizh."
  );
  const [glossary, setGlossary] = useState<string>('');
  const [showManualKey, setShowManualKey] = useState<boolean>(false);
  const [manualApiKey, setManualApiKey] = useState<string>(apiKey);

  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateResultData | null>(null);
  const [creatingKey, setCreatingKey] = useState<boolean>(false);
  const [createdKeySecret, setCreatedKeySecret] = useState<string | null>(null);

  useEffect(() => {
    const normalized = normalizeRequestedTroerModel(requestedModel);
    if (normalized) {
      setModel(normalized);
    }
  }, [requestedModel]);

  useEffect(() => {
    if (apiKey && !manualApiKey) {
      setManualApiKey(apiKey);
    }
  }, [apiKey, manualApiKey]);

  const activeModelDef = TROER_MODELS.find((item) => item.id === model) ?? TROER_MODELS[0]!;
  const hasManualKey = manualApiKey.trim().length > 0;
  const hasAccountKey = Boolean(sessionToken && activeUserKeys.length > 0);
  const hasAuth = hasManualKey || hasAccountKey;

  const snippets = useMemo(
    () => ({
      curl: buildTranslateSnippet('curl', {
        text: sourceText,
        sourceLang,
        targetLang,
        model,
        glossary,
      }),
      python: buildTranslateSnippet('python', {
        text: sourceText,
        sourceLang,
        targetLang,
        model,
        glossary,
      }),
      javascript: buildTranslateSnippet('javascript', {
        text: sourceText,
        sourceLang,
        targetLang,
        model,
        glossary,
      }),
    }),
    [sourceText, sourceLang, targetLang, model, glossary]
  );

  const handleSwapLanguages = () => {
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
    if (result?.text) {
      setSourceText(result.text);
      setResult(null);
    }
    setErrorMessage(null);
  };

  const handleSourceLangChange = (next: TranslationLanguageCode) => {
    if (next === targetLang) {
      setTargetLang(sourceLang);
    }
    setSourceLang(next);
    setErrorMessage(null);
  };

  const handleTargetLangChange = (next: TranslationLanguageCode) => {
    if (next === sourceLang) {
      setSourceLang(targetLang);
    }
    setTargetLang(next);
    setErrorMessage(null);
  };

  const handleQuickCreateKey = async () => {
    setCreatingKey(true);
    setErrorMessage(null);
    try {
      const res = await createPersonalKey('Troer Studio');
      setCreatedKeySecret(res.api_key);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : t('translate.error.generic'));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleTranslate = async () => {
    setErrorMessage(null);
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setErrorMessage(t('translate.error.empty'));
      return;
    }
    if (sourceLang === targetLang) {
      setErrorMessage(t('translate.error.sameLang'));
      return;
    }
    if (!activeModelDef.available) {
      setErrorMessage(t('translate.gpuNoticeBody'));
      return;
    }

    setIsTranslating(true);
    try {
      const data = await translateText({
        apiKey: manualApiKey.trim() || undefined,
        sessionToken: manualApiKey.trim() ? undefined : sessionToken,
        keyId: manualApiKey.trim() ? undefined : selectedKeyId,
        text: trimmed,
        sourceLang,
        targetLang,
        model,
        glossary: glossary.trim() || undefined,
      });
      setResult(data);
      if (sessionToken) {
        void refreshAccount();
      }
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : t('translate.error.generic'));
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              {t('translate.title')}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-success-subtle)]">
              <CheckCircle2 className="h-3 w-3" />
              {t('common.liveCpu')}
            </span>
          </div>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
            {t('translate.subtitle')}
          </p>
        </div>

        {/* Active key selector / manual override toggle */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {activeUserKeys.length > 0 && !hasManualKey && (
            <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs">
              <KeyRound className="h-3.5 w-3.5 text-[var(--success)]" />
              <span className="sr-only">{t('stt.header.keySelectLabel')}</span>
              <select
                value={selectedKeyId ?? activeUserKeys[0]?.id ?? ''}
                onChange={(e) => setSelectedKeyId(e.target.value)}
                aria-label={t('stt.header.keySelectLabel')}
                className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
              >
                {activeUserKeys.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} ({k.key_prefix}…)
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => setShowManualKey((prev) => !prev)}
            className="komz-pill-secondary px-3 py-1.5 text-xs"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>{t('translate.manualKeyToggle')}</span>
          </button>
        </div>
      </div>

      {/* Optional manual API key override */}
      {showManualKey && (
        <div className="komz-card flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center">
          <input
            type="password"
            value={manualApiKey}
            onChange={(e) => setManualApiKey(e.target.value)}
            placeholder={t('translate.manualKeyPlaceholder')}
            aria-label={t('translate.manualKeyToggle')}
            className="komz-input flex-1 px-3 py-2 font-mono text-xs"
          />
          {manualApiKey && (
            <button
              type="button"
              onClick={() => setManualApiKey('')}
              className="komz-pill-secondary px-3 py-1.5 text-xs"
            >
              {t('common.clear')}
            </button>
          )}
        </div>
      )}

      {/* Signed-in user with no key yet: 1-click free key creation */}
      {sessionToken && !hasAuth && (
        <div className="komz-card flex flex-wrap items-center justify-between gap-3 border-[var(--signature)]/40 bg-[var(--signature-tint)] p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {t('stt.accountNoKey.title')}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{t('stt.accountNoKey.body')}</p>
          </div>
          {selfServeEnabled ? (
            <button
              type="button"
              onClick={handleQuickCreateKey}
              disabled={creatingKey}
              className="komz-pill-primary px-4 py-2 text-xs"
            >
              {creatingKey ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('stt.accountNoKey.creating')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('stt.accountNoKey.createCta')}</span>
                </>
              )}
            </button>
          ) : (
            <Link href="/keys" className="komz-pill-primary px-4 py-2 text-xs">
              {t('stt.noKey.cta')}
            </Link>
          )}
        </div>
      )}

      {createdKeySecret && (
        <div className="komz-card flex flex-wrap items-center justify-between gap-2 border-[var(--success)]/40 bg-[var(--success-subtle)] p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--text-on-success-subtle)]">
              {t('stt.accountNoKey.createdBanner')}
            </span>
            <code className="rounded bg-[var(--bg)] px-2 py-0.5 font-mono text-[var(--text-primary)]">
              {createdKeySecret}
            </code>
          </div>
          <CopyButton text={createdKeySecret} size="xs" />
        </div>
      )}

      {/* Model Selector (3 Troer models) */}
      <section className="space-y-2" aria-label={t('translate.modelSection')}>
        <p className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
          {t('translate.modelSection')}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {TROER_MODELS.map((item) => {
            const Icon = item.icon;
            const selected = model === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setModel(item.id);
                  setErrorMessage(null);
                }}
                aria-pressed={selected}
                className={`flex flex-col justify-between gap-2.5 rounded-[16px] border p-4 text-left transition-colors ${
                  selected
                    ? 'border-[var(--signature)] bg-[var(--signature-tint)] shadow-[0_0_0_1px_var(--signature)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                      <Icon className="h-4 w-4 text-[var(--signature)]" />
                      {item.name}
                    </span>
                    <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
                      {item.license}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        item.available
                          ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.available ? (
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      ) : (
                        <Clock className="h-2.5 w-2.5" />
                      )}
                      {t(item.badgeKey)}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] font-semibold text-[var(--signature)]">
                    {t(item.metricKey)}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t(item.descKey)}
                  </p>
                </div>
                <code className="font-mono text-[11px] text-[var(--text-secondary)]">
                  {item.id}
                </code>
              </button>
            );
          })}
        </div>
      </section>

      {/* Transparent GPU-only notice when Pro or Max is selected */}
      {!activeModelDef.available && (
        <div className="komz-card flex flex-wrap items-center justify-between gap-3 border-[var(--border-strong)] bg-[var(--surface)] p-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {activeModelDef.name} — {t('translate.gpuNoticeTitle')}
            </p>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
              {t('translate.gpuNoticeBody')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModel('troer-mini-v2')}
              className="komz-pill-primary px-3.5 py-2 text-xs"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{t('translate.switchToMini')}</span>
            </button>
            <a
              href={activeModelDef.huggingfaceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="komz-pill-secondary px-3.5 py-2 text-xs"
            >
              <span>{t('models.card.huggingface')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Main Translation Workspace */}
      <div className="komz-card space-y-4 p-4 sm:p-5">
        {/* Language Bar with Swap */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-1">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('translate.sourceLabel')}
            </span>
            <select
              aria-label={t('translate.sourceLabel')}
              value={sourceLang}
              onChange={(e) => handleSourceLangChange(e.target.value as TranslationLanguageCode)}
              className="komz-input px-3 py-2 text-sm font-medium"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleSwapLanguages}
            aria-label={t('translate.swap')}
            title={t('translate.swap')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] transition-colors hover:border-[var(--signature)] hover:bg-[var(--signature-tint)] hover:text-[var(--signature)] sm:self-end"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <label className="flex-1 space-y-1">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('translate.targetLabel')}
            </span>
            <select
              aria-label={t('translate.targetLabel')}
              value={targetLang}
              onChange={(e) => handleTargetLangChange(e.target.value as TranslationLanguageCode)}
              className="komz-input px-3 py-2 text-sm font-medium"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {t(opt.labelKey)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Side-by-side Input & Output */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Source Input */}
          <div className="flex flex-col space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="troer-source-text"
                className="text-xs font-semibold text-[var(--text-primary)]"
              >
                {t('translate.inputLabel')}
              </label>
              <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {sourceText.length} / {MAX_TRANSLATE_CHARS}
              </span>
            </div>
            <textarea
              id="troer-source-text"
              rows={6}
              maxLength={MAX_TRANSLATE_CHARS}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={t('translate.inputPlaceholder')}
              className="komz-input min-h-[156px] flex-1 resize-y p-3.5 text-sm leading-relaxed sm:text-base"
            />
          </div>

          {/* Target Output */}
          <div className="flex flex-col space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {t('translate.outputLabel')}
              </span>
              <div className="flex items-center gap-2">
                {result && (
                  <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                    {result.latency_ms} ms · {result.usage.output_chars}{' '}
                    {t('tts.editor.chars')}
                  </span>
                )}
                {result?.text && <CopyButton text={result.text} size="xs" />}
              </div>
            </div>
            <div
              aria-live="polite"
              className="flex min-h-[156px] flex-1 flex-col justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3.5"
            >
              {isTranslating ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--signature)]" />
                  <span>{t('translate.action.translating')}</span>
                </div>
              ) : result?.text ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)] sm:text-base">
                  {result.text}
                </p>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">{t('translate.outputEmpty')}</p>
              )}

              {result && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  <span className="rounded bg-[var(--surface-subtle)] px-2 py-0.5 text-[var(--text-primary)]">
                    {result.model}
                  </span>
                  <span>
                    {result.source_lang} → {result.target_lang}
                  </span>
                  <span>
                    {t('translate.meta.latency')}: {result.latency_ms} ms
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clickable Examples + Optional Glossary */}
        <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              {t('translate.samplesLabel')} :
            </span>
            {TROER_TRANSLATION_SAMPLES.map((sample) => {
              const isSelected =
                sourceText === sample.text &&
                sourceLang === sample.sourceLang &&
                targetLang === sample.targetLang;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setSourceLang(sample.sourceLang);
                    setTargetLang(sample.targetLang);
                    setSourceText(sample.text);
                    setGlossary(sample.glossary ?? '');
                    setResult(null);
                    setErrorMessage(null);
                  }}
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSourceText('');
                setGlossary('');
                setResult(null);
                setErrorMessage(null);
              }}
              className="komz-pill-secondary px-3.5 py-2 text-xs"
            >
              {t('common.clear')}
            </button>
            <button
              type="button"
              onClick={handleTranslate}
              disabled={isTranslating || !activeModelDef.available || !sourceText.trim()}
              className="komz-pill-primary px-5 py-2 text-xs"
            >
              {isTranslating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('translate.action.translating')}</span>
                </>
              ) : !activeModelDef.available ? (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  <span>{t('translate.action.gpuUnavailable')}</span>
                </>
              ) : (
                <>
                  <Languages className="h-3.5 w-3.5" />
                  <span>{t('translate.action.translate')}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Optional inline glossary */}
        <label className="block space-y-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            {t('translate.glossaryLabel')}{' '}
            <span className="opacity-70">({t('common.optional')})</span>
          </span>
          <input
            type="text"
            value={glossary}
            maxLength={400}
            onChange={(e) => setGlossary(e.target.value)}
            placeholder={t('translate.glossaryPlaceholder')}
            className="komz-input px-3 py-2 font-mono text-xs"
          />
        </label>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Dynamic Ready-to-copy Code Snippets */}
      <section className="komz-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Code2 className="h-4 w-4 text-[var(--signature)]" />
            <span>{t('translate.snippet.title')}</span>
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            {t('translate.snippet.subtitle')}
          </span>
        </div>
        <CodeSnippetTabs snippets={snippets} />
      </section>
    </div>
  );
}
