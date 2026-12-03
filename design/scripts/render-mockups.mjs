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

// Multi-section scrollable pages are rendered at their full scroll height so no
// card or button is ever sliced at the bottom edge of the reference PNG.
const FULL_HEIGHT_SCREENS = new Set([
  'history-list',
  'settings-packs',
  'settings-packs-downloading',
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

async function verifyNoClippedControls(page, screenId, vpName, viewportHeight) {
  return page.evaluate(({ screenId, vpName, viewportHeight }) => {
    const errors = [];
    const main = document.querySelector('.main-area');
    const mainRect = main ? main.getBoundingClientRect() : null;

    // 1. Primary actions must never fall outside the visible viewport
    for (const el of document.querySelectorAll('.btn-primary, .record-btn')) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > viewportHeight + 1) {
        errors.push(`Primary CTA clipped: "${el.innerText.trim()}" (bottom=${Math.round(r.bottom)} > ${viewportHeight})`);
      }
    }

    // 2. Buttons should not wrap onto multiple lines
    for (const btn of document.querySelectorAll('.btn')) {
      const range = document.createRange();
      for (const node of btn.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].filter((r) => r.width > 1);
          if (rects.length > 1) {
            errors.push(`Button text wrapped (${rects.length} lines): "${btn.innerText.trim()}"`);
          }
        }
      }
    }

    // 3. No button or card may be sliced by the bottom edge of the viewport
    for (const el of document.querySelectorAll('.card, .btn, .transcript-card, .banner')) {
      const r = el.getBoundingClientRect();
      if (r.top < viewportHeight - 2 && r.bottom > viewportHeight + 2) {
        errors.push(`Element sliced at viewport bottom: ${el.className}`);
      }
    }

    // 4. For screens without a sticky-footer scroll cue on phone, no card/btn should be sliced inside .main-area
    const allowMainScroll = screenId === 'onboarding-choose-pack' && vpName === 'phone';
    if (main && mainRect && !allowMainScroll) {
      for (const el of main.querySelectorAll('.card, .btn, .transcript-card, .banner')) {
        const r = el.getBoundingClientRect();
        if (r.top < mainRect.bottom - 2 && r.bottom > mainRect.bottom + 2) {
          errors.push(`Element sliced inside .main-area: ${el.className} (bottom=${Math.round(r.bottom)} > ${Math.round(mainRect.bottom)})`);
        }
      }
    }

    return errors;
  }, { screenId, vpName, viewportHeight });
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
    // Inspect bottom 4 pixel rows: allow up to 3 distinct colors (e.g. sidebar + divider + main bg)
    const rows = 4;
    const data = ctx.getImageData(0, img.height - rows, img.width, rows).data;
    const colors = new Set();
    for (let i = 0; i < data.length; i += 4) {
      // Quantize slightly for anti-aliasing tolerance on sidebar border
      const key = `${data[i] >> 2},${data[i + 1] >> 2},${data[i + 2] >> 2}`;
      colors.add(key);
    }
    return { uniqueBottomColors: colors.size, width: img.width, height: img.height };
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

    for (const screen of SCREENS) {
      const htmlPath = path.join(MOCKUPS_DIR, `${screen.id}.html`);
      const baseUrl = pathToFileURL(htmlPath).href;

      for (const vp of VIEWPORTS) {
        for (const theme of THEMES) {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
          await page.goto(`${baseUrl}?theme=${theme}`, { waitUntil: 'load' });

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

          const domErrors = await verifyNoClippedControls(page, screen.id, vp.name, renderHeight);
          for (const e of domErrors) {
            allErrors.push(`${screen.id}-${vp.name}-${theme}: ${e}`);
          }

          const outFile = path.join(PNG_DIR, `${screen.id}-${vp.name}-${theme}.png`);
          await page.screenshot({ path: outFile, type: 'png' });

          const edge = await verifyBottomEdgeClean(checkerPage, outFile);
          // Plain bg = 1 color; desktop sidebar + border + main bg = <= 4 colors; modal scrim = <= 4 colors
          if (edge.uniqueBottomColors > 5) {
            allErrors.push(
              `${screen.id}-${vp.name}-${theme}: bottom 4 rows have ${edge.uniqueBottomColors} distinct colors (possible clipped content)`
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

    console.log(`Done: rendered and verified ${count} mockup PNGs into design/mockups/png/ (0 clipping/edge defects)`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
