import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_LOCALES,
  t,
  translations,
  type TranslationKey,
} from '../i18n/translations';

describe('translations', () => {
  it('supports FR and EN only (no machine-translated Breton)', () => {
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

  it('preserves interpolation placeholders across locales', () => {
    const placeholderRegex = /\{[a-zA-Z0-9_]+\}/g;
    for (const key of Object.keys(translations.fr) as TranslationKey[]) {
      const frPlaceholders = (translations.fr[key].match(placeholderRegex) ?? []).sort();
      const enPlaceholders = (translations.en[key].match(placeholderRegex) ?? []).sort();
      expect(enPlaceholders, `placeholder mismatch on ${key}`).toEqual(frPlaceholders);
    }
  });

  it('interpolates parameters cleanly', () => {
    expect(t('fr', 'hero.ctaDownloadPlatform', { platform: 'macOS' })).toBe(
      'Télécharger pour macOS'
    );
    expect(t('en', 'hero.ctaDownloadPlatform', { platform: 'Linux' })).toBe(
      'Download for Linux'
    );
  });
});
