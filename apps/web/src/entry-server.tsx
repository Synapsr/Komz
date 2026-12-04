import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import type { Locale } from './i18n/translations';
import type { AppRoute } from './lib/router';
import { getPageSeo, renderSeoHeadTags, type PageSeo } from './lib/seo';

export interface PrerenderResult {
  html: string;
  headTags: string;
  seo: PageSeo;
}

export function renderPage(locale: Locale, route: AppRoute): PrerenderResult {
  const html = renderToString(
    <StrictMode>
      <App initialLocale={locale} initialRoute={route} />
    </StrictMode>
  );
  const seo = getPageSeo(locale, route);
  const headTags = renderSeoHeadTags(seo);
  return { html, headTags, seo };
}
