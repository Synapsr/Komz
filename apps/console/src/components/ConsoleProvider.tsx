'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createMyKey,
  fetchAuthMe,
  KomzApiError,
  logoutSession,
  revokeMyKey,
  updateAuthMe,
} from '@/lib/api';
import { STORAGE_KEYS } from '@/lib/config';
import { normalizeLocale, translate, type TranslationKey } from '@/lib/i18n';
import type {
  AccessRequestRecord,
  AuthMeResponse,
  AuthVerifyResponse,
  Locale,
  ThemeMode,
  UpdateMeInput,
  UpdateMeResponse,
  UserApiKeyItem,
  UserCreateKeyResponse,
  UserProfile,
} from '@/lib/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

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

  // Passwordless account & session state
  authStatus: AuthStatus;
  sessionToken: string | null;
  user: UserProfile | null;
  userKeys: UserApiKeyItem[];
  activeUserKeys: UserApiKeyItem[];
  selectedKeyId: string | null;
  setSelectedKeyId: (keyId: string | null) => void;
  pendingAccessRequests: AccessRequestRecord[];
  selfServeEnabled: boolean;
  selfServeMaxActiveKeys: number;
  needsOnboarding: boolean;
  applyAuthVerify: (res: AuthVerifyResponse) => void;
  refreshAccount: () => Promise<AuthMeResponse | null>;
  updateProfile: (body: UpdateMeInput) => Promise<UpdateMeResponse>;
  createPersonalKey: (name?: string) => Promise<UserCreateKeyResponse>;
  revokePersonalKey: (keyId: string) => Promise<void>;
  logout: () => Promise<void>;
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

  // Account & session state
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [sessionToken, setSessionTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userKeys, setUserKeys] = useState<UserApiKeyItem[]>([]);
  const [selectedKeyIdState, setSelectedKeyIdState] = useState<string | null>(null);
  const [pendingAccessRequests, setPendingAccessRequests] = useState<AccessRequestRecord[]>([]);
  const [selfServeEnabled, setSelfServeEnabled] = useState<boolean>(true);
  const [selfServeMaxActiveKeys, setSelfServeMaxActiveKeys] = useState<number>(2);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);

  const clearSessionState = useCallback(() => {
    setSessionTokenState(null);
    setUser(null);
    setUserKeys([]);
    setPendingAccessRequests([]);
    setNeedsOnboarding(false);
    setAuthStatus('unauthenticated');
    try {
      window.localStorage.removeItem(STORAGE_KEYS.sessionToken);
      window.localStorage.removeItem(STORAGE_KEYS.selectedKeyId);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const syncSelectedKey = useCallback((keys: UserApiKeyItem[], preferredId?: string | null) => {
    const active = keys.filter((k) => k.status === 'active');
    if (active.length === 0) {
      setSelectedKeyIdState(null);
      return;
    }
    const candidate = preferredId ?? null;
    if (candidate && active.some((k) => k.id === candidate)) {
      setSelectedKeyIdState(candidate);
      return;
    }
    setSelectedKeyIdState(active[0]!.id);
  }, []);

  const loadAccountWithToken = useCallback(
    async (token: string | null, preferredKeyId?: string | null): Promise<AuthMeResponse | null> => {
      try {
        const data = await fetchAuthMe(token);
        setUser(data.user);
        setUserKeys(data.keys);
        setPendingAccessRequests(data.pending_access_requests ?? []);
        setSelfServeEnabled(data.self_serve_enabled ?? true);
        setSelfServeMaxActiveKeys(data.self_serve_max_active_keys ?? 2);
        setNeedsOnboarding(
          typeof data.needs_onboarding === 'boolean'
            ? data.needs_onboarding
            : data.user.onboarding_completed_at === null
        );
        syncSelectedKey(data.keys, preferredKeyId);
        setAuthStatus('authenticated');
        return data;
      } catch (err) {
        if (err instanceof KomzApiError && err.status === 401) {
          clearSessionState();
        } else if (!token) {
          setAuthStatus('unauthenticated');
        } else {
          // Keep unauthenticated if initial session load fails completely
          setAuthStatus('unauthenticated');
        }
        return null;
      }
    },
    [clearSessionState, syncSelectedKey]
  );

  useEffect(() => {
    let resolvedTheme: ThemeMode = 'light';
    let storedSession: string | null = null;
    let storedSelectedKey: string | null = null;
    try {
      const storedLocale = window.localStorage.getItem(STORAGE_KEYS.locale);
      const normalizedStoredLocale = normalizeLocale(storedLocale);
      if (normalizedStoredLocale) {
        setLocaleState(normalizedStoredLocale);
        if (storedLocale !== normalizedStoredLocale) {
          window.localStorage.setItem(STORAGE_KEYS.locale, normalizedStoredLocale);
        }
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

      const rawSession = window.localStorage.getItem(STORAGE_KEYS.sessionToken);
      if (rawSession && rawSession.trim()) {
        storedSession = rawSession.trim();
        setSessionTokenState(storedSession);
      }

      const rawSelectedKey = window.localStorage.getItem(STORAGE_KEYS.selectedKeyId);
      if (rawSelectedKey && rawSelectedKey.trim()) {
        storedSelectedKey = rawSelectedKey.trim();
        setSelectedKeyIdState(storedSelectedKey);
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }

    setThemeState(resolvedTheme);
    applyThemeToDocument(resolvedTheme);
    setHydrated(true);

    if (storedSession) {
      void loadAccountWithToken(storedSession, storedSelectedKey);
    } else {
      setAuthStatus('unauthenticated');
    }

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
  }, [loadAccountWithToken]);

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

  const setSelectedKeyId = useCallback((keyId: string | null) => {
    setSelectedKeyIdState(keyId);
    try {
      if (keyId) {
        window.localStorage.setItem(STORAGE_KEYS.selectedKeyId, keyId);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.selectedKeyId);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const applyAuthVerify = useCallback(
    (res: AuthVerifyResponse) => {
      const token = res.session_token.trim();
      setSessionTokenState(token);
      setUser(res.user);
      setUserKeys(res.keys);
      setNeedsOnboarding(res.needs_onboarding);
      syncSelectedKey(res.keys, selectedKeyIdState);
      setAuthStatus('authenticated');
      const normalizedUserLocale = normalizeLocale(res.user.locale);
      if (normalizedUserLocale) {
        setLocaleState(normalizedUserLocale);
      }
      try {
        window.localStorage.setItem(STORAGE_KEYS.sessionToken, token);
      } catch {
        // Ignore storage errors.
      }
    },
    [selectedKeyIdState, syncSelectedKey]
  );

  const refreshAccount = useCallback(async (): Promise<AuthMeResponse | null> => {
    return loadAccountWithToken(sessionToken, selectedKeyIdState);
  }, [loadAccountWithToken, sessionToken, selectedKeyIdState]);

  const updateProfile = useCallback(
    async (body: UpdateMeInput): Promise<UpdateMeResponse> => {
      const res = await updateAuthMe(sessionToken, body);
      setUser(res.user);
      setNeedsOnboarding(res.needs_onboarding);
      const normalizedUserLocale = normalizeLocale(res.user.locale);
      if (normalizedUserLocale) {
        setLocaleState(normalizedUserLocale);
      }
      return res;
    },
    [sessionToken]
  );

  const createPersonalKey = useCallback(
    async (name?: string): Promise<UserCreateKeyResponse> => {
      const res = await createMyKey(sessionToken, name);
      setUserKeys((prev) => [res.key, ...prev.filter((k) => k.id !== res.key.id)]);
      setSelectedKeyId(res.key.id);
      return res;
    },
    [sessionToken, setSelectedKeyId]
  );

  const revokePersonalKey = useCallback(
    async (keyId: string): Promise<void> => {
      await revokeMyKey(sessionToken, keyId);
      setUserKeys((prev) => {
        const next = prev.map((k) =>
          k.id === keyId ? { ...k, status: 'revoked', revoked_at: new Date().toISOString() } : k
        );
        const active = next.filter((k) => k.status === 'active');
        if (selectedKeyIdState === keyId) {
          setSelectedKeyId(active[0]?.id ?? null);
        }
        return next;
      });
    },
    [sessionToken, selectedKeyIdState, setSelectedKeyId]
  );

  const logout = useCallback(async () => {
    try {
      await logoutSession(sessionToken);
    } catch {
      // Clear local session regardless of network failure.
    }
    clearSessionState();
  }, [sessionToken, clearSessionState]);

  const activeUserKeys = useMemo(
    () => userKeys.filter((k) => k.status === 'active'),
    [userKeys]
  );

  const effectiveSelectedKeyId = useMemo(() => {
    if (selectedKeyIdState && activeUserKeys.some((k) => k.id === selectedKeyIdState)) {
      return selectedKeyIdState;
    }
    return activeUserKeys[0]?.id ?? null;
  }, [selectedKeyIdState, activeUserKeys]);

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
      authStatus,
      sessionToken,
      user,
      userKeys,
      activeUserKeys,
      selectedKeyId: effectiveSelectedKeyId,
      setSelectedKeyId,
      pendingAccessRequests,
      selfServeEnabled,
      selfServeMaxActiveKeys,
      needsOnboarding,
      applyAuthVerify,
      refreshAccount,
      updateProfile,
      createPersonalKey,
      revokePersonalKey,
      logout,
    }),
    [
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
      authStatus,
      sessionToken,
      user,
      userKeys,
      activeUserKeys,
      effectiveSelectedKeyId,
      setSelectedKeyId,
      pendingAccessRequests,
      selfServeEnabled,
      selfServeMaxActiveKeys,
      needsOnboarding,
      applyAuthVerify,
      refreshAccount,
      updateProfile,
      createPersonalKey,
      revokePersonalKey,
      logout,
    ]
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
