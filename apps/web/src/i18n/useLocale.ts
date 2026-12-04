import { useEffect, useState } from 'react';
import type { AppRoute } from '../lib/router';
import { isLocale, t, type Locale } from './translations';

const STORAGE_KEY = 'komz-web-locale';

const OG_LOCALE: Record<Locale, string> = {
  fr: 'fr_FR',
  br: 'br_FR',
  en: 'en_US',
};

export interface LocaleNavigatorLike {
  language?: string;
  languages?: readonly string[];
}

/**
 * Resolves a browser language list to a supported Komz locale:
 * - `br*` -> `'br'`
 * - `fr*` -> `'fr'`
 * - otherwise -> `'en'`
 */
export function detectBrowserLocale(nav?: LocaleNavigatorLike | null): Locale {
  const source: LocaleNavigatorLike | undefined =
    nav === undefined
      ? typeof navigator !== 'undefined'
        ? (navigator as LocaleNavigatorLike)
        : undefined
      : (nav ?? undefined);

  if (!source) return 'en';

  const candidates: string[] = [];
  if (Array.isArray(source.languages) && source.languages.length > 0) {
    candidates.push(...source.languages);
  }
  if (source.language) {
    candidates.push(source.language);
  }

  for (const rawTag of candidates) {
    const tag = rawTag.trim().toLowerCase();
    if (!tag) continue;
    if (tag === 'br' || tag.startsWith('br-') || tag.startsWith('br_')) {
      return 'br';
    }
    if (tag === 'fr' || tag.startsWith('fr-') || tag.startsWith('fr_')) {
      return 'fr';
    }
    if (tag === 'en' || tag.startsWith('en-') || tag.startsWith('en_')) {
      return 'en';
    }
  }

  return 'en';
}

export function getLocaleFromSearch(search: string): Locale | null {
  try {
    const raw = new URLSearchParams(search).get('lang')?.trim().toLowerCase();
    if (raw && isLocale(raw)) {
      return raw;
    }
  } catch {
    // Ignore malformed query strings
  }
  return null;
}

export function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'fr';

  const fromQuery = getLocaleFromSearch(window.location.search);
  if (fromQuery) {
    return fromQuery;
  }

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && isLocale(saved)) {
      return saved;
    }
  } catch {
    // Ignore restricted storage access
  }

  return detectBrowserLocale(window.navigator);
}

export function useLocale(route: AppRoute = 'home') {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;

    const title =
      route === 'models' ? t(locale, 'models.meta.title') : t(locale, 'meta.title');
    const description =
      route === 'models' ? t(locale, 'models.meta.description') : t(locale, 'meta.description');
    const ogTitleValue =
      route === 'models'
        ? t(locale, 'models.meta.title')
        : `Komz — ${t(locale, 'hero.titleBefore')}${t(locale, 'hero.titleHighlight')}${t(locale, 'hero.titleAfter')}`;

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', description);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', ogTitleValue);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', description);
    }
    const ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogLocale) {
      ogLocale.setAttribute('content', OG_LOCALE[locale]);
    }
  }, [locale, route]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  return { locale, setLocale };
}
