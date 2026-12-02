import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STRINGS_DIR = path.resolve(__dirname, '../strings');

const fr = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'fr.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(STRINGS_DIR, 'en.json'), 'utf8'));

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

test('All required string areas are covered in fr.json and en.json', () => {
  const frKeys = Object.keys(fr);
  for (const prefix of REQUIRED_AREAS) {
    assert.ok(
      frKeys.some((k) => k.startsWith(prefix)),
      `Expected at least one key starting with "${prefix}"`
    );
  }
});

test('fr.json and en.json have identical keys, shapes, and placeholders', () => {
  const frKeys = Object.keys(fr).sort();
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(enKeys, frKeys, 'Key sets in fr.json and en.json must match exactly');

  for (const key of frKeys) {
    const frVal = fr[key];
    const enVal = en[key];
    assert.equal(typeof frVal, typeof enVal, `Type mismatch for key "${key}"`);

    if (typeof frVal === 'string') {
      assert.ok(frVal.trim().length > 0, `Empty fr string for "${key}"`);
      assert.ok(enVal.trim().length > 0, `Empty en string for "${key}"`);
    } else {
      assert.ok(frVal.one && frVal.other, `Plural "${key}" in fr.json must have one and other`);
      assert.ok(enVal.one && enVal.other, `Plural "${key}" in en.json must have one and other`);
    }

    assert.deepEqual(
      extractPlaceholders(enVal),
      extractPlaceholders(frVal),
      `Placeholder mismatch for key "${key}"`
    );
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
});

test('No machine-generated Breton strings file is committed yet', () => {
  const files = fs.readdirSync(STRINGS_DIR);
  assert.ok(!files.includes('br.json'), 'Do not include machine-generated br.json');
});

test('User-facing copy avoids colour-only UI instructions (WCAG 1.3.3)', () => {
  const forbidden = /\b(bleu|bleue|rouge|vert|verte|jaune|blue|red|green|yellow)\b/i;
  for (const [lang, dict] of [
    ['fr', fr],
    ['en', en],
  ]) {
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
