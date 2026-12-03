#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const V1_PNG_DIR = path.join(DESIGN_DIR, 'mockups/png');
const V2_DIR = path.join(DESIGN_DIR, 'mockups/v2');
const V2_ICON_DIR = path.join(V2_DIR, 'icon');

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

// Phosphor-style crisp geometric icons (1.75px rounded strokes + solid filled active variants)
const ICONS = {
  micFill: `<svg class="svg-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5.5 11a1 1 0 0 1 1 1 5.5 5.5 0 0 0 11 0 1 1 0 1 1 2 0 7.5 7.5 0 0 1-6.5 7.43V21h2.5a1 1 0 1 1 0 2h-7a1 1 0 1 1 0-2H11v-1.57A7.5 7.5 0 0 1 4.5 12a1 1 0 0 1 1-1Z"/></svg>`,
  micHero: `<svg class="svg-ico-lg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5.5 11a1 1 0 0 1 1 1 5.5 5.5 0 0 0 11 0 1 1 0 1 1 2 0 7.5 7.5 0 0 1-6.5 7.43V21h2.5a1 1 0 1 1 0 2h-7a1 1 0 1 1 0-2H11v-1.57A7.5 7.5 0 0 1 4.5 12a1 1 0 0 1 1-1Z"/></svg>`,
  history: `<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><polyline points="12 7.5 12 12 15 14"/></svg>`,
  settings: `<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  fileUp: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5Z"/><polyline points="14 2.5 14 8.5 19 8.5"/><path d="M12 17v-5.5"/><path d="m9.5 14 2.5-2.5 2.5 2.5"/></svg>`,
  copy: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/></svg>`,
  share: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5v6.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6.5"/><polyline points="16 7 12 3 8 7"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  plus: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  thumbUp: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10.5V21"/><path d="M14.8 5.9 14 10h5.5a2 2 0 0 1 1.95 2.45l-1.9 7.2A2 2 0 0 1 17.6 21H4.5a2 2 0 0 1-2-2v-6.5a2 2 0 0 1 2-2h2.7a2 2 0 0 0 1.8-1.1L11.8 3a2.6 2.6 0 0 1 3 2.9Z"/></svg>`,
  thumbDown: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 13.5V3"/><path d="M9.2 18.1 10 14H4.5a2 2 0 0 1-1.95-2.45l1.9-7.2A2 2 0 0 1 6.4 3h13.1a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-2.7a2 2 0 0 0-1.8 1.1L12.2 21a2.6 2.6 0 0 1-3-2.9Z"/></svg>`,
  download: `<svg class="svg-ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7.5 11.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/></svg>`,
};

const HERO_SVG = `<svg class="v2-hero-bg" viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="h-sea" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B4F4C"/>
      <stop offset="50%" stop-color="#138E83"/>
      <stop offset="100%" stop-color="#6DD9CA"/>
    </linearGradient>
    <radialGradient id="h-sun" cx="84%" cy="16%" r="68%">
      <stop offset="0%" stop-color="#F7DFC2" stop-opacity="0.95"/>
      <stop offset="46%" stop-color="#9BE7DA" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#138E83" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="h-deep" cx="14%" cy="88%" r="68%">
      <stop offset="0%" stop-color="#063133" stop-opacity="0.88"/>
      <stop offset="58%" stop-color="#0B5350" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#0B5350" stop-opacity="0"/>
    </radialGradient>
    <filter id="h-grain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed="11" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0" in="noise" result="mono"/>
      <feComponentTransfer in="mono" result="soft">
        <feFuncA type="linear" slope="0.095"/>
      </feComponentTransfer>
      <feBlend in="SourceGraphic" in2="soft" mode="overlay"/>
    </filter>
  </defs>
  <g filter="url(#h-grain)">
    <rect width="600" height="440" fill="url(#h-sea)"/>
    <rect width="600" height="440" fill="url(#h-sun)"/>
    <rect width="600" height="440" fill="url(#h-deep)"/>
  </g>
</svg>`;

