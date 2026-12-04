import { useEffect, useState } from 'react';
import type { AppRoute } from '../lib/router';
import { t, type Locale } from './translations';

const STORAGE_KEY = 'komz-web-locale';

export function getInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'fr';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'fr' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore restricted storage access
  }
  // French is the default landing page language
  return 'fr';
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
