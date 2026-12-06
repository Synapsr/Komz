'use client';

import React, { useCallback, useState } from 'react';
import {
  AlertCircle,
  Check,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CopyButton } from './CodeSnippetTabs';
import {
  adminApproveAccessRequest,
  adminCreateKey,
  adminListAccessRequests,
  adminListKeys,
  adminListUsers,
  adminRejectAccessRequest,
  adminRevokeKey,
  KomzApiError,
} from '@/lib/api';
import { formatMinutesFromSeconds } from '@/lib/snippets';
import type {
  AccessRequestRecord,
  AccessRequestStatus,
  AdminKeyItem,
  AdminUserItem,
  TierKind,
} from '@/lib/types';

type AdminTab = 'requests' | 'keys' | 'users';
type RequestFilter = 'all' | AccessRequestStatus;

export function AdminPanel() {
  const { t } = useConsole();

  // Admin token is stored strictly in React state (session memory only, NEVER persisted).
  const [tokenInput, setTokenInput] = useState('');
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('requests');
  const [requestFilter, setRequestFilter] = useState<RequestFilter>('pending');
  const [requests, setRequests] = useState<AccessRequestRecord[]>([]);
  const [keys, setKeys] = useState<AdminKeyItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [billingMonth, setBillingMonth] = useState<string>('');
  const [loadingData, setLoadingData] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // One-time revealed API key banner
  const [issuedSecret, setIssuedSecret] = useState<{
    apiKey: string;
    label: string;
    emailSent?: boolean;
    emailError?: string | null;
  } | null>(null);

  // Create key form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyTier, setNewKeyTier] = useState<TierKind>('community_free');
  const [newKeyEmail, setNewKeyEmail] = useState('');
  const [newKeyOrg, setNewKeyOrg] = useState('');
  const [newKeyRateLimit, setNewKeyRateLimit] = useState('');
  const [newKeyMonthlyMinutes, setNewKeyMonthlyMinutes] = useState('');
  const [newKeyUnlimited, setNewKeyUnlimited] = useState(false);
  const [newKeySendEmail, setNewKeySendEmail] = useState(true);
  const [creatingKey, setCreatingKey] = useState(false);

  // Revoke confirmation tracking
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  const loadAll = useCallback(async (token: string, filter: RequestFilter) => {
    setLoadingData(true);
    setErrorMessage(null);
    try {
      const [reqRes, keysRes, usersRes] = await Promise.all([
        adminListAccessRequests(token, filter === 'all' ? undefined : filter),
        adminListKeys(token),
        adminListUsers(token).catch(() => ({ object: 'list' as const, data: [] })),
      ]);
      setRequests(reqRes.data);
      setKeys(keysRes.data);
      setUsers(usersRes.data);
      setBillingMonth(keysRes.billing_month);
      return true;
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
      return false;
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;
    setAuthLoading(true);
    setErrorMessage(null);
    const ok = await loadAll(trimmed, requestFilter);
    setAuthLoading(false);
    if (ok) {
      setActiveToken(trimmed);
      setTokenInput('');
    }
  };

  const handleLock = () => {
    setActiveToken(null);
    setTokenInput('');
    setRequests([]);
    setKeys([]);
    setUsers([]);
    setIssuedSecret(null);
    setErrorMessage(null);
    setConfirmRevokeId(null);
  };

  const handleFilterChange = async (next: RequestFilter) => {
    setRequestFilter(next);
    if (!activeToken) return;
    await loadAll(activeToken, next);
  };

  const handleApprove = async (req: AccessRequestRecord) => {
    if (!activeToken) return;
    setBusyId(req.id);
    setErrorMessage(null);
    try {
      const res = await adminApproveAccessRequest(activeToken, req.id);
      setIssuedSecret({
        apiKey: res.api_key,
        label: res.key.name,
        emailSent: res.email_sent,
        emailError: res.email_error,
      });
      await loadAll(activeToken, requestFilter);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: AccessRequestRecord) => {
    if (!activeToken) return;
    setBusyId(req.id);
    setErrorMessage(null);
    try {
      await adminRejectAccessRequest(activeToken, req.id);
      await loadAll(activeToken, requestFilter);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeToken || newKeyName.trim().length < 2) return;
    setCreatingKey(true);
    setErrorMessage(null);
    try {
      const minutesVal = newKeyMonthlyMinutes.trim() ? Number(newKeyMonthlyMinutes.trim()) : null;
      const trimmedEmail = newKeyEmail.trim() || null;
      const res = await adminCreateKey(activeToken, {
        name: newKeyName.trim(),
        tier: newKeyTier,
        owner_email: trimmedEmail,
        organization: newKeyOrg.trim() || null,
        rate_limit_per_hour: newKeyRateLimit.trim() ? Number(newKeyRateLimit.trim()) : null,
        monthly_audio_seconds_limit:
          !newKeyUnlimited && minutesVal && minutesVal > 0 ? Math.round(minutesVal * 60) : null,
        unlimited_monthly_quota: newKeyUnlimited,
        send_email: Boolean(trimmedEmail && newKeySendEmail),
      });
      setIssuedSecret({
        apiKey: res.api_key,
        label: res.key.name,
        emailSent: trimmedEmail && newKeySendEmail ? res.email_sent : undefined,
        emailError: res.email_error,
      });
      setNewKeyName('');
      setNewKeyEmail('');
      setNewKeyOrg('');
      setNewKeyRateLimit('');
      setNewKeyMonthlyMinutes('');
      setNewKeyUnlimited(false);
      setNewKeySendEmail(true);
      setShowCreateForm(false);
      await loadAll(activeToken, requestFilter);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!activeToken) return;
    if (confirmRevokeId !== keyId) {
      setConfirmRevokeId(keyId);
      return;
    }
    setBusyId(keyId);
    setErrorMessage(null);
    try {
      await adminRevokeKey(activeToken, keyId);
      setConfirmRevokeId(null);
      await loadAll(activeToken, requestFilter);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const tierLabel = (tier: string) => {
    if (tier === 'commercial') return t('common.tier.commercial');
    if (tier === 'community_free') return t('common.tier.community_free');
    return tier;
  };

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          {t('admin.title')}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{t('admin.subtitle')}</p>
      </div>

      {/* Session Auth Card */}
      {!activeToken ? (
        <section className="komz-card space-y-4 p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
              <Lock className="h-4 w-4" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('admin.auth.title')}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {t('admin.auth.notice')}
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder={t('admin.auth.placeholder')}
              autoComplete="off"
              spellCheck={false}
              aria-label={t('admin.auth.title')}
              className="komz-input flex-1 px-3.5 py-2.5 font-mono text-sm"
            />
            <button
              type="submit"
              disabled={authLoading || !tokenInput.trim()}
              className="komz-pill-primary px-5 py-2.5 text-xs"
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
              <span>{t('admin.auth.connect')}</span>
            </button>
          </form>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {/* Active Session Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <span className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
              {t('admin.auth.connected')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAll(activeToken, requestFilter)}
                disabled={loadingData}
                className="komz-pill-secondary px-3 py-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{t('common.refresh')}</span>
              </button>
              <button
                type="button"
                onClick={handleLock}
                className="komz-pill-secondary px-3 py-1.5 text-xs text-[var(--danger)]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{t('admin.auth.disconnect')}</span>
              </button>
            </div>
          </div>

          {/* One-time Secret Key Reveal Banner */}
          {issuedSecret && (
            <div
              role="status"
              className="space-y-3 rounded-[16px] border border-[var(--signature)] bg-[var(--signature-subtle)] p-5 text-[var(--text-on-signature-subtle)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold">{t('admin.secretBanner.title')}</h2>
                    <p className="text-xs opacity-90">
                      <strong>{issuedSecret.label}</strong> — {t('admin.secretBanner.warning')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIssuedSecret(null)}
                  className="komz-pill-secondary px-3 py-1 text-xs"
                >
                  {t('admin.secretBanner.dismiss')}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--signature)]/40 bg-[var(--bg)] px-3.5 py-2.5">
                <code className="break-all font-mono text-sm font-semibold text-[var(--text-primary)]">
                  {issuedSecret.apiKey}
                </code>
                <CopyButton text={issuedSecret.apiKey} size="sm" />
              </div>
              {typeof issuedSecret.emailSent === 'boolean' && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                      issuedSecret.emailSent
                        ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                        : 'bg-[var(--warning-subtle)] text-[var(--text-on-warning-subtle)]'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>
                      {issuedSecret.emailSent
                        ? t('admin.secretBanner.emailSent')
                        : t('admin.secretBanner.emailNotSent')}
                    </span>
                  </span>
                  {!issuedSecret.emailSent && issuedSecret.emailError && (
                    <span className="opacity-80">{issuedSecret.emailError}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Main Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'requests'}
                onClick={() => setActiveTab('requests')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'requests'
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('admin.tabs.requests')} ({requests.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'keys'}
                onClick={() => setActiveTab('keys')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'keys'
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('admin.tabs.keys')} ({keys.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'users'}
                onClick={() => setActiveTab('users')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'users'
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t('admin.tabs.users')} ({users.length})
              </button>
            </div>

            {activeTab === 'requests' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {(['pending', 'approved', 'rejected', 'all'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => void handleFilterChange(filter)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      requestFilter === filter
                        ? 'border-[var(--signature)] bg-[var(--signature-subtle)] text-[var(--text-on-signature-subtle)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t(`admin.filter.${filter}`)}
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('keys');
                  setShowCreateForm((prev) => (activeTab === 'keys' ? !prev : true));
                }}
                className="komz-pill-primary px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('admin.keys.assignCta')}</span>
              </button>
            )}
          </div>

          {/* Tab 1: Access Requests */}
          {activeTab === 'requests' && (
            <section className="space-y-3">
              {requests.length === 0 ? (
                <div className="komz-card p-8 text-center text-sm text-[var(--text-secondary)]">
                  {t('admin.requests.empty')}
                </div>
              ) : (
                requests.map((req) => (
                  <article key={req.id} className="komz-card space-y-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                            {req.name}
                          </h3>
                          <span className="font-mono text-xs text-[var(--text-secondary)]">
                            {req.email}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              req.status === 'approved'
                                ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                                : req.status === 'rejected'
                                  ? 'bg-[var(--danger-subtle)] text-[var(--text-on-danger-subtle)]'
                                  : 'bg-[var(--warning-subtle)] text-[var(--text-on-warning-subtle)]'
                            }`}
                          >
                            {t(`admin.requests.status.${req.status}`)}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {t(`common.usageType.${req.usage_type}`)}
                          {req.organization ? ` · ${req.organization}` : ''}
                          {req.expected_monthly_minutes
                            ? ` · ~${req.expected_monthly_minutes} ${t('common.minutes')}${t('common.perMonth')}`
                            : ''}
                        </p>
                      </div>

                      {req.status === 'pending' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleApprove(req)}
                            className="komz-pill-primary px-3.5 py-1.5 text-xs"
                          >
                            {busyId === req.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>{t('admin.requests.approve')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => void handleReject(req)}
                            className="komz-pill-secondary px-3.5 py-1.5 text-xs text-[var(--danger)]"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>{t('admin.requests.reject')}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {req.models.map((m) => (
                        <code
                          key={m}
                          className="rounded-md bg-[var(--surface-variant)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)]"
                        >
                          {m}
                        </code>
                      ))}
                      {req.project_url && (
                        <a
                          href={req.project_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[var(--signature)] underline-offset-2 hover:underline"
                        >
                          {req.project_url}
                        </a>
                      )}
                    </div>

                    {req.notes && (
                      <p className="rounded-[10px] bg-[var(--bg)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {req.notes}
                      </p>
                    )}
                  </article>
                ))
              )}
            </section>
          )}

          {/* Tab 2: API Keys */}
          {activeTab === 'keys' && (
            <section className="space-y-4">
              {showCreateForm && (
                <form onSubmit={handleCreateKey} className="komz-card space-y-4 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                      <KeyRound className="h-4 w-4 text-[var(--signature)]" />
                      <span>{t('admin.keys.assignTitle')}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.name')} *
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        className="komz-input px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.tier')}
                      </span>
                      <select
                        value={newKeyTier}
                        onChange={(e) => setNewKeyTier(e.target.value as TierKind)}
                        className="komz-input px-3 py-2 text-sm"
                      >
                        <option value="community_free">{t('common.tier.community_free')}</option>
                        <option value="commercial">{t('common.tier.commercial')}</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.email')}
                      </span>
                      <input
                        type="email"
                        value={newKeyEmail}
                        onChange={(e) => setNewKeyEmail(e.target.value)}
                        className="komz-input px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.org')}
                      </span>
                      <input
                        type="text"
                        value={newKeyOrg}
                        onChange={(e) => setNewKeyOrg(e.target.value)}
                        className="komz-input px-3 py-2 text-sm"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.rateLimit')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={newKeyRateLimit}
                        onChange={(e) => setNewKeyRateLimit(e.target.value)}
                        placeholder="60"
                        className="komz-input px-3 py-2 font-mono text-sm"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {t('admin.keys.field.monthlyMinutes')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        disabled={newKeyUnlimited}
                        value={newKeyMonthlyMinutes}
                        onChange={(e) => setNewKeyMonthlyMinutes(e.target.value)}
                        placeholder="600"
                        className="komz-input px-3 py-2 font-mono text-sm disabled:opacity-50"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={newKeyUnlimited}
                        onChange={(e) => setNewKeyUnlimited(e.target.checked)}
                        className="accent-[var(--signature)]"
                      />
                      <span>{t('admin.keys.field.unlimited')}</span>
                    </label>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={newKeySendEmail}
                        onChange={(e) => setNewKeySendEmail(e.target.checked)}
                        disabled={!newKeyEmail.trim()}
                        className="accent-[var(--signature)] disabled:opacity-50"
                      />
                      <span className={!newKeyEmail.trim() ? 'opacity-60' : ''}>
                        {t('admin.keys.field.sendEmail')}
                      </span>
                    </label>
                  </div>

                  <div>
                    <button
                      type="submit"
                      disabled={creatingKey || newKeyName.trim().length < 2}
                      className="komz-pill-primary px-5 py-2 text-xs"
                    >
                      {creatingKey ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>{t('admin.keys.assignSubmit')}</span>
                    </button>
                  </div>
                </form>
              )}

              {keys.length === 0 ? (
                <div className="komz-card p-8 text-center text-sm text-[var(--text-secondary)]">
                  {t('admin.keys.empty')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {keys.map((keyItem) => {
                    const isRevoked = keyItem.status !== 'active';
                    const isConfirming = confirmRevokeId === keyItem.id;
                    return (
                      <article
                        key={keyItem.id}
                        className="komz-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">
                              {keyItem.name}
                            </span>
                            <code className="rounded bg-[var(--surface-variant)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                              {keyItem.key_prefix}…
                            </code>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                isRevoked
                                  ? 'bg-[var(--danger-subtle)] text-[var(--text-on-danger-subtle)]'
                                  : 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                              }`}
                            >
                              {isRevoked
                                ? t('admin.keys.status.revoked')
                                : t('admin.keys.status.active')}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {tierLabel(keyItem.tier)}
                            {keyItem.owner_email ? ` · ${keyItem.owner_email}` : ''}
                            {' · '}
                            <span className="font-mono tabular-nums">
                              {formatMinutesFromSeconds(keyItem.current_month_audio_seconds)}{' '}
                              {t('common.minutes')} ({keyItem.current_month_requests}{' '}
                              {t('common.requests')} {billingMonth || t('admin.keys.usageThisMonth')})
                            </span>
                          </p>
                        </div>

                        {!isRevoked && (
                          <div className="flex shrink-0 items-center gap-2">
                            {isConfirming && (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeId(null)}
                                className="komz-pill-secondary px-3 py-1.5 text-xs"
                              >
                                {t('common.cancel')}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === keyItem.id}
                              onClick={() => void handleRevokeKey(keyItem.id)}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                                isConfirming
                                  ? 'bg-[var(--danger)] text-[var(--text-on-danger)]'
                                  : 'komz-pill-secondary text-[var(--danger)]'
                              }`}
                            >
                              {busyId === keyItem.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isConfirming
                                  ? t('admin.keys.revokeConfirm')
                                  : t('admin.keys.revoke')}
                              </span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Tab 3: Registered Users & Assigned Keys */}
          {activeTab === 'users' && (
            <section className="space-y-3">
              {users.length === 0 ? (
                <div className="komz-card flex flex-col items-center gap-2 p-8 text-center text-sm text-[var(--text-secondary)]">
                  <Users className="h-5 w-5 text-[var(--signature)]" />
                  <span>{t('admin.users.empty')}</span>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-[16px] border border-[var(--border)] bg-[var(--surface-elevated)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border)] bg-[var(--surface-variant)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">{t('admin.users.col.user')}</th>
                        <th className="px-4 py-3 font-medium">{t('admin.users.col.usage')}</th>
                        <th className="px-4 py-3 font-medium">{t('admin.users.col.onboarding')}</th>
                        <th className="px-4 py-3 font-medium">{t('admin.users.col.keys')}</th>
                        <th className="px-4 py-3 font-medium">{t('admin.users.col.lastLogin')}</th>
                        <th className="px-4 py-3 text-right font-medium" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {users.map((userItem) => (
                        <tr key={userItem.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--text-primary)]">
                              {userItem.name || userItem.email}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                              {userItem.email}
                              {userItem.organization ? ` · ${userItem.organization}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {userItem.usage_type ? t(`common.usageType.${userItem.usage_type}`) : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                userItem.onboarding_completed
                                  ? 'bg-[var(--success-subtle)] text-[var(--text-on-success-subtle)]'
                                  : 'bg-[var(--warning-subtle)] text-[var(--text-on-warning-subtle)]'
                              }`}
                            >
                              {userItem.onboarding_completed
                                ? t('admin.users.onboardingDone')
                                : t('admin.users.onboardingPending')}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-semibold text-[var(--text-primary)]">
                                {userItem.active_keys_count}/{userItem.total_keys_count}
                              </span>
                              {userItem.keys.slice(0, 2).map((k) => (
                                <code
                                  key={k.id}
                                  className="rounded bg-[var(--surface-variant)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                                >
                                  {k.key_prefix}…
                                </code>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]">
                            {userItem.last_login_at
                              ? userItem.last_login_at.slice(0, 10)
                              : t('admin.users.neverLoggedIn')}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setNewKeyEmail(userItem.email);
                                setNewKeyOrg(userItem.organization ?? '');
                                setNewKeyName(
                                  userItem.name
                                    ? `${userItem.name} — Komz Cloud`
                                    : `${userItem.email.split('@')[0]} — Komz Cloud`
                                );
                                setNewKeySendEmail(true);
                                setActiveTab('keys');
                                setShowCreateForm(true);
                              }}
                              className="komz-pill-secondary px-3 py-1 text-[11px]"
                            >
                              <Plus className="h-3 w-3" />
                              <span>{t('admin.users.assignKeyAction')}</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
