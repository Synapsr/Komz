import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { TROER_MAX_V05, TROER_MINI_V02, TROER_PRO_V02 } from '../data/modelsData';
import { LINKS, t, type Locale, type TranslationKey } from '../i18n/translations';
import { getLocalizedPath } from '../lib/router';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  SwapIcon,
  TranslateIcon,
} from './Icons';

export type TranslatorModelId = 'troer-mini-v2' | 'troer-pro-v1' | 'troer-max-v4';

export type TranslatorLangCode = 'fr' | 'br' | 'br-oral' | 'br-gwenedeg' | 'fr-gallo';

export interface TranslatorModelOption {
  id: TranslatorModelId;
  name: string;
  available: boolean;
  huggingfaceUrl: string;
  summaryKey: TranslationKey;
  badgeLiveKey: TranslationKey;
  badgeSoonKey?: TranslationKey;
  tone: 'emerald' | 'neutral' | 'amber';
}

export interface PublicTranslatorProps {
  locale: Locale;
  compact?: boolean;
  onNavigate?: (target: string) => void;
  apiBaseUrl?: string;
}

export const TRANSLATOR_MAX_CHARS = 400;

export const TRANSLATOR_LANGUAGES: ReadonlyArray<{
  code: TranslatorLangCode;
  labelKey: TranslationKey;
}> = [
  { code: 'fr', labelKey: 'translate.lang.fr' },
  { code: 'br', labelKey: 'translate.lang.br' },
  { code: 'br-oral', labelKey: 'translate.lang.brOral' },
  { code: 'br-gwenedeg', labelKey: 'translate.lang.brGwenedeg' },
  { code: 'fr-gallo', labelKey: 'translate.lang.frGallo' },
] as const;

export interface TranslatorExample {
  id: string;
  labelKey: TranslationKey;
  sourceLang: TranslatorLangCode;
  targetLang: TranslatorLangCode;
  text: string;
}

export const TRANSLATOR_EXAMPLES: readonly TranslatorExample[] = [
  {
    id: 'br-fr',
    labelKey: 'translate.example1.label',
    sourceLang: 'br',
    targetLang: 'fr',
    text: 'Deuit e-barzh da evañ ur banne kafe tomm e Bro-Gerne.',
  },
  {
    id: 'fr-br',
    labelKey: 'translate.example2.label',
    sourceLang: 'fr',
    targetLang: 'br',
    text: "Bonjour, il fait beau aujourd'hui à Brest.",
  },
  {
    id: 'fr-gwenedeg',
    labelKey: 'translate.example3.label',
    sourceLang: 'fr',
    targetLang: 'br-gwenedeg',
    text: "Bonjour à vous, comment est le temps à Vannes aujourd'hui ?",
  },
  {
    id: 'fr-gallo',
    labelKey: 'translate.example4.label',
    sourceLang: 'fr',
    targetLang: 'fr-gallo',
    text: 'Bonne journée à tous, il fait beau en Haute-Bretagne.',
  },
] as const;

const DEFAULT_API_BASE_URL = (import.meta.env.VITE_KOMZ_API_URL || LINKS.cloudApi).replace(
  /\/+$/,
  ''
);

const INITIAL_MODEL_AVAILABILITY: Record<TranslatorModelId, boolean> = {
  'troer-mini-v2': true,
  'troer-pro-v1': false,
  'troer-max-v4': false,
};

const MODEL_META: ReadonlyArray<Omit<TranslatorModelOption, 'available'>> = [
  {
    id: 'troer-mini-v2',
    name: TROER_MINI_V02.name,
    huggingfaceUrl: TROER_MINI_V02.huggingface_url,
    summaryKey: 'translate.model.mini.summary',
    badgeLiveKey: 'translate.model.mini.badgeLive',
    tone: 'emerald',
  },
  {
    id: 'troer-pro-v1',
    name: TROER_PRO_V02.name,
    huggingfaceUrl: TROER_PRO_V02.huggingface_url,
    summaryKey: 'translate.model.pro.summary',
    badgeLiveKey: 'translate.model.pro.badgeLive',
    badgeSoonKey: 'translate.model.pro.badgeSoon',
    tone: 'neutral',
  },
  {
    id: 'troer-max-v4',
    name: TROER_MAX_V05.name,
    huggingfaceUrl: TROER_MAX_V05.huggingface_url,
    summaryKey: 'translate.model.max.summary',
    badgeLiveKey: 'translate.model.max.badgeLive',
    badgeSoonKey: 'translate.model.max.badgeSoon',
    tone: 'amber',
  },
] as const;

