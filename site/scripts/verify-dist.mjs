import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');
const MAX_DIST_BYTES = 2 * 1024 * 1024; // 2 MiB budget

const REQUIRED_ROUTES = [
  'index.html',
  'privacy/index.html',
  'en/index.html',
  'en/privacy/index.html',
];

const FORBIDDEN_EXTERNAL_HOSTS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'googletagmanager.com',
  'google-analytics.com',
  'plausible.io',
  'posthog.com',
];

function walk(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exitCode = 1;
}

if (!fs.existsSync(distDir)) {
  console.error(`ERROR: dist directory not found at ${distDir}. Run "pnpm build" first.`);
  process.exit(1);
}

// 1. Required routes exist
for (const route of REQUIRED_ROUTES) {
  const target = path.join(distDir, route);
  if (!fs.existsSync(target)) {
    fail(`Missing expected built route: ${route}`);
  }
}

// 2. Total size & font deduplication check
const allFiles = walk(distDir);
let totalBytes = 0;
const fontFiles = [];
for (const file of allFiles) {
  const stat = fs.statSync(file);
  totalBytes += stat.size;
  if (file.endsWith('.woff2')) {
    fontFiles.push(path.relative(distDir, file));
  }
}

if (totalBytes > MAX_DIST_BYTES) {
  fail(
    `site/dist/ exceeds 2 MiB budget: ${(totalBytes / 1024).toFixed(1)} KiB (limit ${(MAX_DIST_BYTES / 1024).toFixed(0)} KiB)`
  );
}

if (fontFiles.length !== 1 || fontFiles[0] !== 'fonts/AlloRound0.woff2') {
  fail(`Expected AlloRound0.woff2 bundled exactly once, found: ${fontFiles.join(', ') || 'none'}`);
}

// 3. Check HTML, CSS, JS for forbidden external CDNs/trackers and broken internal references
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
const textFiles = allFiles.filter((f) => /\.(html|css|js|mjs)$/.test(f));

for (const file of textFiles) {
  const rel = path.relative(distDir, file);
  const content = fs.readFileSync(file, 'utf8');
  for (const host of FORBIDDEN_EXTERNAL_HOSTS) {
    if (content.includes(host)) {
      fail(`Forbidden external reference "${host}" found in ${rel}`);
    }
  }
}

function resolveInternalPath(rawRef) {
  const cleaned = rawRef.split('#')[0].split('?')[0];
  if (!cleaned || cleaned === '/') return path.join(distDir, 'index.html');
  const candidate = path.join(distDir, cleaned.replace(/^\/+/, ''));
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  const asIndex = path.join(candidate, 'index.html');
  if (fs.existsSync(asIndex) && fs.statSync(asIndex).isFile()) return asIndex;
  return null;
}

for (const htmlFile of htmlFiles) {
  const rel = path.relative(distDir, htmlFile);
  const html = fs.readFileSync(htmlFile, 'utf8');

  if (!html.includes('<!DOCTYPE html>') && !html.includes('<!doctype html>')) {
    fail(`Missing <!doctype html> in ${rel}`);
  }

  // Extract href="..." and src="..." attributes
  const attrRegex = /\b(?:href|src)="([^"]+)"/g;
  let match;
  while ((match = attrRegex.exec(html)) !== null) {
    const ref = match[1];
    if (
      ref.startsWith('http://') ||
      ref.startsWith('https://') ||
      ref.startsWith('mailto:') ||
      ref.startsWith('#') ||
      ref.startsWith('data:')
    ) {
      continue;
    }
    if (ref.startsWith('/')) {
      const resolved = resolveInternalPath(ref);
      if (!resolved) {
        fail(`Broken internal reference "${ref}" in ${rel}`);
      }
    }
  }

  // Verify local hash anchors exist in the same page
  const hashRegex = /\bhref="#([A-Za-z0-9_-]+)"/g;
  while ((match = hashRegex.exec(html)) !== null) {
    const id = match[1];
    if (!html.includes(`id="${id}"`)) {
      fail(`Broken in-page anchor "#${id}" in ${rel}`);
    }
  }
}

// Verify CSS url(/...) references
const cssFiles = allFiles.filter((f) => f.endsWith('.css'));
for (const cssFile of cssFiles) {
  const rel = path.relative(distDir, cssFile);
  const css = fs.readFileSync(cssFile, 'utf8');
  const urlRegex = /url\(["']?(\/[^"')]+)["']?\)/g;
  let match;
  while ((match = urlRegex.exec(css)) !== null) {
    const ref = match[1];
    if (!resolveInternalPath(ref)) {
      fail(`Broken CSS asset reference "${ref}" in ${rel}`);
    }
  }
}

if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}

console.log('✓ site/dist verification passed');
console.log(`  Routes checked: ${htmlFiles.length}`);
console.log(`  Files in dist:  ${allFiles.length}`);
console.log(`  Total size:     ${(totalBytes / 1024).toFixed(1)} KiB / ${(MAX_DIST_BYTES / 1024).toFixed(0)} KiB`);
console.log(`  Fonts bundled:  ${fontFiles.join(', ')}`);
