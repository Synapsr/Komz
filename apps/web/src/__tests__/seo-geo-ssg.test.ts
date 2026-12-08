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
    expect(resolveRoute('/cloud')).toEqual({
      route: 'cloud',
      locale: null,
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/api/')).toEqual({
      route: 'cloud',
      locale: null,
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/cloud/')).toEqual({
      route: 'cloud',
      locale: 'fr',
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/br/cloud')).toEqual({
      route: 'cloud',
      locale: 'br',
      canonicalPath: '/br/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/en/cloud/')).toEqual({
      route: 'cloud',
      locale: 'en',
      canonicalPath: '/en/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/about')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/qui-sommes-nous/')).toEqual({
      route: 'about',
      locale: null,
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/about/')).toEqual({
      route: 'about',
      locale: 'fr',
      canonicalPath: '/fr/about/',
      isRoot: false,
    });
    expect(resolveRoute('/br/diwar-benn/')).toEqual({
      route: 'about',
      locale: 'br',
      canonicalPath: '/br/about/',
      isRoot: false,
    });
    expect(resolveRoute('/en/about/')).toEqual({
      route: 'about',
      locale: 'en',
      canonicalPath: '/en/about/',
      isRoot: false,
    });
    expect(resolveRoute('/translate')).toEqual({
      route: 'translate',
      locale: null,
      canonicalPath: '/fr/translate/',
      isRoot: false,
    });
    expect(resolveRoute('/traduire/')).toEqual({
      route: 'translate',
      locale: null,
      canonicalPath: '/fr/translate/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/translate/')).toEqual({
      route: 'translate',
      locale: 'fr',
      canonicalPath: '/fr/translate/',
      isRoot: false,
    });
    expect(resolveRoute('/br/trein/')).toEqual({
      route: 'translate',
      locale: 'br',
      canonicalPath: '/br/translate/',
      isRoot: false,
    });
    expect(resolveRoute('/en/translate/')).toEqual({
      route: 'translate',
      locale: 'en',
      canonicalPath: '/en/translate/',
      isRoot: false,
    });
  });

  it('builds localized paths with optional hash anchors', () => {
    expect(getLocalizedPath('br', 'home')).toBe('/br/');
    expect(getLocalizedPath('br', 'home', '#faq')).toBe('/br/#faq');
    expect(getLocalizedPath('fr', 'translate')).toBe('/fr/translate/');
    expect(getLocalizedPath('br', 'translate')).toBe('/br/translate/');
    expect(getLocalizedPath('en', 'translate')).toBe('/en/translate/');
    expect(getLocalizedPath('fr', 'models')).toBe('/fr/models/');
    expect(getLocalizedPath('en', 'models')).toBe('/en/models/');
    expect(getLocalizedPath('fr', 'cloud')).toBe('/fr/cloud/');
    expect(getLocalizedPath('br', 'cloud', '#request-access')).toBe('/br/cloud/#request-access');
    expect(getLocalizedPath('en', 'cloud')).toBe('/en/cloud/');
    expect(getLocalizedPath('fr', 'about')).toBe('/fr/about/');
    expect(getLocalizedPath('br', 'about')).toBe('/br/about/');
    expect(getLocalizedPath('en', 'about')).toBe('/en/about/');
  });
});