function isKnownModelId(value: unknown): value is TranslatorModelId {
  return value === 'troer-mini-v2' || value === 'troer-pro-v1' || value === 'troer-max-v4';
}

function formatLatencySeconds(latencyMs: number, locale: Locale): string {
  const seconds = Math.max(0.01, latencyMs / 1000);
  const fixed = seconds.toFixed(2);
  const formatted = locale === 'en' ? fixed : fixed.replace('.', ',');
  return `${formatted} s`;
}

/**
 * Resolves a valid language pair ensuring one side is always French (`fr`),
 * preventing any invalid Breton <-> Gallo combination.
 */
export function resolveLanguagePair(
  changedSide: 'source' | 'target',
  nextLang: TranslatorLangCode,
  currentSource: TranslatorLangCode,
  currentTarget: TranslatorLangCode,
  lastNonFrench: Exclude<TranslatorLangCode, 'fr'>
): {
  sourceLang: TranslatorLangCode;
  targetLang: TranslatorLangCode;
  nextLastNonFrench: Exclude<TranslatorLangCode, 'fr'>;
} {
  if (changedSide === 'source') {
    if (nextLang === 'fr') {
      const target = currentTarget === 'fr' ? lastNonFrench : currentTarget;
      return {
        sourceLang: 'fr',
        targetLang: target,
        nextLastNonFrench: target,
      };
    }
    return {
      sourceLang: nextLang,
      targetLang: 'fr',
      nextLastNonFrench: nextLang,
    };
  }

  if (nextLang === 'fr') {
    const source = currentSource === 'fr' ? lastNonFrench : currentSource;
    return {
      sourceLang: source,
      targetLang: 'fr',
      nextLastNonFrench: source,
    };
  }
  return {
    sourceLang: 'fr',
    targetLang: nextLang,
    nextLastNonFrench: nextLang,
  };
}

interface TranslateApiResponse {
  text?: unknown;
  model?: unknown;
  source_lang?: unknown;
  target_lang?: unknown;
  latency_ms?: unknown;
  usage?: {
    input_chars?: number;
    output_chars?: number;
  };
}

async function extractTranslateErrorMessage(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as {
      error?: { message?: unknown } | string;
      message?: unknown;
      detail?: unknown;
    };
    if (typeof body?.error === 'object' && typeof body.error?.message === 'string') {
      const trimmed = body.error.message.trim();
      if (trimmed) return trimmed;
    }
    if (typeof body?.error === 'string' && body.error.trim()) {
      return body.error.trim();
    }
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message.trim();
    }
    if (typeof body?.detail === 'string' && body.detail.trim()) {
      return body.detail.trim();
    }
  } catch {
    // Non-JSON error body
  }
  return null;
}

