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
  it('supports FR and EN locales only (no BR UI locale)', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en']);
  });

  it('has identical key sets across FR and EN with non-empty values', () => {
    const frKeys = Object.keys(translations.fr).sort();
    const enKeys = Object.keys(translations.en).sort();

    expect(enKeys).toEqual(frKeys);

    for (const key of frKeys as TranslationKey[]) {
      expect(translations.fr[key].trim().length, `fr.${key}`).toBeGreaterThan(0);
      expect(translations.en[key].trim().length, `en.${key}`).toBeGreaterThan(0);
    }
  });

  it('preserves interpolation placeholders across FR and EN', () => {
    const placeholderRegex = /\{[a-zA-Z0-9_]+\}/g;
    for (const key of Object.keys(translations.fr) as TranslationKey[]) {
      const frPlaceholders = (translations.fr[key].match(placeholderRegex) ?? []).sort();
      const enPlaceholders = (translations.en[key].match(placeholderRegex) ?? []).sort();
      expect(enPlaceholders, `EN placeholder mismatch on ${key}`).toEqual(frPlaceholders);
    }
  });

  it('interpolates parameters cleanly in FR and EN', () => {
    expect(t('fr', 'hero.ctaDownloadPlatform', { platform: 'macOS' })).toBe(
      'Télécharger pour macOS'
    );
    expect(t('en', 'hero.ctaDownloadPlatform', { platform: 'Linux' })).toBe(
      'Download for Linux'
    );
  });

  it('detects browser locale (br*/fr* -> fr, else en) and normalizes legacy br in ?lang and localStorage', () => {
    expect(detectBrowserLocale({ language: 'br' })).toBe('fr');
    expect(detectBrowserLocale({ language: 'br-FR', languages: ['br-FR', 'en-US'] })).toBe('fr');
    expect(detectBrowserLocale({ language: 'fr-FR', languages: ['fr-FR', 'en-US'] })).toBe('fr');
    expect(detectBrowserLocale({ language: 'en-US', languages: ['en-US'] })).toBe('en');
    expect(detectBrowserLocale({ language: 'de-DE', languages: ['de-DE'] })).toBe('en');
    expect(detectBrowserLocale(null)).toBe('en');

    expect(getLocaleFromSearch('?lang=br')).toBe('fr');
    expect(getLocaleFromSearch('?lang=FR')).toBe('fr');
    expect(getLocaleFromSearch('?lang=en')).toBe('en');
    expect(getLocaleFromSearch('?lang=es')).toBeNull();

    window.localStorage.setItem('komz-web-locale', 'br');
    expect(getInitialLocale()).toBe('fr');

    window.localStorage.setItem('komz-web-locale', 'en');
    expect(getInitialLocale()).toBe('en');

    window.history.replaceState(null, '', '/?lang=br');
    expect(getInitialLocale()).toBe('fr');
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
