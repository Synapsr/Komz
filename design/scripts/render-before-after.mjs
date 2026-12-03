#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(DESIGN_DIR, '..');
const PNG_DIR = path.join(DESIGN_DIR, 'mockups/png');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

const ITEMS = [
  { id: 'onboarding-choose-pack', label: 'Onboarding' },
  { id: 'main-idle', label: 'Principal' },
  { id: 'recording-active', label: 'Enregistrement' },
  { id: 'result', label: 'Résultat' },
];

async function main() {
  const fontB64 = fs.readFileSync(path.join(DESIGN_DIR, 'fonts/AlloRound0.woff2')).toString('base64');
  const cards = ITEMS.map((item) => {
    const v1Buf = execFileSync(
      'git',
      ['show', `origin/main:design/mockups/png/${item.id}-phone-light.png`],
      { cwd: REPO_ROOT, maxBuffer: 20 * 1024 * 1024 }
    );
    const v2Buf = fs.readFileSync(path.join(PNG_DIR, `${item.id}-phone-light.png`));
    return {
      label: item.label,
      v1Uri: `data:image/png;base64,${v1Buf.toString('base64')}`,
      v2Uri: `data:image/png;base64,${v2Buf.toString('base64')}`,
    };
  });

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <style>
    @font-face { font-family: "Allo"; src: url("data:font/woff2;base64,${fontB64}") format("woff2"); font-weight: 100 900; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 44px 48px;
      background: #f4f4f6;
      color: #0a0a0b;
      font-family: "Allo", -apple-system, BlinkMacSystemFont, sans-serif;
      font-optical-sizing: auto;
    }
    .header { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 28px; }
    h1 { margin: 0; font-size: 32px; font-weight: 640; letter-spacing: -0.035em; }
    .sub { margin: 0; font-size: 15px; color: #636369; font-weight: 500; }
    .grid { display: grid; grid-template-columns: 76px repeat(4, 1fr); gap: 20px 24px; align-items: center; }
    .col-title { text-align: center; font-size: 16px; font-weight: 600; letter-spacing: -0.015em; color: #0a0a0b; }
    .row-tag { display: inline-flex; align-items: center; justify-content: center; padding: 8px 14px; border-radius: 9999px; font-size: 14px; font-weight: 600; }
    .row-tag.v1 { background: #e4e6eb; color: #525760; }
    .row-tag.v2 { background: #0a0a0b; color: #ffffff; }
    .phone-frame { background: #ffffff; border-radius: 26px; overflow: hidden; box-shadow: 0 18px 44px -14px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.06); }
    .phone-frame img { display: block; width: 100%; height: auto; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Komz — v1 → v2</h1>
    <p class="sub">Phone Light (390×844) · Monochrome + Komz Sky (grainy shader) · Allo Round 0</p>
  </div>
  <div class="grid">
    <div></div>
    ${cards.map((c) => `<div class="col-title">${c.label}</div>`).join('')}

    <div style="display:flex;justify-content:center;"><span class="row-tag v1">v1</span></div>
    ${cards.map((c) => `<div class="phone-frame"><img src="${c.v1Uri}" alt="v1 ${c.label}"></div>`).join('')}

    <div style="display:flex;justify-content:center;"><span class="row-tag v2">v2</span></div>
    ${cards.map((c) => `<div class="phone-frame"><img src="${c.v2Uri}" alt="v2 ${c.label}"></div>`).join('')}
  </div>
</body>
</html>`;

  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    await page.setViewportSize({ width: 1360, height: 1380 });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(async () => { await document.fonts.ready; });
    const height = await page.evaluate(() => Math.ceil(document.body.scrollHeight));
    await page.setViewportSize({ width: 1360, height });
    const outPath = path.join(DESIGN_DIR, 'mockups/before-after.png');
    await page.screenshot({ path: outPath, type: 'png' });
    console.log(`Rendered shader-backed comparison board: mockups/before-after.png (1360x${height} @2x)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
