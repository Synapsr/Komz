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

async function main() {
  fs.mkdirSync(PNG_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    let count = 0;

    for (const screen of SCREENS) {
      const htmlPath = path.join(MOCKUPS_DIR, `${screen.id}.html`);
      const baseUrl = pathToFileURL(htmlPath).href;

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        for (const theme of THEMES) {
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
          await page.goto(`${baseUrl}?theme=${theme}`, { waitUntil: 'load' });
          const outFile = path.join(PNG_DIR, `${screen.id}-${vp.name}-${theme}.png`);
          await page.screenshot({ path: outFile, type: 'png' });
          count++;
        }
      }
      console.log(`Rendered 4 PNGs for ${screen.id}`);
    }

    console.log(`Done: rendered ${count} mockup PNGs into design/mockups/png/`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
