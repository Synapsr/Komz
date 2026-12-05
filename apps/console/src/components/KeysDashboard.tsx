'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Gauge,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  Shield,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs } from './CodeSnippetTabs';
import { fetchUsage, KomzApiError, submitAccessRequest } from '@/lib/api';
import { ALL_REQUESTABLE_MODEL_IDS } from '@/lib/models-fallback';
import {
  buildAccessRequestMailto,
  buildSttSnippet,
  formatMinutesFromSeconds,
} from '@/lib/snippets';
import type {
  AccessRequestCreateInput,
  AccessRequestCreateResponse,
  UsageResponse,
  UsageType,
} from '@/lib/types';

export function KeysDashboard() {
  const { t, apiKey, setApiKey, clearApiKey, hydrated } = useConsole();
  const searchParams = useSearchParams();
  const isTtsRequest = searchParams.get('request') === 'tts';

  // My API key state
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);

  // Access request form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [usageType, setUsageType] = useState<UsageType>('open_source');
  const [selectedModels, setSelectedModels] = useState<string[]>(() =>
    isTtsRequest ? ['komz-tts-v1', 'komz-max-v4'] : ['komz-max-v4', 'komz-mini-v4']
  );
  const [expectedMinutes, setExpectedMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestResult, setRequestResult] = useState<AccessRequestCreateResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [apiUnreachable, setApiUnreachable] = useState(false);

  const requestSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isTtsRequest) {
      setSelectedModels((prev) =>
        prev.includes('komz-tts-v1') ? prev : ['komz-tts-v1', ...prev]
      );
      requestSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  }, [isTtsRequest]);

  const loadUsage = useCallback(async (keyToTest: string) => {
    const trimmed = keyToTest.trim();
    if (!trimmed) {
      setUsage(null);
      setUsageError(null);
      return;
    }
    setUsageLoading(true);
    setUsageError(null);
    try {
      const data = await fetchUsage(trimmed);
      setUsage(data);
    } catch (err) {
      setUsage(null);
      setUsageError(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setUsageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setKeyInput(apiKey);
    if (apiKey) {
      void loadUsage(apiKey);
    }
  }, [hydrated, apiKey, loadUsage]);

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyInput.trim();
    setApiKey(trimmed);
    if (trimmed) {
      await loadUsage(trimmed);
    } else {
      setUsage(null);
      setUsageError(null);
    }
  };

  const handleDisconnect = () => {
    clearApiKey();
    setKeyInput('');
    setUsage(null);
    setUsageError(null);
  };

  const toggleModelSelection = (modelId: string) => {
    setSelectedModels((prev) =>
      prev.includes(modelId) ? prev.filter((id) => id !== modelId) : [...prev, modelId]
    );
  };

  const buildPayload = (): AccessRequestCreateInput => ({
    name: name.trim(),
    email: email.trim(),
    organization: organization.trim() || null,
    project_url: projectUrl.trim() || null,
    usage_type: usageType,
    models: selectedModels,
    expected_monthly_minutes: expectedMinutes.trim() ? Number(expectedMinutes.trim()) : null,
    notes: notes.trim() || null,
  });

  const handleSubmitAccessRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError(null);
    setApiUnreachable(false);
    setRequestResult(null);

    if (name.trim().length < 2 || !email.includes('@') || selectedModels.length === 0) {
      setRequestError(t('keys.request.errorValidation'));
      return;
    }

    setSubmittingRequest(true);
    try {
      const res = await submitAccessRequest(buildPayload());
      setRequestResult(res);
    } catch (err) {
      if (err instanceof KomzApiError && (err.isNetworkError || err.status >= 500 || err.status === 0)) {
        setApiUnreachable(true);
        setRequestError(err.message);
      } else if (err instanceof KomzApiError) {
        setRequestError(err.message);
      } else {
        setApiUnreachable(true);
        setRequestError(String(err));
      }
    } finally {
      setSubmittingRequest(false);
    }
  };

  const snippets = useMemo(
    () => ({
      curl: buildSttSnippet('curl', {
        model: 'komz-max-v4',
        language: 'br',
        responseFormat: 'json',
      }),
      python: buildSttSnippet('python', {
        model: 'komz-max-v4',
        language: 'br',
        responseFormat: 'json',
      }),
      javascript: buildSttSnippet('javascript', {
        model: 'komz-max-v4',
        language: 'br',
        responseFormat: 'json',
      }),
    }),
    []
  );

  const tierLabel = (tier: string) => {
    if (tier === 'commercial') return t('common.tier.commercial');
    if (tier === 'community_free') return t('common.tier.community_free');
    return tier;
  };

  const monthlyLimit = usage?.limits.monthly_audio_seconds_limit ?? null;
  const monthlyUsed = usage?.current_month.audio_seconds_used ?? 0;
  const monthlyPercent =
    monthlyLimit && monthlyLimit > 0 ? Math.min(100, Math.round((monthlyUsed / monthlyLimit) * 100)) : 0;

  const hourlyLimit = usage?.limits.rate_limit_per_hour ?? 0;
  const hourlyUsed = usage?.current_hour.requests_used ?? 0;
  const hourlyPercent =
    hourlyLimit > 0 ? Math.min(100, Math.round((hourlyUsed / hourlyLimit) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          {t('keys.title')}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('keys.subtitle')}</p>
      </div>

      {/* Section 1: My API Key + Live Quotas */}
      <section className="komz-card space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t('keys.myKey.title')}
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <Shield className="h-3.5 w-3.5 text-[var(--signature)]" />
              <span>{t('keys.myKey.privacyNote')}</span>
            </p>
          </div>
          {apiKey && (
            <button
              type="button"
              onClick={handleDisconnect}
              className="komz-pill-secondary px-3 py-1.5 text-xs text-[var(--danger)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('keys.myKey.disconnect')}</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSaveAndTest} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder={t('keys.myKey.placeholder')}
              autoComplete="off"
              spellCheck={false}
              aria-label={t('keys.myKey.title')}
              className="komz-input py-2.5 pr-10 pl-3.5 font-mono text-sm"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? t('keys.myKey.hide') : t('keys.myKey.show')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={usageLoading || !keyInput.trim()}
              className="komz-pill-primary px-5 py-2.5 text-xs"
            >
              {usageLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>{t('keys.myKey.saveAndTest')}</span>
            </button>

            {apiKey && (
              <button
                type="button"
                onClick={() => void loadUsage(apiKey)}
                disabled={usageLoading}
                className="komz-pill-secondary px-3.5 py-2.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${usageLoading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t('keys.myKey.refresh')}</span>
              </button>
            )}
          </div>
        </form>

        {usageError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{usageError}</span>
          </div>
        )}

        {/* Usage Dashboard */}
        {usage && (
          <div className="space-y-5 border-t border-[var(--border)] pt-5">
            {/* Top KPI row */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <p className="text-xs text-[var(--text-secondary)]">{t('keys.usage.plan')}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signature-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-on-signature-subtle)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--signature)]" />
                    {tierLabel(usage.api_key.tier)}
                  </span>
                </div>
                <p className="mt-1.5 truncate text-xs text-[var(--text-secondary)]">
                  {usage.api_key.name}
                </p>
              </div>

              <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <p className="text-xs text-[var(--text-secondary)]">{t('keys.usage.prefix')}</p>
                <p className="mt-1.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
                  {usage.api_key.key_prefix}…
                </p>
                <p className="mt-1 text-xs text-[var(--success)]">{t('keys.myKey.verified')}</p>
              </div>

              <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <p className="text-xs text-[var(--text-secondary)]">{t('keys.usage.maxFile')}</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  {usage.limits.max_file_size_mb} MB
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                  {usage.current_month.billing_month}
                </p>
              </div>
            </div>

            {/* Quota Gauges */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Gauge className="h-4 w-4 text-[var(--signature)]" />
                    {t('keys.usage.monthlyTitle')}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                    {formatMinutesFromSeconds(monthlyUsed)} {t('common.minutes')} /{' '}
                    {monthlyLimit === null
                      ? t('common.unlimited')
                      : `${formatMinutesFromSeconds(monthlyLimit)} ${t('common.minutes')}`}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-variant)]">
                  <div
                    className="h-full rounded-full bg-[var(--signature)] transition-all"
                    style={{ width: `${monthlyLimit === null ? 8 : monthlyPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>
                    {formatMinutesFromSeconds(monthlyUsed)} {t('common.minutes')}{' '}
                    {t('keys.usage.used')}
                  </span>
                  <span>
                    {usage.current_month.audio_seconds_remaining === null
                      ? t('common.unlimited')
                      : `${formatMinutesFromSeconds(usage.current_month.audio_seconds_remaining)} ${t('common.minutes')} ${t('keys.usage.remaining')}`}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('keys.usage.hourlyTitle')}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                    {hourlyUsed} / {hourlyLimit}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-variant)]">
                  <div
                    className="h-full rounded-full bg-[var(--signature-mid)] transition-all"
                    style={{ width: `${hourlyPercent}%` }}
                  />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                    {usage.current_hour.requests_remaining}
                  </strong>{' '}
                  {t('keys.usage.hourlyRemaining')}
                </p>
              </div>
            </div>

            {/* Breakdown by model */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
                {t('keys.usage.byModelTitle')}
              </h3>
              {usage.by_model.length > 0 ? (
                <div className="overflow-x-auto rounded-[14px] border border-[var(--border)] bg-[var(--bg)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">{t('keys.usage.col.model')}</th>
                        <th className="px-4 py-2.5 font-medium">{t('keys.usage.col.requests')}</th>
                        <th className="px-4 py-2.5 font-medium">{t('keys.usage.col.audio')}</th>
                        <th className="px-4 py-2.5 font-medium">{t('keys.usage.col.latency')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {usage.by_model.map((row) => (
                        <tr key={row.model_id}>
                          <td className="px-4 py-2.5 font-mono font-medium text-[var(--text-primary)]">
                            {row.model_id}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">
                            {row.requests_count}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">
                            {formatMinutesFromSeconds(row.audio_seconds)} {t('common.minutes')}
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums">
                            {Math.round(row.avg_processing_ms)} ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                  {t('keys.usage.byModelEmpty')}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: OpenAI SDK Snippets */}
      <section className="komz-card space-y-3 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <Code2 className="h-4 w-4 text-[var(--signature)]" />
            <span>{t('keys.snippets.title')}</span>
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">{t('keys.snippets.subtitle')}</p>
        </div>
        <CodeSnippetTabs snippets={snippets} />
      </section>

      {/* Section 3: Request an API Key */}
      <section
        id="request-access"
        ref={requestSectionRef}
        className="komz-card space-y-5 p-5 sm:p-6"
      >
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {t('keys.request.title')}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {t('keys.request.subtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmitAccessRequest} className="space-y-5">
          {/* Usage Type — harmonized 2-line equal-height cards */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('keys.request.field.usageType')}
            </span>
            <div className="grid items-stretch gap-2.5 sm:grid-cols-3">
              {(['open_source', 'non_commercial', 'commercial'] as const).map((kind) => {
                const selected = usageType === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setUsageType(kind)}
                    aria-pressed={selected}
                    className={`flex h-full flex-col justify-between gap-1 rounded-[12px] border px-3.5 py-3 text-left transition-colors ${
                      selected
                        ? 'border-[var(--signature)] bg-[var(--signature-tint)]'
                        : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span className="whitespace-nowrap text-xs font-semibold leading-snug text-[var(--text-primary)]">
                      {t(`keys.request.usageTitle.${kind}`)}
                    </span>
                    <span className="whitespace-nowrap text-[11px] leading-snug text-[var(--text-secondary)]">
                      {t(`keys.request.usageSub.${kind}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.name')} *
              </span>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('keys.request.placeholder.name')}
                className="komz-input px-3.5 py-2 text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.email')} *
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('keys.request.placeholder.email')}
                className="komz-input px-3.5 py-2 text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.org')}{' '}
                <span className="opacity-70">({t('common.optional')})</span>
              </span>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder={t('keys.request.placeholder.org')}
                className="komz-input px-3.5 py-2 text-sm"
              />
            </label>

            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.url')}{' '}
                <span className="opacity-70">({t('common.optional')})</span>
              </span>
              <input
                type="url"
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                placeholder={t('keys.request.placeholder.url')}
                className="komz-input px-3.5 py-2 text-sm"
              />
            </label>
          </div>

          {/* Models Checkboxes */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('keys.request.field.models')} *
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_REQUESTABLE_MODEL_IDS.map((modelId) => {
                const checked = selectedModels.includes(modelId);
                return (
                  <label
                    key={modelId}
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      checked
                        ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModelSelection(modelId)}
                      className="accent-[var(--signature)]"
                    />
                    <span className="font-mono">{modelId}</span>
                    {modelId === 'komz-tts-v1' && (
                      <span className="rounded-full bg-[var(--bg)] px-1.5 py-0.5 text-[10px]">
                        {t('nav.badge.soon')}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1.5 sm:col-span-1">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.minutes')}{' '}
                <span className="opacity-70">({t('common.optional')})</span>
              </span>
              <input
                type="number"
                min={1}
                value={expectedMinutes}
                onChange={(e) => setExpectedMinutes(e.target.value)}
                placeholder={t('keys.request.placeholder.minutes')}
                className="komz-input px-3.5 py-2 font-mono text-sm"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                {t('keys.request.field.notes')}{' '}
                <span className="opacity-70">({t('common.optional')})</span>
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('keys.request.placeholder.notes')}
                className="komz-input px-3.5 py-2 text-sm"
              />
            </label>
          </div>

          {requestResult && (
            <div
              role="status"
              className="space-y-1.5 rounded-[14px] bg-[var(--success-subtle)] p-4 text-xs text-[var(--text-on-success-subtle)]"
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>{t('keys.request.successTitle')}</span>
              </p>
              <p>
                {t('keys.request.successRef')}:{' '}
                <code className="font-mono font-semibold">{requestResult.id}</code> ·{' '}
                {t('keys.request.successTier')}:{' '}
                <strong>{tierLabel(requestResult.suggested_tier)}</strong>
              </p>
            </div>
          )}

          {requestError && (
            <div
              role="alert"
              className="space-y-2.5 rounded-[14px] bg-[var(--danger-subtle)] p-4 text-xs text-[var(--text-on-danger-subtle)]"
            >
              <p className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{requestError}</span>
              </p>
              {apiUnreachable && (
                <div className="space-y-2 border-t border-current/15 pt-2.5">
                  <p>{t('keys.request.fallbackNotice')}</p>
                  <a
                    href={buildAccessRequestMailto(buildPayload())}
                    className="komz-pill-primary px-4 py-2 text-xs"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>{t('keys.request.fallbackMailto')}</span>
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={submittingRequest}
              className="komz-pill-primary px-6 py-2.5 text-xs"
            >
              {submittingRequest ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('keys.request.submitting')}</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>{t('keys.request.submit')}</span>
                </>
              )}
            </button>

            <a
              href={buildAccessRequestMailto(buildPayload())}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{t('keys.request.fallbackMailto')}</span>
            </a>
          </div>
        </form>
      </section>
    </div>
  );
}
