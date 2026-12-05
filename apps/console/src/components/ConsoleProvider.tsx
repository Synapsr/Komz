'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

export function ConsoleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr');
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [apiKey, setApiKeyState] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedLocale = window.localStorage.getItem(STORAGE_KEYS.locale);
      if (isLocale(storedLocale)) {
        setLocaleState(storedLocale);
      }

      const storedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (storedTheme === 'dark' || storedTheme === 'light') {
        setThemeState(storedTheme);
      } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        setThemeState('dark');
      }

      const storedKey = window.localStorage.getItem(STORAGE_KEYS.apiKey);
      if (storedKey) {
        setApiKeyState(storedKey.trim());
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    setHydrated(true);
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
    document.documentElement.dataset.theme = theme;
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors.
    }
  }, [theme, hydrated]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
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
