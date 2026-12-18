import { isLocale, type Locale } from '../i18n/translations';

export type AppRoute = 'home' | 'study' | 'study-admin';

export interface ResolvedRoute {
  route: AppRoute;
  /** Explicit locale prefix found in pathname, or null for unprefixed paths (`/`, `/etude`, `/study`, etc.). */
  locale: Locale | null;
  /** Canonical path with locale prefix and trailing slash. */
  canonicalPath: string;
  /** True when the pathname is the bare root `/`. */
  isRoot: boolean;
}

export function getLocalizedPath(locale: Locale, route: AppRoute, hash = ''): string {
  let base: string;
  if (route === 'study') {
    base = locale === 'en' ? '/en/study/' : '/fr/etude/';
  } else if (route === 'study-admin') {
    base = locale === 'en' ? '/en/study/admin/' : '/fr/etude/admin/';
  } else {
    base = `/${locale}/`;
  }
  if (!hash) return base;
  const normalizedHash = hash.startsWith('#') ? hash : `#${hash}`;
  return `${base}${normalizedHash}`;
}

function isStudySegment(segment: string): boolean {
  return segment === 'etude' || segment === 'study';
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

  // Locale-prefixed paths (/fr/..., /en/..., and legacy /br/... -> /fr/)
  if (isLocale(first) || first === 'br') {
    const resolvedLocale: Locale = first === 'br' ? 'fr' : first;
    const second = segments[1] ?? '';
    const third = segments[2] ?? '';

    if (isStudySegment(second)) {
      if (third === 'admin') {
        return {
          route: 'study-admin',
          locale: resolvedLocale,
          canonicalPath: getLocalizedPath(resolvedLocale, 'study-admin'),
          isRoot: false,
        };
      }
      return {
        route: 'study',
        locale: resolvedLocale,
        canonicalPath: getLocalizedPath(resolvedLocale, 'study'),
        isRoot: false,
      };
    }

    // Any legacy sub-route (/fr/models, /en/cloud, /fr/about, /en/translate, /br/*) redirects to home
    return {
      route: 'home',
      locale: resolvedLocale,
      canonicalPath: getLocalizedPath(resolvedLocale, 'home'),
      isRoot: false,
    };
  }

  // Unprefixed study routes (/etude, /etude/admin, /study, /study/admin)
  if (isStudySegment(first)) {
    const inferredLocale: Locale | null = first === 'study' ? 'en' : null;
    const effectiveLocale = inferredLocale ?? fallbackLocale;
    if (segments[1] === 'admin') {
      return {
        route: 'study-admin',
        locale: inferredLocale,
        canonicalPath: getLocalizedPath(effectiveLocale, 'study-admin'),
        isRoot: false,
      };
    }
    return {
      route: 'study',
      locale: inferredLocale,
      canonicalPath: getLocalizedPath(effectiveLocale, 'study'),
      isRoot: false,
    };
  }

  // Any legacy or unknown path (/models, /modeles, /cloud, /api, /about, /translate, /troer, etc.) -> home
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
