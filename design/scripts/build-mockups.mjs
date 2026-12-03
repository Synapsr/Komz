#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const MOCKUPS_DIR = path.join(DESIGN_DIR, 'mockups');
const PHOSPHOR_DIR = path.join(DESIGN_DIR, 'icons/phosphor');
const FR = JSON.parse(fs.readFileSync(path.join(DESIGN_DIR, 'strings/fr.json'), 'utf8'));

// Catalog byte sizes (source of truth from shared spec)
const LIGHT_BYTES = 106_902_947;
const PRO_BYTES = 670_576_784;

/**
 * Decimal SI byte formatter matching the 3 Komz apps:
 * - No decimal at >= 100 MB (e.g. 670,576,784 -> "671 Mo", 106,902,947 -> "107 Mo")
 * - 1 decimal with French comma below 100 MB
 */
export function formatSizeFr(bytes) {
  const mb = bytes / 1_000_000;
  if (mb >= 100) return `${Math.round(mb)} Mo`;
  return `${mb.toFixed(1).replace('.', ',')} Mo`;
}

const LIGHT_SIZE = formatSizeFr(LIGHT_BYTES); // "107 Mo"
const PRO_SIZE = formatSizeFr(PRO_BYTES); // "671 Mo"

function t(key, vars = {}) {
  const raw = FR[key];
  if (raw === undefined) throw new Error(`Missing fr.json key: ${key}`);
  const str = typeof raw === 'string' ? raw : vars.count === 1 ? raw.one : raw.other;
  return str.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => {
    if (vars[k] === undefined) throw new Error(`Missing var {${k}} for key ${key}`);
    return String(vars[k]);
  });
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadIcon(name, cls = 'svg-ico-sm') {
  const raw = fs.readFileSync(path.join(PHOSPHOR_DIR, `${name}.svg`), 'utf8');
  return raw
    .replace('<svg ', `<svg class="${cls}" aria-hidden="true" `)
    .replace(/fill="#000000"/g, 'fill="currentColor"');
}

const ICONS = {
  mic: loadIcon('microphone', 'svg-ico'),
  micFill: loadIcon('microphone-fill', 'svg-ico'),
  micHero: loadIcon('microphone-fill', 'svg-ico-lg'),
  micOff: loadIcon('microphone-slash', 'svg-ico-lg'),
  history: loadIcon('clock-counter-clockwise', 'svg-ico'),
  historyFill: loadIcon('clock-counter-clockwise-fill', 'svg-ico'),
  historyLg: loadIcon('clock-counter-clockwise', 'svg-ico-lg'),
  settings: loadIcon('gear-six', 'svg-ico'),
  settingsFill: loadIcon('gear-six-fill', 'svg-ico'),
  fileUp: loadIcon('file-arrow-up', 'svg-ico-sm'),
  copy: loadIcon('copy', 'svg-ico-sm'),
  share: loadIcon('export', 'svg-ico-sm'),
  plus: loadIcon('plus', 'svg-ico-sm'),
  thumbUp: loadIcon('thumbs-up', 'svg-ico-sm'),
  thumbDown: loadIcon('thumbs-down', 'svg-ico-sm'),
  download: loadIcon('download-simple', 'svg-ico-sm'),
  downloadLg: loadIcon('download-simple', 'svg-ico-lg'),
  folder: loadIcon('folder-open', 'svg-ico-sm'),
  trash: loadIcon('trash', 'svg-ico-sm'),
  check: loadIcon('check', 'svg-ico-sm'),
  checkLg: loadIcon('check', 'svg-ico-lg'),
  x: loadIcon('x', 'svg-ico-sm'),
  back: loadIcon('arrow-left', 'svg-ico-sm'),
  caretRight: loadIcon('caret-right', 'svg-ico-sm'),
  cloudSlash: loadIcon('cloud-slash', 'svg-ico-lg'),
  hardDrive: loadIcon('hard-drive', 'svg-ico-lg'),
  warning: loadIcon('warning-circle', 'svg-ico-lg'),
  fileX: loadIcon('file-x', 'svg-ico-lg'),
  shield: loadIcon('shield-check', 'svg-ico-sm'),
  pause: loadIcon('pause', 'svg-ico-sm'),
  pauseLg: loadIcon('pause', 'svg-ico-lg'),
  play: loadIcon('play', 'svg-ico-sm'),
};

const HERO_SVG = `<svg class="hero-bg" viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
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

const SAMPLE_TRANSCRIPT =
  'Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin, et l’enregistrement fonctionne très bien sans connexion Internet.';

function renderPage({
  title,
  withNav = true,
  activeTab = 'record',
  showPhoneHeader = true,
  centered = false,
  rawBody = false,
  body,
  bottomSlot = '',
  overlay = '',
}) {
  const brandHtml = `<div class="brand-lockup">
    <img class="brand-icon" src="../icon/komz-icon.svg" alt="" width="26" height="26">
    <span class="brand-name">${esc(t('main.app_name'))}</span>
  </div>`;

  const recIcon = activeTab === 'record' ? ICONS.micFill : ICONS.mic;
  const histIcon = activeTab === 'history' ? ICONS.historyFill : ICONS.history;
  const setIcon = activeTab === 'settings' ? ICONS.settingsFill : ICONS.settings;

  const sidebar = withNav
    ? `<aside class="desktop-sidebar" aria-label="Navigation principale">
        ${brandHtml}
        <nav class="sidebar-nav">
          <a class="sidebar-item${activeTab === 'record' ? ' active' : ''}" href="main-idle.html">${recIcon}<span>${esc(t('main.nav.record'))}</span></a>
          <a class="sidebar-item${activeTab === 'history' ? ' active' : ''}" href="history-list.html">${histIcon}<span>${esc(t('main.nav.history'))}</span></a>
          <a class="sidebar-item${activeTab === 'settings' ? ' active' : ''}" href="settings-packs.html">${setIcon}<span>${esc(t('main.nav.settings'))}</span></a>
        </nav>
      </aside>`
    : '';

  const mobileTop =
    withNav && showPhoneHeader
      ? `<header class="mobile-topbar">${brandHtml}</header>`
      : '';

  const mobileTabs = withNav
    ? `<nav class="mobile-tabbar" aria-label="Navigation principale">
        <a class="tab-item${activeTab === 'record' ? ' active' : ''}" href="main-idle.html">${recIcon}<span>${esc(t('main.nav.record'))}</span></a>
        <a class="tab-item${activeTab === 'history' ? ' active' : ''}" href="history-list.html">${histIcon}<span>${esc(t('main.nav.history'))}</span></a>
        <a class="tab-item${activeTab === 'settings' ? ' active' : ''}" href="settings-packs.html">${setIcon}<span>${esc(t('main.nav.settings'))}</span></a>
      </nav>`
    : '';

  const innerMain = rawBody ? body : `<div class="content-column">${body}</div>`;

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Komz — ${esc(title)}</title>
  <link rel="stylesheet" href="../generated/web/tokens.css">
  <link rel="stylesheet" href="styles.css">
  <script>
    (function () {
      const p = new URLSearchParams(window.location.search).get('theme');
      if (p === 'light' || p === 'dark') document.documentElement.dataset.theme = p;
    })();
  </script>
</head>
<body>
  <div class="app-shell${withNav ? ' with-nav' : ''}">
    ${sidebar}
    <div class="shell-body">
      ${mobileTop}
      <main class="main-area${centered ? ' centered' : ''}">
        ${innerMain}
      </main>
      ${bottomSlot}
      ${mobileTabs}
    </div>
    ${overlay}
  </div>
</body>
</html>
`;
}

