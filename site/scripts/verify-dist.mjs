#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_DIR, 'dist');
const MAX_DIST_BYTES = 2 * 1024 * 1024; // 2 MiB budget

const rawBase = process.env.SITE_BASE || '/';
const normalizedBase =
  rawBase === '/' ? '' : `/${rawBase.replace(/^\/+|\/+$/g, '')}`;

const REQUIRED_PAGES = [
  { rel: 'index.html', lang: 'fr', mustContain: ['Parlez. Le texte apparaît.', 'id="download"'] },
  { rel: 'en/index.html', lang: 'en', mustContain: ['Speak. The words appear.', 'id="download"'] },
  { rel: 'privacy/index.html', lang: 'fr', mustContain: ['Confidentialité', 'clientId'] },
  { rel: 'en/privacy/index.html', lang: 'en', mustContain: ['Privacy', 'clientId'] },
];

const REQUIRED_ASSETS = [
  'fonts/AlloRound0.woff2',
  'images/komz-icon.svg',
  'images/komz-sky-light.webp',
  'images/komz-sky-dark.webp',
  'images/og-komz.webp',
  'favicon.svg',
];

const REQUIRED_EXTERNAL_LINKS = [
  'https://github.com/Synapsr/Komz',
  'https://play.google.com/apps/internaltest/4700694919290139458',
];

const errors = [];

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function resolveInternalPath(urlPath, fromHtmlRel) {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (!clean) return path.join(DIST_DIR, fromHtmlRel);

  let target;
  if (clean.startsWith('/')) {
    if (normalizedBase) {
      if (clean !== normalizedBase && !clean.startsWith(`${normalizedBase}/`)) {
        return null;
      }
      const stripped = clean.slice(normalizedBase.length) || '/';
      target = path.join(DIST_DIR, stripped.replace(/^\/+/, ''));
    } else {
      target = path.join(DIST_DIR, clean.slice(1));
    }
  } else {
    target = path.resolve(path.dirname(path.join(DIST_DIR, fromHtmlRel)), clean);
  }

  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  const asIndex = path.join(target, 'index.html');
  if (fs.existsSync(asIndex) && fs.statSync(asIndex).isFile()) return asIndex;
  return null;
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('ERROR: site/dist does not exist. Run `pnpm --dir site build` first.');
  process.exit(1);
}

// 1. Check required assets
for (const asset of REQUIRED_ASSETS) {
  const full = path.join(DIST_DIR, asset);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required asset: ${asset}`);
  }
}

// 2. Check required HTML pages, structure, internal links, CSS urls, and zero external CDNs
let combinedHtml = '';
for (const page of REQUIRED_PAGES) {
  const full = path.join(DIST_DIR, page.rel);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required page: ${page.rel}`);
    continue;
  }

  const html = fs.readFileSync(full, 'utf8');
  combinedHtml += `\n${html}`;

  if (!new RegExp(`<html[^>]*\\blang="${page.lang}"`, 'i').test(html)) {
    errors.push(`${page.rel}: missing <html lang="${page.lang}">`);
  }
  if (!/<title>[^<]+<\/title>/i.test(html)) {
    errors.push(`${page.rel}: missing <title>`);
  }
  if (!/<meta[^>]+name="description"[^>]+content="[^"]+"/i.test(html)) {
    errors.push(`${page.rel}: missing meta description`);
  }
  if (!/<main\b[^>]*id="main-content"/i.test(html)) {
    errors.push(`${page.rel}: missing <main id="main-content">`);
  }

  for (const snippet of page.mustContain) {
    if (!html.includes(snippet)) {
      errors.push(`${page.rel}: expected content missing: "${snippet}"`);
    }
  }

  // Ensure no external scripts/stylesheets/fonts (zero external CDN)
  const externalResourceRe = /<(?:script|link|img)[^>]+(?:src|href)="(https?:\/\/[^"]+)"/gi;
  for (const match of html.matchAll(externalResourceRe)) {
    const tag = match[0];
    const url = match[1];
    if (/<link[^>]+rel="(?:canonical|alternate)"/i.test(tag)) continue;
    errors.push(`${page.rel}: external runtime resource disallowed (zero CDN policy): ${url}`);
  }

  // Verify canonical/alternate/og:image include normalizedBase when configured
  if (normalizedBase) {
    const metaUrlRe = /<(?:link[^>]+rel="(?:canonical|alternate)"[^>]+href|meta[^>]+property="og:(?:url|image)"[^>]+content)="(https?:\/\/[^"]+)"/gi;
    for (const match of html.matchAll(metaUrlRe)) {
      const parsed = new URL(match[1]);
      if (parsed.pathname !== normalizedBase && !parsed.pathname.startsWith(`${normalizedBase}/`)) {
        errors.push(`${page.rel}: metadata URL missing SITE_BASE (${normalizedBase}): ${match[1]}`);
      }
    }
  }

  // Verify all internal href/src targets exist in dist (and honor SITE_BASE)
  const attrRe = /\b(?:href|src)="([^"]+)"/gi;
  for (const match of html.matchAll(attrRe)) {
    const ref = match[1];
    if (
      ref.startsWith('http://') ||
      ref.startsWith('https://') ||
      ref.startsWith('mailto:') ||
      ref.startsWith('data:')
    ) {
      continue;
    }
    if (ref.startsWith('#')) {
      const id = ref.slice(1);
      if (id && !html.includes(`id="${id}"`)) {
        errors.push(`${page.rel}: broken hash anchor ${ref}`);
      }
      continue;
    }
    const resolved = resolveInternalPath(ref, page.rel);
    if (!resolved) {
      errors.push(
        `${page.rel}: broken internal link or asset "${ref}" (expected under base "${normalizedBase || '/'}")`
      );
    }
  }

  // Verify inline CSS url("...") references resolve under SITE_BASE
  const cssUrlRe = /url\(["']?(\/[^"')]+)["']?\)/gi;
  for (const match of html.matchAll(cssUrlRe)) {
    const ref = match[1];
    const resolved = resolveInternalPath(ref, page.rel);
    if (!resolved) {
      errors.push(
        `${page.rel}: broken CSS url("${ref}") (expected under base "${normalizedBase || '/'}")`
      );
    }
  }
}

for (const ext of REQUIRED_EXTERNAL_LINKS) {
  if (!combinedHtml.includes(ext)) {
    errors.push(`Missing required external link across pages: ${ext}`);
  }
}

// 3. Verify total dist size < 2 MiB
const allFiles = walkFiles(DIST_DIR);
const totalBytes = allFiles.reduce((sum, f) => sum + fs.statSync(f).size, 0);
const totalKb = (totalBytes / 1024).toFixed(1);

if (totalBytes > MAX_DIST_BYTES) {
  errors.push(
    `Dist bundle size (${totalKb} KiB) exceeds budget (${(MAX_DIST_BYTES / 1024).toFixed(0)} KiB)`
  );
}

if (errors.length > 0) {
  console.error('Site verification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Site verification passed (base="${normalizedBase || '/'}"): ${REQUIRED_PAGES.length} pages, ${allFiles.length} files, ${totalKb} KiB total (< 2048 KiB).`
);
