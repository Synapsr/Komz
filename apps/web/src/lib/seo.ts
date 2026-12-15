import {
  HUGGINGFACE_COLLECTION_URL,
  HUGGINGFACE_ORG_URL,
  HUGGINGFACE_TROER_COLLECTION_URL,
  HUGGINGFACE_TTS_COLLECTION_URL,
  MODELS_CATALOG,
  TROER_MAX_V05,
  TROER_MINI_V02,
  TROER_PRO_V02,
  TTS_MAX_V1,
  TTS_MINI_V02,
} from '../data/modelsData';
import { LINKS, SUPPORTED_LOCALES, t, type Locale, type TranslationKey } from '../i18n/translations';
import { DOWNLOAD_URLS } from './downloads';
import { getLocalizedPath, type AppRoute } from './router';

export const SITE_ORIGIN = 'https://komz.bzh';
export const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.png`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const LLMS_TXT_URL = `${SITE_ORIGIN}/llms.txt`;
export const ROBOTS_DIRECTIVE =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export const OG_LOCALE_MAP: Record<Locale, string> = {
  fr: 'fr_FR',
  br: 'br_FR',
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
  ogType: 'website' | 'article';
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

const FAQ_KEYS: ReadonlyArray<{ q: TranslationKey; a: TranslationKey }> = [
  { q: 'faq.q1', a: 'faq.a1' },
  { q: 'faq.q2', a: 'faq.a2' },
  { q: 'faq.q3', a: 'faq.a3' },
  { q: 'faq.q4', a: 'faq.a4' },
  { q: 'faq.q5', a: 'faq.a5' },
  { q: 'faq.q6', a: 'faq.a6' },
];

const FEATURE_LIST: Record<Locale, readonly string[]> = {
  fr: [
    'Transcription vocale bretonne 100 % hors ligne sur l’appareil',
    'Modèles bretons ouverts Komz Max v1.0 (premier v1, 777 Mo INT8, 0 % fuite CV22), Komz Mini v0.5 (193,7 Mo, 96–144× RT CPU, #1 HardNegs-100) et Komz Pro v0.5 (922,7 Mo, #1 non-Whisper)',
    'Gratuit, open source Apache-2.0, sans compte ni cloud',
    'Compatible iPhone, Android, macOS, Windows et Linux',
    'Dictée en direct au microphone et import de fichiers audio',
    'Couvre les 6 grands dialectes bretons et le code-switching breton-français',
  ],
  br: [
    'Treuzskrivadur dre gomz e brezhoneg 100 % ezlinenn war ho trevnad',
    'Patromoù brezhonek digor Komz Max v1.0 (v1 kentañ, 777 Mo INT8, 0 % beradur CV22), Komz Mini v0.5 (193,7 Mo, 96–144× RT CPU, #1 HardNegs-100) ha Komz Pro v0.5 (922,7 Mo, #1 e-maez Whisper)',
    'Digoust, tarzh digor Apache-2.0, hep kont na kload',
    'Hegerz war iPhone, Android, macOS, Windows ha Linux',
    'Diktañ war-eeun er mikro hag enporzhiañ restroù son',
    'Goleiñ a ra ar 6 rannyezh vrezhonek hag ar c’hode-switching brezhoneg-galleg',
  ],
  en: [
    '100% offline on-device Breton speech-to-text',
    'Open Breton models Komz Max v1.0 (first v1 flagship, 777 MB INT8, 0% CV22 leak), Komz Mini v0.5 (193.7 MB, 96–144× CPU RT, #1 HardNegs-100) and Komz Pro v0.5 (922.7 MB, #1 non-Whisper)',
    'Free, Apache-2.0 open source, no account and no cloud',
    'Available for iPhone, Android, macOS, Windows, and Linux',
    'Live microphone dictation and audio file import',
    'Covers all 6 major Breton dialects and Breton-French code-switching',
  ],
};

function buildOrganizationNode() {
  return {
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: 'Synapsr & Lumy',
    url: LINKS.synapsrSite,
    logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Brest',
      addressRegion: 'Bretagne',
      addressCountry: 'FR',
    },
    sameAs: [
      LINKS.github,
      LINKS.synapsr,
      LINKS.synapsrSite,
      LINKS.lumySite,
      LINKS.lumyRadio,
      LINKS.lumyCloud,
      LINKS.synapseBreton,
      LINKS.selaou,
      HUGGINGFACE_COLLECTION_URL,
      HUGGINGFACE_TTS_COLLECTION_URL,
      HUGGINGFACE_TROER_COLLECTION_URL,
    ],
  };
}

function buildWebsiteNode() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: 'Komz',
    url: `${SITE_ORIGIN}/`,
    inLanguage: ['fr', 'br', 'en'],
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  };
}

function buildHomeJsonLd(locale: Locale, canonicalUrl: string, description: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebsiteNode(),
      buildOrganizationNode(),
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_ORIGIN}/#app`,
        name: 'Komz',
        description,
        url: canonicalUrl,
        image: OG_IMAGE_URL,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'iOS, Android, macOS, Windows, Linux',
        softwareVersion: '1.0',
        isAccessibleForFree: true,
        license: 'https://www.apache.org/licenses/LICENSE-2.0',
        inLanguage: ['br', 'fr', 'en'],
        downloadUrl: DOWNLOAD_URLS.macosDmg,
        installUrl: DOWNLOAD_URLS.androidGooglePlay,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
        featureList: FEATURE_LIST[locale],
        author: { '@id': `${SITE_ORIGIN}/#organization` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'FAQPage',
        '@id': `${canonicalUrl}#faq`,
        url: `${canonicalUrl}#faq`,
        inLanguage: locale,
        mainEntity: FAQ_KEYS.map(({ q, a }) => ({
          '@type': 'Question',
          name: t(locale, q),
          acceptedAnswer: {
            '@type': 'Answer',
            text: t(locale, a),
          },
        })),
      },
    ],
  };
}

