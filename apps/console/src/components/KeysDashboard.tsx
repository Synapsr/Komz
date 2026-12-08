'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Code2,
  Gauge,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs, CopyButton } from './CodeSnippetTabs';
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

function formatShortDate(iso: string | null | undefined, locale: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return parsed.toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function KeysDashboard() {
  const {
    locale,
    t,
    hydrated,
    sessionToken,
    user,
    userKeys,
    activeUserKeys,
    selectedKeyId,
    setSelectedKeyId,
    pendingAccessRequests,
    selfServeEnabled,
    selfServeMaxActiveKeys,
    createPersonalKey,
    revokePersonalKey,
    refreshAccount,
  } = useConsole();
  const searchParams = useSearchParams();
  const requestKind = searchParams.get('request');
  const isTtsRequest = requestKind === 'tts';
  const isTranslationRequest = requestKind === 'translation';

  // New personal key form & one-time reveal
  const [showNewKeyForm, setShowNewKeyForm] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [keyActionError, setKeyActionError] = useState<string | null>(null);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<{
    apiKey: string;
    name: string;
  } | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Live usage for selected active key
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState<string | null>(null);

  // Commercial / TTS early-access request form state (prefilled from user profile)
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? '');
  const [projectUrl, setProjectUrl] = useState('');
  const [usageType, setUsageType] = useState<UsageType>(
    user?.usage_type ?? (isTtsRequest || isTranslationRequest ? 'open_source' : 'commercial')
  );
  const [selectedModels, setSelectedModels] = useState<string[]>(() =>
    isTtsRequest
      ? ['komz-tts-max-v1', 'komz-tts-mini-v1', 'komz-max-v5']
      : isTranslationRequest
        ? ['troer-max-v4', 'troer-pro-v1', 'troer-mini-v2']
        : ['komz-max-v5', 'komz-pro-v4']
  );
  const [expectedMinutes, setExpectedMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestResult, setRequestResult] = useState<AccessRequestCreateResponse | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [apiUnreachable, setApiUnreachable] = useState(false);

  const requestSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || '');
      setEmail((prev) => prev || user.email || '');
      setOrganization((prev) => prev || user.organization || '');
    }
  }, [user]);

  useEffect(() => {
    if (isTtsRequest) {
      setSelectedModels((prev) => {
        const next = [...prev];
        for (const id of ['komz-tts-mini-v1', 'komz-tts-max-v1']) {
          if (!next.includes(id)) next.unshift(id);
        }
        return next;
      });
      requestSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    } else if (isTranslationRequest) {
      setSelectedModels((prev) => {
        const next = [...prev];
        for (const id of ['troer-mini-v2', 'troer-pro-v1', 'troer-max-v4']) {
          if (!next.includes(id)) next.unshift(id);
        }
        return next;
      });
      requestSectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  }, [isTtsRequest, isTranslationRequest]);

  const loadUsage = useCallback(async () => {
    if (!sessionToken || !selectedKeyId) {
      setUsage(null);
      setUsageError(null);
      return;
    }
    setUsageLoading(true);
    setUsageError(null);
    try {
      const data = await fetchUsage(sessionToken, undefined, selectedKeyId);
      setUsage(data);
    } catch (err) {
      setUsage(null);
      setUsageError(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setUsageLoading(false);
    }
  }, [sessionToken, selectedKeyId]);

  useEffect(() => {
    if (!hydrated) return;
    if (sessionToken && selectedKeyId) {
      void loadUsage();
    } else {
      setUsage(null);
    }
  }, [hydrated, sessionToken, selectedKeyId, loadUsage]);

  const canCreateMoreKeys =
    selfServeEnabled && activeUserKeys.length < selfServeMaxActiveKeys;

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    setKeyActionError(null);
    try {
      const res = await createPersonalKey(newKeyName.trim() || undefined);
      setNewlyCreatedSecret({ apiKey: res.api_key, name: res.key.name });
      setNewKeyName('');
      setShowNewKeyForm(false);
    } catch (err) {
      setKeyActionError(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevoke = async (keyId: string) => {
    if (confirmRevokeId !== keyId) {
      setConfirmRevokeId(keyId);
      return;
    }
    setRevokingId(keyId);
    setKeyActionError(null);
    try {
      await revokePersonalKey(keyId);
      setConfirmRevokeId(null);
    } catch (err) {
      setKeyActionError(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setRevokingId(null);
    }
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
      void refreshAccount();
    } catch (err) {
      if (
        err instanceof KomzApiError &&
        (err.isNetworkError || err.status >= 500 || err.status === 0)
      ) {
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
        model: 'komz-max-v5',
        language: 'br',
        responseFormat: 'json',
      }),
      python: buildSttSnippet('python', {
        model: 'komz-max-v5',
        language: 'br',
        responseFormat: 'json',
      }),
      javascript: buildSttSnippet('javascript', {
        model: 'komz-max-v5',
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
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {t('keys.account.title')}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
            {t('keys.account.subtitle')}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void refreshAccount();
              void loadUsage();
            }}
            disabled={usageLoading}
            className="komz-pill-secondary px-3 py-2 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${usageLoading ? 'animate-spin' : ''}`} />
            <span>{t('common.refresh')}</span>
          </button>

          {selfServeEnabled && (
            <button
              type="button"
              disabled={!canCreateMoreKeys}
              onClick={() => {
                setShowNewKeyForm((prev) => !prev);
                setKeyActionError(null);
              }}
              className="komz-pill-primary px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('keys.account.newKeyCta')}</span>
            </button>
          )}
        </div>
      </div>

      {/* One-time Secret Key Reveal Banner */}
      {newlyCreatedSecret && (
        <div
          role="status"
          className="space-y-3 rounded-[16px] border border-[var(--signature)] bg-[var(--signature-subtle)] p-5 text-[var(--text-on-signature-subtle)]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold">{t('keys.account.newSecretTitle')}</h2>
                <p className="text-xs opacity-90">
                  <strong>{newlyCreatedSecret.name}</strong> — {t('keys.account.newSecretWarning')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNewlyCreatedSecret(null)}
              className="komz-pill-secondary px-3 py-1 text-xs"
            >
              {t('admin.secretBanner.dismiss')}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--signature)]/40 bg-[var(--bg)] px-3.5 py-2.5">
            <code className="break-all font-mono text-sm font-semibold text-[var(--text-primary)]">
              {newlyCreatedSecret.apiKey}
            </code>
            <CopyButton text={newlyCreatedSecret.apiKey} size="sm" />
          </div>
        </div>
      )}

      {/* Create New Personal Key Form */}
      {showNewKeyForm && (
        <form onSubmit={handleCreateKey} className="komz-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder={t('keys.account.newKeyPlaceholder')}
            aria-label={t('keys.account.newKeyPlaceholder')}
            className="komz-input flex-1 px-3.5 py-2 text-sm"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={creatingKey}
              className="komz-pill-primary px-5 py-2 text-xs"
            >
              {creatingKey ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{t('keys.account.newKeyCreating')}</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{t('keys.account.newKeyCta')}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowNewKeyForm(false)}
              className="komz-pill-secondary px-3.5 py-2 text-xs"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {keyActionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[12px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{keyActionError}</span>
        </div>
      )}

      {/* Account Keys List */}
      <section className="space-y-3">
        {selfServeEnabled && activeUserKeys.length >= selfServeMaxActiveKeys && (
          <p className="text-xs text-[var(--text-secondary)]">
            {t('keys.account.limitReached')}
          </p>
        )}

        {userKeys.length === 0 ? (
          <div className="komz-card flex flex-col items-center gap-3 p-8 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{t('keys.account.empty')}</p>
            {selfServeEnabled && (
              <button
                type="button"
                disabled={creatingKey}
                onClick={() => {
                  setCreatingKey(true);
                  setKeyActionError(null);
                  void createPersonalKey()
                    .then((res) => setNewlyCreatedSecret({ apiKey: res.api_key, name: res.key.name }))
                    .catch((err) =>
                      setKeyActionError(err instanceof KomzApiError ? err.message : String(err))
                    )
                    .finally(() => setCreatingKey(false));
                }}
                className="komz-pill-primary px-5 py-2 text-xs"
              >
                {creatingKey ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>{t('onboarding.step2.createCta')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {userKeys.map((keyItem) => {
              const isRevoked = keyItem.status !== 'active';
              const isSelected = !isRevoked && selectedKeyId === keyItem.id;
              const isConfirming = confirmRevokeId === keyItem.id;
              const limit = keyItem.monthly_audio_seconds_limit;
              const used = keyItem.current_month_audio_seconds ?? 0;
              const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
              const lastUsedLabel = formatShortDate(keyItem.last_used_at, locale);

              return (
                <article
                  key={keyItem.id}
                  className={`komz-card space-y-3 p-4 sm:p-5 ${
                    isSelected ? 'border-[var(--signature)]/60' : ''
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                          {keyItem.name}
                        </h2>
                        <code className="rounded bg-[var(--surface-variant)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                          {keyItem.key_prefix}…
                        </code>
                        <span className="rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-on-signature-subtle)]">
                          {tierLabel(keyItem.tier)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isRevoked
                              ? 'bg-[var(--danger-subtle)] text-[var(--text-on-danger-subtle)]'
                              : 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                          }`}
                        >
                          {isRevoked ? t('admin.keys.status.revoked') : t('admin.keys.status.active')}
                        </span>
                      </div>

                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span>
                          {keyItem.rate_limit_per_hour} req/h · max {keyItem.max_file_size_mb} MB
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {t('keys.account.lastUsed')}:{' '}
                          {lastUsedLabel || t('keys.account.neverUsed')}
                        </span>
                      </p>
                    </div>

                    {!isRevoked && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {isSelected ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-subtle)] px-3 py-1 text-[11px] font-semibold text-[var(--text-on-success-subtle)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t('keys.account.selected')}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedKeyId(keyItem.id)}
                            className="komz-pill-secondary px-3 py-1 text-xs"
                          >
                            {t('keys.account.useInStudio')}
                          </button>
                        )}

                        {isConfirming && (
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeId(null)}
                            className="komz-pill-secondary px-3 py-1 text-xs"
                          >
                            {t('common.cancel')}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={revokingId === keyItem.id}
                          onClick={() => void handleRevoke(keyItem.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            isConfirming
                              ? 'bg-[var(--danger)] text-[var(--text-on-danger)]'
                              : 'komz-pill-secondary text-[var(--danger)]'
                          }`}
                        >
                          {revokingId === keyItem.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isConfirming ? t('keys.account.revokeConfirm') : t('keys.account.revoke')}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Per-key monthly quota bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>{t('keys.usage.monthlyTitle')}</span>
                      <span className="font-mono tabular-nums">
                        {formatMinutesFromSeconds(used)} {t('common.minutes')} /{' '}
                        {limit === null
                          ? t('common.unlimited')
                          : `${formatMinutesFromSeconds(limit)} ${t('common.minutes')}`}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-variant)]">
                      <div
                        className="h-full rounded-full bg-[var(--signature)] transition-all"
                        style={{ width: `${limit === null ? (used > 0 ? 12 : 0) : pct}%` }}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Usage Breakdown for Selected Active Key */}
      {usageError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[12px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{usageError}</span>
        </div>
      )}

      {usage && (
        <section className="komz-card space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Gauge className="h-4 w-4 text-[var(--signature)]" />
              <span>
                {usage.api_key.name} ({usage.api_key.key_prefix}…)
              </span>
            </h2>
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              {usage.current_month.billing_month}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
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
                        <td className="px-4 py-2.5 font-mono tabular-nums">{row.requests_count}</td>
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
        </section>
      )}

      {/* OpenAI SDK Snippets */}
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

      {/* Pending Requests (if any) */}
      {pendingAccessRequests.length > 0 && (
        <section className="komz-card space-y-3 p-5">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t('keys.account.pendingRequests')} ({pendingAccessRequests.length})
          </h2>
          <div className="space-y-2">
            {pendingAccessRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <code className="font-mono text-[11px] text-[var(--text-secondary)]">{req.id}</code>
                  <span className="font-medium text-[var(--text-primary)]">
                    {t(`common.usageType.${req.usage_type}`)}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {req.models.join(', ')}
                  </span>
                </div>
                <span className="rounded-full bg-[var(--warning-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-warning-subtle)]">
                  {t('admin.requests.status.pending')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Commercial Quota / TTS Early Access Request Form */}
      <section
        id="request-access"
        ref={requestSectionRef}
        className="komz-card space-y-5 p-5 sm:p-6"
      >
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {t('keys.account.requestCommercialTitle')}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {t('keys.request.subtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmitAccessRequest} className="space-y-5">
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
                    {(modelId.startsWith('komz-tts-') ||
                      modelId === 'troer-max-v4' ||
                      modelId === 'troer-pro-v1') && (
                      <span className="rounded-full bg-[var(--bg)] px-1.5 py-0.5 text-[10px]">
                        {t('keys.request.badge.openWeights')}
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
