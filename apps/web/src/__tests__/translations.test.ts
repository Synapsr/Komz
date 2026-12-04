import { afterEach, describe, expect, it } from 'vitest';
import {
  SUPPORTED_LOCALES,
  t,
  translations,
  type TranslationKey,
} from '../i18n/translations';
import { detectBrowserLocale, getInitialLocale, getLocaleFromSearch } from '../i18n/useLocale';

afterEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('translations', () => {
  it('supports FR, BR, and EN locales', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'br', 'en']);
  });

  it('has identical key sets across FR, BR, and EN with non-empty values', () => {
    const frKeys = Object.keys(translations.fr).sort();
    const brKeys = Object.keys(translations.br).sort();
    const enKeys = Object.keys(translations.en).sort();

    expect(brKeys).toEqual(frKeys);
    expect(enKeys).toEqual(frKeys);

    for (const key of frKeys as TranslationKey[]) {
      expect(translations.fr[key].trim().length, `fr.${key}`).toBeGreaterThan(0);
      expect(translations.br[key].trim().length, `br.${key}`).toBeGreaterThan(0);
      expect(translations.en[key].trim().length, `en.${key}`).toBeGreaterThan(0);
    }
  });

  it('preserves interpolation placeholders across FR, BR, and EN', () => {
    const placeholderRegex = /\{[a-zA-Z0-9_]+\}/g;
    for (const key of Object.keys(translations.fr) as TranslationKey[]) {
      const frPlaceholders = (translations.fr[key].match(placeholderRegex) ?? []).sort();
      const brPlaceholders = (translations.br[key].match(placeholderRegex) ?? []).sort();
      const enPlaceholders = (translations.en[key].match(placeholderRegex) ?? []).sort();
      expect(brPlaceholders, `BR placeholder mismatch on ${key}`).toEqual(frPlaceholders);
      expect(enPlaceholders, `EN placeholder mismatch on ${key}`).toEqual(frPlaceholders);
    }
  });

  it('interpolates parameters cleanly in FR, BR, and EN', () => {
    expect(t('fr', 'hero.ctaDownloadPlatform', { platform: 'macOS' })).toBe(
      'Télécharger pour macOS'
    );
    expect(t('br', 'hero.ctaDownloadPlatform', { platform: 'macOS' })).toBe(
      'Pellgargañ evit macOS'
    );
    expect(t('en', 'hero.ctaDownloadPlatform', { platform: 'Linux' })).toBe(
      'Download for Linux'
    );
  });

  it('detects browser locale (br* -> br, fr* -> fr, else en) and respects ?lang and localStorage', () => {
    expect(detectBrowserLocale({ language: 'br' })).toBe('br');
    expect(detectBrowserLocale({ language: 'br-FR', languages: ['br-FR', 'fr-FR'] })).toBe('br');
    expect(detectBrowserLocale({ language: 'fr-FR', languages: ['fr-FR', 'en-US'] })).toBe('fr');
    expect(detectBrowserLocale({ language: 'en-US', languages: ['en-US'] })).toBe('en');
    expect(detectBrowserLocale({ language: 'de-DE', languages: ['de-DE'] })).toBe('en');
    expect(detectBrowserLocale(null)).toBe('en');

    expect(getLocaleFromSearch('?lang=br')).toBe('br');
    expect(getLocaleFromSearch('?lang=FR')).toBe('fr');
    expect(getLocaleFromSearch('?lang=en')).toBe('en');
    expect(getLocaleFromSearch('?lang=es')).toBeNull();

    window.localStorage.setItem('komz-web-locale', 'fr');
    expect(getInitialLocale()).toBe('fr');

    window.history.replaceState(null, '', '/?lang=br');
    expect(getInitialLocale()).toBe('br');
  });

  it('keeps public-facing sections free of developer jargon in FR, BR, and EN', () => {
    const publicPrefixes = ['hero.', 'preview.', 'simplicity.', 'download.'] as const;
    const forbiddenTerms: Array<{ label: string; pattern: RegExp }> = [
      { label: 'SwiftUI', pattern: /\bSwiftUI\b/i },
      { label: 'Swift', pattern: /\bSwift\b/i },
      { label: 'Kotlin', pattern: /\bKotlin\b/i },
      { label: 'Jetpack Compose', pattern: /\bJetpack Compose\b/i },
      { label: 'Tauri', pattern: /\bTauri\b/i },
      { label: 'komz-cli', pattern: /\bkomz-cli\b/i },
      { label: 'CLI', pattern: /\bCLI\b/i },
      { label: 'sherpa-onnx', pattern: /\bsherpa-onnx\b/i },
      { label: 'Silero', pattern: /\bSilero\b/i },
      { label: 'builds', pattern: /\bbuilds\b/i },
      { label: 'Releases', pattern: /\bReleases\b/ },
      { label: 'compilation', pattern: /\bcompilation\b/i },
      { label: 'pack', pattern: /\bpack\b/i },
      { label: 'télémétrie', pattern: /\btélémétrie\b/i },
      { label: 'telemetry', pattern: /\btelemetry\b/i },
      { label: 'plateforme', pattern: /\bplateforme\b/i },
      { label: 'platform', pattern: /\bplatform\b/i },
      { label: 'iOS', pattern: /\biOS\b/ },
    ];

    const publicKeys = (Object.keys(translations.fr) as TranslationKey[]).filter((key) =>
      publicPrefixes.some((prefix) => key.startsWith(prefix))
    );

    expect(publicKeys.length).toBeGreaterThan(0);

    for (const locale of SUPPORTED_LOCALES) {
      for (const key of publicKeys) {
        const rendered = translations[locale][key].replace(/\{[a-zA-Z0-9_]+\}/g, '');
        for (const { label, pattern } of forbiddenTerms) {
          expect(
            pattern.test(rendered),
            `forbidden jargon "${label}" found in ${locale}.${key}: "${translations[locale][key]}"`
          ).toBe(false);
        }
      }
    }

    // Keep the visible home FAQ free of developer jargon across FR, BR, and EN
    const faqDevJargon: Array<{ label: string; pattern: RegExp }> = [
      { label: 'SwiftUI', pattern: /\bSwiftUI\b/i },
      { label: 'Swift', pattern: /\bSwift\b/i },
      { label: 'Kotlin', pattern: /\bKotlin\b/i },
      { label: 'Tauri', pattern: /\bTauri\b/i },
      { label: 'ONNX', pattern: /\bONNX\b/i },
      { label: 'sherpa-onnx', pattern: /\bsherpa-onnx\b/i },
      { label: 'Silero', pattern: /\bSilero\b/i },
      { label: 'CLI', pattern: /\bCLI\b/i },
      { label: 'iOS', pattern: /\biOS\b/ },
    ];
    const faqKeys = (Object.keys(translations.fr) as TranslationKey[]).filter((key) =>
      key.startsWith('faq.')
    );
    expect(faqKeys.length).toBeGreaterThanOrEqual(14);
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of faqKeys) {
        for (const { label, pattern } of faqDevJargon) {
          expect(
            pattern.test(translations[locale][key]),
            `forbidden dev jargon "${label}" found in ${locale}.${key}`
          ).toBe(false);
        }
      }
    }
  });
});