function buildModelsJsonLd(
  locale: Locale,
  canonicalUrl: string,
  title: string,
  description: string
) {
  const homeUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, 'home')}`;
  const miniV05 = MODELS_CATALOG.models.find((m) => m.id === 'komz-mini-v0.5');
  const proV05 = MODELS_CATALOG.models.find((m) => m.id === 'komz-pro-v0.5');
  const maxV1 = MODELS_CATALOG.models.find((m) => m.id === 'komz-max-v1');

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebsiteNode(),
      buildOrganizationNode(),
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t(locale, 'seo.breadcrumbHome'),
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t(locale, 'seo.breadcrumbModels'),
            item: canonicalUrl,
          },
        ],
      },
      {
        '@type': 'TechArticle',
        '@id': `${canonicalUrl}#article`,
        headline: title,
        description,
        inLanguage: locale,
        dateModified: MODELS_CATALOG.updated_at,
        url: canonicalUrl,
        image: OG_IMAGE_URL,
        author: { '@id': `${SITE_ORIGIN}/#organization` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        about: [
          maxV1?.name ?? 'Komz Max v1.0',
          proV05?.name ?? 'Komz Pro v0.5',
          miniV05?.name ?? 'Komz Mini v0.5',
          TTS_MAX_V1.name,
          TTS_MINI_V02.name,
          TROER_MAX_V05.name,
          TROER_PRO_V02.name,
          TROER_MINI_V02.name,
          'Breton speech recognition (ASR)',
          'Breton text-to-speech (TTS)',
          'Breton and Gallo neural machine translation',
        ],
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${canonicalUrl}#source`,
        name: 'Synapsr Open Breton AI Suite (Komz STT v1 / v0.5, Komz-TTS v1 / v0.2, Troer v0.5 / v0.2)',
        description,
        codeRepository: LINKS.github,
        license: 'https://www.apache.org/licenses/LICENSE-2.0',
        programmingLanguage: ['ONNX', 'Python', 'Rust', 'Swift', 'Kotlin'],
        sameAs: [
          HUGGINGFACE_ORG_URL,
          HUGGINGFACE_COLLECTION_URL,
          HUGGINGFACE_TTS_COLLECTION_URL,
          HUGGINGFACE_TROER_COLLECTION_URL,
          ...(maxV1?.huggingface_url ? [maxV1.huggingface_url] : []),
          ...(proV05?.huggingface_url ? [proV05.huggingface_url] : []),
          ...(miniV05?.huggingface_url ? [miniV05.huggingface_url] : []),
          TTS_MAX_V1.huggingface_url,
          TTS_MINI_V02.huggingface_url,
          TROER_MAX_V05.huggingface_url,
          TROER_PRO_V02.huggingface_url,
          TROER_MINI_V02.huggingface_url,
        ],
        author: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'Dataset',
        '@id': `${canonicalUrl}#benchmarks`,
        name: 'Synapsr Breton AI Benchmarks Catalog (Komz STT v1/v0.5 unified, Komz-TTS v1/v0.2, Troer BOUQuET-200 & BrezhBench v1)',
        description: `Verified unified benchmarks (benchmark_v1_unified.py) for Komz STT — Komz Max v1.0 (first v1 flagship, 809M MIT, 777 MB INT8 / 1,620 MB FP16, 84–131x RTX 5090 RT, 0% Common Voice leak, Calm-Whisper, 33.84% Public Gold Full 2,725, 13.55% Selaou-Expert 365, 13.56% Selaou-Gold v1, 10.09% Vannetais Blind FP16 Gw, 14.28% CV22 Full, 9.18% FR Radio, 31.0% HardNegs-100 RAW), Komz Pro v0.5 (627M Parakeet-TDT CC-BY-4.0, 922.7 MB INT8, 31–46x CPU RT / 420x GPU RT, #1 non-Whisper: 42.50% Public Gold Full, 16.93% Selaou-Expert, 16.98% Vannetais, 15.87% CV22 Full, 9.75% FR Radio, 46.0% HardNegs-100), and Komz Mini v0.5 (115M FastConformer CC-BY-4.0, 193.7 MB INT8, 96–144x CPU RT, 41.49% Public Gold Full, 17.77% Selaou-Expert, 20.78% Vannetais, 16.23% CV22 Full, #1 HardNegs-100 RAW 30.0%); Komz-TTS — Komz-TTS Max v1 (v1.1.0, 1.92B Apache-2.0, 85.2/100 composite, 9.66% x-vector / 9.90% ICL WER, 6 expressive emotions via Codec-0 Prosody DPO, 5 KLTG dialects, SECS 0.812, DNSMOS 3.30/4.05) and Komz-TTS Mini v0.2 (v0.2.0, 100M / 418 MB CC-BY-4.0, 4.41x CPU RT RTF 0.227 / ~100x GPU, 84.2/100 composite, 9.94% WER / 4.08% CER); and Troer translation on BOUQuET-200 & BrezhBench v1 — Troer Max v0.5 (#1 Open-Weights BOUQuET-200 44.86 chrF++ / 22.07 BLEU, BrezhBench v1 59.42 chrF++, Gallo 38.40 record, 99.64% grammar), Troer Pro v0.2 (MADLAD-3B QLoRA 400 MB Apache-2.0, BrezhBench 50.02, BOUQuET-200 40.31), and Troer Mini v0.2 (484M MIT, BrezhBench 48.44, BOUQuET-200 34.80, live on komz.bzh/translate).`,
        url: canonicalUrl,
        inLanguage: ['br', 'fr', 'en'],
        license: 'https://www.apache.org/licenses/LICENSE-2.0',
        creator: { '@id': `${SITE_ORIGIN}/#organization` },
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_ORIGIN}/models-catalog.json`,
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_ORIGIN}/catalog.json`,
          },
        ],
      },
    ],
  };
}

