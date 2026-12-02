#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICON_DIR = path.resolve(__dirname, '../icon');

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

const fullSvg = fs.readFileSync(path.join(ICON_DIR, 'komz-icon.svg'), 'utf8');
const monoSvg = fs.readFileSync(path.join(ICON_DIR, 'komz-icon-monochrome.svg'), 'utf8');

const foregroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <g fill="#FFFFFF">
    <rect x="246" y="430" width="68" height="164" rx="34"/>
    <rect x="362" y="354" width="68" height="316" rx="34"/>
    <rect x="478" y="288" width="68" height="448" rx="34"/>
    <rect x="594" y="354" width="68" height="316" rx="34"/>
    <rect x="710" y="430" width="68" height="164" rx="34"/>
  </g>
</svg>`;

const backgroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <rect width="1024" height="1024" fill="#1E4E8C"/>
</svg>`;

const tauriSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="komz-tauri-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#255CA3"/>
      <stop offset="100%" stop-color="#194278"/>
    </linearGradient>
  </defs>
  <rect x="64" y="64" width="896" height="896" rx="200" fill="url(#komz-tauri-bg)"/>
  <g fill="#FFFFFF">
    <rect x="278" y="440" width="60" height="144" rx="30"/>
    <rect x="380" y="374" width="60" height="276" rx="30"/>
    <rect x="482" y="316" width="60" height="392" rx="30"/>
    <rect x="584" y="374" width="60" height="276" rx="30"/>
    <rect x="686" y="440" width="60" height="144" rx="30"/>
  </g>
</svg>`;

const EXPORTS = [
  { out: 'ios/AppIcon-1024.png', size: 1024, svg: fullSvg, omitBackground: false },
  { out: 'tauri/icon-1024.png', size: 1024, svg: tauriSvg, omitBackground: true },
  { out: 'android/ic_launcher_foreground-432.png', size: 432, svg: foregroundSvg, omitBackground: true },
  { out: 'android/ic_launcher_background-432.png', size: 432, svg: backgroundSvg, omitBackground: false },
  { out: 'android/ic_launcher_monochrome-432.png', size: 432, svg: monoSvg, omitBackground: true },
  { out: 'android/ic_launcher_playstore-512.png', size: 512, svg: fullSvg, omitBackground: false },
];

async function main() {
  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage();
    for (const item of EXPORTS) {
      await page.setViewportSize({ width: item.size, height: item.size });
      await page.setContent(
        `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:${item.size}px;height:${item.size}px;overflow:hidden;background:transparent;}svg{display:block;width:${item.size}px;height:${item.size}px;}</style></head><body>${item.svg}</body></html>`
      );
      const outPath = path.join(ICON_DIR, item.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      await page.screenshot({
        path: outPath,
        type: 'png',
        omitBackground: item.omitBackground,
      });
      console.log(`Rendered icon/${item.out} (${item.size}x${item.size})`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