function sheet(inner) {
  return `<div class="sheet-backdrop" role="dialog" aria-modal="true">
    <div class="sheet-panel">
      <div class="sheet-handle" aria-hidden="true"></div>
      ${inner}
    </div>
  </div>`;
}

function buildWaveform() {
  const heights = [10, 14, 22, 32, 26, 40, 34, 44, 28, 38, 42, 30, 36, 24, 18, 26, 16, 12, 10];
  return heights
    .map((h, i) => `<span class="wave-bar ${i >= 2 && i <= 15 ? 'live' : ''}" style="height:${h}px"></span>`)
    .join('');
}

const ONBOARDING_DEFAULT_BODY = `
  <div class="onboarding-layout">
    <div class="hero-card">
      ${HERO_SVG}
      <div class="hero-mark" aria-hidden="true">
        <span class="hero-bar" style="height:28px;"></span>
        <span class="hero-bar" style="height:58px;"></span>
        <span class="hero-bar" style="height:82px;"></span>
        <span class="hero-bar" style="height:58px;"></span>
        <span class="hero-bar" style="height:28px;"></span>
      </div>
    </div>

    <div class="stack-md">
      <div class="stack-sm">
        <h1 class="t-display">${esc(t('onboarding.welcome.title'))}</h1>
        <p class="t-body text-secondary">${esc(t('onboarding.welcome.subtitle'))}</p>
      </div>
      <div>
        <span class="pill pill-neutral">${esc(t('onboarding.welcome.temp_model_note'))}</span>
      </div>
      <!-- Desktop CTA: Pro preselected (671 Mo), NO Wi-Fi hint on desktop -->
      <div class="desktop-only" style="flex-direction:column;align-items:flex-start;gap:10px;margin-top:8px;">
        <button class="btn btn-primary" style="min-width:280px;" type="button">
          ${ICONS.download} ${esc(t('onboarding.choose_pack.download_cta', { packName: t('packs.pro.name'), size: PRO_SIZE }))}
        </button>
        <a class="btn btn-quiet" style="padding:0;" href="onboarding-other-model.html">${esc(t('onboarding.choose_pack.other_model'))}</a>
      </div>
    </div>
  </div>
`;

const ONBOARDING_PHONE_FOOTER = `
  <footer class="sticky-footer phone-only">
    <div class="sticky-footer-inner">
      <button class="btn btn-primary btn-full" type="button">
        ${ICONS.download} ${esc(t('onboarding.choose_pack.download_cta', { packName: t('packs.light.name'), size: LIGHT_SIZE }))}
      </button>
      <a class="btn btn-quiet" href="onboarding-other-model.html">${esc(t('onboarding.choose_pack.other_model'))}</a>
      <p class="t-caption text-secondary">${esc(t('onboarding.choose_pack.wifi_hint'))}</p>
    </div>
  </footer>
`;

const RESULT_BODY = `
  <div class="content-column" style="flex:1;justify-content:space-between;">
    <div>
      <div class="result-topbar">
        <span class="t-caption text-secondary">Aujourd’hui · 00:18</span>
        <button class="btn btn-quiet-ink" style="padding:0 10px;min-height:44px;" type="button">
          ${ICONS.plus} ${esc(t('result.new_short'))}
        </button>
      </div>
      <p class="t-transcript">${esc(SAMPLE_TRANSCRIPT)}</p>
    </div>

    <div style="padding-top:28px;">
      <div class="result-actions">
        <button class="btn btn-primary" type="button">${ICONS.copy} ${esc(t('result.copy'))}</button>
        <button class="icon-btn" type="button" aria-label="${esc(t('a11y.share_transcript'))}" title="${esc(t('result.share'))}">
          ${ICONS.share}
        </button>
      </div>

      <div class="feedback-inline" role="region" aria-label="${esc(t('feedback.prompt'))}">
        <span class="t-callout text-secondary">${esc(t('feedback.prompt'))}</span>
        <div class="feedback-btns">
          <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.feedback_good'))}" title="${esc(t('feedback.thumb_up'))}">
            ${ICONS.thumbUp}
          </button>
          <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.feedback_bad'))}" title="${esc(t('feedback.thumb_down'))}">
            ${ICONS.thumbDown}
          </button>
        </div>
      </div>
    </div>
  </div>
`;