function buildCloudJsonLd(
  locale: Locale,
  canonicalUrl: string,
  title: string,
  description: string
) {
  const homeUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, 'home')}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebsiteNode(),
      buildOrganizationNode(),
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t(locale, 'seo.breadcrumbHome'),
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t(locale, 'seo.breadcrumbCloud'),
            item: canonicalUrl,
          },
        ],
      },
      {
        '@type': 'WebAPI',
        '@id': `${SITE_ORIGIN}/#cloud-api`,
        name: 'Komz Cloud API',
        description,
        url: LINKS.cloudApi,
        documentation: canonicalUrl,
        image: OG_IMAGE_URL,
        inLanguage: ['br', 'fr', 'en'],
        provider: { '@id': `${SITE_ORIGIN}/#organization` },
        sameAs: [LINKS.cloudConsole, HUGGINGFACE_COLLECTION_URL, LINKS.github],
        offers: [
          {
            '@type': 'Offer',
            name: t(locale, 'cloud.offers.free.badge'),
            description: t(locale, 'cloud.offers.free.summary'),
            price: '0',
            priceCurrency: 'EUR',
            availability: 'https://schema.org/InStock',
            url: `${canonicalUrl}#request-access`,
          },
          {
            '@type': 'Offer',
            name: t(locale, 'cloud.offers.pro.badge'),
            description: t(locale, 'cloud.offers.pro.summary'),
            priceCurrency: 'EUR',
            availability: 'https://schema.org/InStock',
            url: `${canonicalUrl}#request-access`,
          },
        ],
      },
    ],
  };
}

