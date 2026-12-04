import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAllOutputs } from '../scripts/generate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const GENERATED_DIR = path.join(DESIGN_DIR, 'generated');

const REQUIRED_PATHS = [
  'ios/KomzTheme.swift',
  'ios/Localizable.xcstrings',
  'android/KomzTheme.kt',
  'android/res/values/strings.xml',
  'android/res/values-en/strings.xml',
  'android/res/values-br/strings.xml',
  'web/tokens.css',
  'web/tokens.ts',
  'web/i18n/fr.json',
  'web/i18n/en.json',
  'web/i18n/br.json',
];

test('All contracted generated output files exist and are up to date', () => {
  const expected = buildAllOutputs();
  for (const rel of REQUIRED_PATHS) {
    const abs = path.join(GENERATED_DIR, rel);
    assert.ok(fs.existsSync(abs), `Missing generated file: design/generated/${rel}`);
    assert.equal(
      fs.readFileSync(abs, 'utf8'),
      expected.get(abs),
      `Generated file out of date: design/generated/${rel}`
    );
  }
});

test('iOS Localizable.xcstrings has valid structure, languages, and format specifiers', () => {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(GENERATED_DIR, 'ios/Localizable.xcstrings'), 'utf8')
  );
  assert.equal(catalog.sourceLanguage, 'fr');
  assert.equal(catalog.version, '1.0');
  assert.ok(Object.keys(catalog.strings).length > 50);

  // Verify all keys carry fr, en, and br localizations
  for (const [key, entry] of Object.entries(catalog.strings)) {
    assert.ok(entry.localizations.fr, `Missing fr localization for "${key}" in Localizable.xcstrings`);
    assert.ok(entry.localizations.en, `Missing en localization for "${key}" in Localizable.xcstrings`);
    assert.ok(entry.localizations.br, `Missing br localization for "${key}" in Localizable.xcstrings`);
  }

  // Verify positional multi-placeholder conversion
  const progressFr =
    catalog.strings['onboarding.downloading.progress'].localizations.fr.stringUnit.value;
  const progressEn =
    catalog.strings['onboarding.downloading.progress'].localizations.en.stringUnit.value;
  const progressBr =
    catalog.strings['onboarding.downloading.progress'].localizations.br.stringUnit.value;
  assert.equal(progressFr, '%1$@ sur %2$@ (%3$lld %%)');
  assert.equal(progressEn, '%1$@ of %2$@ (%3$lld%%)');
  assert.equal(progressBr, '%1$@ diwar %2$@ (%3$lld %%)');

  // Verify plural variation structure
  const historyCount = catalog.strings['history.count'];
  assert.equal(historyCount.localizations.fr.variations.plural.one.stringUnit.value, '%lld transcription');
  assert.equal(historyCount.localizations.en.variations.plural.other.stringUnit.value, '%lld transcripts');
  assert.equal(historyCount.localizations.br.variations.plural.one.stringUnit.value, '%lld treuzskrivadur');
  assert.equal(historyCount.localizations.br.variations.plural.other.stringUnit.value, '%lld treuzskrivadur');

  // Ensure no raw {placeholder} leaked into xcstrings
  assert.ok(!JSON.stringify(catalog).includes('{packName}'));
  assert.ok(!JSON.stringify(catalog).includes('{count}'));
});

