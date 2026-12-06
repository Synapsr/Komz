'use client';

import React from 'react';
import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { useConsole } from './ConsoleProvider';
import { LOCALE_LABELS, SUPPORTED_LOCALES } from '@/lib/i18n';

export function KomzMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="komz-console-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0B4F4C" />
          <stop offset="52%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#99E6D8" />
        </linearGradient>
        <radialGradient id="komz-console-sun" cx="85%" cy="15%" r="60%">
          <stop offset="0%" stopColor="#F0D5B8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1024" height="1024" rx="236" fill="url(#komz-console-mark)" />
      <rect width="1024" height="1024" rx="236" fill="url(#komz-console-sun)" />
      <g fill="#FFFFFF">
        <rect x="254" y="438" width="64" height="148" rx="32" />
        <rect x="366" y="358" width="64" height="308" rx="32" />
        <rect x="480" y="294" width="64" height="436" rx="32" />
        <rect x="594" y="358" width="64" height="308" rx="32" />
        <rect x="706" y="438" width="64" height="148" rx="32" />
      </g>
    </svg>
  );
}

export function MinimalAuthHeader() {
  const { locale, setLocale, t, theme, toggleTheme } = useConsole();

  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <Link href="/" className="flex items-center gap-2.5 text-[var(--text-primary)]">
        <KomzMark className="h-7 w-7 shrink-0" />
        <span className="text-[15px] font-semibold tracking-tight">Komz</span>
        <span className="rounded-full bg-[var(--signature-subtle)] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--text-on-signature-subtle)] uppercase">
          Cloud
        </span>
      </Link>

      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label={t('nav.languageLabel')}
          className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {SUPPORTED_LOCALES.map((loc) => {
            const selected = locale === loc;
            return (
              <button
                key={loc}
                type="button"
                onClick={() => setLocale(loc)}
                aria-pressed={selected}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  selected
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {LOCALE_LABELS[loc]}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t('nav.themeToLight') : t('nav.themeToDark')}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
