import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(scriptsDir, '..');
const distDir = path.join(webRoot, 'dist');
const ssrDir = path.join(webRoot, 'dist-ssr');
const templatePath = path.join(distDir, 'index.html');

const DRAFT_BANNER_COPY =
  'Document interne de travail très intermédiaire - proposition de présentation';
const EXPECTED_ROBOTS_META = '<meta name="robots" content="noindex, nofollow, noarchive" />';

const PAGES = [
  { outFile: 'index.html', locale: 'fr', route: 'home', expectedCopy: 'Testez la transcription vocale du breton' },
  { outFile: 'fr/index.html', locale: 'fr', route: 'home', expectedCopy: 'Testez la transcription vocale du breton' },
  { outFile: 'en/index.html', locale: 'en', route: 'home', expectedCopy: 'Try Breton speech-to-text' },
  { outFile: 'etude/index.html', locale: 'fr', route: 'study', expectedCopy: 'Maquette provisoire non validée' },
  { outFile: 'fr/etude/index.html', locale: 'fr', route: 'study', expectedCopy: 'Maquette provisoire non validée' },
  { outFile: 'en/study/index.html', locale: 'en', route: 'study', expectedCopy: 'Unvalidated provisional mockup' },
  { outFile: 'etude/admin/index.html', locale: 'fr', route: 'study-admin', expectedCopy: 'Espace chercheuse' },
  { outFile: 'fr/etude/admin/index.html', locale: 'fr', route: 'study-admin', expectedCopy: 'Espace chercheuse' },
  { outFile: 'en/study/admin/index.html', locale: 'en', route: 'study-admin', expectedCopy: 'Researcher workspace' },
];

const SEO_HEAD_PATTERN = /<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/;
const APP_HTML_MARKER = '<!--app-html-->';

try {
  const template = fs.readFileSync(templatePath, 'utf8');
  if (!SEO_HEAD_PATTERN.test(template)) {
    throw new Error('Missing <!--seo-head-start--> ... <!--seo-head-end--> markers in dist/index.html');
  }
  if (!template.includes(APP_HTML_MARKER)) {
    throw new Error('Missing <!--app-html--> marker in dist/index.html');
  }

  const ssrEntryPath = path.join(ssrDir, 'entry-server.js');
  const { renderPage } = await import(pathToFileURL(ssrEntryPath).href);

  for (const page of PAGES) {
    const { html, headTags, seo } = renderPage(page.locale, page.route);
    const renderedDoc = template
      .replace(/<html\s+lang="[^"]*"/, `<html lang="${page.locale}"`)
      .replace(SEO_HEAD_PATTERN, headTags)
      .replace(APP_HTML_MARKER, html);

    const targetPath = path.join(distDir, page.outFile);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, renderedDoc, 'utf8');

    const written = fs.readFileSync(targetPath, 'utf8');
    if (!written.includes(`<html lang="${page.locale}">`)) {
      throw new Error(`Invalid <html lang> in ${page.outFile}`);
    }
    if (!written.includes(`<link rel="canonical" href="${seo.canonicalUrl}" />`)) {
      throw new Error(`Missing canonical link in ${page.outFile}`);
    }
    for (const lang of ['fr', 'en', 'x-default']) {
      if (!written.includes(`hreflang="${lang}"`)) {
        throw new Error(`Missing hreflang="${lang}" in ${page.outFile}`);
      }
    }
    if (written.includes('hreflang="br"')) {
      throw new Error(`Unexpected hreflang="br" in ${page.outFile}`);
    }
    if (!written.includes(EXPECTED_ROBOTS_META)) {
      throw new Error(`Missing noindex robots meta tag in ${page.outFile}`);
    }
    if (!written.includes(DRAFT_BANNER_COPY)) {
      throw new Error(`Missing draft work banner text in ${page.outFile}`);
    }
    if (!written.includes(page.expectedCopy)) {
      throw new Error(`Missing expected localized copy "${page.expectedCopy}" in ${page.outFile}`);
    }
    const jsonLdMatch = written.match(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/
    );
    if (!jsonLdMatch) {
      throw new Error(`Missing JSON-LD script in ${page.outFile}`);
    }
    JSON.parse(jsonLdMatch[1]);

    console.log(`Prerendered & verified ${page.outFile} (${page.locale}/${page.route})`);
  }
} finally {
  fs.rmSync(ssrDir, { recursive: true, force: true });
}