function buildAboutJsonLd(
  locale: Locale,
  canonicalUrl: string,
  title: string,
  description: string
) {
  const homeUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, 'home')}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebsiteNode(),
      buildOrganizationNode(),
      {
        '@type': 'AboutPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        mainEntity: { '@id': `${SITE_ORIGIN}/#organization` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE_ORIGIN}/images/team.jpg`,
          width: 1200,
          height: 798,
        },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t(locale, 'seo.breadcrumbHome'),
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t(locale, 'seo.breadcrumbAbout'),
            item: canonicalUrl,
          },
        ],
      },
    ],
  };
}

function buildTranslateJsonLd(
  locale: Locale,
  canonicalUrl: string,
  title: string,
  description: string
) {
  const homeUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, 'home')}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebsiteNode(),
      buildOrganizationNode(),
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
      },
      {
        '@type': 'WebApplication',
        '@id': `${canonicalUrl}#translator`,
        name: 'Troer — Komz Public Breton & Gallo Translator',
        description,
        url: canonicalUrl,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        inLanguage: ['fr', 'br', 'en'],
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
        author: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t(locale, 'seo.breadcrumbHome'),
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t(locale, 'seo.breadcrumbTranslate'),
            item: canonicalUrl,
          },
        ],
      },
    ],
  };
}

