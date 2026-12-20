/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import canonicalCatalogRaw from '../../../../models/catalog.json?raw';
import publicCatalogRaw from '../../public/catalog.json?raw';
import publicServeJsonRaw from '../../public/serve.json?raw';

const publicModelsEntries = import.meta.glob('/public/models/**/*', { query: '?raw' });

describe('catalog synchronization and static serving config', () => {
  it('keeps models/catalog.json and apps/web/public/catalog.json strictly byte-identical', () => {
    expect(publicCatalogRaw).toBe(canonicalCatalogRaw);
    expect(JSON.parse(publicCatalogRaw)).toEqual(JSON.parse(canonicalCatalogRaw));
  });

  it('publishes valid Breton v1 packs in catalog.json with Komz naming', () => {
    const catalog = JSON.parse(canonicalCatalogRaw) as {
      version: number;
      packs: Array<{ id: string; language: string; downloadSize?: number; huggingfaceUrl?: string }>;
    };

    expect(catalog.version).toBe(1);
    const packIds = catalog.packs.map((pack) => pack.id);
    expect(packIds).toContain('komz-mini-v1');
    expect(packIds).toContain('komz-pro-v1');

    const miniPack = catalog.packs.find((pack) => pack.id === 'komz-mini-v1');
    expect(miniPack?.downloadSize).toBe(193780606);

    const proPack = catalog.packs.find((pack) => pack.id === 'komz-pro-v1');
    expect(proPack?.downloadSize).toBe(922657650);

    for (const pack of catalog.packs) {
      expect(pack.language).toBe('br');
      expect(pack.huggingfaceUrl).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/komz-/);
    }
  });

  it('never creates apps/web/public/models/', () => {
    expect(Object.keys(publicModelsEntries)).toHaveLength(0);
  });

  it('configures CORS and cache headers on /*.json and 301 legacy redirects in serve.json', () => {
    const serveConfig = JSON.parse(publicServeJsonRaw) as {
      redirects: Array<{ source: string; destination: string; type: number }>;
      rewrites: Array<{ source: string; destination: string }>;
      headers: Array<{
        source: string;
        headers: Array<{ key: string; value: string }>;
      }>;
    };

    const jsonRule = serveConfig.headers.find((entry) => entry.source === '/*.json');
    expect(jsonRule).toBeDefined();
    const headerMap = Object.fromEntries(
      (jsonRule?.headers ?? []).map((h) => [h.key, h.value])
    );
    expect(headerMap['Access-Control-Allow-Origin']).toBe('*');
    expect(headerMap['Cache-Control']).toBe('public, max-age=300');

    const redirectSources = new Set(serveConfig.redirects.map((r) => r.source));
    for (const legacy of [
      '/br',
      '/br/:path*',
      '/models',
      '/modeles',
      '/fr/models',
      '/en/models',
      '/cloud',
      '/api',
      '/about',
      '/qui-sommes-nous',
      '/translate',
      '/traduire',
      '/troer',
    ]) {
      expect(redirectSources.has(legacy), `missing 301 redirect for ${legacy}`).toBe(true);
    }
  });
});
