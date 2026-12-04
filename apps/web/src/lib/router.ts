import { useCallback, useEffect, useState } from 'react';

export type AppRoute = 'home' | 'models';

export interface ResolvedRoute {
  route: AppRoute;
  canonicalPath: string;
}

export function resolveRoute(pathname: string): ResolvedRoute {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (normalized === '/models' || normalized === '/modeles') {
    return { route: 'models', canonicalPath: '/models' };
  }
  return { route: 'home', canonicalPath: '/' };
}

function scrollToTarget(hash: string) {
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

export function useRouter() {
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return 'home';
    return resolveRoute(window.location.pathname).route;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncFromLocation = () => {
      const { route: nextRoute, canonicalPath } = resolveRoute(window.location.pathname);
      if (nextRoute === 'models' && window.location.pathname !== canonicalPath) {
        window.history.replaceState(
          null,
          '',
          `${canonicalPath}${window.location.search}${window.location.hash}`
        );
      }
      setRoute(nextRoute);
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  const navigate = useCallback(
    (target: string) => {
      if (typeof window === 'undefined') return;

      const hashIndex = target.indexOf('#');
      const rawPath = hashIndex >= 0 ? target.slice(0, hashIndex) || '/' : target;
      const hash = hashIndex >= 0 ? target.slice(hashIndex) : '';
      const { route: nextRoute, canonicalPath } = resolveRoute(rawPath);
      const nextUrl = `${canonicalPath}${hash}`;
      const currentUrl = `${window.location.pathname}${window.location.hash}`;

      if (currentUrl !== nextUrl) {
        window.history.pushState(null, '', nextUrl);
      }

      const routeChanged = nextRoute !== route;
      setRoute(nextRoute);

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
    [route]
  );

  return { route, navigate };
}
