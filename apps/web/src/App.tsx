import { useCallback, useEffect, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AboutSection } from './components/AboutSection';
import { CloudPage } from './components/CloudPage';
import { DownloadSection } from './components/DownloadSection';
import { EditorialStatement } from './components/EditorialStatement';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { HomeModelComparator } from './components/HomeModelComparator';
import { ModelsPage } from './components/ModelsPage';
import { MomentsSection } from './components/MomentsSection';
import { NavPill } from './components/NavPill';
import { OpenSourceSection } from './components/OpenSourceSection';
import { TranslatePage } from './components/TranslatePage';
import type { Locale } from './i18n/translations';
import {
  getInitialLocale,
  getLocaleFromSearch,
  isLikelyBot,
  saveLocale,
} from './i18n/useLocale';
import { detectPlatform, type DetectedPlatform } from './lib/platform';
import {
  getLocalizedPath,
  resolveRoute,
  scrollToTarget,
  type AppRoute,
} from './lib/router';
import { applyPageSeoToDocument, getPageSeo } from './lib/seo';
import { useTheme } from './lib/theme';
import { useReveal } from './lib/useReveal';

export interface AppProps {
  initialLocale?: Locale;
  initialRoute?: AppRoute;
}

function getInitialLocationState(initialLocale?: Locale, initialRoute?: AppRoute): {
  locale: Locale;
  route: AppRoute;
} {
  if (initialLocale && initialRoute) {
    return { locale: initialLocale, route: initialRoute };
  }
  if (typeof window === 'undefined') {
    return { locale: initialLocale ?? 'fr', route: initialRoute ?? 'home' };
  }
  const resolved = resolveRoute(window.location.pathname, initialLocale ?? 'fr');
  return {
    locale: resolved.locale ?? initialLocale ?? 'fr',
    route: resolved.route,
  };
}

export function App({ initialLocale, initialRoute }: AppProps = {}) {
  const initialState = getInitialLocationState(initialLocale, initialRoute);
  const [locale, setLocaleState] = useState<Locale>(initialState.locale);
  const [route, setRouteState] = useState<AppRoute>(initialState.route);
  const [platform, setPlatform] = useState<DetectedPlatform>('unknown');
  const { theme, toggleTheme } = useTheme();
  const rootRevealRef = useReveal<HTMLDivElement>([route, locale]);

  // Detect OS client-side after mount to guarantee zero SSR hydration mismatch
  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  // Sync URL, query ?lang=, browser preference on bare /, and popstate events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncFromLocation = () => {
      const fromQuery = getLocaleFromSearch(window.location.search);
      const resolved = resolveRoute(window.location.pathname, fromQuery ?? 'fr');
      const bot = isLikelyBot(window.navigator?.userAgent);

      let targetLocale: Locale;
      if (fromQuery) {
        targetLocale = fromQuery;
      } else if (resolved.locale) {
        targetLocale = resolved.locale;
      } else if (!bot) {
        targetLocale = getInitialLocale();
      } else {
        targetLocale = 'fr';
      }

      const targetPath = getLocalizedPath(targetLocale, resolved.route);
      const shouldNormalizeUrl =
        !bot &&
        (window.location.pathname !== targetPath || Boolean(fromQuery));

      if (shouldNormalizeUrl) {
        const params = new URLSearchParams(window.location.search);
        params.delete('lang');
        const remainingSearch = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState(
          null,
          '',
          `${targetPath}${remainingSearch}${window.location.hash}`
        );
      }

      if (fromQuery) {
        saveLocale(fromQuery);
      }

      setLocaleState(targetLocale);
      setRouteState(resolved.route);
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  // Keep <html lang>, <title>, <meta>, canonical, hreflang, and JSON-LD in sync
  useEffect(() => {
    applyPageSeoToDocument(getPageSeo(locale, route));
  }, [locale, route]);

  const setLocale = useCallback(
    (next: Locale) => {
      saveLocale(next);
      setLocaleState(next);

      if (typeof window !== 'undefined') {
        const nextUrl = `${getLocalizedPath(next, route)}${window.location.hash}`;
        const currentUrl = `${window.location.pathname}${window.location.hash}`;
        if (currentUrl !== nextUrl) {
          window.history.pushState(null, '', nextUrl);
        }
      }
    },
    [route]
  );

  const navigate = useCallback(
    (target: string) => {
      if (typeof window === 'undefined') return;

      const hashIndex = target.indexOf('#');
      const rawPath = hashIndex >= 0 ? target.slice(0, hashIndex) || '/' : target;
      const hash = hashIndex >= 0 ? target.slice(hashIndex) : '';
      const resolved = resolveRoute(rawPath, locale);
      const nextLocale = resolved.locale ?? locale;
      const nextPath = getLocalizedPath(nextLocale, resolved.route);
      const nextUrl = `${nextPath}${hash}`;
      const currentUrl = `${window.location.pathname}${window.location.hash}`;

      if (currentUrl !== nextUrl) {
        window.history.pushState(null, '', nextUrl);
        if (hash) {
          window.dispatchEvent(new Event('hashchange'));
        }
      }

      if (nextLocale !== locale) {
        saveLocale(nextLocale);
        setLocaleState(nextLocale);
      }

      const routeChanged = resolved.route !== route;
      setRouteState(resolved.route);

      if (routeChanged) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        if (hash && hash !== '#top') {
          window.requestAnimationFrame(() => {
            scrollToTarget(hash);
          });
        }
      } else {
        scrollToTarget(hash);
      }
    },
    [locale, route]
  );

  return (
    <div id="top" ref={rootRevealRef} className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <NavPill
        locale={locale}
        setLocale={setLocale}
        theme={theme}
        toggleTheme={toggleTheme}
        route={route}
        onNavigate={navigate}
      />
      <main>
        {route === 'translate' ? (
          <TranslatePage
            locale={locale}
            setLocale={setLocale}
            theme={theme}
            toggleTheme={toggleTheme}
            route={route}
            onNavigate={navigate}
          />
        ) : route === 'models' ? (
          <ModelsPage
            locale={locale}
            setLocale={setLocale}
            theme={theme}
            toggleTheme={toggleTheme}
            route={route}
            onNavigate={navigate}
          />
        ) : route === 'cloud' ? (
          <CloudPage
            locale={locale}
            setLocale={setLocale}
            theme={theme}
            toggleTheme={toggleTheme}
            route={route}
            onNavigate={navigate}
          />
        ) : route === 'about' ? (
          <AboutPage
            locale={locale}
            setLocale={setLocale}
            theme={theme}
            toggleTheme={toggleTheme}
            route={route}
            onNavigate={navigate}
          />
        ) : (
          <>
            <Hero
              locale={locale}
              setLocale={setLocale}
              theme={theme}
              toggleTheme={toggleTheme}
              platform={platform}
              route={route}
              onNavigate={navigate}
            />
            <EditorialStatement locale={locale} />
            <MomentsSection locale={locale} onNavigate={navigate} />
            <HomeModelComparator locale={locale} onNavigate={navigate} />
            <DownloadSection locale={locale} platform={platform} onNavigate={navigate} />
            <OpenSourceSection locale={locale} onNavigate={navigate} />
            <AboutSection locale={locale} onNavigate={navigate} />
            <FaqSection locale={locale} />
          </>
        )}
      </main>
      <Footer
        locale={locale}
        setLocale={setLocale}
        theme={theme}
        toggleTheme={toggleTheme}
        route={route}
        onNavigate={navigate}
      />
    </div>
  );
}

export default App;
