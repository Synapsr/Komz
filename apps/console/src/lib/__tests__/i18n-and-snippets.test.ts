import { describe, expect, it } from 'vitest';
import { DEFAULT_KOMZ_API_URL, DEFAULT_KOMZ_WEB_URL, KOMZ_CONTACT_EMAIL } from '../config';
import { SUPPORTED_LOCALES, TRANSLATIONS, type TranslationKey } from '../i18n';
import {
  buildAccessRequestMailto,
  buildSttSnippet,
  buildTranslateSnippet,
  buildTtsSnippet,
  formatMinutesFromSeconds,
  formatSecondsToTimer,
  maskApiKey,
} from '../snippets';

describe('i18n completeness and Breton fidelity', () => {
  it('has identical, non-empty keys across fr, br, and en', () => {
    const frKeys = Object.keys(TRANSLATIONS.fr).sort() as TranslationKey[];

    for (const locale of SUPPORTED_LOCALES) {
      const keys = Object.keys(TRANSLATIONS[locale]).sort();
      expect(keys).toEqual(frKeys);

      for (const key of frKeys) {
        expect(TRANSLATIONS[locale][key].trim().length, `${locale}.${key} is empty`).toBeGreaterThan(
          0
        );
      }
    }
  });

  it('contains zero untranslated French UI words in Breton strings', () => {
    const forbiddenFrenchPatterns = [
      /\bBientôt\b/i,
      /\bTélécharger\b/i,
      /\bCopier\b/i,
      /\bEnregistrer\b/i,
      /\bApprouver\b/i,
      /\bRefuser\b/i,
      /\bRévoquer\b/i,
      /\bModèles\b/i,
      /\bSynthèse\b/i,
      /\bClés API\b/i,
      /\bDemander\b/i,
      /\bParamètres\b/i,
      /\bRafraîchir\b/i,
      /\bChargement\b/i,
      /\bGratuit\b/i,
      /\bDisponible\b/i,
      /\bAnnuler\b/i,
    ];

    for (const [key, value] of Object.entries(TRANSLATIONS.br)) {
      for (const pattern of forbiddenFrenchPatterns) {
        expect(value, `Unexpected French word matching ${pattern} in br.${key}: "${value}"`).not.toMatch(
          pattern
        );
      }
    }
  });
});

describe('snippet and formatting helpers', () => {
  it('defaults config URLs to komz.bzh and preserves contact@synapsr.io', () => {
    expect(DEFAULT_KOMZ_API_URL).toBe('https://api.komz.bzh');
    expect(DEFAULT_KOMZ_WEB_URL).toBe('https://komz.bzh');
    expect(KOMZ_CONTACT_EMAIL).toBe('contact@synapsr.io');
  });

  it('builds STT curl, python, and js snippets pointing to /v1/audio/transcriptions', () => {
    const curl = buildSttSnippet('curl', {
      model: 'komz-max-v5',
      language: 'br',
      responseFormat: 'verbose_json',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(curl).toContain('https://api.komz.bzh/v1/audio/transcriptions');
    expect(curl).toContain('model="komz-max-v5"');
    expect(curl).toContain('language="br"');
    expect(curl).toContain('response_format="verbose_json"');

    const pyAuto = buildSttSnippet('python', {
      model: 'komz-mini-v4',
      language: 'auto',
      responseFormat: 'json',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(pyAuto).toContain('base_url="https://api.komz.bzh/v1"');
    expect(pyAuto).not.toContain('language=');

    const js = buildSttSnippet('javascript', {
      model: 'komz-pro-v4',
      language: 'fr',
      responseFormat: 'srt',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(js).toContain("baseURL: 'https://api.komz.bzh/v1'");
    expect(js).toContain("model: 'komz-pro-v4'");
    expect(js).toContain("response_format: 'srt'");
  });

  it('builds TTS snippets targeting /v1/audio/speech with model, speed and format', () => {
    const curl = buildTtsSnippet('curl', {
      text: "Demat deoc'h",
      voice: 'breizh-default',
      format: 'opus',
      speed: 1.15,
      apiUrl: 'https://api.komz.bzh',
    });
    expect(curl).toContain('https://api.komz.bzh/v1/audio/speech');
    expect(curl).toContain('"model": "komz-tts-max-v1"');
    expect(curl).toContain('"response_format": "opus"');
    expect(curl).toContain('"speed": 1.15');

    const miniPy = buildTtsSnippet('python', {
      model: 'komz-tts-mini-v1',
      text: "Demat deoc'h",
      voice: 'breizh-default',
      format: 'wav',
      speed: 1.0,
      apiUrl: 'https://api.komz.bzh',
    });
    expect(miniPy).toContain('model="komz-tts-mini-v1"');
    expect(miniPy).toContain('response_format="wav"');
  });

  it('builds Troer translation snippets for curl, python, and js', () => {
    const curl = buildTranslateSnippet('curl', {
      text: "Demat deoc'h",
      sourceLang: 'br',
      targetLang: 'fr',
      model: 'troer-mini-v2',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(curl).toContain('https://api.komz.bzh/v1/translate');
    expect(curl).toContain('"source_lang": "br"');
    expect(curl).toContain('"target_lang": "fr"');
    expect(curl).toContain('"model": "troer-mini-v2"');

    const py = buildTranslateSnippet('python', {
      text: 'Bonjour',
      sourceLang: 'fr',
      targetLang: 'br-gwenedeg',
      model: 'troer-mini-v2',
      glossary: 'Vannes=Gwened',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(py).toContain('https://api.komz.bzh/v1/translate');
    expect(py).toContain('"target_lang": "br-gwenedeg"');
    expect(py).toContain('"glossary": "Vannes=Gwened"');

    const js = buildTranslateSnippet('javascript', {
      text: 'Bonjour',
      sourceLang: 'fr',
      targetLang: 'galo',
      model: 'troer-pro-v1',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(js).toContain("fetch('https://api.komz.bzh/v1/translate'");
    expect(js).toContain('target_lang: "galo"');
    expect(js).toContain('model: "troer-pro-v1"');
  });

  it('builds mailto fallback and formats timers, minutes, and masked keys', () => {
    const mailto = buildAccessRequestMailto({
      name: 'Yann',
      email: 'yann@bzh.example',
      usage_type: 'open_source',
      models: ['komz-max-v5', 'komz-tts-max-v1', 'troer-max-v4', 'troer-pro-v1'],
    });
    expect(mailto).toContain('mailto:contact@synapsr.io');
    expect(decodeURIComponent(mailto)).toContain('komz-tts-max-v1');
    expect(decodeURIComponent(mailto)).toContain('troer-max-v4');
    expect(decodeURIComponent(mailto)).toContain('troer-pro-v1');

    expect(maskApiKey('kmz_live_1234567890abcdef')).toBe('kmz_live_123••••cdef');
    expect(formatSecondsToTimer(65)).toBe('01:05');
    expect(formatMinutesFromSeconds(90)).toBe('1.5');
    expect(formatMinutesFromSeconds(0)).toBe('0');
  });
});
