import { isLocale, type Locale } from '../i18n/translations';

export type AppRoute = 'home' | 'models';

export interface ResolvedRoute {
  route: AppRoute;
  /** Explicit locale prefix found in pathname, or null for unprefixed paths (`/`, `/models`, `/modeles`). */
  locale: Locale | null;
  /** Canonical path with locale prefix and trailing slash (e.g. `/fr/`, `/br/models/`). */
  canonicalPath: string;
  /** True when the pathname is the bare root `/`. */
  isRoot: boolean;
}

export function getLocalizedPath(locale: Locale, route: AppRoute, hash = ''): string {
  const base = route === 'models' ? `/${locale}/models/` : `/${locale}/`;
  if (!hash) return base;
  const normalizedHash = hash.startsWith('#') ? hash : `#${hash}`;
  return `${base}${normalizedHash}`;
}

export function resolveRoute(pathname: string, fallbackLocale: Locale = 'fr'): ResolvedRoute {
  const normalized = pathname.trim().toLowerCase().replace(/\/+/g, '/');
  const trimmed = normalized.replace(/^\/|\/$/g, '');

  if (!trimmed) {
    return {
      route: 'home',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'home'),
      isRoot: true,
    };
  }

  const segments = trimmed.split('/');
  const first = segments[0];

  if (isLocale(first)) {
    const rest = segments[1] ?? '';
    if (rest === 'models' || rest === 'modeles' || rest === 'patromou') {
      return {
        route: 'models',
        locale: first,
        canonicalPath: getLocalizedPath(first, 'models'),
        isRoot: false,
      };
    }
    return {
      route: 'home',
      locale: first,
      canonicalPath: getLocalizedPath(first, 'home'),
      isRoot: false,
    };
  }

  if (first === 'models' || first === 'modeles' || first === 'patromou') {
    return {
      route: 'models',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'models'),
      isRoot: false,
    };
  }

  return {
    route: 'home',
    locale: null,
    canonicalPath: getLocalizedPath(fallbackLocale, 'home'),
    isRoot: false,
  };
}

export function scrollToTarget(hash: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (hash && hash !== '#top') {
    const id = hash.slice(1);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      return;
    }
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}