test('Android strings.xml files are well-formed and properly escaped', () => {
  for (const rel of [
    'android/res/values/strings.xml',
    'android/res/values-en/strings.xml',
    'android/res/values-br/strings.xml',
  ]) {
    const xml = fs.readFileSync(path.join(GENERATED_DIR, rel), 'utf8');
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>'));
    assert.ok(xml.includes('<resources>') && xml.includes('</resources>'));

    // Resource names must not contain dots
    const names = [...xml.matchAll(/<(?:string|plurals) name="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(names.length > 50);
    for (const n of names) {
      assert.match(n, /^[a-z][a-z0-9_]*$/, `Invalid Android resource name "${n}" in ${rel}`);
    }

    // No raw unescaped ASCII apostrophe inside element content
    const bodyValues = [...xml.matchAll(/>([^<]+)</g)].map((m) => m[1]);
    for (const text of bodyValues) {
      assert.ok(
        !/(?<!\\)'/.test(text),
        `Unescaped ASCII apostrophe in ${rel}: "${text}"`
      );
      assert.ok(
        !/&(?!amp;|lt;|gt;|quot;|apos;)/.test(text),
        `Unescaped ampersand in ${rel}: "${text}"`
      );
    }

    // No raw {placeholder} leaked
    assert.ok(!xml.includes('{packName}'));
    assert.ok(!xml.includes('{count}'));
  }

  const frXml = fs.readFileSync(path.join(GENERATED_DIR, 'android/res/values/strings.xml'), 'utf8');
  assert.ok(frXml.includes('<string name="onboarding_downloading_progress">%1$s sur %2$s (%3$d %%)</string>'));
  assert.ok(frXml.includes('<plurals name="history_count">'));
  assert.ok(frXml.includes('formatted="false"'));

  const brXml = fs.readFileSync(path.join(GENERATED_DIR, 'android/res/values-br/strings.xml'), 'utf8');
  assert.ok(brXml.includes('<string name="onboarding_downloading_progress">%1$s diwar %2$s (%3$d %%)</string>'));
  assert.ok(brXml.includes('<string name="settings_language_br">Brezhoneg</string>'));
  assert.ok(brXml.includes('<string name="privacy_point_offline_title" formatted="false">100 % war ho trevnad</string>'));
  assert.ok(brXml.includes('<plurals name="history_count">'));
  for (const qty of ['one', 'two', 'few', 'many', 'other']) {
    assert.ok(
      brXml.includes(`<item quantity="${qty}">%1$d treuzskrivadur</item>`),
      `Expected Breton CLDR plural quantity "${qty}" in values-br/strings.xml`
    );
  }
});

test('KomzTheme.swift and KomzTheme.kt have balanced braces and expected symbols', () => {
  const swift = fs.readFileSync(path.join(GENERATED_DIR, 'ios/KomzTheme.swift'), 'utf8');
  assert.ok(swift.includes('public enum KomzTheme'));
  assert.ok(swift.includes('0x0A0A0B'));
  assert.ok(swift.includes('0x0F766E'));
  assert.ok(swift.includes('recordButton: CGFloat = 96'));
  assert.ok(swift.includes('AlloRound0'));
  assert.equal((swift.match(/\{/g) || []).length, (swift.match(/\}/g) || []).length);

  const kt = fs.readFileSync(path.join(GENERATED_DIR, 'android/KomzTheme.kt'), 'utf8');
  assert.ok(kt.includes('package io.synapsr.komz.design'));
  assert.ok(kt.includes('KomzLightColorScheme'));
  assert.ok(kt.includes('KomzDarkColorScheme'));
  assert.ok(kt.includes('object Dimens'));
  assert.ok(kt.includes('val recordButton: Dp = 96.dp'));
  assert.ok(kt.includes('val signature: Color'));
  assert.ok(!kt.includes('dynamicDarkColorScheme'), 'Dynamic color must stay OFF');
  assert.ok(!kt.includes('dynamicLightColorScheme'), 'Dynamic color must stay OFF');
  assert.equal((kt.match(/\{/g) || []).length, (kt.match(/\}/g) || []).length);
});

test('Web tokens.css exposes light, dark, data-theme overrides, Allo font, and reduced-motion', () => {
  const css = fs.readFileSync(path.join(GENERATED_DIR, 'web/tokens.css'), 'utf8');
  assert.ok(css.includes('@font-face'));
  assert.ok(css.includes('AlloRound0.woff2'));
  assert.ok(css.includes('--komz-color-accent: #0A0A0B;'));
  assert.ok(css.includes('--komz-color-signature: #0F766E;'));
  assert.ok(css.includes('@media (prefers-color-scheme: dark)'));
  assert.ok(css.includes('[data-theme="dark"]'));
  assert.ok(css.includes('[data-theme="light"]'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
});
