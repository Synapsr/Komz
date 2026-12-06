'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { KomzMark, MinimalAuthHeader } from './KomzBrandMark';
import { KomzApiError, requestLoginCode, verifyLoginCode } from '@/lib/api';

const OTP_LENGTH = 6;

export function LoginView() {
  const { locale, t, applyAuthVerify, authStatus, needsOnboarding } = useConsole();
  const router = useRouter();
  const pathname = usePathname() || '/';

  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resentNotice, setResentNotice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (authStatus === 'authenticated' && pathname === '/login') {
      router.replace(needsOnboarding ? '/onboarding' : '/');
    }
  }, [authStatus, needsOnboarding, pathname, router]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      setErrorMessage(t('auth.errorInvalidEmail'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestLoginCode(trimmed, locale);
      setEmail(res.email);
      setDigits(Array(OTP_LENGTH).fill(''));
      setResentNotice(false);
      setStep('otp');
      window.setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 40);
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const submitCode = async (code: string) => {
    if (code.length !== OTP_LENGTH) {
      setErrorMessage(t('auth.errorIncompleteCode'));
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await verifyLoginCode({ email, code });
      applyAuthVerify(res);
      if (res.needs_onboarding) {
        router.replace('/onboarding');
      } else if (pathname === '/login') {
        router.replace('/');
      }
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCode(digits.join(''));
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    setErrorMessage(null);

    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      // Multi-digit input or autofill
      const next = [...digits];
      for (let i = 0; i < cleaned.length && index + i < OTP_LENGTH; i += 1) {
        next[index + i] = cleaned[i]!;
      }
      setDigits(next);
      const nextFocus = Math.min(OTP_LENGTH - 1, index + cleaned.length);
      otpRefs.current[nextFocus]?.focus();
      if (next.every((d) => d.length === 1)) {
        void submitCode(next.join(''));
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d.length === 1)) {
      void submitCode(next.join(''));
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        otpRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i]!;
    }
    setDigits(next);
    setErrorMessage(null);
    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length);
    otpRefs.current[focusIdx]?.focus();
    if (pasted.length === OTP_LENGTH) {
      void submitCode(pasted);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setErrorMessage(null);
    setResentNotice(false);
    try {
      await requestLoginCode(email, locale);
      setDigits(Array(OTP_LENGTH).fill(''));
      setResentNotice(true);
      otpRefs.current[0]?.focus();
    } catch (err) {
      setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <MinimalAuthHeader />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        <div className="komz-card space-y-6 p-6 sm:p-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--signature-subtle)]">
              <KomzMark className="h-9 w-9" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
              {step === 'email' ? t('auth.title') : t('auth.otpTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {step === 'email' ? (
                t('auth.subtitle')
              ) : (
                <>
                  {t('auth.otpSubtitle')}{' '}
                  <strong className="font-medium text-[var(--text-primary)]">{email}</strong>
                </>
              )}
            </p>
          </div>

          {step === 'email' ? (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  {t('auth.emailLabel')}
                </span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    aria-label={t('auth.emailLabel')}
                    className="komz-input py-2.5 pr-3.5 pl-10 text-sm"
                  />
                </div>
              </label>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[11px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !email.trim()}
                className="komz-pill-primary w-full px-5 py-2.5 text-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t('auth.sending')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth.continueCta')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifySubmit} className="space-y-5">
              {/* 6-box OTP input with full paste support */}
              <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    onPaste={handleDigitPaste}
                    aria-label={`${t('auth.otpDigitLabel')} ${idx + 1}`}
                    className="komz-input h-12 w-11 text-center font-mono text-lg font-semibold tabular-nums sm:h-13 sm:w-12"
                  />
                ))}
              </div>

              <div className="flex items-start gap-2 rounded-[11px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--signature)]" />
                <span>{t('auth.otpMagicHint')}</span>
              </div>

              {resentNotice && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-[11px] bg-[var(--success-subtle)] px-3.5 py-2 text-xs text-[var(--text-on-success-subtle)]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t('auth.otpResent')}</span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[11px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-on-danger-subtle)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || digits.join('').length !== OTP_LENGTH}
                className="komz-pill-primary w-full px-5 py-2.5 text-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t('auth.otpVerifying')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('auth.otpVerifyCta')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setErrorMessage(null);
                    setResentNotice(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>{t('auth.otpChangeEmail')}</span>
                </button>

                <button
                  type="button"
                  disabled={resending}
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--signature)] transition-opacity hover:opacity-80 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                  <span>{t('auth.otpResend')}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="mt-5 text-center">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{t('auth.adminShortcut')}</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
