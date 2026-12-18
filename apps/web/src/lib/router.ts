import { isLocale, type Locale } from '../i18n/translations';

export type AppRoute = 'home' | 'translate' | 'models' | 'cloud' | 'about';

export interface ResolvedRoute {
  route: AppRoute;
  /** Explicit locale prefix found in pathname, or null for unprefixed paths (`/`, `/translate`, `/models`, `/modeles`, `/cloud`, `/api`, `/about`). */
  locale: Locale | null;
  /** Canonical path with locale prefix and trailing slash (e.g. `/fr/`, `/fr/translate/`, `/fr/models/`, `/en/cloud/`, `/fr/about/`). */
  canonicalPath: string;
  /** True when the pathname is the bare root `/`. */
  isRoot: boolean;
}

export function getLocalizedPath(locale: Locale, route: AppRoute, hash = ''): string {
  const base =
    route === 'translate'
      ? `/${locale}/translate/`
      : route === 'models'
        ? `/${locale}/models/`
        : route === 'cloud'
          ? `/${locale}/cloud/`
          : route === 'about'
            ? `/${locale}/about/`
            : `/${locale}/`;
  if (!hash) return base;
  const normalizedHash = hash.startsWith('#') ? hash : `#${hash}`;
  return `${base}${normalizedHash}`;
}

function isTranslateSegment(segment: string): boolean {
  return (
    segment === 'translate' ||
    segment === 'traduire' ||
    segment === 'trein' ||
    segment === 'troer'
  );
}

function isModelsSegment(segment: string): boolean {
  return segment === 'models' || segment === 'modeles' || segment === 'patromou';
}

function isCloudSegment(segment: string): boolean {
  return segment === 'cloud' || segment === 'api';
}

function isAboutSegment(segment: string): boolean {
  return (
    segment === 'about' ||
    segment === 'qui-sommes-nous' ||
    segment === 'a-propos' ||
    segment === 'diwar-benn'
  );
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

  if (isLocale(first) || first === 'br') {
    const resolvedLocale: Locale = first === 'br' ? 'fr' : first;
    const rest = segments[1] ?? '';
    if (isTranslateSegment(rest)) {
      return {
        route: 'translate',
        locale: resolvedLocale,
        canonicalPath: getLocalizedPath(resolvedLocale, 'translate'),
        isRoot: false,
      };
    }
    if (isModelsSegment(rest)) {
      return {
        route: 'models',
        locale: resolvedLocale,
        canonicalPath: getLocalizedPath(resolvedLocale, 'models'),
        isRoot: false,
      };
    }
    if (isCloudSegment(rest)) {
      return {
        route: 'cloud',
        locale: resolvedLocale,
        canonicalPath: getLocalizedPath(resolvedLocale, 'cloud'),
        isRoot: false,
      };
    }
    if (isAboutSegment(rest)) {
      return {
        route: 'about',
        locale: resolvedLocale,
        canonicalPath: getLocalizedPath(resolvedLocale, 'about'),
        isRoot: false,
      };
    }
    return {
      route: 'home',
      locale: resolvedLocale,
      canonicalPath: getLocalizedPath(resolvedLocale, 'home'),
      isRoot: false,
    };
  }

  if (isTranslateSegment(first)) {
    return {
      route: 'translate',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'translate'),
      isRoot: false,
    };
  }

  if (isModelsSegment(first)) {
    return {
      route: 'models',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'models'),
      isRoot: false,
    };
  }

  if (isCloudSegment(first)) {
    return {
      route: 'cloud',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'cloud'),
      isRoot: false,
    };
  }

  if (isAboutSegment(first)) {
    return {
      route: 'about',
      locale: null,
      canonicalPath: getLocalizedPath(fallbackLocale, 'about'),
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
