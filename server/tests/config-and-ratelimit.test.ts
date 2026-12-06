import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { InMemoryRateLimiter } from '../src/middleware/rate-limit.js';

describe('loadConfig', () => {
  it('loads sensible local defaults', () => {
    const cfg = loadConfig({});
    expect(cfg.port).toBe(3000);
    expect(cfg.storageBackend).toBe('local');
    expect(cfg.maxAudioBytes).toBe(25 * 1024 * 1024);
    expect(cfg.maxDurationSeconds).toBe(780);
    expect(cfg.rateLimitIpMax).toBe(30);
    expect(cfg.rateLimitClientMax).toBe(30);
    expect(cfg.rateLimitTelemetryIpMax).toBe(300);
    expect(cfg.trustProxy).toBe(false);
    expect(cfg.adminToken).toBeUndefined();
  });

  it('requires S3_BUCKET when STORAGE_BACKEND=s3', () => {
    expect(() => loadConfig({ STORAGE_BACKEND: 's3' })).toThrow(/S3_BUCKET/);
  });

  it('parses S3 configuration cleanly', () => {
    const cfg = loadConfig({
      STORAGE_BACKEND: 's3',
      S3_BUCKET: 'komz-prod',
      S3_REGION: 'fr-par',
      S3_ENDPOINT: 'https://s3.fr-par.scw.cloud',
      S3_PREFIX: '/feedback/',
      TRUST_PROXY: 'true',
      ADMIN_TOKEN: 'secret',
    });
    expect(cfg.storageBackend).toBe('s3');
    expect(cfg.s3).toEqual({
      bucket: 'komz-prod',
      region: 'fr-par',
      endpoint: 'https://s3.fr-par.scw.cloud',
      accessKeyId: undefined,
      secretAccessKey: undefined,
      forcePathStyle: true,
      prefix: 'feedback',
    });
    expect(cfg.trustProxy).toBe(true);
    expect(cfg.adminToken).toBe('secret');
  });

  it('rejects invalid PORT', () => {
    expect(() => loadConfig({ PORT: 'not-a-number' })).toThrow(/PORT/);
  });
});

describe('InMemoryRateLimiter', () => {
  it('blocks once maxRequests is hit and allows again after the window elapses', () => {
    let now = 1_000_000;
    const limiter = new InMemoryRateLimiter({
      windowMs: 10_000,
      maxRequests: 2,
      now: () => now,
    });

    expect(limiter.consume('ip-1').allowed).toBe(true);
    now += 1_000;
    expect(limiter.consume('ip-1').allowed).toBe(true);

    const blocked = limiter.consume('ip-1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(9);

    // Advance past the first request timestamp
    now += 9_001;
    expect(limiter.consume('ip-1').allowed).toBe(true);
  });
});
