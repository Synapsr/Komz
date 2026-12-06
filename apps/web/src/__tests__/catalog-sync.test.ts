/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import canonicalCatalogRaw from '../../../../models/catalog.json?raw';
import publicCatalogRaw from '../../public/catalog.json?raw';
import publicModelsCatalogRaw from '../../public/models-catalog.json?raw';
import publicServeJsonRaw from '../../public/serve.json?raw';

const publicModelsEntries = import.meta.glob('/public/models/**/*', { query: '?raw' });

describe('catalog synchronization and static serving config', () => {
  it('keeps models/catalog.json and apps/web/public/catalog.json strictly byte-identical', () => {
    expect(publicCatalogRaw).toBe(canonicalCatalogRaw);
    expect(JSON.parse(publicCatalogRaw)).toEqual(JSON.parse(canonicalCatalogRaw));
  });

  it('publishes valid Breton v4 packs in catalog.json with Komz naming', () => {
    const catalog = JSON.parse(canonicalCatalogRaw) as {
      version: number;
      packs: Array<{ id: string; language: string; downloadSize?: number; huggingfaceUrl?: string }>;
    };

    expect(catalog.version).toBe(1);
    const packIds = catalog.packs.map((pack) => pack.id);
    expect(packIds).toContain('komz-mini-v4');
    expect(packIds).toContain('komz-pro-v4');
    expect(packIds).not.toContain('komz-mini-v3');
    expect(packIds).not.toContain('komz-pro-v3');

    const miniPack = catalog.packs.find((pack) => pack.id === 'komz-mini-v4');
    expect(miniPack?.downloadSize).toBe(177807530);

    const proPack = catalog.packs.find((pack) => pack.id === 'komz-pro-v4');
    expect(proPack?.downloadSize).toBe(922657650);

    for (const pack of catalog.packs) {
      expect(pack.language).toBe('br');
      expect(pack.huggingfaceUrl).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/komz-/);
    }
  });

  it('publishes valid models-catalog.json with zero legacy branding or local paths', () => {
    const legacyPattern = new RegExp(['lumy', 'br'].join('-?'), 'i');
    const privatePathPattern = /\/home\/[a-zA-Z0-9._-]+/;

    expect(legacyPattern.test(publicModelsCatalogRaw)).toBe(false);
    expect(privatePathPattern.test(publicModelsCatalogRaw)).toBe(false);

    const parsed = JSON.parse(publicModelsCatalogRaw) as {
      brand: string;
      huggingface_collection: string;
      models: Array<{ id: string; status: string; recommended: boolean; huggingface_url?: string }>;
    };
    expect(parsed.brand).toBe('Komz');
    expect(parsed.huggingface_collection).toMatch(/^https:\/\/huggingface\.co\/collections\/Synapsr\//);

    const available = parsed.models.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['komz-mini-v4', 'komz-pro-v4', 'komz-max-v4']);
    for (const model of available) {
      expect(model.huggingface_url).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/komz-/);
    }

    const legacy = parsed.models.filter((m) => m.status === 'legacy');
    expect(legacy.map((m) => m.id)).toContain('komz-mini-v3');
    expect(legacy.map((m) => m.id)).toContain('komz-pro-v3');
    expect(legacy.find((m) => m.id === 'komz-mini-v3')?.recommended).toBe(false);
    expect(legacy.find((m) => m.id === 'komz-pro-v3')?.recommended).toBe(false);
  });

  it('never creates apps/web/public/models/ (would collide with /models SPA route)', () => {
    expect(Object.keys(publicModelsEntries)).toHaveLength(0);
  });

  it('configures CORS and cache headers on /*.json in apps/web/public/serve.json', () => {
    const serveConfig = JSON.parse(publicServeJsonRaw) as {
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
  });
});
