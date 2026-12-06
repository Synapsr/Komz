'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { KomzMark, MinimalAuthHeader } from './KomzBrandMark';
import { KomzApiError, verifyLoginCode } from '@/lib/api';

export function AuthVerifyView() {
  const { t, applyAuthVerify } = useConsole();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const attemptedTokenRef = useRef<string | null>(null);
  const routerRef = useRef(router);
  const applyAuthVerifyRef = useRef(applyAuthVerify);
  routerRef.current = router;
  applyAuthVerifyRef.current = applyAuthVerify;

  useEffect(() => {
    if (!token) {
      setErrorMessage(t('auth.verify.missingToken'));
      return;
    }
    if (attemptedTokenRef.current === token) return;
    attemptedTokenRef.current = token;

    void (async () => {
      try {
        const res = await verifyLoginCode({ token });
        applyAuthVerifyRef.current(res);
        routerRef.current.replace(res.needs_onboarding ? '/onboarding' : '/');
      } catch (err) {
        setErrorMessage(err instanceof KomzApiError ? err.message : String(err));
      }
    })();
  }, [token, t]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <MinimalAuthHeader />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        <div className="komz-card space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--signature-subtle)]">
            <KomzMark className="h-9 w-9" />
          </div>

          {errorMessage ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                  {t('auth.verify.errorTitle')}
                </h1>
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[11px] bg-[var(--danger-subtle)] px-3.5 py-2.5 text-left text-xs text-[var(--text-on-danger-subtle)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              </div>

              <Link href="/login" className="komz-pill-primary inline-flex px-5 py-2.5 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{t('auth.verify.backToLogin')}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--signature)]" />
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                {t('auth.verify.loadingTitle')}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {t('auth.verify.loadingBody')}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
