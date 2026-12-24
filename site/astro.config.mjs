import { defineConfig } from 'astro/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

export default defineConfig({
  output: 'static',
  site: process.env.SITE_URL || 'https://komz.synapsr.bzh',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  compressHTML: true,
  build: {
    assets: '_astro',
  },
  vite: {
    server: {
      fs: {
        allow: [repoRoot],
      },
    },
    resolve: {
      alias: {
        '@komz-sky': path.resolve(repoRoot, 'design/sky/komz-sky.ts'),
      },
    },
  },
});
