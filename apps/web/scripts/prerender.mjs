import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(scriptsDir, '..');
const distDir = path.join(webRoot, 'dist');
const ssrDir = path.join(webRoot, 'dist-ssr');
const templatePath = path.join(distDir, 'index.html');

const PAGES = [
  { outFile: 'index.html', locale: 'fr', route: 'home', expectedCopy: 'Télécharger' },
  { outFile: 'fr/index.html', locale: 'fr', route: 'home', expectedCopy: 'Télécharger' },
  { outFile: 'br/index.html', locale: 'br', route: 'home', expectedCopy: 'Pellgargañ' },
  { outFile: 'en/index.html', locale: 'en', route: 'home', expectedCopy: 'Download' },
  { outFile: 'models/index.html', locale: 'fr', route: 'models', expectedCopy: 'Parler → Écrire' },
  { outFile: 'modeles/index.html', locale: 'fr', route: 'models', expectedCopy: 'Parler → Écrire' },
  { outFile: 'fr/models/index.html', locale: 'fr', route: 'models', expectedCopy: 'Parler → Écrire' },
  { outFile: 'br/models/index.html', locale: 'br', route: 'models', expectedCopy: 'Komz → Skrivañ' },
  { outFile: 'en/models/index.html', locale: 'en', route: 'models', expectedCopy: 'Speak → Write' },
  { outFile: 'cloud/index.html', locale: 'fr', route: 'cloud', expectedCopy: 'api.komz.bzh' },
  { outFile: 'fr/cloud/index.html', locale: 'fr', route: 'cloud', expectedCopy: 'api.komz.bzh' },
  { outFile: 'br/cloud/index.html', locale: 'br', route: 'cloud', expectedCopy: 'api.komz.bzh' },
  { outFile: 'en/cloud/index.html', locale: 'en', route: 'cloud', expectedCopy: 'api.komz.bzh' },
  { outFile: 'about/index.html', locale: 'fr', route: 'about', expectedCopy: 'Des passionnés de tech' },
  { outFile: 'fr/about/index.html', locale: 'fr', route: 'about', expectedCopy: 'Des passionnés de tech' },
  { outFile: 'br/about/index.html', locale: 'br', route: 'about', expectedCopy: 'Tud tomm ouzh an deknologiezh' },
  { outFile: 'en/about/index.html', locale: 'en', route: 'about', expectedCopy: 'Tech builders who' },
  { outFile: 'translate/index.html', locale: 'fr', route: 'translate', expectedCopy: 'Troer Mini v0.2' },
  { outFile: 'traduire/index.html', locale: 'fr', route: 'translate', expectedCopy: 'Troer Mini v0.2' },
  { outFile: 'fr/translate/index.html', locale: 'fr', route: 'translate', expectedCopy: 'Essayez Troer en direct' },
  { outFile: 'br/translate/index.html', locale: 'br', route: 'translate', expectedCopy: 'Esaeit Troer war-eeun' },
  { outFile: 'en/translate/index.html', locale: 'en', route: 'translate', expectedCopy: 'Try Troer live' },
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

    // Verify generated HTML integrity immediately
    const written = fs.readFileSync(targetPath, 'utf8');
    if (!written.includes(`<html lang="${page.locale}">`)) {
      throw new Error(`Invalid <html lang> in ${page.outFile}`);
    }
    if (!written.includes(`<link rel="canonical" href="${seo.canonicalUrl}" />`)) {
      throw new Error(`Missing canonical link in ${page.outFile}`);
    }
    for (const lang of ['fr', 'br', 'en', 'x-default']) {
      if (!written.includes(`hreflang="${lang}"`)) {
        throw new Error(`Missing hreflang="${lang}" in ${page.outFile}`);
      }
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