describe('SSR prerendering, SEO head tags, and Schema.org JSON-LD', () => {
  const routes: readonly AppRoute[] = ['home', 'translate', 'models', 'cloud', 'about'];
  const expectedHomeCopy: Record<Locale, string> = {
    fr: 'Télécharger',
    br: 'Pellgargañ',
    en: 'Download',
  };
  const expectedTranslateCopy: Record<Locale, string> = {
    fr: 'Essayez Troer en direct',
    br: 'Esaeit Troer war-eeun',
    en: 'Try Troer live',
  };
  const expectedModelsCopy: Record<Locale, string> = {
    fr: 'Parler → Écrire',
    br: 'Komz → Skrivañ',
    en: 'Speak → Write',
  };
  const expectedCloudCopy: Record<Locale, string> = {
    fr: 'api.komz.bzh',
    br: 'Ar vouezh vrezhonek er produiñ',
    en: 'Breton speech AI in production',
  };
  const expectedAboutCopy: Record<Locale, string> = {
    fr: 'Des passionnés de tech',
    br: 'Tud tomm ouzh an deknologiezh',
    en: 'Tech builders who',
  };

  for (const locale of SUPPORTED_LOCALES) {
    for (const route of routes) {
      it(`prerenders complete localized HTML, canonical, hreflang, and JSON-LD for /${locale}/${route === 'home' ? '' : `${route}/`}`, () => {
        const { html, headTags, seo } = renderPage(locale, route);
        const expectedCanonical = `${SITE_ORIGIN}${getLocalizedPath(locale, route)}`;

        expect(html.length).toBeGreaterThan(2000);
        expect(html).toContain(
          route === 'home'
            ? expectedHomeCopy[locale]
            : route === 'translate'
              ? expectedTranslateCopy[locale]
              : route === 'models'
                ? expectedModelsCopy[locale]
                : route === 'cloud'
                  ? expectedCloudCopy[locale]
                  : expectedAboutCopy[locale]
        );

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
        expect(headTags).toContain('property="og:image" content="https://komz.bzh/og-image.png"');
        expect(headTags).toContain('name="twitter:card" content="summary_large_image"');
        expect(headTags).toContain('type="text/markdown" href="https://komz.bzh/llms.txt"');

        // JSON-LD validity & required @graph types
        const jsonLdMatch = headTags.match(
          /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/
        );
        expect(jsonLdMatch).not.toBeNull();
        const parsed = JSON.parse(jsonLdMatch![1]) as {
          '@context': string;
          '@graph': Array<{
            '@type': string;
            mainEntity?: Array<{ name: string }>;
            offers?: Array<{ '@type': string; price?: string }>;
          }>;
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
        } else if (route === 'translate') {
          expect(types).toContain('WebPage');
          expect(types).toContain('WebApplication');
          expect(types).toContain('BreadcrumbList');
        } else if (route === 'models') {
          expect(types).toContain('WebPage');
          expect(types).toContain('BreadcrumbList');
          expect(types).toContain('TechArticle');
          expect(types).toContain('SoftwareSourceCode');
          expect(types).toContain('Dataset');
        } else if (route === 'cloud') {
          expect(types).toContain('WebPage');
          expect(types).toContain('BreadcrumbList');
          expect(types).toContain('WebAPI');

          const webApiNode = parsed['@graph'].find((node) => node['@type'] === 'WebAPI');
          expect(webApiNode?.offers).toHaveLength(2);
          expect(webApiNode?.offers?.[0]['@type']).toBe('Offer');
          expect(webApiNode?.offers?.[0].price).toBe('0');
          expect(webApiNode?.offers?.[1]['@type']).toBe('Offer');
        } else {
          expect(types).toContain('WebSite');
          expect(types).toContain('Organization');
          expect(types).toContain('AboutPage');
          expect(types).toContain('BreadcrumbList');
          expect(html).toContain('/images/team.jpg');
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
    expect(robotsTxt).toContain('Sitemap: https://komz.bzh/sitemap.xml');
  });

  it('lists all 15 canonical URLs with complete hreflang alternates in sitemap.xml', () => {
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');

    const canonicalUrls = [
      'https://komz.bzh/fr/',
      'https://komz.bzh/br/',
      'https://komz.bzh/en/',
      'https://komz.bzh/fr/models/',
      'https://komz.bzh/br/models/',
      'https://komz.bzh/en/models/',
      'https://komz.bzh/fr/cloud/',
      'https://komz.bzh/br/cloud/',
      'https://komz.bzh/en/cloud/',
      'https://komz.bzh/fr/about/',
      'https://komz.bzh/br/about/',
      'https://komz.bzh/en/about/',
      'https://komz.bzh/fr/translate/',
      'https://komz.bzh/br/translate/',
      'https://komz.bzh/en/translate/',
    ];

    for (const url of canonicalUrls) {
      expect(sitemapXml).toContain(`<loc>${url}</loc>`);
    }
    expect((sitemapXml.match(/hreflang="fr"/g) ?? []).length).toBe(15);
    expect((sitemapXml.match(/hreflang="br"/g) ?? []).length).toBe(15);
    expect((sitemapXml.match(/hreflang="en"/g) ?? []).length).toBe(15);
    expect((sitemapXml.match(/hreflang="x-default"/g) ?? []).length).toBe(15);
  });

  it('provides concise llms.txt and comprehensive factual llms-full.txt with verified metrics', () => {
    expect(llmsTxt).toContain('# Komz');
    expect(llmsTxt).toContain('https://komz.bzh/fr/');
    expect(llmsTxt).toContain('https://komz.bzh/br/');
    expect(llmsTxt).toContain('https://komz.bzh/en/');
    expect(llmsTxt).toContain('https://komz.bzh/fr/cloud/');
    expect(llmsTxt).toContain('https://komz.bzh/br/cloud/');
    expect(llmsTxt).toContain('https://komz.bzh/en/cloud/');
    expect(llmsTxt).toContain('https://api.komz.bzh');
    expect(llmsTxt).toContain('https://console.komz.bzh');
    expect(llmsTxt).toContain('https://komz.bzh/llms-full.txt');

    expect(llmsTxt).toContain('Komz Mini v4');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/komz-mini-v4');
    expect(llmsTxt).toContain('Komz Pro v4');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/komz-pro-v4');
    expect(llmsTxt).toContain('Komz-TTS Max v1');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(llmsTxt).toContain('Komz-TTS Mini v1');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/komz-tts-mini-v1');
    expect(llmsTxt).toContain('Troer Max v4');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/troer-max-v4');
    expect(llmsTxt).toContain('Troer Pro v1');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/troer-pro-v1');
    expect(llmsTxt).toContain('Troer Mini v2');
    expect(llmsTxt).toContain('https://huggingface.co/Synapsr/troer-mini-v2');
    expect(llmsTxt).toContain('63.73 chrF++');
    expect(llmsTxt).toContain('https://komz.bzh/fr/translate/');
    expect(llmsTxt).toContain('86.3 / 100');

    expect(llmsFullTxt).toContain('Komz Mini v4');
    expect(llmsFullTxt).toContain('Komz Pro v4');
    expect(llmsFullTxt).toContain('Komz Mini v3');
    expect(llmsFullTxt).toContain('Komz Pro v3');
    expect(llmsFullTxt).toContain('Komz Max v5');
    expect(llmsFullTxt).toContain('Komz Max v4');
    expect(llmsFullTxt).toContain('Komz-TTS Max v1');
    expect(llmsFullTxt).toContain('Komz-TTS Mini v1');
    expect(llmsFullTxt).toContain('Troer Max v4');
    expect(llmsFullTxt).toContain('Troer Pro v1');
    expect(llmsFullTxt).toContain('Troer Mini v2');
    expect(llmsFullTxt).toContain('Troer Max v3');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-tts-mini-v1');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/troer-max-v4');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/troer-pro-v1');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/troer-mini-v2');
    expect(llmsFullTxt).toContain('86.3 / 100');
    expect(llmsFullTxt).toContain('10.29% WER');
    expect(llmsFullTxt).toContain('0.826');
    expect(llmsFullTxt).toContain('418 MB');
    expect(llmsFullTxt).toContain('63.73');
    expect(llmsFullTxt).toContain('68.74');
    expect(llmsFullTxt).toContain('49.30');
    expect(llmsFullTxt).toContain('48.44');
    expect(llmsFullTxt).toContain('Portail OPAB (éd. 2026)');
    expect(llmsFullTxt).toContain('Google Translate');
    expect(llmsFullTxt).toContain('https://api.komz.bzh');
    expect(llmsFullTxt).toContain('https://console.komz.bzh');
    expect(llmsFullTxt).toContain('https://komz.bzh/fr/cloud/');
    expect(llmsFullTxt).toContain('https://komz.bzh/br/cloud/');
    expect(llmsFullTxt).toContain('https://komz.bzh/en/cloud/');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-mini-v4');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-pro-v4');
    expect(llmsFullTxt).toContain('https://huggingface.co/Synapsr/komz-max-v5');
    expect(llmsFullTxt).toContain('14.42%');
    expect(llmsFullTxt).toContain('14.11%');
    expect(llmsFullTxt).toContain('39.44%');
    expect(llmsFullTxt).toContain('12.50%');
    expect(llmsFullTxt).toContain('11.28%');
    expect(llmsFullTxt).toContain('65.8× RT');
    // Komz Max v4 stays documented as an archived model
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
    expect(llmsFullTxt).toContain('922.7 MB');
    expect(llmsFullTxt).toContain('49.0× RT');
    expect(llmsFullTxt).toContain('610.2× RT');
    expect(llmsFullTxt).toContain('18.15%');
    expect(llmsFullTxt).toContain('9.47%');
    expect(llmsFullTxt).toContain('46.25%');
    expect(llmsFullTxt).toContain('23.79%');
    expect(llmsFullTxt).toContain('20.25%');
    expect(llmsFullTxt).toContain('8.50%');
    expect(llmsFullTxt).toContain('10.71%');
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
      '/fr/cloud',
      '/br/cloud',
      '/en/cloud',
      '/cloud',
      '/api',
      '/fr/about',
      '/br/about',
      '/en/about',
      '/about',
      '/qui-sommes-nous',
      '/a-propos',
      '/diwar-benn',
      '/fr/translate',
      '/br/translate',
      '/en/translate',
      '/translate',
      '/traduire',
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
