#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { SCREENS } from './build-mockups.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MOCKUPS_DIR = path.resolve(__dirname, '../mockups');
const PNG_DIR = path.join(MOCKUPS_DIR, 'png');

const VIEWPORTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 960, height: 640 },
];

const THEMES = ['light', 'dark'];

// Multi-section scrollable pages expand cleanly to full scroll height so no
// card or control is sliced at the bottom edge of the reference PNG.
const FULL_HEIGHT_SCREENS = new Set([
  'history-list',
  'settings-packs',
  'settings-packs-manager',
  'settings-packs-downloading',
  'settings-privacy',
]);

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

async function verifyNoClippedControls(page, viewportHeight) {
  return page.evaluate((vh) => {
    const errors = [];
    const main = document.querySelector('.main-area');
    const mainRect = main ? main.getBoundingClientRect() : null;

    // 1. Primary actions must never fall outside the visible viewport
    for (const el of document.querySelectorAll('.btn-primary, .record-btn-idle, .stop-btn')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.top < 0 || r.bottom > vh + 1) {
        errors.push(
          `Primary CTA clipped: "${el.innerText.trim() || el.getAttribute('aria-label')}" (bottom=${Math.round(r.bottom)} > ${vh})`
        );
      }
    }

    // 2. Button labels should stay single-line
    for (const btn of document.querySelectorAll('.btn')) {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const range = document.createRange();
      for (const node of btn.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].filter((c) => c.width > 1);
          if (rects.length > 1) {
            errors.push(`Button text wrapped (${rects.length} lines): "${btn.innerText.trim()}"`);
          }
        }
      }
    }

    // 3. No button or block sliced by viewport bottom or main-area bottom
    if (main && mainRect) {
      for (const el of main.querySelectorAll('.surface-block, .history-item, .settings-group, .btn')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.top < mainRect.bottom - 2 && r.bottom > mainRect.bottom + 2) {
          errors.push(`Element sliced inside .main-area: ${el.className}`);
        }
      }
    }

    return errors;
  }, viewportHeight);
}

async function verifyBottomEdgeClean(page, pngPath) {
  const b64 = fs.readFileSync(pngPath).toString('base64');
  return page.evaluate(async (dataUrl) => {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const rows = 4;
    const data = ctx.getImageData(0, img.height - rows, img.width, rows).data;
    const colors = new Set();
    for (let i = 0; i < data.length; i += 4) {
      colors.add(`${data[i] >> 2},${data[i + 1] >> 2},${data[i + 2] >> 2}`);
    }
    return { uniqueBottomColors: colors.size };
  }, `data:image/png;base64,${b64}`);
}

async function main() {
  fs.mkdirSync(PNG_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    const checkerPage = await browser.newPage();
    let count = 0;
    const allErrors = [];

    const onlyArg = process.argv.find((a) => a.startsWith('--only='));
    const filterSet = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean)) : null;
    const screensToRender = filterSet ? SCREENS.filter((s) => filterSet.has(s.id)) : SCREENS;

    for (const screen of screensToRender) {
      const htmlPath = path.join(MOCKUPS_DIR, `${screen.id}.html`);
      const baseUrl = pathToFileURL(htmlPath).href;

      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
          await page.goto(`${baseUrl}?theme=${theme}`, { waitUntil: 'load' });
          const fontOk = await page.evaluate(async () => {
            await document.fonts.ready;
            return [...document.fonts].some((f) => f.family.includes('Allo') && f.status === 'loaded');
          });
          if (!fontOk) allErrors.push(`${screen.id}-${vp.name}-${theme}: Allo font failed to load`);

          let renderHeight = vp.height;
          if (FULL_HEIGHT_SCREENS.has(screen.id)) {
            const overflow = await page.evaluate(() => {
              const main = document.querySelector('.main-area');
              return main ? Math.ceil(main.scrollHeight - main.clientHeight) : 0;
            });
            if (overflow > 0) {
              renderHeight = vp.height + overflow;
              await page.setViewportSize({ width: vp.width, height: renderHeight });
            }
          }

          const domErrors = await verifyNoClippedControls(page, renderHeight);
          for (const e of domErrors) allErrors.push(`${screen.id}-${vp.name}-${theme}: ${e}`);

          const outFile = path.join(PNG_DIR, `${screen.id}-${vp.name}-${theme}.png`);
          await page.screenshot({ path: outFile, type: 'png' });

          const edge = await verifyBottomEdgeClean(checkerPage, outFile);
          if (edge.uniqueBottomColors > 5) {
            allErrors.push(
              `${screen.id}-${vp.name}-${theme}: bottom 4 rows have ${edge.uniqueBottomColors} colors`
            );
          }
          count++;
        }
      }
      console.log(`Rendered & verified 4 PNGs for ${screen.id}`);
    }

    if (allErrors.length > 0) {
      console.error('Mockup rendering verification FAILED:');
      for (const e of allErrors) console.error('  -', e);
      process.exit(1);
    }

    console.log(`Done: rendered and verified ${count} v2 mockup PNGs into design/mockups/png/ (0 defects, Allo loaded)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
