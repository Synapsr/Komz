'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { STORAGE_KEYS } from '@/lib/config';
import { isLocale, translate, type TranslationKey } from '@/lib/i18n';
import type { Locale, ThemeMode } from '@/lib/types';

interface ConsoleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey) => string;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode) => void;
  apiKey: string;
  setApiKey: (nextKey: string) => void;
  clearApiKey: () => void;
  hydrated: boolean;
}

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.toggle('light', mode === 'light');
}

export function ConsoleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [apiKey, setApiKeyState] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);
  const manualThemeRef = useRef(false);

  useEffect(() => {
    let resolvedTheme: ThemeMode = 'light';
    try {
      const storedLocale = window.localStorage.getItem(STORAGE_KEYS.locale);
      if (isLocale(storedLocale)) {
        setLocaleState(storedLocale);
      }

      const storedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (storedTheme === 'dark' || storedTheme === 'light') {
        resolvedTheme = storedTheme;
        manualThemeRef.current = true;
      } else if (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches) {
        resolvedTheme = 'dark';
      }

      const storedKey = window.localStorage.getItem(STORAGE_KEYS.apiKey);
      if (storedKey) {
        setApiKeyState(storedKey.trim());
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }

    setThemeState(resolvedTheme);
    applyThemeToDocument(resolvedTheme);
    setHydrated(true);

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery?.addEventListener) return;

    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      if (manualThemeRef.current) return;
      const next: ThemeMode = event.matches ? 'dark' : 'light';
      setThemeState(next);
      applyThemeToDocument(next);
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.locale, locale);
    } catch {
      // Ignore storage errors.
    }
  }, [locale, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    applyThemeToDocument(theme);
  }, [theme, hydrated]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    manualThemeRef.current = true;
    applyThemeToDocument(next);
    setThemeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    manualThemeRef.current = true;
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const setApiKey = useCallback((nextKey: string) => {
    const trimmed = nextKey.trim();
    setApiKeyState(trimmed);
    try {
      if (trimmed) {
        window.localStorage.setItem(STORAGE_KEYS.apiKey, trimmed);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.apiKey);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const clearApiKey = useCallback(() => {
    setApiKey('');
  }, [setApiKey]);

  const t = useCallback((key: TranslationKey) => translate(locale, key), [locale]);

  const value = useMemo<ConsoleContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      theme,
      toggleTheme,
      setTheme,
      apiKey,
      setApiKey,
      clearApiKey,
      hydrated,
    }),
    [locale, setLocale, t, theme, toggleTheme, setTheme, apiKey, setApiKey, clearApiKey, hydrated]
  );

  return <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>;
}

export function useConsole(): ConsoleContextValue {
  const ctx = useContext(ConsoleContext);
  if (!ctx) {
    throw new Error('useConsole must be used inside ConsoleProvider');
  }
  return ctx;
}