function renderShell({ title, withNav = true, showPhoneHeader = true, centered = false, body, bottomSlot = '' }) {
  const sidebar = withNav
    ? `<aside class="v2-sidebar" aria-label="Navigation principale">
        <div class="v2-wordmark">
          <img class="v2-wordmark-icon" src="icon/komz-icon-v2.svg" alt="" width="26" height="26">
          <span>Komz</span>
        </div>
        <nav class="v2-nav-list">
          <a class="v2-nav-item active" href="main-idle.html">${ICONS.micFill}<span>Enregistrer</span></a>
          <a class="v2-nav-item" href="#">${ICONS.history}<span>Historique</span></a>
          <a class="v2-nav-item" href="#">${ICONS.settings}<span>Réglages</span></a>
        </nav>
      </aside>`
    : '';

  const phoneHeader =
    withNav && showPhoneHeader
      ? `<header class="v2-phone-header">
          <div class="v2-wordmark">
            <img class="v2-wordmark-icon" src="icon/komz-icon-v2.svg" alt="" width="26" height="26">
            <span>Komz</span>
          </div>
        </header>`
      : '';

  const phoneTabs = withNav
    ? `<nav class="v2-tabbar" aria-label="Navigation principale">
        <a class="v2-tab active" href="main-idle.html">${ICONS.micFill}<span>Enregistrer</span></a>
        <a class="v2-tab" href="#">${ICONS.history}<span>Historique</span></a>
        <a class="v2-tab" href="#">${ICONS.settings}<span>Réglages</span></a>
      </nav>`
    : '';

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Komz v2 — ${title}</title>
  <link rel="stylesheet" href="styles.css">
  <script>
    (function () {
      const p = new URLSearchParams(window.location.search).get('theme');
      if (p === 'light' || p === 'dark') document.documentElement.dataset.theme = p;
    })();
  </script>
</head>
<body>
  <div class="v2-shell${withNav ? ' with-nav' : ''}">
    ${sidebar}
    <div class="v2-body-wrap">
      ${phoneHeader}
      <main class="v2-main${centered ? ' centered' : ''}">
        ${body}
      </main>
      ${bottomSlot}
      ${phoneTabs}
    </div>
  </div>
</body>
</html>
`;
}

function buildWaveform() {
  const heights = [10, 14, 22, 32, 26, 40, 34, 44, 28, 38, 42, 30, 36, 24, 18, 26, 16, 12, 10];
  return heights
    .map((h, i) => {
      const cls = i >= 2 && i <= 15 ? 'live' : '';
      return `<span class="v2-wave-bar ${cls}" style="height:${h}px"></span>`;
    })
    .join('');
}

const V2_SCREENS = [
  {
    id: 'onboarding',
    label: 'Onboarding',
    v1File: 'onboarding-choose-pack-phone-light.png',
    html: renderShell({
      title: 'Bienvenue sur Komz',
      withNav: false,
      centered: true,
      body: `
        <div class="v2-onboarding-layout">
          <div class="v2-hero-card">
            ${HERO_SVG}
            <div class="v2-hero-mark" aria-hidden="true">
              <span class="v2-hero-bar" style="height:28px;"></span>
              <span class="v2-hero-bar" style="height:58px;"></span>
              <span class="v2-hero-bar" style="height:82px;"></span>
              <span class="v2-hero-bar" style="height:58px;"></span>
              <span class="v2-hero-bar" style="height:28px;"></span>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:18px;margin-top:24px;">
            <div style="display:flex;flex-direction:column;gap:10px;">
              <h1 class="t-display">Parlez, c’est écrit.</h1>
              <p class="t-body t-muted">Votre voix devient du texte directement sur votre appareil, même sans Internet.</p>
            </div>
            <div>
              <span class="v2-temp-pill">Modèle français temporaire · breton à venir</span>
            </div>
            <div class="desktop-only" style="flex-direction:column;align-items:flex-start;gap:10px;margin-top:8px;">
              <button class="v2-btn v2-btn-primary" style="min-width:280px;" type="button">
                ${ICONS.download} Installer le pack Pro · 670 Mo
              </button>
              <div style="display:flex;align-items:center;gap:14px;">
                <a class="v2-btn v2-btn-quiet" style="padding:0;" href="#">Choisir un autre modèle</a>
                <span class="t-caption t-muted">· Wi-Fi conseillé</span>
              </div>
            </div>
          </div>
        </div>
      `,
      bottomSlot: `
        <footer class="v2-sticky-footer onboarding-footer-desktop-hidden">
          <div class="v2-sticky-inner">
            <button class="v2-btn v2-btn-primary v2-btn-full" type="button">
              ${ICONS.download} Installer le pack Léger · 107 Mo
            </button>
            <a class="v2-btn v2-btn-quiet" href="#">Choisir un autre modèle</a>
            <p class="t-caption t-muted">Téléchargement unique · Wi-Fi conseillé</p>
          </div>
        </footer>
      `,
    }),
  },
  {
    id: 'main-idle',
    label: 'Principal',
    v1File: 'main-idle-phone-light.png',
    html: renderShell({
      title: 'Enregistrer',
      withNav: true,
      centered: true,
      body: `
        <div class="v2-column">
          <div class="v2-idle-stage">
            <div class="v2-record-ring-idle">
              <button class="v2-record-btn-idle" type="button" aria-label="Démarrer l’enregistrement vocal">
                ${ICONS.micHero}
              </button>
            </div>
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <p class="t-callout t-muted">Appuyez pour parler</p>
              <div class="desktop-only" style="align-items:center;gap:6px;">
                <span class="v2-kbd">Espace</span>
                <span class="t-caption t-muted">ou déposez un fichier audio</span>
              </div>
            </div>
            <button class="v2-btn v2-btn-secondary" style="margin-top:8px;" type="button">
              ${ICONS.fileUp} Importer un fichier
            </button>
          </div>
        </div>
      `,
    }),
  },
  {
    id: 'recording',
    label: 'Enregistrement',
    v1File: 'recording-active-phone-light.png',
    html: renderShell({
      title: 'Enregistrement en cours',
      withNav: true,
      showPhoneHeader: false,
      body: `
        <div class="v2-column" style="flex:1;justify-content:flex-start;">
          <div class="v2-rec-header">
            <span class="v2-live-dot" aria-hidden="true"></span>
            <span class="v2-timer" aria-label="Durée : 24 secondes">00:24</span>
          </div>
          <p class="t-transcript">Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin<span class="v2-live-cursor" aria-hidden="true"></span></p>
        </div>
      `,
      bottomSlot: `
        <div class="v2-rec-controls">
          <div class="v2-waveform" role="meter" aria-label="Niveau sonore du micro">
            ${buildWaveform()}
          </div>
          <div class="v2-sea-halo">
            <button class="v2-stop-btn" type="button" aria-label="Arrêter l’enregistrement">
              <span class="v2-stop-square" aria-hidden="true"></span>
            </button>
          </div>
        </div>
      `,
    }),
  },
  {
    id: 'result',
    label: 'Résultat',
    v1File: 'result-phone-light.png',
    html: renderShell({
      title: 'Transcription',
      withNav: true,
      showPhoneHeader: false,
      body: `
        <div class="v2-column" style="flex:1;justify-content:space-between;">
          <div>
            <div class="v2-result-topbar">
              <span class="t-caption t-muted">Aujourd’hui · 00:18</span>
              <button class="v2-btn v2-btn-quiet" style="padding:0 10px;min-height:44px;color:var(--v2-ink);" type="button">
                ${ICONS.plus} Nouveau
              </button>
            </div>
            <p class="t-transcript">Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin, et l’enregistrement fonctionne très bien sans connexion Internet.</p>
          </div>

          <div style="padding-top:28px;">
            <div class="v2-result-actions">
              <button class="v2-btn v2-btn-primary" type="button">
                ${ICONS.copy} Copier
              </button>
              <button class="v2-icon-btn" type="button" aria-label="Partager la transcription" title="Partager">
                ${ICONS.share}
              </button>
            </div>

            <div class="v2-feedback-inline" role="region" aria-label="Avis sur la transcription">
              <span class="t-callout t-muted">Bonne transcription ?</span>
              <div class="v2-feedback-btns">
                <button class="v2-icon-btn-sm" type="button" aria-label="Bonne transcription" title="Bonne">
                  ${ICONS.thumbUp}
                </button>
                <button class="v2-icon-btn-sm" type="button" aria-label="Transcription à corriger" title="À corriger">
                  ${ICONS.thumbDown}
                </button>
              </div>
            </div>
          </div>
        </div>
      `,
    }),
  },
];

const RENDER_TARGETS = [
  { name: 'phone-light', width: 390, height: 844, theme: 'light' },
  { name: 'phone-dark', width: 390, height: 844, theme: 'dark' },
  { name: 'desktop-light', width: 960, height: 640, theme: 'light' },
];

async function verifyLayout(page, vh) {
  return page.evaluate((viewportHeight) => {
    const errors = [];
    const main = document.querySelector('.v2-main');
    if (main && main.scrollHeight > main.clientHeight + 2) {
      errors.push(`Main area overflows vertically by ${Math.round(main.scrollHeight - main.clientHeight)}px`);
    }
    for (const el of document.querySelectorAll('.v2-btn-primary, .v2-record-btn-idle, .v2-stop-btn')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.top < 0 || r.bottom > viewportHeight + 1) {
        errors.push(`Primary control clipped: "${el.innerText.trim() || el.getAttribute('aria-label')}" bottom=${Math.round(r.bottom)} > ${viewportHeight}`);
      }
    }
    for (const btn of document.querySelectorAll('.v2-btn')) {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const range = document.createRange();
      for (const node of btn.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
          range.selectNodeContents(node);
          const rects = [...range.getClientRects()].filter((c) => c.width > 1);
          if (rects.length > 1) errors.push(`Button text wrapped (${rects.length} lines): "${btn.innerText.trim()}"`);
        }
      }
    }
    return errors;
  }, vh);
}

async function renderIcons(browser) {
  const fullSvg = fs.readFileSync(path.join(V2_ICON_DIR, 'komz-icon-v2.svg'), 'utf8');
  const tauriSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
    <defs><clipPath id="sq"><rect x="64" y="64" width="896" height="896" rx="206"/></clipPath></defs>
    <g clip-path="url(#sq)">${fullSvg.replace(/<svg[^>]*>|<\/svg>/g, '')}</g>
  </svg>`;

  const page = await browser.newPage();
  for (const item of [
    { out: 'komz-icon-v2-1024.png', svg: fullSvg, omitBackground: false },
    { out: 'komz-icon-v2-tauri-1024.png', svg: tauriSvg, omitBackground: true },
  ]) {
    await page.setViewportSize({ width: 1024, height: 1024 });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;width:1024px;height:1024px;overflow:hidden;background:transparent;}svg{display:block;width:1024px;height:1024px;}</style></head><body>${item.svg}</body></html>`
    );
    await page.screenshot({
      path: path.join(V2_ICON_DIR, item.out),
      type: 'png',
      omitBackground: item.omitBackground,
    });
    console.log(`Rendered v2 icon: mockups/v2/icon/${item.out}`);
  }
  await page.close();
}

async function renderBeforeAfterBoard(browser) {
  const fontB64 = fs.readFileSync(path.join(DESIGN_DIR, 'fonts/AlloRound0.woff2')).toString('base64');
  const cards = V2_SCREENS.map((s) => {
    const v1Uri = `data:image/png;base64,${fs.readFileSync(path.join(V1_PNG_DIR, s.v1File)).toString('base64')}`;
    const v2Uri = `data:image/png;base64,${fs.readFileSync(path.join(V2_DIR, `${s.id}-phone-light.png`)).toString('base64')}`;
    return { label: s.label, v1Uri, v2Uri };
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
    .header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 28px;
    }
    h1 {
      margin: 0;
      font-size: 32px;
      font-weight: 640;
      letter-spacing: -0.035em;
    }
    .sub {
      margin: 0;
      font-size: 15px;
      color: #636369;
      font-weight: 500;
    }
    .grid {
      display: grid;
      grid-template-columns: 76px repeat(4, 1fr);
      gap: 20px 24px;
      align-items: center;
    }
    .col-title {
      text-align: center;
      font-size: 16px;
      font-weight: 600;
      letter-spacing: -0.015em;
      color: #0a0a0b;
    }
    .row-tag {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 8px 14px;
      border-radius: 9999px;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .row-tag.v1 { background: #e4e6eb; color: #525760; }
    .row-tag.v2 { background: #0a0a0b; color: #ffffff; }
    .phone-frame {
      background: #ffffff;
      border-radius: 26px;
      overflow: hidden;
      box-shadow: 0 18px 44px -14px rgba(0, 0, 0, 0.14), 0 0 0 1px rgba(0, 0, 0, 0.06);
    }
    .phone-frame img {
      display: block;
      width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Komz — v1 → v2</h1>
    <p class="sub">Phone Light (390×844) · Monochrome + Breton sea-glass · Allo Round 0</p>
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

  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setViewportSize({ width: 1360, height: 1380 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const height = await page.evaluate(() => Math.ceil(document.body.scrollHeight));
  await page.setViewportSize({ width: 1360, height });
  const outPath = path.join(V2_DIR, 'before-after.png');
  await page.screenshot({ path: outPath, type: 'png' });
  await page.close();
  console.log(`Rendered comparison board: mockups/v2/before-after.png (1360x${height} @2x)`);
}

async function main() {
  fs.mkdirSync(V2_ICON_DIR, { recursive: true });

  for (const screen of V2_SCREENS) {
    fs.writeFileSync(path.join(V2_DIR, `${screen.id}.html`), screen.html, 'utf8');
  }
  console.log(`Built ${V2_SCREENS.length} v2 HTML mockups in design/mockups/v2/`);

  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    await renderIcons(browser);

    const page = await browser.newPage({ deviceScaleFactor: 2 });
    const errors = [];

    for (const screen of V2_SCREENS) {
      const url = pathToFileURL(path.join(V2_DIR, `${screen.id}.html`)).href;
      for (const target of RENDER_TARGETS) {
        await page.setViewportSize({ width: target.width, height: target.height });
        await page.emulateMedia({ colorScheme: target.theme, reducedMotion: 'reduce' });
        await page.goto(`${url}?theme=${target.theme}`, { waitUntil: 'load' });
        const fontOk = await page.evaluate(async () => {
          await document.fonts.ready;
          return [...document.fonts].some((f) => f.family.includes('Allo') && f.status === 'loaded');
        });
        if (!fontOk) errors.push(`${screen.id}-${target.name}: Allo font did not load!`);

        const layoutErrors = await verifyLayout(page, target.height);
        for (const e of layoutErrors) errors.push(`${screen.id}-${target.name}: ${e}`);

        const outFile = path.join(V2_DIR, `${screen.id}-${target.name}.png`);
        await page.screenshot({ path: outFile, type: 'png' });
      }
      console.log(`Rendered 3 PNGs for v2/${screen.id}`);
    }
    await page.close();

    await renderBeforeAfterBoard(browser);

    if (errors.length > 0) {
      console.error('Phase 1 v2 mockup verification FAILED:');
      for (const e of errors) console.error('  -', e);
      process.exit(1);
    }
    console.log('Phase 1 complete: 12 PNGs + v2 icons + before-after.png verified with 0 defects (Allo loaded).');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
