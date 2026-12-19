import { APP_LINKS, SUPPORTED_LOCALES, type Locale } from '../i18n/translations';
import { getLocalizedPath, type AppRoute } from './router';

export const SITE_ORIGIN = 'https://komz.bzh';
export const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.png`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const LLMS_TXT_URL = `${SITE_ORIGIN}/llms.txt`;
export const ROBOTS_INDEX =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const ROBOTS_NOINDEX = 'noindex, nofollow, noarchive';

export const OG_LOCALE_MAP: Record<Locale, string> = {
  fr: 'fr_FR',
  en: 'en_US',
};

export interface HreflangAlternate {
  hreflang: Locale | 'x-default';
  href: string;
}

export interface PageSeo {
  locale: Locale;
  route: AppRoute;
  title: string;
  description: string;
  canonicalUrl: string;
  alternates: readonly HreflangAlternate[];
  robots: string;
  ogType: 'website';
  ogLocale: string;
  ogLocaleAlternates: readonly string[];
  ogImage: string;
  ogImageWidth: number;
  ogImageHeight: number;
  ogImageAlt: string;
  twitterCard: 'summary_large_image';
  llmsTxtUrl: string;
  jsonLd: Record<string, unknown>;
}

const META_COPY: Record<
  AppRoute,
  Record<Locale, { title: string; description: string; ogAlt: string }>
> = {
  home: {
    fr: {
      title: 'Komz — Proposition de travail (transcription vocale du breton)',
      description:
        'Document interne de travail très intermédiaire — proposition de présentation pour la transcription vocale du breton (maquette provisoire non validée).',
      ogAlt: 'Komz — Proposition de travail (transcription vocale du breton)',
    },
    en: {
      title: 'Komz — Working draft (Breton speech-to-text)',
      description:
        'Internal early working draft — unvalidated presentation proposal for Breton speech-to-text.',
      ogAlt: 'Komz — Working draft (Breton speech-to-text)',
    },
  },
  study: {
    fr: {
      title: 'Maquette de questionnaire — Proposition de travail · Komz',
      description:
        'Document interne de travail très intermédiaire — proposition de présentation provisoire et non validée d’un questionnaire sur la transcription vocale du breton.',
      ogAlt: 'Proposition de présentation d’un questionnaire — Komz',
    },
    en: {
      title: 'Draft questionnaire mockup — Working draft · Komz',
      description:
        'Internal early working draft — unvalidated presentation proposal for a questionnaire on Breton speech-to-text.',
      ogAlt: 'Draft questionnaire presentation proposal — Komz',
    },
  },
  'study-admin': {
    fr: {
      title: 'Administration de la maquette — Komz',
      description: 'Espace d’édition interne de la maquette de questionnaire.',
      ogAlt: 'Administration de la maquette Komz',
    },
    en: {
      title: 'Draft questionnaire admin — Komz',
      description: 'Internal editing workspace for the draft questionnaire mockup.',
      ogAlt: 'Komz draft questionnaire administration',
    },
  },
};

function buildAlternates(route: AppRoute): readonly HreflangAlternate[] {
  return [
    { hreflang: 'fr', href: `${SITE_ORIGIN}${getLocalizedPath('fr', route)}` },
    { hreflang: 'en', href: `${SITE_ORIGIN}${getLocalizedPath('en', route)}` },
    { hreflang: 'x-default', href: `${SITE_ORIGIN}${getLocalizedPath('fr', route)}` },
  ];
}

export function getPageSeo(locale: Locale, route: AppRoute): PageSeo {
  const copy = META_COPY[route][locale];
  const canonicalUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, route)}`;
  const alternates = buildAlternates(route);
  const ogLocaleAlternates = SUPPORTED_LOCALES.filter((l) => l !== locale).map(
    (l) => OG_LOCALE_MAP[l]
  );

  const jsonLd: Record<string, unknown> =
    route === 'home'
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebSite',
              '@id': `${SITE_ORIGIN}/#website`,
              name: 'Komz',
              url: `${SITE_ORIGIN}/`,
              inLanguage: ['fr', 'en'],
            },
            {
              '@type': 'SoftwareApplication',
              '@id': `${SITE_ORIGIN}/#app`,
              name: 'Komz',
              applicationCategory: 'UtilitiesApplication',
              operatingSystem: 'iOS, iPadOS, Android, macOS, Windows, Linux',
              url: canonicalUrl,
              downloadUrl: APP_LINKS.desktopRelease,
              inLanguage: ['br', 'fr'],
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'EUR',
              },
              description: copy.description,
            },
          ],
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: copy.title,
          url: canonicalUrl,
          inLanguage: locale,
          description: copy.description,
        };

  return {
    locale,
    route,
    title: copy.title,
    description: copy.description,
    canonicalUrl,
    alternates,
    robots: ROBOTS_NOINDEX,
    ogType: 'website',
    ogLocale: OG_LOCALE_MAP[locale],
    ogLocaleAlternates,
    ogImage: OG_IMAGE_URL,
    ogImageWidth: OG_IMAGE_WIDTH,
    ogImageHeight: OG_IMAGE_HEIGHT,
    ogImageAlt: copy.ogAlt,
    twitterCard: 'summary_large_image',
    llmsTxtUrl: LLMS_TXT_URL,
    jsonLd,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderSeoHeadTags(seo: PageSeo): string {
  const lines = [
    '<!--seo-head-start-->',
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtml(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`,
    ...seo.alternates.map(
      (alt) =>
        `<link rel="alternate" hreflang="${alt.hreflang}" href="${escapeHtml(alt.href)}" />`
    ),
    `<link rel="alternate" type="text/markdown" href="${escapeHtml(seo.llmsTxtUrl)}" title="Komz LLM Summary" />`,
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:site_name" content="Komz" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`,
    `<meta property="og:locale" content="${seo.ogLocale}" />`,
    ...seo.ogLocaleAlternates.map(
      (alt) => `<meta property="og:locale:alternate" content="${alt}" />`
    ),
    `<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />`,
    `<meta property="og:image:width" content="${seo.ogImageWidth}" />`,
    `<meta property="og:image:height" content="${seo.ogImageHeight}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="${seo.twitterCard}" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(seo.ogImage)}" />`,
    `<script type="application/ld+json">${JSON.stringify(seo.jsonLd)}</script>`,
    '<!--seo-head-end-->',
  ];
  return lines.join('\n    ');
}

function upsertMeta(selector: string, attrs: Record<string, string>): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
}

export function applyPageSeoToDocument(seo: PageSeo): void {
  if (typeof document === 'undefined') return;

  document.documentElement.lang = seo.locale;
  document.title = seo.title;

  upsertMeta('meta[name="description"]', { name: 'description', content: seo.description });
  upsertMeta('meta[name="robots"]', { name: 'robots', content: seo.robots });
  upsertMeta('meta[property="og:title"]', { property: 'og:title', content: seo.title });
  upsertMeta('meta[property="og:description"]', {
    property: 'og:description',
    content: seo.description,
  });
  upsertMeta('meta[property="og:url"]', { property: 'og:url', content: seo.canonicalUrl });
  upsertMeta('meta[property="og:locale"]', { property: 'og:locale', content: seo.ogLocale });
  upsertMeta('meta[property="og:image:alt"]', {
    property: 'og:image:alt',
    content: seo.ogImageAlt,
  });
  upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: seo.title });
  upsertMeta('meta[name="twitter:description"]', {
    name: 'twitter:description',
    content: seo.description,
  });

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = seo.canonicalUrl;

  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());
  for (const alt of seo.alternates) {
    const link = document.createElement('link');
    link.rel = 'alternate';
    link.hreflang = alt.hreflang;
    link.href = alt.href;
    document.head.appendChild(link);
  }

  let jsonLdScript = document.head.querySelector<HTMLScriptElement>(
    'script[type="application/ld+json"]'
  );
  if (!jsonLdScript) {
    jsonLdScript = document.createElement('script');
    jsonLdScript.type = 'application/ld+json';
    document.head.appendChild(jsonLdScript);
  }
  jsonLdScript.textContent = JSON.stringify(seo.jsonLd);
}
