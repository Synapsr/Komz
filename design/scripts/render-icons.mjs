#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const ICON_DIR = path.join(DESIGN_DIR, 'icon');
const SKY_ICON_FRAME = path.join(DESIGN_DIR, 'sky/frames/komz-sky-icon-1024.png');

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

if (!fs.existsSync(SKY_ICON_FRAME)) {
  throw new Error(`Missing shader frame ${SKY_ICON_FRAME}. Run \`pnpm --dir design render:sky\` first.`);
}

const skyDataUri = `data:image/png;base64,${fs.readFileSync(SKY_ICON_FRAME).toString('base64')}`;
const monoSvg = fs.readFileSync(path.join(ICON_DIR, 'komz-icon-monochrome.svg'), 'utf8');

const WAVEFORM_MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <filter id="mark-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="20" flood-color="#052A2A" flood-opacity="0.28"/>
    </filter>
  </defs>
  <g fill="#FFFFFF" filter="url(#mark-shadow)">
    <rect x="254" y="438" width="64" height="148" rx="32"/>
    <rect x="366" y="358" width="64" height="308" rx="32"/>
    <rect x="480" y="294" width="64" height="436" rx="32"/>
    <rect x="594" y="358" width="64" height="308" rx="32"/>
    <rect x="706" y="438" width="64" height="148" rx="32"/>
  </g>
</svg>`;

const FOREGROUND_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <g fill="#FFFFFF">
    <rect x="254" y="438" width="64" height="148" rx="32"/>
    <rect x="366" y="358" width="64" height="308" rx="32"/>
    <rect x="480" y="294" width="64" height="436" rx="32"/>
    <rect x="594" y="358" width="64" height="308" rx="32"/>
    <rect x="706" y="438" width="64" height="148" rx="32"/>
  </g>
</svg>`;

const FULL_SHADER_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <image href="${skyDataUri}" width="1024" height="1024" preserveAspectRatio="xMidYMid slice"/>
  ${WAVEFORM_MARK.replace(/<svg[^>]*>|<\/svg>/g, '')}
</svg>`;

const BACKGROUND_SHADER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <image href="${skyDataUri}" width="1024" height="1024" preserveAspectRatio="xMidYMid slice"/>
</svg>`;

const TAURI_SHADER_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <clipPath id="tauri-squircle">
      <rect x="64" y="64" width="896" height="896" rx="206"/>
    </clipPath>
  </defs>
  <g clip-path="url(#tauri-squircle)">
    <image href="${skyDataUri}" width="1024" height="1024" preserveAspectRatio="xMidYMid slice"/>
    ${WAVEFORM_MARK.replace(/<svg[^>]*>|<\/svg>/g, '')}
  </g>
</svg>`;

const EXPORTS = [
  { out: 'ios/AppIcon-1024.png', size: 1024, svg: FULL_SHADER_ICON_SVG, omitBackground: false },
  { out: 'ios/AppIcon.appiconset/AppIcon-1024.png', size: 1024, svg: FULL_SHADER_ICON_SVG, omitBackground: false },

  { out: 'android/ic_launcher_foreground-432.png', size: 432, svg: FOREGROUND_SVG, omitBackground: true },
  { out: 'android/ic_launcher_background-432.png', size: 432, svg: BACKGROUND_SHADER_SVG, omitBackground: false },
  { out: 'android/ic_launcher_monochrome-432.png', size: 432, svg: monoSvg, omitBackground: true },
  { out: 'android/ic_launcher_playstore-512.png', size: 512, svg: FULL_SHADER_ICON_SVG, omitBackground: false },

  { out: 'tauri/icon-1024.png', size: 1024, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/icon-512.png', size: 512, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/128x128@2x.png', size: 256, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/128x128.png', size: 128, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/32x32.png', size: 32, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square310x310Logo.png', size: 310, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square284x284Logo.png', size: 284, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square150x150Logo.png', size: 150, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square142x142Logo.png', size: 142, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square107x107Logo.png', size: 107, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square89x89Logo.png', size: 89, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square71x71Logo.png', size: 71, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/StoreLogo.png', size: 50, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square44x44Logo.png', size: 44, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
  { out: 'tauri/Square30x30Logo.png', size: 30, svg: TAURI_SHADER_ICON_SVG, omitBackground: true },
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
      console.log(`Rendered shader-backed icon/${item.out} (${item.size}x${item.size})`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