export function getPageSeo(locale: Locale, route: AppRoute): PageSeo {
  const canonicalUrl = `${SITE_ORIGIN}${getLocalizedPath(locale, route)}`;
  const title =
    route === 'translate'
      ? t(locale, 'translate.meta.title')
      : route === 'models'
        ? t(locale, 'models.meta.title')
        : route === 'cloud'
          ? t(locale, 'cloud.meta.title')
          : route === 'about'
            ? t(locale, 'aboutPage.meta.title')
            : t(locale, 'meta.title');
  const description =
    route === 'translate'
      ? t(locale, 'translate.meta.description')
      : route === 'models'
        ? t(locale, 'models.meta.description')
        : route === 'cloud'
          ? t(locale, 'cloud.meta.description')
          : route === 'about'
            ? t(locale, 'aboutPage.meta.description')
            : t(locale, 'meta.description');
  const ogImageAlt =
    route === 'translate'
      ? t(locale, 'seo.ogImageAlt.translate')
      : route === 'models'
        ? t(locale, 'seo.ogImageAlt.models')
        : route === 'cloud'
          ? t(locale, 'seo.ogImageAlt.cloud')
          : route === 'about'
            ? t(locale, 'seo.ogImageAlt.about')
            : t(locale, 'seo.ogImageAlt.home');

  const alternates: HreflangAlternate[] = [
    ...SUPPORTED_LOCALES.map((code) => ({
      hreflang: code,
      href: `${SITE_ORIGIN}${getLocalizedPath(code, route)}`,
    })),
    {
      hreflang: 'x-default',
      href: `${SITE_ORIGIN}${getLocalizedPath('fr', route)}`,
    },
  ];

  const ogLocale = OG_LOCALE_MAP[locale];
  const ogLocaleAlternates = SUPPORTED_LOCALES.filter((code) => code !== locale).map(
    (code) => OG_LOCALE_MAP[code]
  );

  const jsonLd =
    route === 'translate'
      ? buildTranslateJsonLd(locale, canonicalUrl, title, description)
      : route === 'models'
        ? buildModelsJsonLd(locale, canonicalUrl, title, description)
        : route === 'cloud'
          ? buildCloudJsonLd(locale, canonicalUrl, title, description)
          : route === 'about'
            ? buildAboutJsonLd(locale, canonicalUrl, title, description)
            : buildHomeJsonLd(locale, canonicalUrl, description);

  return {
    locale,
    route,
    title,
    description,
    canonicalUrl,
    alternates,
    robots: ROBOTS_DIRECTIVE,
    ogType: route === 'models' ? 'article' : 'website',
    ogLocale,
    ogLocaleAlternates,
    ogImage: OG_IMAGE_URL,
    ogImageWidth: OG_IMAGE_WIDTH,
    ogImageHeight: OG_IMAGE_HEIGHT,
    ogImageAlt,
    twitterCard: 'summary_large_image',
    llmsTxtUrl: LLMS_TXT_URL,
    jsonLd,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function renderSeoHeadTags(seo: PageSeo): string {
  const safeJsonLd = JSON.stringify(seo.jsonLd).replaceAll('</script>', '<\\/script>');
  const lines: string[] = [
    `<title>${escapeHtmlText(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    ...seo.alternates.map(
      (alt) =>
        `<link rel="alternate" hreflang="${escapeHtmlAttr(alt.hreflang)}" href="${escapeHtmlAttr(alt.href)}" />`
    ),
    `<link rel="alternate" type="text/markdown" href="${escapeHtmlAttr(seo.llmsTxtUrl)}" title="Komz LLM Summary" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
    `<meta property="og:site_name" content="Komz" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:locale" content="${escapeHtmlAttr(seo.ogLocale)}" />`,
    ...seo.ogLocaleAlternates.map(
      (alt) => `<meta property="og:locale:alternate" content="${escapeHtmlAttr(alt)}" />`
    ),
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta property="og:image:width" content="${seo.ogImageWidth}" />`,
    `<meta property="og:image:height" content="${seo.ogImageHeight}" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(seo.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="${escapeHtmlAttr(seo.twitterCard)}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtmlAttr(seo.ogImageAlt)}" />`,
    `<script type="application/ld+json" data-komz-jsonld="true">${safeJsonLd}</script>`,
  ];
  return lines.join('\n    ');
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applyPageSeoToDocument(seo: PageSeo): void {
  if (typeof document === 'undefined') return;

  document.documentElement.lang = seo.locale;
  document.title = seo.title;

  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertMeta('property', 'og:type', seo.ogType);
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:url', seo.canonicalUrl);
  upsertMeta('property', 'og:locale', seo.ogLocale);
  upsertMeta('property', 'og:image', seo.ogImage);
  upsertMeta('property', 'og:image:alt', seo.ogImageAlt);
  upsertMeta('name', 'twitter:card', seo.twitterCard);
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', seo.ogImage);
  upsertMeta('name', 'twitter:image:alt', seo.ogImageAlt);

  let canonicalEl = document.head.querySelector('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', seo.canonicalUrl);

  for (const existing of Array.from(document.head.querySelectorAll('link[rel="alternate"][hreflang]'))) {
    existing.remove();
  }
  for (const alt of seo.alternates) {
    const link = document.createElement('link');
    link.setAttribute('rel', 'alternate');
    link.setAttribute('hreflang', alt.hreflang);
    link.setAttribute('href', alt.href);
    document.head.appendChild(link);
  }

  let jsonLdEl = document.head.querySelector('script[type="application/ld+json"][data-komz-jsonld]');
  if (!jsonLdEl) {
    jsonLdEl = document.createElement('script');
    jsonLdEl.setAttribute('type', 'application/ld+json');
    jsonLdEl.setAttribute('data-komz-jsonld', 'true');
    document.head.appendChild(jsonLdEl);
  }
  jsonLdEl.textContent = JSON.stringify(seo.jsonLd);
}
