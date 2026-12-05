/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import llmsFullTxt from '../../public/llms-full.txt?raw';
import llmsTxt from '../../public/llms.txt?raw';
import ogImageUrl from '../../public/og-image.png?url';
import robotsTxt from '../../public/robots.txt?raw';
import serveJsonRaw from '../../public/serve.json?raw';
import sitemapXml from '../../public/sitemap.xml?raw';
import { renderPage } from '../entry-server';
import { SUPPORTED_LOCALES, t, type Locale } from '../i18n/translations';
import { getLocalizedPath, resolveRoute, type AppRoute } from '../lib/router';
import { getPageSeo, SITE_ORIGIN } from '../lib/seo';

describe('multilingual prefix routing', () => {
  it('resolves canonical /fr/, /br/, /en/ and /models/ routes plus aliases', () => {
    expect(resolveRoute('/')).toEqual({
      route: 'home',
      locale: null,
      canonicalPath: '/fr/',
      isRoot: true,
    });
    expect(resolveRoute('/fr/')).toEqual({
      route: 'home',
      locale: 'fr',
      canonicalPath: '/fr/',
      isRoot: false,
    });
    expect(resolveRoute('/br')).toEqual({
      route: 'home',
      locale: 'br',
      canonicalPath: '/br/',
      isRoot: false,
    });
    expect(resolveRoute('/en/')).toEqual({
      route: 'home',
      locale: 'en',
      canonicalPath: '/en/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/models/')).toEqual({
      route: 'models',
      locale: 'fr',
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/modeles/')).toEqual({
      route: 'models',
      locale: 'fr',
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/br/patromou/')).toEqual({
      route: 'models',
      locale: 'br',
      canonicalPath: '/br/models/',
      isRoot: false,
    });
    expect(resolveRoute('/en/models')).toEqual({
      route: 'models',
      locale: 'en',
      canonicalPath: '/en/models/',
      isRoot: false,
    });
    expect(resolveRoute('/models')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/modeles/')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
  });

  it('builds localized paths with optional hash anchors', () => {
    expect(getLocalizedPath('br', 'home')).toBe('/br/');
    expect(getLocalizedPath('br', 'home', '#faq')).toBe('/br/#faq');
    expect(getLocalizedPath('fr', 'models')).toBe('/fr/models/');
    expect(getLocalizedPath('en', 'models')).toBe('/en/models/');
  });
});

describe('SSR prerendering, SEO head tags, and Schema.org JSON-LD', () => {
  const routes: readonly AppRoute[] = ['home', 'models'];
  const expectedHomeCopy: Record<Locale, string> = {
    fr: 'Télécharger',
    br: 'Pellgargañ',
    en: 'Download',
  };
  const expectedModelsCopy: Record<Locale, string> = {
    fr: 'Trois modèles ouverts',
    br: 'Tri fatrom digor',
    en: 'Three open models',
  };

  for (const locale of SUPPORTED_LOCALES) {
    for (const route of routes) {
      it(`prerenders complete localized HTML, canonical, hreflang, and JSON-LD for /${locale}/${route === 'models' ? 'models/' : ''}`, () => {
        const { html, headTags, seo } = renderPage(locale, route);
        const expectedCanonical = `${SITE_ORIGIN}${getLocalizedPath(locale, route)}`;

        expect(html.length).toBeGreaterThan(2000);
        expect(html).toContain(route === 'home' ? expectedHomeCopy[locale] : expectedModelsCopy[locale]);

        // Crawlable language links exist in static HTML
        expect(html).toContain(`href="${getLocalizedPath('fr', route)}"`);
        expect(html).toContain(`href="${getLocalizedPath('br', route)}"`);
        expect(html).toContain(`href="${getLocalizedPath('en', route)}"`);

        // Head metadata
        expect(seo.canonicalUrl).toBe(expectedCanonical);
        expect(headTags).toContain(`<title>${seo.title}</title>`);
        expect(headTags).toContain(`<link rel="canonical" href="${expectedCanonical}" />`);
        expect(headTags).toContain('hreflang="fr"');
        expect(headTags).toContain('hreflang="br"');
        expect(headTags).toContain('hreflang="en"');
        expect(headTags).toContain('hreflang="x-default"');
        expect(headTags).toContain('property="og:image" content="https://komz.synapsr.io/og-image.png"');
        expect(headTags).toContain('name="twitter:card" content="summary_large_image"');
        expect(headTags).toContain('type="text/markdown" href="https://komz.synapsr.io/llms.txt"');

        // JSON-LD validity & required @graph types
        const jsonLdMatch = headTags.match(
          /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/
        );
        expect(jsonLdMatch).not.toBeNull();
        const parsed = JSON.parse(jsonLdMatch![1]) as {
          '@context': string;
          '@graph': Array<{ '@type': string; mainEntity?: Array<{ name: string }> }>;
        };
        expect(parsed['@context']).toBe('https://schema.org');
        const types = parsed['@graph'].map((node) => node['@type']);

        if (route === 'home') {
          expect(types).toContain('WebSite');
          expect(types).toContain('Organization');
          expect(types).toContain('SoftwareApplication');
          expect(types).toContain('FAQPage');

          const faqNode = parsed['@graph'].find((node) => node['@type'] === 'FAQPage');
          expect(faqNode?.mainEntity).toHaveLength(6);
          expect(faqNode?.mainEntity?.[0].name).toBe(t(locale, 'faq.q1'));
          expect(html).toContain(t(locale, 'faq.q1'));
          expect(html).toContain(t(locale, 'faq.a6'));
        } else {
          expect(types).toContain('WebPage');
          expect(types).toContain('BreadcrumbList');
          expect(types).toContain('TechArticle');
          expect(types).toContain('SoftwareSourceCode');
          expect(types).toContain('Dataset');
        }
      });
    }
  }

  it('produces valid SEO structures via getPageSeo', () => {
    const brHome = getPageSeo('br', 'home');
    expect(brHome.ogLocale).toBe('br_FR');
    expect(brHome.alternates.map((a) => a.hreflang)).toEqual(['fr', 'br', 'en', 'x-default']);
  });
});

describe('SEO and GEO static assets', () => {
  it('allows search engines and AI crawlers in robots.txt and references sitemap.xml', () => {
    for (const bot of [
      'Googlebot',
      'Bingbot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'GPTBot',
      'ClaudeBot',
      'Claude-Web',
      'PerplexityBot',
      'Google-Extended',
      'Applebot',
      'DuckDuckBot',
    ]) {
      expect(robotsTxt).toContain(`User-agent: ${bot}`);
    }
    expect(robotsTxt).toContain('Sitemap: https://komz.synapsr.io/sitemap.xml');
  });

  it('lists all 6 canonical URLs with complete hreflang alternates in sitemap.xml', () => {
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');

    const canonicalUrls = [
      'https://komz.synapsr.io/fr/',
      'https://komz.synapsr.io/br/',
      'https://komz.synapsr.io/en/',
      'https://komz.synapsr.io/fr/models/',
      'https://komz.synapsr.io/br/models/',
      'https://komz.synapsr.io/en/models/',
    ];

    for (const url of canonicalUrls) {
      expect(sitemapXml).toContain(`<loc>${url}</loc>`);
    }
    expect((sitemapXml.match(/hreflang="fr"/g) ?? []).length).toBe(6);
    expect((sitemapXml.match(/hreflang="br"/g) ?? []).length).toBe(6);
    expect((sitemapXml.match(/hreflang="en"/g) ?? []).length).toBe(6);
    expect((sitemapXml.match(/hreflang="x-default"/g) ?? []).length).toBe(6);
  });

  it('provides concise llms.txt and comprehensive factual llms-full.txt with verified metrics', () => {
    expect(llmsTxt).toContain('# Komz');
    expect(llmsTxt).toContain('https://komz.synapsr.io/fr/');
    expect(llmsTxt).toContain('https://komz.synapsr.io/br/');
    expect(llmsTxt).toContain('https://komz.synapsr.io/en/');
    expect(llmsTxt).toContain('https://komz.synapsr.io/llms-full.txt');

    expect(llmsTxt).toContain('Komz Mini v4');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/komz-mini-v4');

    expect(llmsFullTxt).toContain('Komz Mini v4');
    expect(llmsFullTxt).toContain('Komz Mini v3');
    expect(llmsFullTxt).toContain('Komz Pro v3');
    expect(llmsFullTxt).toContain('Komz Max v4');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-mini-v4');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-max-v4');
    expect(llmsFullTxt).toContain('14.48%');
    expect(llmsFullTxt).toContain('45.53%');
    expect(llmsFullTxt).toContain('4.91%');
    expect(llmsFullTxt).toContain('177.8 MB');
    expect(llmsFullTxt).toContain('125.5× RT');
    expect(llmsFullTxt).toContain('18.26%');
    expect(llmsFullTxt).toContain('9.84%');
    expect(llmsFullTxt).toContain('44.48%');
    expect(llmsFullTxt).toContain('18.47%');
    expect(llmsFullTxt).toContain('7.79%');
    expect(llmsFullTxt).toContain('10.33%');
    expect(llmsFullTxt).toContain('25.2× RT');
    expect(llmsFullTxt).toContain('13.0%');
    expect(llmsFullTxt).toContain('Synapsr');
    expect(llmsFullTxt).toContain('Lumy');
    expect(llmsFullTxt).toContain('Apache-2.0');
    expect(llmsFullTxt).toContain('Bro-Naoned');
  });

  it('exposes og-image.png and configures serve.json rewrites and markdown headers', () => {
    expect(ogImageUrl).toBeTruthy();

    const serveConfig = JSON.parse(serveJsonRaw) as {
      rewrites: Array<{ source: string; destination: string }>;
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };

    const rewriteSources = serveConfig.rewrites.map((r) => r.source);
    for (const requiredRoute of [
      '/fr',
      '/fr/',
      '/br',
      '/br/',
      '/en',
      '/en/',
      '/fr/models',
      '/fr/modeles',
      '/br/models',
      '/br/patromou',
      '/en/models',
      '/models',
      '/modeles',
    ]) {
      expect(rewriteSources).toContain(requiredRoute);
    }

    for (const mdPath of ['/llms.txt', '/llms-full.txt']) {
      const rule = serveConfig.headers.find((h) => h.source === mdPath);
      expect(rule, `missing headers rule for ${mdPath}`).toBeDefined();
      const map = Object.fromEntries((rule?.headers ?? []).map((h) => [h.key, h.value]));
      expect(map['Content-Type']).toBe('text/markdown; charset=utf-8');
      expect(map['Access-Control-Allow-Origin']).toBe('*');
    }
  });
});
