'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Code2,
  KeyRound,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { CodeSnippetTabs, CopyButton } from './CodeSnippetTabs';
import { MinimalAuthHeader } from './KomzBrandMark';
import { KomzApiError, submitAccessRequest } from '@/lib/api';
import { buildSttSnippet, formatMinutesFromSeconds } from '@/lib/snippets';
import type { UsageType } from '@/lib/types';

export function OnboardingFlow() {
  const {
    locale,
    t,
    user,
    activeUserKeys,
    selfServeEnabled,
    updateProfile,
    createPersonalKey,
  } = useConsole();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user?.name ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? '');
  const [usageType, setUsageType] = useState<UsageType>(user?.usage_type ?? 'open_source');

  const [savingStep, setSavingStep] = useState(false);
  const [creatingKey, setCreatingKey] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [submittingCommercial, setSubmittingCommercial] = useState(false);
  const [commercialSent, setCommercialSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const primaryKey = activeUserKeys[0] ?? null;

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

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStep(true);
    setErrorMessage(null);
    try {
      await updateProfile({
        name: name.trim() || null,
        organization: organization.trim() || null,
        usage_type: usageType,
        locale,
      });
      setStep(2);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setSavingStep(false);
    }
  };

  const handleCreateFreeKey = async () => {
    setCreatingKey(true);
    setErrorMessage(null);
    try {
      const label = organization.trim() || name.trim() || undefined;
      const res = await createPersonalKey(label ? `${label} — Komz Cloud` : undefined);
      setCreatedSecret(res.api_key);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setCreatingKey(false);
    }
  };

  const handleCommercialRequest = async () => {
    if (!user?.email) return;
    setSubmittingCommercial(true);
    setErrorMessage(null);
    try {
      await submitAccessRequest({
        name: name.trim() || user.email.split('@')[0] || 'Komz User',
        email: user.email,
        organization: organization.trim() || null,
        usage_type: 'commercial',
        models: ['komz-max-v4', 'komz-pro-v4', 'komz-mini-v4'],
        notes: 'Demande de quota commercial soumise depuis l’onboarding Console.',
      });
      setCommercialSent(true);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setSubmittingCommercial(false);
    }
  };

  const handleFinish = async () => {
    setSavingStep(true);
    setErrorMessage(null);
    try {
      await updateProfile({
        complete_onboarding: true,
        locale,
      });
      router.replace('/');
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setSavingStep(false);
    }
  };

  const usageOptions: Array<{
    id: UsageType;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'open_source', icon: Code2 },
    { id: 'non_commercial', icon: Users },
    { id: 'commercial', icon: Building2 },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <MinimalAuthHeader />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6">
        {/* Discreet 1 / 2 / 3 Progress Bar */}
        <div className="mb-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>
              {t('onboarding.stepLabel')} {step} / 3
            </span>
            {user?.email && <span className="font-mono text-[11px]">{user.email}</span>}
          </div>
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? 'bg-[var(--signature)]' : 'bg-[var(--border)]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="komz-card space-y-5 p-6 sm:p-7">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[11px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: Quick profile */}
          {step === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('onboarding.step1.title')}
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  {t('onboarding.step1.subtitle')}
                </p>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    {t('onboarding.step1.nameLabel')}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('onboarding.step1.namePlaceholder')}
                    className="komz-input px-3.5 py-2 text-sm"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    {t('onboarding.step1.orgLabel')}{' '}
                    <span className="opacity-70">({t('common.optional')})</span>
                  </span>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder={t('onboarding.step1.orgPlaceholder')}
                    className="komz-input px-3.5 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  {t('onboarding.step1.usageLabel')}
                </span>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {usageOptions.map(({ id, icon: Icon }) => {
                    const selected = usageType === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setUsageType(id)}
                        aria-pressed={selected}
                        className={`flex flex-col gap-1.5 rounded-[12px] border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-[var(--signature)] bg-[var(--signature-tint)]'
                            : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            selected ? 'text-[var(--signature)]' : 'text-[var(--text-secondary)]'
                          }`}
                        />
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {t(`onboarding.step1.usage.${id}.title`)}
                        </span>
                        <span className="text-[11px] leading-snug text-[var(--text-secondary)]">
                          {t(`onboarding.step1.usage.${id}.desc`)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingStep}
                  className="komz-pill-primary px-6 py-2.5 text-sm"
                >
                  {savingStep ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>{t('onboarding.step1.next')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: API Key ready or 1-click self-serve creation */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('onboarding.step2.title')}
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  {t('onboarding.step2.subtitle')}
                </p>
              </div>

              {createdSecret ? (
                <div className="space-y-3 rounded-[14px] border border-[var(--signature)] bg-[var(--signature-subtle)] p-4 text-[var(--text-on-signature-subtle)]">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{t('onboarding.step2.createdTitle')}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--signature)]/30 bg-[var(--bg)] px-3.5 py-2.5">
                    <code className="break-all font-mono text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                      {createdSecret}
                    </code>
                    <CopyButton text={createdSecret} size="sm" />
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">
                    {t('onboarding.step2.createdWarning')}
                  </p>
                </div>
              ) : primaryKey ? (
                <div className="space-y-3 rounded-[14px] border border-[var(--signature)] bg-[var(--signature-tint)] p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    <span>{t('onboarding.step2.assignedTitle')}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t('onboarding.step2.assignedBody')}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[var(--text-primary)]">{primaryKey.name}</p>
                      <code className="font-mono text-[11px] text-[var(--text-secondary)]">
                        {primaryKey.key_prefix}…
                      </code>
                    </div>
                    <div className="text-right font-mono text-[11px] text-[var(--text-secondary)]">
                      <p className="font-semibold text-[var(--signature)]">
                        {primaryKey.tier === 'commercial'
                          ? t('common.tier.commercial')
                          : t('common.tier.community_free')}
                      </p>
                      <p>
                        {primaryKey.monthly_audio_seconds_limit === null
                          ? t('common.unlimited')
                          : `${formatMinutesFromSeconds(primaryKey.monthly_audio_seconds_limit)} ${t('common.minutes')}${t('common.perMonth')}`}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-5 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--signature-subtle)] text-[var(--signature)]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  {selfServeEnabled && (
                    <button
                      type="button"
                      disabled={creatingKey}
                      onClick={() => void handleCreateFreeKey()}
                      className="komz-pill-primary px-6 py-2.5 text-sm"
                    >
                      {creatingKey ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>{t('onboarding.step2.creating')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          <span>{t('onboarding.step2.createCta')}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              {/* Optional 1-click commercial quota request if user picked commercial */}
              {usageType === 'commercial' && (
                <div className="space-y-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('onboarding.step2.commercialTitle')}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t('onboarding.step2.commercialBody')}
                  </p>
                  {commercialSent ? (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--success)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{t('onboarding.step2.commercialSent')}</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={submittingCommercial}
                      onClick={() => void handleCommercialRequest()}
                      className="komz-pill-secondary px-4 py-1.5 text-xs"
                    >
                      {submittingCommercial ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>{t('onboarding.step2.commercialCta')}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t('onboarding.back')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="komz-pill-primary px-6 py-2.5 text-sm"
                >
                  <span>
                    {primaryKey || createdSecret
                      ? t('onboarding.step2.next')
                      : t('onboarding.step2.skip')}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Ready + copyable snippet + Open Studio CTA */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-on-success-subtle)]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Komz Cloud</span>
                </div>
                <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('onboarding.step3.title')}
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  {t('onboarding.step3.subtitle')}
                </p>
              </div>

              <CodeSnippetTabs snippets={snippets} />

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t('onboarding.back')}</span>
                </button>

                <button
                  type="button"
                  disabled={savingStep}
                  onClick={() => void handleFinish()}
                  className="komz-pill-primary px-6 py-2.5 text-sm"
                >
                  {savingStep ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t('onboarding.step3.finishing')}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      <span>{t('onboarding.step3.openStudio')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
