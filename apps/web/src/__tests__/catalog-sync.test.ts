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
      updated_at: string;
      huggingface_collection: string;
      huggingface_org: string;
      models: Array<{ id: string; status: string; recommended: boolean; huggingface_url?: string }>;
      tts_models: Array<{ id: string; status: string; huggingface_url: string }>;
      translation_models: Array<{ id: string; status: string; huggingface_url: string }>;
      bouquet_benchmark_suite: { leaderboard: Array<{ id: string; chrf: number }> };
      translation_benchmark_suite: {
        leaderboard: Array<{ id: string; global_chrf: number }>;
      };
    };
    expect(parsed.brand).toBe('Komz');
    expect(parsed.updated_at).toBe('2026-12-15');
    expect(parsed.huggingface_collection).toMatch(/^https:\/\/huggingface\.co\/collections\/Synapsr\//);
    expect(parsed.huggingface_org).toBe('https://huggingface.co/Synapsr');
    expect(publicModelsCatalogRaw).not.toMatch(/DeepL/i);

    const available = parsed.models.filter((m) => m.status === 'available');
    expect(available.map((m) => m.id)).toEqual(['komz-mini-v0.5', 'komz-pro-v0.5', 'komz-max-v1']);
    for (const model of available) {
      expect(model.huggingface_url).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/komz-/);
    }

    const availableTts = parsed.tts_models.filter((m) => m.status === 'available');
    expect(availableTts.map((m) => m.id)).toEqual(['komz-tts-max-v1', 'komz-tts-mini-v0.2']);
    const legacyTts = parsed.tts_models.filter((m) => m.status === 'legacy');
    expect(legacyTts.map((m) => m.id)).toEqual(['komz-tts-max-v0.1', 'komz-tts-mini-v0.1']);
    for (const tts of parsed.tts_models) {
      expect(tts.huggingface_url).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/komz-tts-/);
    }

    const availableTroer = parsed.translation_models.filter((m) => m.status === 'available');
    expect(availableTroer.map((m) => m.id)).toEqual([
      'troer-max-v0.5',
      'troer-pro-v0.2',
      'troer-mini-v0.2',
    ]);
    const legacyTroer = parsed.translation_models.filter((m) => m.status === 'legacy');
    expect(legacyTroer.map((m) => m.id)).toEqual([
      'troer-max-v0.4',
      'troer-pro-v0.1',
      'troer-max-v0.3',
    ]);
    for (const tr of parsed.translation_models) {
      expect(tr.huggingface_url).toMatch(/^https:\/\/huggingface\.co\/Synapsr\/troer-/);
    }
    expect(parsed.bouquet_benchmark_suite.leaderboard[0]?.id).toBe('troer-max-v0.5');
    expect(parsed.bouquet_benchmark_suite.leaderboard[0]?.chrf).toBe(44.86);
    expect(parsed.translation_benchmark_suite.leaderboard[0]?.id).toBe('troer-max-v0.5');
    expect(parsed.translation_benchmark_suite.leaderboard[0]?.global_chrf).toBe(59.42);

    const legacy = parsed.models.filter((m) => m.status === 'legacy');
    expect(legacy.map((m) => m.id)).toContain('komz-max-v0.5');
    expect(legacy.map((m) => m.id)).toContain('komz-pro-v0.4');
    expect(legacy.map((m) => m.id)).toContain('komz-mini-v0.4');
    expect(legacy.map((m) => m.id)).toContain('komz-mini-v0.3');
    expect(legacy.map((m) => m.id)).toContain('komz-pro-v0.3');
    for (const oldModel of legacy) {
      expect(oldModel.recommended).toBe(false);
    }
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
