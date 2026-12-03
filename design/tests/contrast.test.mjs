import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKENS_PATH = path.resolve(__dirname, '../tokens.json');
const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));

function hexToRgb(hex) {
  const raw = hex.replace(/^#/, '');
  assert.ok(raw.length === 6, `Expected opaque 6-digit hex, got ${hex}`);
  return [
    parseInt(raw.slice(0, 2), 16),
    parseInt(raw.slice(2, 4), 16),
    parseInt(raw.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// Text pairs that must meet WCAG 2.1 AA normal text (>= 4.5:1)
const TEXT_PAIRS = [
  ['text-primary', 'background'],
  ['text-primary', 'surface'],
  ['text-primary', 'surface-variant'],
  ['text-secondary', 'background'],
  ['text-secondary', 'surface'],
  ['text-secondary', 'surface-variant'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['accent', 'surface-variant'],
  ['accent-hover', 'background'],
  ['accent-hover', 'surface'],
  ['text-on-accent', 'accent'],
  ['text-on-accent', 'accent-hover'],
  ['text-on-accent-subtle', 'accent-subtle'],
  ['signature', 'background'],
  ['signature', 'surface'],
  ['signature', 'surface-variant'],
  ['text-on-signature', 'signature'],
  ['recording', 'background'],
  ['recording', 'surface'],
  ['recording', 'surface-variant'],
  ['text-on-recording', 'recording'],
  ['text-on-recording', 'recording-hover'],
  ['text-on-recording-subtle', 'recording-subtle'],
  ['success', 'background'],
  ['success', 'surface'],
  ['success', 'surface-variant'],
  ['text-on-success', 'success'],
  ['text-on-success-subtle', 'success-subtle'],
  ['warning', 'background'],
  ['warning', 'surface'],
  ['warning', 'surface-variant'],
  ['text-on-warning', 'warning'],
  ['text-on-warning-subtle', 'warning-subtle'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['danger', 'surface-variant'],
  ['text-on-danger', 'danger'],
  ['text-on-danger-subtle', 'danger-subtle'],
];

// Non-text UI component pairs that must meet WCAG 2.1 AA (>= 3.0:1)
const UI_COMPONENT_PAIRS = [
  ['focus-ring', 'background'],
  ['focus-ring', 'surface'],
  ['meter-active', 'background'],
  ['meter-active', 'surface'],
  ['meter-peak', 'background'],
  ['meter-peak', 'surface'],
  ['border-strong', 'background'],
  ['border-strong', 'surface'],
  ['border-strong', 'surface-variant'],
  ['control-border', 'background'],
  ['control-border', 'surface'],
  ['control-border', 'surface-variant'],
];

for (const mode of ['light', 'dark']) {
  const palette = tokens.color[mode];

  test(`WCAG AA text contrast (>= 4.5:1) in ${mode} mode`, () => {
    for (const [fgKey, bgKey] of TEXT_PAIRS) {
      const fg = palette[fgKey]?.$value;
      const bg = palette[bgKey]?.$value;
      assert.ok(fg, `Missing token color.${mode}.${fgKey}`);
      assert.ok(bg, `Missing token color.${mode}.${bgKey}`);
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `${mode}: ${fgKey} (${fg}) on ${bgKey} (${bg}) has contrast ${ratio.toFixed(2)}:1 (< 4.5:1)`
      );
    }
  });

  test(`WCAG AA UI component contrast (>= 3.0:1) in ${mode} mode`, () => {
    for (const [fgKey, bgKey] of UI_COMPONENT_PAIRS) {
      const fg = palette[fgKey]?.$value;
      const bg = palette[bgKey]?.$value;
      assert.ok(fg, `Missing token color.${mode}.${fgKey}`);
      assert.ok(bg, `Missing token color.${mode}.${bgKey}`);
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 3.0,
        `${mode}: ${fgKey} (${fg}) on ${bgKey} (${bg}) has contrast ${ratio.toFixed(2)}:1 (< 3.0:1)`
      );
    }
  });
}

test('Monochrome primary and Breton sea-glass signature anchors match v2 spec', () => {
  assert.equal(tokens.color.light.accent.$value.toUpperCase(), '#0A0A0B');
  assert.equal(tokens.color.dark.accent.$value.toUpperCase(), '#FFFFFF');
  assert.equal(tokens.color.brand['600'].$value.toUpperCase(), '#0F766E');
  assert.equal(tokens.color.light.signature.$value.toUpperCase(), '#0F766E');
  assert.equal(tokens.color.dark.signature.$value.toUpperCase(), '#2DD4BF');
});

test('Component touch targets and key dimensions meet accessibility requirements', () => {
  assert.equal(tokens.size['record-button'].$value, '96px');
  assert.equal(tokens.size['min-touch-target'].$value, '48px');
  const buttonHeight = parseInt(tokens.size['button-height'].$value, 10);
  assert.ok(buttonHeight >= 48, `button-height (${buttonHeight}) must be >= 48px`);
});