const HISTORY_LIST_BODY = `
  <div class="flex-between">
    <div>
      <h1 class="t-title">${esc(t('history.title'))}</h1>
      <p class="t-caption text-secondary">${esc(t('history.count', { count: 3 }))}</p>
    </div>
    <button class="btn btn-quiet text-danger" style="padding:0 8px;" type="button">${esc(t('history.delete_all'))}</button>
  </div>
  <div class="plain-list">
    <article class="history-item">
      <div class="stack-xs" style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="t-caption text-secondary">Aujourd’hui · 10:42 · 00:18</span>
          <span class="pill pill-warning">${esc(t('history.pending_feedback'))}</span>
        </div>
        <p class="t-body history-excerpt">${esc(SAMPLE_TRANSCRIPT)}</p>
      </div>
      <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.copy_transcript'))}">${ICONS.copy}</button>
    </article>

    <article class="history-item">
      <div class="stack-xs" style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="t-caption text-secondary">Hier · 16:15 · 02:34 · ${esc(t('history.source.import'))}</span>
        </div>
        <p class="t-body history-excerpt">Réunion de l’association culturelle : penser à confirmer la salle de Quimper avant vendredi et envoyer le programme aux bénévoles.</p>
      </div>
      <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.copy_transcript'))}">${ICONS.copy}</button>
    </article>

    <article class="history-item">
      <div class="stack-xs" style="min-width:0;flex:1;">
        <span class="t-caption text-secondary">28 nov. · 09:05 · 00:41</span>
        <p class="t-body history-excerpt">Liste pour le marché de samedi : pain au sarrasin, pommes de terre nouvelles, cidre fermier et deux bouquets de persil.</p>
      </div>
      <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.copy_transcript'))}">${ICONS.copy}</button>
    </article>
  </div>
`;

