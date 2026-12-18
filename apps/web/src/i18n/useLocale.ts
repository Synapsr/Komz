import { isLocale, type Locale } from './translations';

const STORAGE_KEY = 'komz-web-locale';

export interface LocaleNavigatorLike {
  language?: string;
  languages?: readonly string[];
  userAgent?: string;
}

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|bingpreview|googlebot|bingbot|duckduckbot|qwantify|yandex|baiduspider|facebookexternalhit|twitterbot|linkedinbot|slackbot|whatsapp|telegrambot|oai-searchbot|chatgpt-user|gptbot|claudebot|claude-web|perplexitybot|applebot|google-extended/i;

export function isLikelyBot(userAgent?: string): boolean {
  if (!userAgent) return false;
  return BOT_UA_PATTERN.test(userAgent);
}

/**
 * Resolves a browser language list to a supported Komz locale:
 * - `br*` -> `'fr'`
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
      return 'fr';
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
    if (!raw) return null;
    if (raw === 'br' || raw.startsWith('br-') || raw.startsWith('br_')) {
      return 'fr';
    }
    if (isLocale(raw)) {
      return raw;
    }
  } catch {
    // Ignore malformed query strings
  }
  return null;
}

export function getSavedLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)?.trim().toLowerCase();
    if (!saved) return null;
    if (saved === 'br' || saved.startsWith('br-') || saved.startsWith('br_')) {
      window.localStorage.setItem(STORAGE_KEY, 'fr');
      return 'fr';
    }
    if (isLocale(saved)) {
      return saved;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

export function saveLocale(next: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage errors
  }
}

export function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'fr';

  const fromQuery = getLocaleFromSearch(window.location.search);
  if (fromQuery) {
    return fromQuery;
  }

  const saved = getSavedLocale();
  if (saved) {
    return saved;
  }

  return detectBrowserLocale(window.navigator);
}