export function PublicTranslator({
  locale,
  compact = false,
  onNavigate,
  apiBaseUrl = DEFAULT_API_BASE_URL,
}: PublicTranslatorProps) {
  const [availability, setAvailability] = useState<Record<TranslatorModelId, boolean>>(
    INITIAL_MODEL_AVAILABILITY
  );
  const [selectedModel, setSelectedModel] = useState<TranslatorModelId>('troer-mini-v2');
  const [sourceLang, setSourceLang] = useState<TranslatorLangCode>('fr');
  const [targetLang, setTargetLang] = useState<TranslatorLangCode>('br');
  const [lastNonFrench, setLastNonFrench] = useState<Exclude<TranslatorLangCode, 'fr'>>('br');

  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [resultModel, setResultModel] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const baseId = useId();
  const sourceSelectId = `${baseId}-source-lang`;
  const targetSelectId = `${baseId}-target-lang`;
  const inputTextareaId = `${baseId}-input`;

  const abortRef = useRef<AbortController | null>(null);
  const normalizedApiBase = apiBaseUrl.replace(/\/+$/, '');
  const translateHref = getLocalizedPath(locale, 'translate');

  // Silently fetch live model availability from the API on mount
  useEffect(() => {
    if (typeof fetch !== 'function') return;
    const controller = new AbortController();
    let cancelled = false;

    fetch(`${normalizedApiBase}/v1/public/translate/models`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as
          | { models?: unknown; data?: unknown }
          | Array<Record<string, unknown>>;
        const rawList = Array.isArray(data)
          ? data
          : Array.isArray(data?.models)
            ? data.models
            : Array.isArray(data?.data)
              ? data.data
              : null;
        if (!rawList || cancelled) return;

        setAvailability((prev) => {
          const next = { ...prev };
          for (const entry of rawList) {
            if (entry && typeof entry === 'object') {
              const record = entry as { id?: unknown; available?: unknown; status?: unknown };
              if (isKnownModelId(record.id)) {
                if (typeof record.available === 'boolean') {
                  next[record.id] = record.available;
                } else if (typeof record.status === 'string') {
                  next[record.id] = record.status === 'available' || record.status === 'live';
                }
              }
            }
          }
          return next;
        });
      })
      .catch(() => {
        // Silent fallback: keep troer-mini-v2 live by default
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [normalizedApiBase]);

  // Abort any pending translation on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const models: TranslatorModelOption[] = MODEL_META.map((m) => ({
    ...m,
    available: availability[m.id],
  }));

  const activeModel = models.find((m) => m.id === selectedModel) ?? models[0];
  const isModelLive = activeModel.available;

  const runTranslate = useCallback(
    async (params: {
      text: string;
      source: TranslatorLangCode;
      target: TranslatorLangCode;
      model: TranslatorModelId;
    }) => {
      const trimmed = params.text.trim();
      if (!trimmed) {
        setErrorMessage(t(locale, 'translate.error.empty'));
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMessage(null);
      setCopied(false);

      const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

      try {
        const response = await fetch(`${normalizedApiBase}/v1/public/translate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            text: trimmed,
            source_lang: params.source,
            target_lang: params.target,
            model: params.model,
          }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (!response.ok) {
          if (response.status === 429) {
            setErrorMessage(t(locale, 'translate.error.rateLimit'));
          } else if (response.status >= 400 && response.status < 500) {
            const apiMsg = await extractTranslateErrorMessage(response);
            setErrorMessage(apiMsg ?? t(locale, 'translate.error.server'));
          } else {
            setErrorMessage(t(locale, 'translate.error.server'));
          }
          setIsLoading(false);
          return;
        }

        const data = (await response.json()) as TranslateApiResponse;
        if (controller.signal.aborted) return;

        const translated = typeof data.text === 'string' ? data.text : '';
        const elapsedMs =
          typeof data.latency_ms === 'number' && Number.isFinite(data.latency_ms)
            ? data.latency_ms
            : Math.round(
                (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt
              );

        setOutputText(translated);
        setResultModel(typeof data.model === 'string' ? data.model : params.model);
        setLatencyMs(elapsedMs);
        setIsLoading(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (controller.signal.aborted) return;
        setErrorMessage(t(locale, 'translate.error.network'));
        setIsLoading(false);
      }
    },
    [locale, normalizedApiBase]
  );

  const handleSourceChange = (nextLang: TranslatorLangCode) => {
    const pair = resolveLanguagePair('source', nextLang, sourceLang, targetLang, lastNonFrench);
    setSourceLang(pair.sourceLang);
    setTargetLang(pair.targetLang);
    setLastNonFrench(pair.nextLastNonFrench);
    setErrorMessage(null);
  };

  const handleTargetChange = (nextLang: TranslatorLangCode) => {
    const pair = resolveLanguagePair('target', nextLang, sourceLang, targetLang, lastNonFrench);
    setSourceLang(pair.sourceLang);
    setTargetLang(pair.targetLang);
    setLastNonFrench(pair.nextLastNonFrench);
    setErrorMessage(null);
  };

  const handleSwapLanguages = () => {
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
    if (prevTarget !== 'fr') setLastNonFrench(prevTarget);
    else if (prevSource !== 'fr') setLastNonFrench(prevSource);

    if (outputText.trim()) {
      setInputText(outputText.slice(0, TRANSLATOR_MAX_CHARS));
      setOutputText('');
      setLatencyMs(null);
      setResultModel(null);
    }
    setErrorMessage(null);
  };

  const handleSelectExample = (example: TranslatorExample) => {
    setSourceLang(example.sourceLang);
    setTargetLang(example.targetLang);
    if (example.sourceLang !== 'fr') setLastNonFrench(example.sourceLang);
    else if (example.targetLang !== 'fr') setLastNonFrench(example.targetLang);

    setInputText(example.text);
    setErrorMessage(null);

    const modelToUse: TranslatorModelId = availability[selectedModel]
      ? selectedModel
      : 'troer-mini-v2';
    if (modelToUse !== selectedModel) {
      setSelectedModel(modelToUse);
    }

    void runTranslate({
      text: example.text,
      source: example.sourceLang,
      target: example.targetLang,
      model: modelToUse,
    });
  };

  const handleUseMini = () => {
    setSelectedModel('troer-mini-v2');
    setErrorMessage(null);
    if (inputText.trim()) {
      void runTranslate({
        text: inputText,
        source: sourceLang,
        target: targetLang,
        model: 'troer-mini-v2',
      });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (isModelLive && !isLoading && inputText.trim()) {
        void runTranslate({
          text: inputText,
          source: sourceLang,
          target: targetLang,
          model: selectedModel,
        });
      }
    }
  };

  const handleCopyOutput = async () => {
    if (!outputText) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(outputText);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleFullscreenClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigate ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onNavigate(translateHref);
  };

  const charCount = inputText.length;

  return (
    <div
      data-public-translator=""
      className="rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-md)] sm:p-6"
    >
      {/* Top bar: Compact model selector + optional full-screen link */}
      <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="radiogroup"
          aria-label={t(locale, 'translate.modelSelectorLabel')}
          data-translator-models=""
          className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center"
        >
          {models.map((model) => {
            const selected = model.id === selectedModel;
            const badgeText = model.available
              ? t(locale, model.badgeLiveKey)
              : t(locale, model.badgeSoonKey ?? model.badgeLiveKey);

            const badgeClass = model.available
              ? 'bg-[#e6f6f0] text-[#0b5e46] dark:bg-[#0e332b] dark:text-[#6ee7b7]'
              : model.tone === 'amber'
                ? 'bg-[#fef3e2] text-[#9a4612] dark:bg-[#362413] dark:text-[#fcd399]'
                : 'bg-[var(--surface-variant)] text-[var(--text-secondary)]';

            return (
              <button
                key={model.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-translator-model={model.id}
                data-model-available={model.available ? 'true' : 'false'}
                onClick={() => {
                  setSelectedModel(model.id);
                  setErrorMessage(null);
                }}
                className={`flex cursor-pointer flex-col items-start gap-1 rounded-[16px] px-3.5 py-2.5 text-left transition-all sm:min-w-[168px] ${
                  selected
                    ? 'bg-[var(--bg)] shadow-[var(--shadow-sm)] ring-2 ring-[var(--signature)]'
                    : 'bg-[var(--surface-variant)]/70 ring-1 ring-transparent hover:bg-[var(--surface-variant)]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                    {model.name}
                  </span>
                  {model.available && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#10b981]"
                    />
                  )}
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] leading-[1.25] font-semibold ${badgeClass}`}
                >
                  {badgeText}
                </span>
              </button>
            );
          })}
        </div>

        {compact && (
          <a
            href={translateHref}
            onClick={handleFullscreenClick}
            data-translator-fullscreen=""
            className="group inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-[var(--surface-variant)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)] lg:self-center"
          >
            <span>{t(locale, 'translate.openFullscreen')}</span>
            <ArrowRightIcon className="h-3.5 w-3.5 text-[var(--signature)] transition-transform group-hover:translate-x-0.5" />
          </a>
        )}
      </div>

      {/* Language selector bar: Source <-> Swap <-> Target */}
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
        <div className="min-w-0">
          <label htmlFor={sourceSelectId} className="sr-only">
            {t(locale, 'translate.sourceLabel')}
          </label>
          <select
            id={sourceSelectId}
            aria-label={t(locale, 'translate.sourceLabel')}
            data-translator-source-lang=""
            value={sourceLang}
            onChange={(e) => handleSourceChange(e.target.value as TranslatorLangCode)}
            className="w-full cursor-pointer rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13.5px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--signature)]/60 focus:border-[var(--signature)] focus:outline-none sm:px-4 sm:text-[14px]"
          >
            {TRANSLATOR_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {t(locale, lang.labelKey)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleSwapLanguages}
          data-translator-swap=""
          aria-label={t(locale, 'translate.swapAria')}
          title={t(locale, 'translate.swapAria')}
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--signature)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--surface-variant)] active:scale-[0.96]"
        >
          <SwapIcon className="h-4 w-4 rotate-90" />
        </button>

        <div className="min-w-0">
          <label htmlFor={targetSelectId} className="sr-only">
            {t(locale, 'translate.targetLabel')}
          </label>
          <select
            id={targetSelectId}
            aria-label={t(locale, 'translate.targetLabel')}
            data-translator-target-lang=""
            value={targetLang}
            onChange={(e) => handleTargetChange(e.target.value as TranslatorLangCode)}
            className="w-full cursor-pointer rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-[13.5px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--signature)]/60 focus:border-[var(--signature)] focus:outline-none sm:px-4 sm:text-[14px]"
          >
            {TRANSLATOR_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {t(locale, lang.labelKey)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main 2-column translation workspace */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {/* Source pane */}
        <div className="flex flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--bg)] p-4 focus-within:border-[var(--signature)]">
          <textarea
            id={inputTextareaId}
            data-translator-input=""
            aria-label={t(locale, 'translate.sourceLabel')}
            rows={compact ? 4 : 5}
            maxLength={TRANSLATOR_MAX_CHARS}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value.slice(0, TRANSLATOR_MAX_CHARS));
              if (errorMessage) setErrorMessage(null);
            }}
            onKeyDown={handleKeyDown}
            placeholder={t(locale, 'translate.placeholder')}
            className="w-full resize-none bg-transparent text-[15.5px] leading-[1.58] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/65 focus:outline-none sm:text-[16.5px]"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center gap-2.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
              <span data-translator-char-count="">
                {charCount} / {TRANSLATOR_MAX_CHARS}
              </span>
              {charCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setOutputText('');
                    setLatencyMs(null);
                    setResultModel(null);
                    setErrorMessage(null);
                  }}
                  className="cursor-pointer font-medium text-[var(--text-secondary)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-[var(--text-primary)]"
                >
                  {t(locale, 'translate.clear')}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="hidden text-[11.5px] text-[var(--text-secondary)] sm:inline">
                {t(locale, 'translate.shortcutHint')}
              </span>
              <button
                type="button"
                data-translator-submit=""
                disabled={!isModelLive || isLoading || charCount === 0}
                aria-busy={isLoading}
                onClick={() => {
                  void runTranslate({
                    text: inputText,
                    source: sourceLang,
                    target: targetLang,
                    model: selectedModel,
                  });
                }}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-[13.5px] font-semibold text-[var(--text-on-accent)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <TranslateIcon className="h-4 w-4" />
                <span>
                  {isLoading
                    ? t(locale, 'translate.translating')
                    : t(locale, 'translate.submit')}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Output pane (or model-coming-soon info card when non-live model is selected) */}
        <div
          className="flex min-h-[168px] flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--surface-variant)]/55 p-4"
          aria-live="polite"
        >
          {!isModelLive ? (
            <div data-translator-unavailable={activeModel.id} className="flex h-full flex-col justify-between gap-4">
              <div>
                <p className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  {t(locale, 'translate.unavailable.title', { model: activeModel.name })}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[var(--text-secondary)]">
                  {activeModel.id === 'troer-pro-v1'
                    ? t(locale, 'translate.unavailable.bodyPro')
                    : t(locale, 'translate.unavailable.bodyMax')}
                </p>
                <p className="mt-2 font-mono text-[11.5px] text-[var(--signature)]">
                  {t(locale, activeModel.summaryKey)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-translator-use-mini=""
                  onClick={handleUseMini}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-[13px] font-semibold text-[var(--text-on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
                >
                  <span>{t(locale, 'translate.unavailable.useMiniCta')}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>
                <a
                  href={activeModel.huggingfaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:bg-[var(--surface-pressed)]"
                >
                  <span>{t(locale, 'translate.unavailable.hfCta')}</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5 text-[var(--signature)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="min-h-[84px]">
                {errorMessage ? (
                  <p
                    role="alert"
                    data-translator-error=""
                    className="rounded-[14px] bg-[var(--recording-dot)]/10 px-3.5 py-2.5 text-[13.5px] leading-[1.5] font-medium text-[var(--recording-dot)] ring-1 ring-[var(--recording-dot)]/25"
                  >
                    {errorMessage}
                  </p>
                ) : outputText ? (
                  <p
                    data-translator-output=""
                    className={`text-[15.5px] leading-[1.6] font-medium whitespace-pre-wrap text-[var(--text-primary)] transition-opacity duration-200 sm:text-[16.5px] ${
                      isLoading ? 'opacity-50' : 'opacity-100'
                    }`}
                  >
                    {outputText}
                  </p>
                ) : (
                  <p
                    data-translator-placeholder=""
                    className="text-[15px] leading-[1.58] text-[var(--text-secondary)]/75"
                  >
                    {isLoading
                      ? t(locale, 'translate.translating')
                      : t(locale, 'translate.outputPlaceholder')}
                  </p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--text-secondary)] tabular-nums">
                  <span className="font-semibold text-[var(--signature)]">
                    {MODEL_META.find((m) => m.id === resultModel)?.name ??
                      resultModel ??
                      activeModel.name}
                  </span>
                  {latencyMs !== null && (
                    <span
                      data-translator-latency=""
                      className="rounded-full bg-[var(--bg)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--text-secondary)] ring-1 ring-[var(--border)]"
                    >
                      {formatLatencySeconds(latencyMs, locale)}
                    </span>
                  )}
                </div>

                {outputText && (
                  <button
                    type="button"
                    data-translator-copy=""
                    onClick={() => void handleCopyOutput()}
                    className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-[12.5px] font-semibold transition-colors ${
                      copied
                        ? 'bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)] ring-1 ring-[var(--signature)]/40'
                        : 'bg-[var(--bg)] text-[var(--text-primary)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-pressed)]'
                    }`}
                  >
                    {copied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5 text-[var(--signature)]" />
                        <span>{t(locale, 'translate.copied')}</span>
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                        <span>{t(locale, 'translate.copy')}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Quick-try example chips */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11.5px] font-semibold text-[var(--text-secondary)]">
          {t(locale, 'translate.examplesLabel')} :
        </span>
        {TRANSLATOR_EXAMPLES.map((example) => (
          <button
            key={example.id}
            type="button"
            data-translator-example={example.id}
            onClick={() => handleSelectExample(example)}
            className="cursor-pointer rounded-full bg-[var(--surface-variant)] px-3 py-1 text-[12px] font-medium text-[var(--text-primary)] ring-1 ring-[var(--border)] transition-colors hover:border-[var(--signature)]/50 hover:bg-[var(--surface-pressed)]"
          >
            {t(locale, example.labelKey)}
          </button>
        ))}
      </div>
    </div>
  );
}
