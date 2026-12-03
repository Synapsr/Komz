#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_DIR = path.resolve(__dirname, '..');
const MOCKUPS_DIR = path.join(DESIGN_DIR, 'mockups');
const FR = JSON.parse(fs.readFileSync(path.join(DESIGN_DIR, 'strings/fr.json'), 'utf8'));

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

// Clean inline SVG icons (matching SF Symbols / Material Symbols mapping in README)
const ICONS = {
  mic: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`,
  micLg: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>`,
  micOff: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
  history: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>`,
  settings: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  upload: `<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></svg>`,
  copy: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  share: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  check: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  checkLg: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  thumbUp: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>`,
  thumbDown: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>`,
  wifi: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`,
  offline: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  download: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  downloadLg: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  folder: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  trash: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
  alert: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  cloudOff: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  hardDrive: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>`,
  fileX: `<svg class="svg-icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9.5" y1="12.5" x2="14.5" y2="17.5"/><line x1="14.5" y1="12.5" x2="9.5" y2="17.5"/></svg>`,
  info: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
  chevronRight: `<svg class="svg-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`,
};

function renderPage({ title, withNav = true, activeTab = 'record', centered = false, compactDesktop = false, body, stickyFooter = '', overlay = '' }) {
  const brandHtml = `<div class="brand-lockup">
    <img class="brand-icon" src="../icon/komz-icon.svg" alt="" width="32" height="32">
    <span class="brand-name">${esc(t('main.app_name'))}</span>
  </div>`;

  const navSidebar = withNav
    ? `<aside class="desktop-sidebar" aria-label="Navigation principale">
        ${brandHtml}
        <nav class="sidebar-nav">
          <a class="sidebar-item${activeTab === 'record' ? ' active' : ''}" href="main-idle.html">${ICONS.mic}<span>${esc(t('main.nav.record'))}</span></a>
          <a class="sidebar-item${activeTab === 'history' ? ' active' : ''}" href="history-list.html">${ICONS.history}<span>${esc(t('main.nav.history'))}</span></a>
          <a class="sidebar-item${activeTab === 'settings' ? ' active' : ''}" href="settings-packs.html">${ICONS.settings}<span>${esc(t('main.nav.settings'))}</span></a>
        </nav>
        <div class="sidebar-footer">
          <span class="pill pill-success">${ICONS.offline} ${esc(t('main.offline_badge'))}</span>
          <span class="t-caption text-secondary">${esc(t('main.active_pack', { packName: t('packs.light.name') }))}</span>
        </div>
      </aside>`
    : '';

  const mobileTop = withNav
    ? `<header class="mobile-topbar">
        ${brandHtml}
        <span class="pill pill-success">${ICONS.offline} ${esc(t('main.offline_badge'))}</span>
      </header>`
    : '';

  const mobileTabs = withNav
    ? `<nav class="mobile-tabbar" aria-label="Navigation principale">
        <a class="tab-item${activeTab === 'record' ? ' active' : ''}" href="main-idle.html">${ICONS.mic}<span>${esc(t('main.nav.record'))}</span></a>
        <a class="tab-item${activeTab === 'history' ? ' active' : ''}" href="history-list.html">${ICONS.history}<span>${esc(t('main.nav.history'))}</span></a>
        <a class="tab-item${activeTab === 'settings' ? ' active' : ''}" href="settings-packs.html">${ICONS.settings}<span>${esc(t('main.nav.settings'))}</span></a>
      </nav>`
    : '';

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
    ${navSidebar}
    <div style="flex:1;display:flex;flex-direction:column;min-width:0;min-height:0;position:relative;">
      ${mobileTop}
      <main class="main-area${centered ? ' centered' : ''}${compactDesktop ? ' compact-desktop' : ''}">
        <div class="content-column${compactDesktop ? ' onboarding-compact' : ''}">
          ${body}
        </div>
      </main>
      ${stickyFooter ? `<footer class="sticky-footer"><div class="sticky-footer-inner">${stickyFooter}</div></footer>` : ''}
      ${mobileTabs}
    </div>
    ${overlay}
  </div>
</body>
</html>
`;
}

const SAMPLE_TRANSCRIPT =
  'Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin, et l’enregistrement fonctionne très bien sans connexion Internet.';

const RESULT_BASE_BODY = `
  <div class="flex-between">
    <h1 class="t-title">${esc(t('result.title'))}</h1>
    <span class="toast" role="status">${ICONS.check} ${esc(t('result.copied_toast'))}</span>
  </div>
  <p class="t-caption text-secondary">${esc(t('result.meta', { duration: '00:18', packName: t('packs.light.full_name') }))}</p>
  <section class="transcript-card" aria-label="${esc(t('result.title'))}">
    <p class="transcript-text">${esc(SAMPLE_TRANSCRIPT)}</p>
  </section>
  <div class="btn-row">
    <button class="btn btn-primary" type="button">${ICONS.copy} ${esc(t('result.copy'))}</button>
    <button class="btn btn-secondary" type="button">${ICONS.share} ${esc(t('result.share'))}</button>
  </div>
  <button class="btn btn-subtle btn-full" type="button">${ICONS.mic} ${esc(t('result.new_recording'))}</button>
  <section class="feedback-strip">
    <p class="t-headline">${esc(t('feedback.prompt'))}</p>
    <div class="thumb-row">
      <button class="btn btn-secondary" type="button">${ICONS.thumbUp} ${esc(t('feedback.thumb_up'))}</button>
      <button class="btn btn-secondary" type="button">${ICONS.thumbDown} ${esc(t('feedback.thumb_down'))}</button>
    </div>
  </section>
`;

function feedbackSheet(innerHtml) {
  return `<div class="sheet-backdrop" role="dialog" aria-modal="true">
    <div class="sheet-panel">
      <div class="sheet-handle" aria-hidden="true"></div>
      ${innerHtml}
    </div>
  </div>`;
}

function buildLevelMeterBars() {
  const heights = [12, 18, 28, 36, 44, 38, 48, 34, 42, 46, 30, 22, 34, 24, 16, 12];
  return heights
    .map((h, i) => {
      const cls = h >= 45 ? 'peak' : i >= 2 && i <= 12 ? 'active' : '';
      return `<span class="meter-bar ${cls}" style="height:${h}px"></span>`;
    })
    .join('');
}

export const SCREENS = [
  // 1. Onboarding
  {
    id: 'onboarding-choose-pack',
    category: 'Onboarding',
    title: 'Onboarding — Choisir un pack',
    render: () =>
      renderPage({
        title: t('onboarding.choose_pack.title'),
        withNav: false,
        centered: true,
        compactDesktop: true,
        body: `
          <div class="stack-sm text-center" style="align-items:center;">
            <img class="brand-icon" src="../icon/komz-icon.svg" alt="Komz" style="width:44px;height:44px;border-radius:11px;">
            <h1 class="t-title">${esc(t('onboarding.welcome.title'))}</h1>
            <p class="t-callout text-secondary" style="max-width:540px;">${esc(t('onboarding.welcome.subtitle'))}</p>
          </div>
          <div class="banner banner-accent">
            ${ICONS.info}
            <span>${esc(t('onboarding.welcome.temp_model_note'))}</span>
          </div>
          <div class="stack-sm">
            <h2 class="t-headline">${esc(t('onboarding.choose_pack.title'))}</h2>
            <p class="t-callout text-secondary">${esc(t('onboarding.choose_pack.subtitle'))}</p>
          </div>
          <div class="pack-grid">
            <div class="card card-selected pack-card">
              <div class="pack-header">
                <div class="stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.light.full_name'))}</span>
                    <span class="pill pill-accent">${esc(t('packs.light.badge'))}</span>
                  </div>
                  <p class="t-callout text-secondary">${esc(t('packs.light.description'))}</p>
                </div>
                <span class="radio-dot selected" aria-hidden="true"></span>
              </div>
            </div>
            <div class="card pack-card">
              <div class="pack-header">
                <div class="stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.pro.full_name'))}</span>
                    <span class="pill pill-neutral">${esc(t('packs.pro.badge'))}</span>
                  </div>
                  <p class="t-callout text-secondary">${esc(t('packs.pro.description'))}</p>
                </div>
                <span class="radio-dot" aria-hidden="true"></span>
              </div>
            </div>
          </div>
        `,
        stickyFooter: `
          <p class="t-caption text-secondary" style="display:flex;align-items:center;gap:8px;">
            ${ICONS.wifi} ${esc(t('onboarding.choose_pack.wifi_hint'))}
          </p>
          <button class="btn btn-primary btn-full" type="button">
            ${ICONS.download} ${esc(t('onboarding.choose_pack.download_cta', { packName: t('packs.light.name'), size: '107 Mo' }))}
          </button>
          <div class="step-dots" aria-hidden="true">
            <span class="step-dot active"></span><span class="step-dot"></span><span class="step-dot"></span>
          </div>
        `,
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
        body: `
          <div class="card stack-lg text-center" style="padding:32px 24px;">
            <div class="icon-circle accent">${ICONS.downloadLg}</div>
            <div class="stack-sm">
              <h1 class="t-title">${esc(t('onboarding.downloading.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('onboarding.downloading.subtitle', { packName: t('packs.light.name') }))}</p>
            </div>
            <div class="stack-sm">
              <div class="progress-track" role="progressbar" aria-valuenow="60" aria-valuemin="0" aria-valuemax="100">
                <div class="progress-fill" style="width:60%;"></div>
              </div>
              <p class="t-callout text-secondary">${esc(t('onboarding.downloading.progress', { downloaded: '64 Mo', total: '107 Mo', percent: 60 }))}</p>
            </div>
            <button class="btn btn-secondary btn-full" type="button">${esc(t('onboarding.downloading.cancel'))}</button>
          </div>
          <div class="step-dots" aria-hidden="true">
            <span class="step-dot"></span><span class="step-dot active"></span><span class="step-dot"></span>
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
        body: `
          <div class="card stack-lg text-center" style="padding:36px 24px;">
            <div class="icon-circle success">${ICONS.checkLg}</div>
            <div class="stack-sm">
              <h1 class="t-display">${esc(t('onboarding.done.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('onboarding.done.subtitle', { packName: t('packs.light.full_name') }))}</p>
            </div>
            <div style="display:flex;justify-content:center;">
              <span class="pill pill-success">${ICONS.offline} ${esc(t('main.offline_badge'))}</span>
            </div>
            <button class="btn btn-primary btn-full" type="button">${esc(t('onboarding.done.start_cta'))}</button>
          </div>
          <div class="step-dots" aria-hidden="true">
            <span class="step-dot"></span><span class="step-dot"></span><span class="step-dot active"></span>
          </div>
        `,
      }),
  },

  // 2. Main & Recording & Import & Result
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
          <div class="record-stage">
            <span class="pill pill-neutral phone-only">${esc(t('main.active_pack', { packName: t('packs.light.name') }))}</span>
            <div class="record-btn-wrap">
              <button class="record-btn idle" type="button" aria-label="${esc(t('a11y.record_button_start'))}">
                ${ICONS.micLg}
              </button>
            </div>
            <div class="stack-sm text-center">
              <p class="t-headline">${esc(t('main.record_button'))}</p>
              <p class="t-body text-secondary">${esc(t('main.idle.hint'))}</p>
              <p class="t-caption text-secondary desktop-only" style="justify-content:center;">${esc(t('main.idle.desktop_shortcut'))}</p>
            </div>
            <button class="btn btn-secondary" type="button">
              ${ICONS.upload} ${esc(t('main.import_button'))}
            </button>
            <div class="dropzone-hint desktop-only" style="width:100%;max-width:460px;">
              ${ICONS.upload}
              <span class="t-callout">${esc(t('main.idle.drop_hint'))}</span>
            </div>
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
        body: `
          <div class="flex-between">
            <span class="pill pill-recording">● ${esc(t('recording.status.listening'))}</span>
            <span class="timer-display" aria-label="${esc(t('a11y.recording_timer', { duration: '00:24' }))}">00:24</span>
          </div>
          <section class="transcript-card" style="min-height:160px;">
            <p class="transcript-text">Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin<span class="transcript-cursor" aria-hidden="true"></span></p>
          </section>
          <p class="t-caption text-secondary text-center">${esc(t('recording.silence_hint'))}</p>
          <div class="record-stage" style="padding:12px 0;">
            <div class="level-meter" role="meter" aria-label="${esc(t('a11y.level_meter'))}">
              ${buildLevelMeterBars()}
            </div>
            <div class="record-btn-wrap">
              <span class="record-pulse-ring" aria-hidden="true"></span>
              <button class="record-btn recording" type="button" aria-label="${esc(t('a11y.record_button_stop'))}">
                <span class="stop-glyph"></span>
              </button>
            </div>
            <span class="t-headline">${esc(t('recording.stop_button'))}</span>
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
          <div class="card stack-lg">
            <div class="stack-sm">
              <span class="pill pill-accent" style="align-self:flex-start;">${ICONS.upload} ${esc(t('import.title'))}</span>
              <h1 class="t-title">${esc(t('import.progress', { percent: 68 }))}</h1>
              <p class="t-callout text-secondary">${esc(t('import.file_label', { fileName: 'entretien-brest-2026.m4a' }))}</p>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="68" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-fill" style="width:68%;"></div>
            </div>
            <div class="transcript-card" style="background:var(--komz-color-background);">
              <p class="transcript-text text-secondary">« Nous nous sommes retrouvés près de la rade vers neuf heures pour préparer la réunion d’aujourd’hui… »</p>
            </div>
            <button class="btn btn-secondary btn-full" type="button">${esc(t('import.cancel'))}</button>
          </div>
          <p class="t-caption text-secondary text-center">${esc(t('import.supported_formats'))}</p>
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
        body: RESULT_BASE_BODY,
      }),
  },

  // 3. Feedback Sheet States
  {
    id: 'feedback-unchecked',
    category: 'Retours',
    title: 'Retour — Consentement non coché',
    render: () =>
      renderPage({
        title: t('feedback.sheet.title_bad'),
        activeTab: 'record',
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="flex-between">
            <h2 class="t-title">${esc(t('feedback.sheet.title_bad'))}</h2>
            <span class="pill pill-neutral">${ICONS.thumbDown} ${esc(t('feedback.thumb_down'))}</span>
          </div>
          <p class="t-callout text-secondary">${esc(t('feedback.sheet.subtitle'))}</p>
          <div>
            <label class="field-label" for="correct-text">${esc(t('feedback.correct_text.label'))}</label>
            <textarea id="correct-text" class="text-area">${esc(SAMPLE_TRANSCRIPT)}</textarea>
          </div>
          <div class="checkbox-row">
            <span class="checkbox-box" role="checkbox" aria-checked="false"></span>
            <div class="stack-sm">
              <span class="t-callout">${esc(t('feedback.consent.label'))}</span>
              <a class="t-caption link-accent" href="#">${esc(t('feedback.consent.privacy_link'))}</a>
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
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="flex-between">
            <h2 class="t-title">${esc(t('feedback.sheet.title_bad'))}</h2>
            <span class="pill pill-neutral">${ICONS.thumbDown} ${esc(t('feedback.thumb_down'))}</span>
          </div>
          <p class="t-callout text-secondary">${esc(t('feedback.sheet.subtitle'))}</p>
          <div>
            <label class="field-label" for="correct-text">${esc(t('feedback.correct_text.label'))}</label>
            <textarea id="correct-text" class="text-area">${esc(SAMPLE_TRANSCRIPT)}</textarea>
          </div>
          <div class="checkbox-row" style="border-color:var(--komz-color-accent);background:var(--komz-color-accent-subtle);">
            <span class="checkbox-box checked" role="checkbox" aria-checked="true">${ICONS.check}</span>
            <div class="stack-sm">
              <span class="t-callout" style="color:var(--komz-color-text-on-accent-subtle);">${esc(t('feedback.consent.label'))}</span>
              <a class="t-caption link-accent" href="#">${esc(t('feedback.consent.privacy_link'))}</a>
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
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="stack-lg text-center" style="padding:24px 8px;">
            <div class="spinner" aria-hidden="true"></div>
            <div class="stack-sm">
              <h2 class="t-title">${esc(t('feedback.status.sending'))}</h2>
              <p class="t-callout text-secondary">${esc(t('feedback.sheet.title_good'))}</p>
            </div>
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
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="stack-md text-center" style="padding:16px 4px;">
            <div class="icon-circle warning">${ICONS.cloudOff}</div>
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
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="stack-md text-center" style="padding:16px 4px;">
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
        body: RESULT_BASE_BODY,
        overlay: feedbackSheet(`
          <div class="stack-md text-center" style="padding:16px 4px;">
            <div class="icon-circle warning">${ICONS.alert}</div>
            <h2 class="t-title">${esc(t('feedback.status.unconfigured_title'))}</h2>
            <p class="t-body text-secondary">${esc(t('feedback.status.unconfigured_body'))}</p>
            <button class="btn btn-primary btn-full" type="button">${esc(t('feedback.done'))}</button>
          </div>
        `),
      }),
  },

  // 4. History
  {
    id: 'history-list',
    category: 'Historique',
    title: 'Historique — Liste',
    render: () =>
      renderPage({
        title: t('history.title'),
        activeTab: 'history',
        body: `
          <div class="flex-between">
            <div>
              <h1 class="t-title">${esc(t('history.title'))}</h1>
              <p class="t-caption text-secondary">${esc(t('history.count', { count: 3 }))}</p>
            </div>
            <button class="btn btn-danger-outline btn-sm" type="button">${ICONS.trash} ${esc(t('history.delete_all'))}</button>
          </div>
          <div class="history-list">
            <article class="card history-row">
              <div class="history-meta">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="pill pill-accent">${esc(t('history.source.mic'))}</span>
                  <span class="t-caption text-secondary">Aujourd’hui · 10:42 · 00:18</span>
                </div>
                <span class="pill pill-warning">${esc(t('history.pending_feedback'))}</span>
              </div>
              <p class="t-body history-excerpt">${esc(SAMPLE_TRANSCRIPT)}</p>
              <div class="row-actions">
                <button class="btn btn-secondary btn-sm" type="button">${ICONS.copy} ${esc(t('history.action.copy'))}</button>
                <button class="btn btn-ghost btn-sm" type="button">${esc(t('history.action.open'))}</button>
                <button class="btn btn-ghost btn-sm" style="color:var(--komz-color-danger);" type="button">${ICONS.trash} ${esc(t('history.action.delete'))}</button>
              </div>
            </article>
            <article class="card history-row">
              <div class="history-meta">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="pill pill-neutral">${esc(t('history.source.import'))}</span>
                  <span class="t-caption text-secondary">Hier · 16:15 · 02:34</span>
                </div>
              </div>
              <p class="t-body history-excerpt">Réunion de l’association culturelle : penser à confirmer la salle de Quimper avant vendredi et envoyer le programme aux bénévoles.</p>
              <div class="row-actions">
                <button class="btn btn-secondary btn-sm" type="button">${ICONS.copy} ${esc(t('history.action.copy'))}</button>
                <button class="btn btn-ghost btn-sm" type="button">${esc(t('history.action.open'))}</button>
                <button class="btn btn-ghost btn-sm" style="color:var(--komz-color-danger);" type="button">${ICONS.trash} ${esc(t('history.action.delete'))}</button>
              </div>
            </article>
            <article class="card history-row">
              <div class="history-meta">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="pill pill-accent">${esc(t('history.source.mic'))}</span>
                  <span class="t-caption text-secondary">28 nov. · 09:05 · 00:41</span>
                </div>
              </div>
              <p class="t-body history-excerpt">Liste pour le marché de samedi : pain au sarrasin, pommes de terre nouvelles, cidre fermier et deux bouquets de persil.</p>
              <div class="row-actions">
                <button class="btn btn-secondary btn-sm" type="button">${ICONS.copy} ${esc(t('history.action.copy'))}</button>
                <button class="btn btn-ghost btn-sm" type="button">${esc(t('history.action.open'))}</button>
                <button class="btn btn-ghost btn-sm" style="color:var(--komz-color-danger);" type="button">${ICONS.trash} ${esc(t('history.action.delete'))}</button>
              </div>
            </article>
          </div>
        `,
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
        body: `
          <div class="card stack-lg text-center" style="padding:32px 18px;">
            <div class="icon-circle accent">${ICONS.history}</div>
            <div class="stack-sm">
              <h1 class="t-title">${esc(t('history.empty.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('history.empty.body'))}</p>
            </div>
            <button class="btn btn-primary btn-full" type="button">${esc(t('history.empty.cta'))}</button>
          </div>
        `,
      }),
  },

  // 5. Settings & Model Pack Manager
  {
    id: 'settings-packs',
    category: 'Réglages',
    title: 'Réglages et gestionnaire de packs',
    render: () =>
      renderPage({
        title: t('settings.title'),
        activeTab: 'settings',
        body: `
          <h1 class="t-title">${esc(t('settings.title'))}</h1>

          <section class="stack-md">
            <h2 class="t-headline">${esc(t('settings.section.models'))}</h2>
            <div class="banner banner-accent">
              ${ICONS.info}
              <span>${esc(t('packs.temp_banner'))}</span>
            </div>

            <div class="card card-selected pack-card">
              <div class="pack-header">
                <div class="stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.light.full_name'))}</span>
                    <span class="pill pill-success">${ICONS.check} ${esc(t('packs.status.active'))}</span>
                  </div>
                  <p class="t-callout text-secondary">${esc(t('packs.light.description'))}</p>
                </div>
              </div>
            </div>

            <div class="card pack-card">
              <div class="pack-header">
                <div class="stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">${esc(t('packs.pro.full_name'))}</span>
                    <span class="pill pill-neutral">${esc(t('packs.status.available'))}</span>
                  </div>
                  <p class="t-callout text-secondary">${esc(t('packs.pro.description'))}</p>
                </div>
              </div>
              <div class="row-actions">
                <button class="btn btn-primary btn-sm" type="button">${ICONS.download} ${esc(t('packs.action.download', { size: '670 Mo' }))}</button>
              </div>
            </div>

            <div class="card pack-card">
              <div class="pack-header">
                <div class="stack-sm">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="t-headline">Modèle local (dossier importé)</span>
                    <span class="pill pill-accent">${esc(t('packs.status.installed'))}</span>
                  </div>
                  <p class="t-caption text-secondary">br-dev-preview · 118 Mo</p>
                </div>
              </div>
              <div class="row-actions">
                <button class="btn btn-secondary btn-sm" type="button">${esc(t('packs.action.set_active'))}</button>
                <button class="btn btn-danger-outline btn-sm" type="button">${ICONS.trash} ${esc(t('packs.action.delete'))}</button>
              </div>
            </div>

            <div class="card pack-card">
              <div class="stack-sm">
                <span class="t-headline">${esc(t('packs.import_folder.title'))}</span>
                <p class="t-callout text-secondary">${esc(t('packs.import_folder.description'))}</p>
              </div>
              <button class="btn btn-secondary btn-sm" style="align-self:flex-start;" type="button">${ICONS.folder} ${esc(t('packs.import_folder.cta'))}</button>
            </div>
          </section>

          <section class="card stack-md">
            <h2 class="t-headline">${esc(t('settings.section.preferences'))}</h2>
            <div class="stack-sm">
              <span class="t-callout">${esc(t('settings.appearance.label'))}</span>
              <div class="segmented">
                <span class="segmented-item active">${esc(t('settings.appearance.system'))}</span>
                <span class="segmented-item">${esc(t('settings.appearance.light'))}</span>
                <span class="segmented-item">${esc(t('settings.appearance.dark'))}</span>
              </div>
            </div>
            <div class="stack-sm">
              <span class="t-callout">${esc(t('settings.language.label'))}</span>
              <div class="segmented segmented-2">
                <span class="segmented-item active">${esc(t('settings.language.fr'))}</span>
                <span class="segmented-item">${esc(t('settings.language.en'))}</span>
              </div>
            </div>
          </section>

          <section class="card stack-md">
            <h2 class="t-headline">${esc(t('settings.section.feedback'))}</h2>
            <div>
              <label class="field-label" for="feedback-url">${esc(t('settings.feedback_url.label'))}</label>
              <input id="feedback-url" class="text-input" type="url" value="" placeholder="${esc(t('settings.feedback_url.placeholder'))}">
              <p class="t-caption text-secondary" style="margin-top:8px;">${esc(t('settings.feedback_url.helper'))}</p>
            </div>
          </section>

          <section class="card">
            <div class="settings-row">
              <span class="t-callout">${esc(t('settings.privacy.link'))}</span>
              ${ICONS.chevronRight}
            </div>
            <div class="settings-row">
              <span class="t-callout">${esc(t('settings.licenses.link'))}</span>
              ${ICONS.chevronRight}
            </div>
            <div class="settings-row">
              <span class="t-callout text-secondary">${esc(t('settings.about.version', { version: '0.1.0' }))}</span>
              <span class="t-caption text-secondary">Apache-2.0 · Synapsr</span>
            </div>
          </section>
        `,
      }),
  },
  {
    id: 'settings-packs-downloading',
    category: 'Réglages',
    title: 'Gestionnaire de packs — Téléchargement',
    render: () =>
      renderPage({
        title: t('packs.title'),
        activeTab: 'settings',
        body: `
          <h1 class="t-title">${esc(t('packs.title'))}</h1>
          <div class="banner banner-accent">
            ${ICONS.info}
            <span>${esc(t('packs.temp_banner'))}</span>
          </div>

          <div class="card card-selected pack-card">
            <div class="pack-header">
              <div class="stack-sm">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="t-headline">${esc(t('packs.light.full_name'))}</span>
                  <span class="pill pill-success">${ICONS.check} ${esc(t('packs.status.active'))}</span>
                </div>
                <p class="t-callout text-secondary">${esc(t('packs.light.description'))}</p>
              </div>
            </div>
          </div>

          <div class="card pack-card" style="border-color:var(--komz-color-accent);">
            <div class="pack-header">
              <div class="stack-sm">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="t-headline">${esc(t('packs.pro.full_name'))}</span>
                  <span class="pill pill-accent">${esc(t('packs.status.downloading', { percent: 42 }))}</span>
                </div>
                <p class="t-callout text-secondary">${esc(t('onboarding.downloading.progress', { downloaded: '281 Mo', total: '670 Mo', percent: 42 }))}</p>
              </div>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="42" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-fill" style="width:42%;"></div>
            </div>
            <div class="row-actions">
              <button class="btn btn-secondary btn-sm" type="button">${esc(t('packs.action.cancel'))}</button>
            </div>
          </div>

          <div class="card pack-card">
            <div class="stack-sm">
              <span class="t-headline">${esc(t('packs.import_folder.title'))}</span>
              <p class="t-callout text-secondary">${esc(t('packs.import_folder.description'))}</p>
            </div>
            <button class="btn btn-secondary btn-sm" style="align-self:flex-start;" type="button">${ICONS.folder} ${esc(t('packs.import_folder.cta'))}</button>
          </div>
        `,
      }),
  },

  // 6. Error States
  {
    id: 'error-mic-denied',
    category: 'Erreurs',
    title: 'Erreur — Accès micro refusé',
    render: () =>
      renderPage({
        title: t('errors.mic_denied.title'),
        activeTab: 'record',
        centered: true,
        body: `
          <div class="card stack-lg text-center" style="padding:36px 24px;">
            <div class="icon-circle danger">${ICONS.micOff}</div>
            <div class="stack-sm">
              <h1 class="t-title">${esc(t('errors.mic_denied.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.mic_denied.body'))}</p>
            </div>
            <div class="stack-sm">
              <button class="btn btn-primary btn-full" type="button">${esc(t('errors.mic_denied.action'))}</button>
              <button class="btn btn-secondary btn-full" type="button">${ICONS.upload} ${esc(t('main.import_button'))}</button>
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
        activeTab: 'settings',
        centered: true,
        body: `
          <div class="card stack-lg text-center" style="padding:36px 24px;">
            <div class="icon-circle danger">${ICONS.hardDrive}</div>
            <div class="stack-sm">
              <h1 class="t-title">${esc(t('errors.storage_full.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.storage_full.body', { needed: '670 Mo', available: '240 Mo' }))}</p>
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
        body: `
          <div class="card stack-lg text-center" style="padding:36px 24px;">
            <div class="icon-circle danger">${ICONS.cloudOff}</div>
            <div class="stack-sm">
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
        body: `
          <div class="card stack-lg text-center" style="padding:36px 24px;">
            <div class="icon-circle danger">${ICONS.fileX}</div>
            <div class="stack-sm">
              <h1 class="t-title">${esc(t('errors.unsupported_file.title'))}</h1>
              <p class="t-body text-secondary">${esc(t('errors.unsupported_file.body'))}</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button">${esc(t('errors.dismiss'))}</button>
              <button class="btn btn-primary" type="button">${ICONS.upload} ${esc(t('errors.unsupported_file.action'))}</button>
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
                <a class="link-accent t-caption" href="${esc(s.id)}.html?theme=light" target="_blank">HTML clair</a>
                <a class="link-accent t-caption" href="${esc(s.id)}.html?theme=dark" target="_blank">HTML sombre</a>
              </div>
            </div>
            <div class="shot-grid">
              <figure class="shot phone" data-vp="phone" data-th="light">
                <a href="png/${esc(s.id)}-phone-light.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-phone-light.png" alt="${esc(s.title)} — Phone light">
                </a>
                <figcaption class="t-caption text-secondary">Phone 390×844 · Clair</figcaption>
              </figure>
              <figure class="shot phone" data-vp="phone" data-th="dark">
                <a href="png/${esc(s.id)}-phone-dark.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-phone-dark.png" alt="${esc(s.title)} — Phone dark">
                </a>
                <figcaption class="t-caption text-secondary">Phone 390×844 · Sombre</figcaption>
              </figure>
              <figure class="shot desktop" data-vp="desktop" data-th="light">
                <a href="png/${esc(s.id)}-desktop-light.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-desktop-light.png" alt="${esc(s.title)} — Desktop light">
                </a>
                <figcaption class="t-caption text-secondary">Desktop 960×640 · Clair</figcaption>
              </figure>
              <figure class="shot desktop" data-vp="desktop" data-th="dark">
                <a href="png/${esc(s.id)}-desktop-dark.png" target="_blank">
                  <img loading="lazy" src="png/${esc(s.id)}-desktop-dark.png" alt="${esc(s.title)} — Desktop dark">
                </a>
                <figcaption class="t-caption text-secondary">Desktop 960×640 · Sombre</figcaption>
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
  <title>Komz Design System — Galerie des maquettes</title>
  <link rel="stylesheet" href="../generated/web/tokens.css">
  <link rel="stylesheet" href="styles.css">
  <style>
    body { padding: 32px 24px 64px; height: auto; }
    .gallery-wrap { max-width: 1320px; margin: 0 auto; display: flex; flex-direction: column; gap: 32px; }
    .gallery-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 20px; border-bottom: 1px solid var(--komz-color-border); }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 8px; }
    .filter-btn { min-height: 40px; padding: 0 14px; border-radius: var(--komz-radius-full); border: 1.5px solid var(--komz-color-control-border); background: var(--komz-color-surface); color: var(--komz-color-text-primary); font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; }
    .filter-btn.active { background: var(--komz-color-accent); border-color: var(--komz-color-accent); color: var(--komz-color-text-on-accent); }
    .gallery-section { display: flex; flex-direction: column; gap: 20px; }
    .gallery-card { background: var(--komz-color-surface); border: 1px solid var(--komz-color-border); border-radius: var(--komz-radius-lg); padding: 20px; display: flex; flex-direction: column; gap: 16px; }
    .gallery-card-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px; }
    .gallery-links { display: flex; gap: 14px; }
    .shot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; align-items: start; }
    .shot { margin: 0; display: flex; flex-direction: column; gap: 8px; }
    .shot img { width: 100%; height: auto; display: block; border-radius: var(--komz-radius-md); border: 1px solid var(--komz-color-border); box-shadow: var(--komz-shadow-sm); }
    .shot.hidden { display: none; }
  </style>
</head>
<body>
  <div class="gallery-wrap">
    <header class="gallery-header">
      <div class="brand-lockup">
        <img class="brand-icon" src="../icon/komz-icon.svg" alt="Komz" style="width:44px;height:44px;border-radius:10px;">
        <div>
          <h1 class="t-display">Komz — Maquettes de référence</h1>
          <p class="t-callout text-secondary">${SCREENS.length} écrans &amp; états · Phone 390×844 &amp; Desktop 960×640 · Clair &amp; Sombre</p>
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
    const out = path.join(MOCKUPS_DIR, `${screen.id}.html`);
    fs.writeFileSync(out, screen.render(), 'utf8');
  }
  fs.writeFileSync(path.join(MOCKUPS_DIR, 'index.html'), buildGalleryHtml(), 'utf8');
  console.log(`Built ${SCREENS.length} HTML mockups and design/mockups/index.html`);
}