export const SCREENS = [
  // =========================================================================
  // 1. Onboarding (5 screens)
  // =========================================================================
  {
    id: 'onboarding-choose-pack',
    category: 'Onboarding',
    title: 'Onboarding — Pack recommandé',
    render: () =>
      renderPage({
        title: t('onboarding.welcome.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: ONBOARDING_DEFAULT_BODY,
        bottomSlot: ONBOARDING_PHONE_FOOTER,
      }),
  },
  {
    id: 'onboarding-other-model',
    category: 'Onboarding',
    title: 'Onboarding — Choisir un autre modèle',
    render: () =>
      renderPage({
        title: t('onboarding.choose_pack.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: ONBOARDING_DEFAULT_BODY,
        bottomSlot: ONBOARDING_PHONE_FOOTER,
        overlay: sheet(`
          <div class="flex-between">
            <h2 class="t-title">${esc(t('onboarding.choose_pack.title'))}</h2>
            <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.close_sheet'))}">${ICONS.x}</button>
          </div>
          <p class="t-callout text-secondary">${esc(t('onboarding.choose_pack.subtitle'))}</p>
          <div class="stack-sm">
            <div class="surface-block surface-selected">
              <div class="flex-between" style="align-items:flex-start;">
                <div class="stack-xs">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.light.name'))} · ${LIGHT_SIZE}</span>
                    <span class="pill pill-ink">${esc(t('packs.light.badge'))}</span>
                  </div>
                  <p class="t-caption text-secondary">${esc(t('packs.light.description'))}</p>
                </div>
                <span class="radio-dot selected" aria-hidden="true"></span>
              </div>
            </div>
            <div class="surface-block">
              <div class="flex-between" style="align-items:flex-start;">
                <div class="stack-xs">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.pro.name'))} · ${PRO_SIZE}</span>
                    <span class="pill pill-neutral" style="background:var(--komz-color-background);">${esc(t('packs.pro.badge'))}</span>
                  </div>
                  <p class="t-caption text-secondary">${esc(t('packs.pro.description'))}</p>
                </div>
                <span class="radio-dot" aria-hidden="true"></span>
              </div>
            </div>
          </div>
          <button class="btn btn-primary btn-full" type="button">
            ${ICONS.download} ${esc(t('onboarding.choose_pack.download_cta', { packName: t('packs.light.name'), size: LIGHT_SIZE }))}
          </button>
        `),
      }),
  },
  {
    id: 'onboarding-downloading',
    category: 'Onboarding',
    title: 'Onboarding — Téléchargement',
    render: () =>
      renderPage({
        title: t('onboarding.downloading.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle sea">${ICONS.downloadLg}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('onboarding.downloading.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('onboarding.downloading.subtitle', { packName: t('packs.light.name') }))}</p>
            </div>
            <div class="stack-sm">
              <div class="progress-track" role="progressbar" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100">
                <div class="progress-fill" style="width:60%;"></div>
              </div>
              <p class="t-callout text-secondary">${esc(t('onboarding.downloading.progress', { downloaded: '64 Mo', total: LIGHT_SIZE, percent: 60 }))}</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('onboarding.downloading.cancel'))}</button>
              <button class="btn btn-primary" type="button">${ICONS.pause} ${esc(t('onboarding.downloading.pause'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'onboarding-paused',
    category: 'Onboarding',
    title: 'Onboarding — Téléchargement en pause',
    render: () =>
      renderPage({
        title: t('onboarding.downloading.paused'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle neutral">${ICONS.pauseLg}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('onboarding.downloading.paused'))}</h1>
              <p class="t-body text-secondary">${esc(t('onboarding.downloading.progress', { downloaded: '64 Mo', total: LIGHT_SIZE, percent: 60 }))}</p>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-fill paused" style="width:60%;"></div>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('onboarding.downloading.cancel'))}</button>
              <button class="btn btn-primary" type="button">${ICONS.play} ${esc(t('onboarding.downloading.resume'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'onboarding-done',
    category: 'Onboarding',
    title: 'Onboarding — Terminé',
    render: () =>
      renderPage({
        title: t('onboarding.done.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle sea">${ICONS.checkLg}</div>
            <div class="stack-xs">
              <h1 class="t-display">${esc(t('onboarding.done.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('onboarding.done.subtitle', { packName: t('packs.light.name') }))}</p>
            </div>
            <button class="btn btn-primary btn-full" type="button">${esc(t('onboarding.done.start_cta'))}</button>
          </div>
        `,
      }),
  },

  // =========================================================================
  // 2. Principal (4 screens)
  // =========================================================================
  {
    id: 'main-idle',
    category: 'Principal',
    title: 'Écran principal — Prêt',
    render: () =>
      renderPage({
        title: t('main.record_button'),
        activeTab: 'record',
        centered: true,
        body: `
          <div class="idle-stage">
            <div class="record-ring-idle">
              <button class="record-btn-idle" type="button" aria-label="${esc(t('a11y.record_button_start'))}">
                ${ICONS.micHero}
              </button>
            </div>
            <div class="stack-xs" style="align-items:center;">
              <p class="t-callout text-secondary">${esc(t('main.idle.hint'))}</p>
              <div class="desktop-only" style="align-items:center;gap:6px;">
                <span class="kbd">Espace</span>
                <span class="t-caption text-secondary">ou déposez un fichier audio</span>
              </div>
            </div>
            <button class="btn btn-secondary" style="margin-top:6px;" type="button">
              ${ICONS.fileUp} ${esc(t('main.import_button'))}
            </button>
          </div>
        `,
      }),
  },
  {
    id: 'recording-active',
    category: 'Principal',
    title: 'Enregistrement en cours',
    render: () =>
      renderPage({
        title: t('recording.status.listening'),
        activeTab: 'record',
        showPhoneHeader: false,
        body: `
          <div class="rec-header">
            <span class="live-dot" aria-hidden="true"></span>
            <span class="timer-display" aria-label="${esc(t('a11y.recording_timer', { duration: '00:24' }))}">00:24</span>
          </div>
          <p class="t-transcript">Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin<span class="live-cursor" aria-hidden="true"></span></p>
        `,
        bottomSlot: `
          <div class="rec-controls">
            <div class="waveform" role="meter" aria-label="${esc(t('a11y.level_meter'))}">
              ${buildWaveform()}
            </div>
            <div class="sea-halo">
              <button class="stop-btn" type="button" aria-label="${esc(t('a11y.record_button_stop'))}">
                <span class="stop-square" aria-hidden="true"></span>
              </button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'importing-progress',
    category: 'Principal',
    title: 'Importation d’un fichier audio',
    render: () =>
      renderPage({
        title: t('import.title'),
        activeTab: 'record',
        centered: true,
        body: `
          <div class="stack-lg">
            <div class="stack-xs">
              <span class="t-caption text-secondary">${esc(t('import.file_label', { fileName: 'entretien-brest-2026.m4a' }))}</span>
              <h1 class="t-title">${esc(t('import.progress', { percent: 68 }))}</h1>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="68" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-fill" style="width:68%;"></div>
            </div>
            <p class="t-body text-secondary">« Nous nous sommes retrouvés près de la rade vers neuf heures pour préparer la réunion d’aujourd’hui… »</p>
            <div>
              <button class="btn btn-secondary" type="button">${esc(t('import.cancel'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'result',
    category: 'Principal',
    title: 'Résultat de transcription',
    render: () =>
      renderPage({
        title: t('result.title'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
      }),
  },

  // =========================================================================
  // 3. Feedback Sheet States (6 screens)
  // =========================================================================
  {
    id: 'feedback-unchecked',
    category: 'Retours',
    title: 'Retour — Consentement non coché',
    render: () =>
      renderPage({
        title: t('feedback.sheet.title_bad'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="flex-between">
            <h2 class="t-title">${esc(t('feedback.sheet.title_bad'))}</h2>
            <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.close_sheet'))}">${ICONS.x}</button>
          </div>
          <div>
            <label class="field-label" for="correct-text">${esc(t('feedback.correct_text.label'))}</label>
            <textarea id="correct-text" class="text-area">${esc(SAMPLE_TRANSCRIPT)}</textarea>
          </div>
          <div class="checkbox-row">
            <span class="checkbox-box" role="checkbox" aria-checked="false"></span>
            <div class="stack-xs">
              <span class="t-callout">${esc(t('feedback.consent.label'))}</span>
              <a class="t-caption link-subtle" href="settings-privacy.html">${esc(t('feedback.consent.privacy_link'))}</a>
            </div>
          </div>
          <p class="t-caption text-secondary">${esc(t('feedback.consent.local_note'))}</p>
          <div class="btn-row">
            <button class="btn btn-secondary" type="button">${esc(t('feedback.cancel'))}</button>
            <button class="btn btn-primary" type="button">${esc(t('feedback.save_local'))}</button>
          </div>
        `),
      }),
  },
  {
    id: 'feedback-checked',
    category: 'Retours',
    title: 'Retour — Consentement coché',
    render: () =>
      renderPage({
        title: t('feedback.sheet.title_bad'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="flex-between">
            <h2 class="t-title">${esc(t('feedback.sheet.title_bad'))}</h2>
            <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.close_sheet'))}">${ICONS.x}</button>
          </div>
          <div>
            <label class="field-label" for="correct-text">${esc(t('feedback.correct_text.label'))}</label>
            <textarea id="correct-text" class="text-area">${esc(SAMPLE_TRANSCRIPT)}</textarea>
          </div>
          <div class="checkbox-row" style="box-shadow:inset 0 0 0 1.5px var(--komz-color-accent);">
            <span class="checkbox-box checked" role="checkbox" aria-checked="true">${ICONS.check}</span>
            <div class="stack-xs">
              <span class="t-callout">${esc(t('feedback.consent.label'))}</span>
              <a class="t-caption link-subtle" href="settings-privacy.html">${esc(t('feedback.consent.privacy_link'))}</a>
            </div>
          </div>
          <div class="btn-row">
            <button class="btn btn-secondary" type="button">${esc(t('feedback.cancel'))}</button>
            <button class="btn btn-primary" type="button">${esc(t('feedback.send'))}</button>
          </div>
        `),
      }),
  },
  {
    id: 'feedback-sending',
    category: 'Retours',
    title: 'Retour — Envoi en cours',
    render: () =>
      renderPage({
        title: t('feedback.status.sending'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="stack-md text-center" style="padding:20px 8px;">
            <div class="spinner" aria-hidden="true"></div>
            <h2 class="t-title">${esc(t('feedback.status.sending'))}</h2>
          </div>
        `),
      }),
  },
  {
    id: 'feedback-queued-offline',
    category: 'Retours',
    title: 'Retour — En file hors ligne',
    render: () =>
      renderPage({
        title: t('feedback.status.queued_title'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="stack-md text-center" style="padding:12px 4px;">
            <div class="icon-circle warning">${ICONS.cloudSlash}</div>
            <h2 class="t-title">${esc(t('feedback.status.queued_title'))}</h2>
            <p class="t-body text-secondary">${esc(t('feedback.status.queued_body'))}</p>
            <div style="display:flex;justify-content:center;">
              <span class="pill pill-warning">${esc(t('feedback.queue.pending', { count: 1 }))}</span>
            </div>
            <button class="btn btn-primary btn-full" type="button">${esc(t('feedback.done'))}</button>
          </div>
        `),
      }),
  },
  {
    id: 'feedback-sent',
    category: 'Retours',
    title: 'Retour — Envoyé',
    render: () =>
      renderPage({
        title: t('feedback.status.sent_title'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="stack-md text-center" style="padding:12px 4px;">
            <div class="icon-circle success">${ICONS.checkLg}</div>
            <h2 class="t-title">${esc(t('feedback.status.sent_title'))}</h2>
            <p class="t-body text-secondary">${esc(t('feedback.status.sent_body'))}</p>
            <button class="btn btn-primary btn-full" type="button">${esc(t('feedback.done'))}</button>
          </div>
        `),
      }),
  },
  {
    id: 'feedback-unconfigured',
    category: 'Retours',
    title: 'Retour — Serveur non configuré',
    render: () =>
      renderPage({
        title: t('feedback.status.unconfigured_title'),
        activeTab: 'record',
        showPhoneHeader: false,
        rawBody: true,
        body: RESULT_BODY,
        overlay: sheet(`
          <div class="stack-md text-center" style="padding:12px 4px;">
            <div class="icon-circle warning">${ICONS.warning}</div>
            <h2 class="t-title">${esc(t('feedback.status.unconfigured_title'))}</h2>
            <p class="t-body text-secondary">${esc(t('feedback.status.unconfigured_body'))}</p>
            <button class="btn btn-primary btn-full" type="button">${esc(t('feedback.done'))}</button>
          </div>
        `),
      }),
  },

  // =========================================================================
  // 4. History (4 screens)
  // =========================================================================
  {
    id: 'history-list',
    category: 'Historique',
    title: 'Historique — Liste',
    render: () =>
      renderPage({
        title: t('history.title'),
        activeTab: 'history',
        body: HISTORY_LIST_BODY,
      }),
  },
  {
    id: 'history-empty',
    category: 'Historique',
    title: 'Historique — Vide',
    render: () =>
      renderPage({
        title: t('history.title'),
        activeTab: 'history',
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle neutral">${ICONS.historyLg}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('history.empty.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('history.empty.body'))}</p>
            </div>
            <div>
              <button class="btn btn-primary" style="min-width:180px;" type="button">${esc(t('history.empty.cta'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'history-detail',
    category: 'Historique',
    title: 'Historique — Détail',
    render: () =>
      renderPage({
        title: t('result.title'),
        activeTab: 'history',
        showPhoneHeader: false,
        rawBody: true,
        body: `
          <div class="content-column" style="flex:1;justify-content:space-between;">
            <div>
              <div class="result-topbar">
                <button class="btn btn-quiet-ink" style="padding:0;" type="button">${ICONS.back} ${esc(t('history.title'))}</button>
                <span class="t-caption text-secondary">Aujourd’hui · 10:42 · 00:18</span>
              </div>
              <p class="t-transcript">${esc(SAMPLE_TRANSCRIPT)}</p>
            </div>

            <div style="padding-top:28px;">
              <div class="result-actions">
                <button class="btn btn-primary" type="button">${ICONS.copy} ${esc(t('result.copy'))}</button>
                <button class="icon-btn" type="button" aria-label="${esc(t('a11y.share_transcript'))}">${ICONS.share}</button>
                <button class="icon-btn text-danger" type="button" aria-label="${esc(t('a11y.delete_item'))}">${ICONS.trash}</button>
              </div>
              <div class="feedback-inline">
                <span class="t-callout text-secondary">${esc(t('feedback.prompt'))}</span>
                <div class="feedback-btns">
                  <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.feedback_good'))}">${ICONS.thumbUp}</button>
                  <button class="icon-btn-sm" type="button" aria-label="${esc(t('a11y.feedback_bad'))}">${ICONS.thumbDown}</button>
                </div>
              </div>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'history-delete-confirm',
    category: 'Historique',
    title: 'Historique — Confirmation de suppression',
    render: () =>
      renderPage({
        title: t('history.delete_one.confirm_title'),
        activeTab: 'history',
        body: HISTORY_LIST_BODY,
        overlay: sheet(`
          <div class="stack-xs">
            <h2 class="t-title">${esc(t('history.delete_one.confirm_title'))}</h2>
            <p class="t-body text-secondary">${esc(t('history.delete_one.confirm_body'))}</p>
          </div>
          <div class="btn-row">
            <button class="btn btn-secondary" type="button">${esc(t('history.delete_all.cancel'))}</button>
            <button class="btn btn-danger" type="button">${esc(t('history.action.delete'))}</button>
          </div>
        `),
      }),
  },

  // =========================================================================
  // 5. Settings (5 screens)
  // =========================================================================
  {
    id: 'settings-packs',
    category: 'Réglages',
    title: 'Réglages — Principal',
    render: () =>
      renderPage({
        title: t('settings.title'),
        activeTab: 'settings',
        body: `
          <h1 class="t-title">${esc(t('settings.title'))}</h1>

          <section class="stack-xs">
            <span class="t-caption text-secondary" style="padding-left:4px;">${esc(t('settings.section.models'))}</span>
            <div class="settings-group">
              <a class="settings-row" href="settings-packs-manager.html" style="text-decoration:none;color:inherit;">
                <div class="stack-xs" style="gap:2px;">
                  <span class="t-callout">${esc(t('packs.light.full_name'))}</span>
                  <span class="t-caption text-secondary">${LIGHT_SIZE} · ${esc(t('main.offline_badge'))}</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="pill pill-success">${esc(t('packs.status.active'))}</span>
                  ${ICONS.caretRight}
                </div>
              </a>
            </div>
          </section>

          <section class="stack-xs">
            <span class="t-caption text-secondary" style="padding-left:4px;">${esc(t('settings.section.preferences'))}</span>
            <div class="surface-block stack-md">
              <div class="stack-xs">
                <span class="t-callout">${esc(t('settings.appearance.label'))}</span>
                <div class="segmented">
                  <span class="segmented-item active">${esc(t('settings.appearance.system'))}</span>
                  <span class="segmented-item">${esc(t('settings.appearance.light'))}</span>
                  <span class="segmented-item">${esc(t('settings.appearance.dark'))}</span>
                </div>
              </div>
              <div class="stack-xs">
                <span class="t-callout">${esc(t('settings.language.label'))}</span>
                <div class="segmented segmented-2">
                  <span class="segmented-item active">${esc(t('settings.language.fr'))}</span>
                  <span class="segmented-item">${esc(t('settings.language.en'))}</span>
                </div>
              </div>
            </div>
          </section>

          <section class="stack-xs">
            <span class="t-caption text-secondary" style="padding-left:4px;">${esc(t('settings.section.feedback'))}</span>
            <div class="surface-block stack-xs">
              <label class="field-label" for="feedback-url" style="margin-bottom:2px;">${esc(t('settings.feedback_url.label'))}</label>
              <input id="feedback-url" class="text-input" style="background:var(--komz-color-background);" type="url" value="" placeholder="${esc(t('settings.feedback_url.placeholder'))}">
              <p class="t-caption text-secondary">${esc(t('settings.feedback_url.helper'))}</p>
            </div>
          </section>

          <section class="settings-group">
            <a class="settings-row" href="settings-privacy.html" style="text-decoration:none;color:inherit;">
              <span class="t-callout">${esc(t('settings.privacy.link'))}</span>
              ${ICONS.caretRight}
            </a>
            <a class="settings-row" href="settings-about.html" style="text-decoration:none;color:inherit;">
              <span class="t-callout">${esc(t('settings.about.title'))} · ${esc(t('settings.licenses.link'))}</span>
              ${ICONS.caretRight}
            </a>
          </section>
        `,
      }),
  },
  {
    id: 'settings-packs-manager',
    category: 'Réglages',
    title: 'Réglages — Modèles vocaux',
    render: () =>
      renderPage({
        title: t('packs.title'),
        activeTab: 'settings',
        body: `
          <div class="stack-xs">
            <h1 class="t-title">${esc(t('packs.title'))}</h1>
            <p class="t-caption text-secondary">${esc(t('packs.temp_banner'))}</p>
          </div>

          <div class="stack-sm">
            <div class="surface-block surface-selected stack-xs">
              <div class="flex-between">
                <span class="t-headline">${esc(t('packs.light.name'))} · ${LIGHT_SIZE}</span>
                <span class="pill pill-success">${ICONS.check} ${esc(t('packs.status.active'))}</span>
              </div>
              <p class="t-callout text-secondary">${esc(t('packs.light.description'))}</p>
            </div>

            <div class="surface-block stack-sm">
              <div class="flex-between">
                <span class="t-headline">${esc(t('packs.pro.name'))} · ${PRO_SIZE}</span>
                <span class="pill pill-neutral" style="background:var(--komz-color-background);">${esc(t('packs.status.available'))}</span>
              </div>
              <p class="t-callout text-secondary">${esc(t('packs.pro.description'))}</p>
              <div>
                <button class="btn btn-primary btn-sm" type="button">${ICONS.download} ${esc(t('packs.action.download', { size: PRO_SIZE }))}</button>
              </div>
            </div>

            <div class="surface-block stack-sm">
              <div class="flex-between">
                <span class="t-headline">br-dev-preview · 118 Mo</span>
                <span class="pill pill-neutral" style="background:var(--komz-color-background);">${esc(t('packs.status.installed'))}</span>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" type="button">${esc(t('packs.action.set_active'))}</button>
                <button class="btn btn-danger-subtle btn-sm" type="button">${ICONS.trash} ${esc(t('packs.action.delete'))}</button>
              </div>
            </div>

            <div class="surface-block stack-sm">
              <div class="stack-xs">
                <span class="t-headline">${esc(t('packs.import_folder.title'))}</span>
                <p class="t-callout text-secondary">${esc(t('packs.import_folder.description'))}</p>
              </div>
              <div>
                <button class="btn btn-secondary btn-sm" style="background:var(--komz-color-background);" type="button">${ICONS.folder} ${esc(t('packs.import_folder.cta'))}</button>
              </div>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'settings-packs-downloading',
    category: 'Réglages',
    title: 'Réglages — Modèles (téléchargement)',
    render: () =>
      renderPage({
        title: t('packs.title'),
        activeTab: 'settings',
        body: `
          <div class="stack-xs">
            <h1 class="t-title">${esc(t('packs.title'))}</h1>
            <p class="t-caption text-secondary">${esc(t('packs.temp_banner'))}</p>
          </div>

          <div class="stack-sm">
            <div class="surface-block surface-selected stack-xs">
              <div class="flex-between">
                <span class="t-headline">${esc(t('packs.light.name'))} · ${LIGHT_SIZE}</span>
                <span class="pill pill-success">${ICONS.check} ${esc(t('packs.status.active'))}</span>
              </div>
              <p class="t-callout text-secondary">${esc(t('packs.light.description'))}</p>
            </div>

            <div class="surface-block stack-sm">
              <div class="flex-between">
                <span class="t-headline">${esc(t('packs.pro.name'))} · ${PRO_SIZE}</span>
                <span class="pill pill-sea">${esc(t('packs.status.downloading', { percent: 42 }))}</span>
              </div>
              <p class="t-caption text-secondary">${esc(t('onboarding.downloading.progress', { downloaded: '282 Mo', total: PRO_SIZE, percent: 42 }))}</p>
              <div class="progress-track" role="progressbar" aria-valuenow="42" aria-valuemin="0" aria-valuemax="100" style="background:var(--komz-color-background);">
                <div class="progress-fill" style="width:42%;"></div>
              </div>
              <div>
                <button class="btn btn-secondary btn-sm" style="background:var(--komz-color-background);" type="button">${esc(t('packs.action.cancel'))}</button>
              </div>
            </div>

            <div class="surface-block stack-sm">
              <div class="stack-xs">
                <span class="t-headline">${esc(t('packs.import_folder.title'))}</span>
                <p class="t-callout text-secondary">${esc(t('packs.import_folder.description'))}</p>
              </div>
              <div>
                <button class="btn btn-secondary btn-sm" style="background:var(--komz-color-background);" type="button">${ICONS.folder} ${esc(t('packs.import_folder.cta'))}</button>
              </div>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'settings-privacy',
    category: 'Réglages',
    title: 'Réglages — Confidentialité',
    render: () =>
      renderPage({
        title: t('privacy.title'),
        activeTab: 'settings',
        body: `
          <div class="stack-xs">
            <h1 class="t-title">${esc(t('privacy.title'))}</h1>
            <span class="pill pill-sea" style="align-self:flex-start;">${ICONS.shield} ${esc(t('privacy.point_offline.title'))}</span>
          </div>
          <div class="stack-sm">
            <div class="surface-block stack-xs">
              <h2 class="t-headline">${esc(t('privacy.point_offline.title'))}</h2>
              <p class="t-callout text-secondary">${esc(t('privacy.point_offline.body'))}</p>
            </div>
            <div class="surface-block stack-xs">
              <h2 class="t-headline">${esc(t('privacy.point_no_tracking.title'))}</h2>
              <p class="t-callout text-secondary">${esc(t('privacy.point_no_tracking.body'))}</p>
            </div>
            <div class="surface-block stack-xs">
              <h2 class="t-headline">${esc(t('privacy.point_network.title'))}</h2>
              <p class="t-callout text-secondary">${esc(t('privacy.point_network.body'))}</p>
            </div>
            <div class="surface-block stack-xs">
              <h2 class="t-headline">${esc(t('privacy.point_dataset.title'))}</h2>
              <p class="t-callout text-secondary">${esc(t('privacy.point_dataset.body'))}</p>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'settings-about',
    category: 'Réglages',
    title: 'Réglages — À propos & licences',
    render: () =>
      renderPage({
        title: t('settings.about.title'),
        activeTab: 'settings',
        body: `
          <div style="display:flex;align-items:center;gap:16px;">
            <img src="../icon/komz-icon.svg" alt="Komz" style="width:56px;height:56px;border-radius:14px;">
            <div class="stack-xs" style="gap:2px;">
              <h1 class="t-title">${esc(t('main.app_name'))}</h1>
              <p class="t-caption text-secondary">${esc(t('settings.about.version', { version: '0.1.0' }))} · Apache-2.0</p>
            </div>
          </div>
          <p class="t-body text-secondary">${esc(t('settings.about.body'))}</p>
          <section class="stack-xs">
            <span class="t-caption text-secondary" style="padding-left:4px;">${esc(t('settings.licenses.link'))}</span>
            <div class="settings-group">
              <div class="settings-row">
                <span class="t-callout">sherpa-onnx &amp; Silero VAD</span>
                <span class="t-caption text-secondary">Apache-2.0 / MIT</span>
              </div>
              <div class="settings-row">
                <span class="t-callout">Allo (Josh Puckett / Inter)</span>
                <span class="t-caption text-secondary">SIL OFL-1.1</span>
              </div>
              <div class="settings-row">
                <span class="t-callout">Phosphor Icons</span>
                <span class="t-caption text-secondary">MIT</span>
              </div>
            </div>
          </section>
        `,
      }),
  },

  // =========================================================================
  // 6. Errors (4 screens)
  // =========================================================================
  {
    id: 'error-mic-denied',
    category: 'Erreurs',
    title: 'Erreur — Accès micro refusé',
    render: () =>
      renderPage({
        title: t('errors.mic_denied.title'),
        activeTab: 'record',
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle danger">${ICONS.micOff}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('errors.mic_denied.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.mic_denied.body'))}</p>
            </div>
            <div class="stack-sm">
              <button class="btn btn-primary btn-full" type="button">${esc(t('errors.mic_denied.action'))}</button>
              <button class="btn btn-secondary btn-full" type="button">${ICONS.fileUp} ${esc(t('main.import_button'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'error-storage-full',
    category: 'Erreurs',
    title: 'Erreur — Espace insuffisant',
    render: () =>
      renderPage({
        title: t('errors.storage_full.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle danger">${ICONS.hardDrive}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('errors.storage_full.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.storage_full.body', { needed: PRO_SIZE, available: '240 Mo' }))}</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('errors.dismiss'))}</button>
              <button class="btn btn-primary" type="button">${esc(t('errors.storage_full.action'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'error-download-failed',
    category: 'Erreurs',
    title: 'Erreur — Téléchargement interrompu',
    render: () =>
      renderPage({
        title: t('errors.download_failed.title'),
        withNav: false,
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle danger">${ICONS.cloudSlash}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('errors.download_failed.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.download_failed.body'))}</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('onboarding.downloading.cancel'))}</button>
              <button class="btn btn-primary" type="button">${esc(t('errors.download_failed.action'))}</button>
            </div>
          </div>
        `,
      }),
  },
  {
    id: 'error-unsupported-file',
    category: 'Erreurs',
    title: 'Erreur — Fichier non pris en charge',
    render: () =>
      renderPage({
        title: t('errors.unsupported_file.title'),
        activeTab: 'record',
        centered: true,
        rawBody: true,
        body: `
          <div class="center-card">
            <div class="icon-circle danger">${ICONS.fileX}</div>
            <div class="stack-xs">
              <h1 class="t-title">${esc(t('errors.unsupported_file.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.unsupported_file.body'))}</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('errors.dismiss'))}</button>
              <button class="btn btn-primary" type="button">${ICONS.fileUp} ${esc(t('errors.unsupported_file.action'))}</button>
            </div>
          </div>
        `,
      }),
  },
];

function buildGalleryHtml() {
  const categories = [...new Set(SCREENS.map((s) => s.category))];
  const sections = categories
    .map((cat) => {
      const items = SCREENS.filter((s) => s.category === cat)
        .map(
          (s) => `
          <article class="gallery-card" data-category="${esc(cat)}">
            <div class="gallery-card-head">
              <div>
                <h3 class="t-headline">${esc(s.title)}</h3>
                <code class="t-caption text-secondary">${esc(s.id)}.html</code>
              </div>
              <div class="gallery-links">
                <a class="link-subtle t-caption" href="${esc(s.id)}.html?theme=light" target="_blank">HTML clair</a>
                <a class="link-subtle t-caption" href="${esc(s.id)}.html?theme=dark" target="_blank">HTML sombre</a>
              </div>
            </div>
            <div class="shot-grid">
              <figure class="shot phone" data-vp="phone" data-th="light">
                <a href="png/${esc(s.id)}-phone-light.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-phone-light.png" alt="${esc(s.title)} — Phone light">
                </a>
                <figcaption class="t-caption text-secondary">Phone 390px · Clair</figcaption>
              </figure>
              <figure class="shot phone" data-vp="phone" data-th="dark">
                <a href="png/${esc(s.id)}-phone-dark.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-phone-dark.png" alt="${esc(s.title)} — Phone dark">
                </a>
                <figcaption class="t-caption text-secondary">Phone 390px · Sombre</figcaption>
              </figure>
              <figure class="shot desktop" data-vp="desktop" data-th="light">
                <a href="png/${esc(s.id)}-desktop-light.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-desktop-light.png" alt="${esc(s.title)} — Desktop light">
                </a>
                <figcaption class="t-caption text-secondary">Desktop 960px · Clair</figcaption>
              </figure>
              <figure class="shot desktop" data-vp="desktop" data-th="dark">
                <a href="png/${esc(s.id)}-desktop-dark.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-desktop-dark.png" alt="${esc(s.title)} — Desktop dark">
                </a>
                <figcaption class="t-caption text-secondary">Desktop 960px · Sombre</figcaption>
              </figure>
            </div>
          </article>`
        )
        .join('\n');

      return `<section class="gallery-section">
        <h2 class="t-title">${esc(cat)}</h2>
        ${items}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Komz Design v2 — Galerie des maquettes</title>
  <link rel="stylesheet" href="../generated/web/tokens.css">
  <link rel="stylesheet" href="styles.css">
  <style>
    body { padding: 36px 24px 64px; height: auto; }
    .gallery-wrap { max-width: 1320px; margin: 0 auto; display: flex; flex-direction: column; gap: 36px; }
    .gallery-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 8px; }
    .filter-btn { min-height: 40px; padding: 0 16px; border-radius: var(--komz-radius-full); border: none; background: var(--komz-color-surface-variant); color: var(--komz-color-text-primary); font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; }
    .filter-btn.active { background: var(--komz-color-accent); color: var(--komz-color-text-on-accent); }
    .board-card { background: var(--komz-color-surface-variant); border-radius: var(--komz-radius-lg); padding: 20px; display: flex; flex-direction: column; gap: 12px; }
    .board-card img { width: 100%; height: auto; border-radius: var(--komz-radius-md); display: block; }
    .gallery-section { display: flex; flex-direction: column; gap: 20px; }
    .gallery-card { background: var(--komz-color-surface-variant); border-radius: var(--komz-radius-lg); padding: 22px; display: flex; flex-direction: column; gap: 16px; }
    .gallery-card-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px; }
    .gallery-links { display: flex; gap: 14px; }
    .shot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; align-items: start; }
    .shot { margin: 0; display: flex; flex-direction: column; gap: 8px; }
    .shot img { width: 100%; height: auto; display: block; border-radius: var(--komz-radius-md); box-shadow: var(--komz-shadow-md); }
    .shot.hidden { display: none; }
  </style>
</head>
<body>
  <div class="gallery-wrap">
    <header class="gallery-header">
      <div class="brand-lockup">
        <img class="brand-icon" src="../icon/komz-icon.svg" alt="Komz" style="width:44px;height:44px;border-radius:11px;">
        <div>
          <h1 class="t-display">Komz v2 — Maquettes de référence</h1>
          <p class="t-callout text-secondary">${SCREENS.length} écrans &amp; états · Phone 390px &amp; Desktop 960px · Clair &amp; Sombre · Allo + Phosphor</p>
        </div>
      </div>
      <div class="filter-bar" role="group" aria-label="Filtres">
        <button class="filter-btn active" data-filter="all">Tout (${SCREENS.length * 4})</button>
        <button class="filter-btn" data-filter="phone">Téléphone</button>
        <button class="filter-btn" data-filter="desktop">Ordinateur</button>
        <button class="filter-btn" data-filter="light">Clair</button>
        <button class="filter-btn" data-filter="dark">Sombre</button>
      </div>
    </header>
    <section class="board-card">
      <div class="flex-between">
        <h2 class="t-headline">Comparaison v1 → v2</h2>
        <a class="link-subtle t-caption" href="before-after.png" target="_blank">Ouvrir en pleine résolution</a>
      </div>
      <a href="before-after.png" target="_blank"><img src="before-after.png" alt="Comparaison Komz v1 vers v2"></a>
    </section>
    ${sections}
  </div>
  <script>
    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.dataset.filter;
        document.querySelectorAll('.shot').forEach((el) => {
          const show = mode === 'all' || el.dataset.vp === mode || el.dataset.th === mode;
          el.classList.toggle('hidden', !show);
        });
      });
    });
  </script>
</body>
</html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(MOCKUPS_DIR, { recursive: true });
  for (const screen of SCREENS) {
    fs.writeFileSync(path.join(MOCKUPS_DIR, `${screen.id}.html`), screen.render(), 'utf8');
  }
  fs.writeFileSync(path.join(MOCKUPS_DIR, 'index.html'), buildGalleryHtml(), 'utf8');
  console.log(`Built ${SCREENS.length} v2 HTML mockups and design/mockups/index.html`);
}
