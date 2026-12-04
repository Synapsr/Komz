import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STRINGS_DIR = path.resolve(__dirname, '../strings');

const fr = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'fr.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'en.json'), 'utf8'));
const br = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'br.json'), 'utf8'));

const LOCALES = [
  ['fr', fr],
  ['en', en],
  ['br', br],
];

const REQUIRED_AREAS = [
  'onboarding.',
  'main.',
  'recording.',
  'import.',
  'result.',
  'feedback.',
  'history.',
  'settings.',
  'packs.',
  'privacy.',
  'errors.',
  'a11y.',
];

function extractPlaceholders(entry) {
  const texts = typeof entry === 'string' ? [entry] : Object.values(entry);
  const found = new Set();
  for (const t of texts) {
    for (const m of t.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
      found.add(m[1]);
    }
  }
  return [...found].sort();
}

test('All required string areas are covered in fr.json, en.json, and br.json', () => {
  for (const [lang, dict] of LOCALES) {
    const keys = Object.keys(dict);
    for (const prefix of REQUIRED_AREAS) {
      assert.ok(
        keys.some((k) => k.startsWith(prefix)),
        `Expected at least one key starting with "${prefix}" in ${lang}.json`
      );
    }
  }
});

test('fr.json, en.json, and br.json have identical keys, shapes, and placeholders', () => {
  const frKeys = Object.keys(fr).sort();
  for (const [lang, dict] of [
    ['en', en],
    ['br', br],
  ]) {
    const keys = Object.keys(dict).sort();
    assert.deepEqual(keys, frKeys, `Key sets in fr.json and ${lang}.json must match exactly`);

    for (const key of frKeys) {
      const frVal = fr[key];
      const val = dict[key];
      assert.equal(typeof frVal, typeof val, `Type mismatch for key "${key}" in ${lang}.json`);

      if (typeof frVal === 'string') {
        assert.ok(frVal.trim().length > 0, `Empty fr string for "${key}"`);
        assert.ok(val.trim().length > 0, `Empty ${lang} string for "${key}"`);
      } else {
        assert.ok(frVal.one && frVal.other, `Plural "${key}" in fr.json must have one and other`);
        assert.ok(val.one && val.other, `Plural "${key}" in ${lang}.json must have one and other`);
      }

      assert.deepEqual(
        extractPlaceholders(val),
        extractPlaceholders(frVal),
        `Placeholder mismatch for key "${key}" in ${lang}.json`
      );
    }
  }
});

test('Language autonyms stay identical across fr, en, and br', () => {
  for (const [lang, dict] of LOCALES) {
    assert.equal(dict['settings.language.fr'], 'Français', `Autonym mismatch for fr in ${lang}.json`);
    assert.equal(dict['settings.language.en'], 'English', `Autonym mismatch for en in ${lang}.json`);
    assert.equal(dict['settings.language.br'], 'Brezhoneg', `Autonym mismatch for br in ${lang}.json`);
  }
});

test('Consent sentence matches the product spec verbatim', () => {
  assert.equal(
    en['feedback.consent.label'],
    'I agree to send this recording and its transcription to the Komz project to improve the open Breton model. They may be published in an open dataset.'
  );
  assert.equal(
    fr['feedback.consent.label'],
    'J’accepte d’envoyer cet enregistrement et sa transcription au projet Komz pour améliorer le modèle breton ouvert. Ils pourront être publiés dans un jeu de données ouvert.'
  );
  assert.equal(
    br['feedback.consent.label'],
    'Asantiñ a ran kas an enrolladenn-mañ hag he zreuzskrivadur d’ar raktres Komz evit gwellaat ar patrom brezhoneg digor. Gallout a raint bezañ embannet en ur strollad roadennoù digor.'
  );
});

test('User-facing copy avoids colour-only UI instructions (WCAG 1.3.3)', () => {
  const forbidden = /\b(bleu|bleue|rouge|vert|verte|jaune|blue|red|green|yellow|glas|ruz|gwer|melen)\b/i;
  for (const [lang, dict] of LOCALES) {
    for (const [key, val] of Object.entries(dict)) {
      const texts = typeof val === 'string' ? [val] : Object.values(val);
      for (const text of texts) {
        assert.ok(
          !forbidden.test(text),
          `Avoid colour-only wording in ${lang} "${key}": "${text}"`
        );
      }
    }
  }
});
