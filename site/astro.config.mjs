import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: 'https://komz.synapsr.org',
  trailingSlash: 'always',
  compressHTML: true,
  build: {
    inlineStylesheets: 'auto',
  },
});
