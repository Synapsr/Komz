import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { ServerConfig } from '../src/config.js';
import { FeedbackDatabase, type TelemetryStats } from '../src/db/sqlite.js';
import type { Logger } from '../src/logger.js';
import { LocalBlobStorage } from '../src/storage/local.js';

function createTestConfig(tmpDir: string, overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    databasePath: path.join(tmpDir, 'test.sqlite'),
    storageBackend: 'local',
    storageLocalDir: path.join(tmpDir, 'storage'),
    adminToken: 'super-secret-admin-token',
    trustProxy: true,
    maxAudioBytes: 25 * 1024 * 1024,
    maxDurationSeconds: 13 * 60,
    maxTextLength: 50_000,
    rateLimitWindowMs: 60 * 60 * 1000,
    rateLimitIpMax: 30,
    rateLimitClientMax: 30,
    rateLimitTelemetryIpMax: 300,
    logLevel: 'silent',
    ...overrides,
  };
}

function postTelemetry(
  app: ReturnType<typeof createApp>,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return app.request('/v1/telemetry', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('Anonymous Telemetry API', () => {
  let tmpDir: string;
  let db: FeedbackDatabase;
  let storage: LocalBlobStorage;
  let config: ServerConfig;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'komz-telemetry-test-'));
    config = createTestConfig(tmpDir);
    db = new FeedbackDatabase(config.databasePath);
    storage = new LocalBlobStorage(config.storageLocalDir);
  });

  afterEach(async () => {
    db.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('POST /v1/telemetry accepts valid model_download events with 202 and applies defaults', async () => {
    const app = createApp({ config, db, storage });

    const res1 = await postTelemetry(app, {
      event: 'model_download',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0.0',
      platform: 'macos',
      appVersion: '0.4.0',
      success: true,
      durationMs: 12345.6,
    });
    expect(res1.status).toBe(202);
    expect(await res1.json()).toEqual({ ok: true });

    const res2 = await postTelemetry(app, {
      event: 'model_download',
      modelId: 'komz-mini-v4',
      platform: 'ios',
      appVersion: '0.4.0',
    });
    expect(res2.status).toBe(202);
    expect(await res2.json()).toEqual({ ok: true });

    const res3 = await postTelemetry(app, {
      event: 'model_download',
      modelId: 'komz-mini-v4',
      modelVersion: null,
      platform: 'android',
      appVersion: '0.4.0',
      success: false,
      durationMs: 0,
    });
    expect(res3.status).toBe(202);

    const { items, total } = db.listTelemetryEvents();
    expect(total).toBe(3);

    // Most recent first
    expect(items[0]).toMatchObject({
      event: 'model_download',
      modelId: 'komz-mini-v4',
      modelVersion: null,
      platform: 'android',
      appVersion: '0.4.0',
      source: null,
      success: false,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: 0,
    });
    expect(items[1]).toMatchObject({
      event: 'model_download',
      modelId: 'komz-mini-v4',
      modelVersion: null,
      platform: 'ios',
      appVersion: '0.4.0',
      source: null,
      success: true,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: null,
    });
    expect(items[2]).toMatchObject({
      event: 'model_download',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0.0',
      platform: 'macos',
      appVersion: '0.4.0',
      source: null,
      success: true,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: 12346,
    });
  });

  it('POST /v1/telemetry accepts valid transcription events with 202 and rounds durations', async () => {
    const app = createApp({ config, db, storage });

    const res1 = await postTelemetry(app, {
      event: 'transcription',
      modelId: 'Synapsr/komz-pro-v4',
      modelVersion: '4.0',
      platform: 'linux',
      appVersion: '0.4.1',
      source: 'mic',
      audioDurationMs: 15250.4,
      inferenceDurationMs: 840.7,
    });
    expect(res1.status).toBe(202);
    expect(await res1.json()).toEqual({ ok: true });

    const res2 = await postTelemetry(app, {
      event: 'transcription',
      modelId: 'komz-mini-v4',
      platform: 'windows',
      appVersion: '0.4.1',
      source: 'import',
      audioDurationMs: 86_400_000,
    });
    expect(res2.status).toBe(202);

    const { items, total } = db.listTelemetryEvents();
    expect(total).toBe(2);

    expect(items[0]).toMatchObject({
      event: 'transcription',
      modelId: 'komz-mini-v4',
      modelVersion: null,
      platform: 'windows',
      appVersion: '0.4.1',
      source: 'import',
      success: null,
      audioDurationMs: 86_400_000,
      inferenceDurationMs: null,
      downloadDurationMs: null,
    });
    expect(items[1]).toMatchObject({
      event: 'transcription',
      modelId: 'Synapsr/komz-pro-v4',
      modelVersion: '4.0',
      platform: 'linux',
      appVersion: '0.4.1',
      source: 'mic',
      success: null,
      audioDurationMs: 15250,
      inferenceDurationMs: 841,
      downloadDurationMs: null,
    });
  });

  it('strictly rejects unknown or personal fields (clientId, transcript, deviceId, etc.) with 400', async () => {
    const app = createApp({ config, db, storage });

    const forbiddenPayloads: Array<Record<string, unknown>> = [
      {
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        clientId: '123e4567-e89b-12d3-a456-426614174000',
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 5000,
        transcript: "Demat deoc'h",
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'android',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 5000,
        deviceId: 'pixel-9-abc',
      },
      {
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'macos',
        appVersion: '0.4.0',
        ip: '203.0.113.5',
      },
      {
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'macos',
        appVersion: '0.4.0',
        audioDurationMs: 1000,
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'macos',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 1000,
        success: true,
      },
    ];

    for (const payload of forbiddenPayloads) {
      const res = await postTelemetry(app, payload);
      expect(res.status).toBe(400);
      const json = (await res.json()) as { error: string; issues?: unknown[] };
      expect(json.error).toBe('invalid_telemetry_payload');
      expect(Array.isArray(json.issues)).toBe(true);
    }

    expect(db.listTelemetryEvents().total).toBe(0);
  });

  it('rejects malformed payloads, invalid fields, wrong content-type, and bodies > 8 KiB', async () => {
    const app = createApp({ config, db, storage });

    // Non-JSON content-type
    const wrongCt = await app.request('/v1/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
      }),
    });
    expect(wrongCt.status).toBe(400);

    // Invalid JSON
    const badJson = await postTelemetry(app, '{not valid json');
    expect(badJson.status).toBe(400);
    expect(((await badJson.json()) as { error: string }).error).toBe('invalid_telemetry_payload');

    // Invalid schema cases
    const invalidPayloads: unknown[] = [
      {},
      { event: 'unknown_event', modelId: 'komz-mini-v4', platform: 'ios', appVersion: '0.4.0' },
      { event: 'model_download', modelId: 'bad model id!', platform: 'ios', appVersion: '0.4.0' },
      { event: 'model_download', modelId: 'komz-mini-v4', platform: 'web', appVersion: '0.4.0' },
      {
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        durationMs: -1,
      },
      {
        event: 'model_download',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        durationMs: 3_600_001,
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'stream',
        audioDurationMs: 1000,
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: -10,
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 86_400_001,
      },
      {
        event: 'transcription',
        modelId: 'komz-mini-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 1000,
        inferenceDurationMs: 3_600_001,
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await postTelemetry(app, payload);
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe('invalid_telemetry_payload');
    }

    // Body > 8 KiB -> 413
    const oversized = JSON.stringify({
      event: 'model_download',
      modelId: 'komz-mini-v4',
      platform: 'ios',
      appVersion: '0.4.0',
      padding: 'x'.repeat(9 * 1024),
    });
    const tooLarge = await postTelemetry(app, oversized);
    expect(tooLarge.status).toBe(413);

    expect(db.listTelemetryEvents().total).toBe(0);
  });

  it('never logs IP addresses or User-Agent headers on telemetry ingestion', async () => {
    const logged: Array<{ event: string; fields?: Record<string, unknown> }> = [];
    const captureLogger: Logger = {
      debug: (event, fields) => logged.push({ event, fields }),
      info: (event, fields) => logged.push({ event, fields }),
      warn: (event, fields) => logged.push({ event, fields }),
      error: (event, fields) => logged.push({ event, fields }),
    };

    const app = createApp({ config, db, storage, logger: captureLogger });
    const res = await postTelemetry(
      app,
      {
        event: 'transcription',
        modelId: 'komz-pro-v4',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        audioDurationMs: 4200,
      },
      {
        'X-Forwarded-For': '198.51.100.77',
        'User-Agent': 'Komz-Secret-UA/1.2',
      },
    );
    expect(res.status).toBe(202);

    const serialized = JSON.stringify(logged);
    expect(serialized).not.toContain('198.51.100.77');
    expect(serialized).not.toContain('Komz-Secret-UA');
  });

  it('enforces dedicated in-memory IP rate limit on POST /v1/telemetry with 429 and Retry-After', async () => {
    const rlConfig = createTestConfig(tmpDir, {
      rateLimitTelemetryIpMax: 3,
      rateLimitWindowMs: 60_000,
    });
    const app = createApp({ config: rlConfig, db, storage });

    const payload = {
      event: 'model_download',
      modelId: 'komz-mini-v4',
      platform: 'ios',
      appVersion: '0.4.0',
    };

    for (let i = 0; i < 3; i++) {
      const r = await postTelemetry(app, payload, { 'X-Forwarded-For': '203.0.113.50' });
      expect(r.status).toBe(202);
    }

    const blocked = await postTelemetry(app, payload, { 'X-Forwarded-For': '203.0.113.50' });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
    expect(((await blocked.json()) as { error: string }).error).toBe('rate_limit_exceeded');

    // Different IP is unaffected
    const otherIp = await postTelemetry(app, payload, { 'X-Forwarded-For': '203.0.113.51' });
    expect(otherIp.status).toBe(202);
  });

  it('protects admin telemetry endpoints with adminAuthMiddleware (503 / 401)', async () => {
    const noAdminApp = createApp({
      config: createTestConfig(tmpDir, { adminToken: undefined }),
      db,
      storage,
    });
    expect((await noAdminApp.request('/v1/admin/telemetry/stats')).status).toBe(503);
    expect((await noAdminApp.request('/v1/admin/telemetry/events')).status).toBe(503);

    const app = createApp({ config, db, storage });
    expect((await app.request('/v1/admin/telemetry/stats')).status).toBe(401);
    expect((await app.request('/v1/admin/telemetry/events')).status).toBe(401);
    expect(
      (
        await app.request('/v1/admin/telemetry/stats', {
          headers: { Authorization: 'Bearer wrong-token' },
        })
      ).status,
    ).toBe(401);
  });

  it('GET /v1/admin/telemetry/stats returns aggregated metrics, breakdowns, daily series, and supports filters', async () => {
    const app = createApp({ config, db, storage });
    const authHeaders = { Authorization: `Bearer ${config.adminToken}` };

    // Empty database check
    const emptyRes = await app.request('/v1/admin/telemetry/stats', { headers: authHeaders });
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      totalEvents: 0,
      modelDownloads: {
        total: 0,
        succeeded: 0,
        failed: 0,
        byModel: {},
        byPlatform: {},
      },
      transcriptions: {
        total: 0,
        totalAudioDurationMs: 0,
        totalAudioMinutes: 0,
        averageAudioDurationMs: 0,
        totalInferenceDurationMs: 0,
        byModel: {},
        byPlatform: {},
        bySource: {},
      },
      daily: [],
      oldestCreatedAt: null,
      newestCreatedAt: null,
    });

    // Seed events across several days
    const now = new Date();
    const isoDaysAgo = (daysAgo: number, hour = 12): string => {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo, hour, 0, 0),
      );
      return d.toISOString();
    };

    const tOld = isoDaysAgo(40, 10);
    const tDay2 = isoDaysAgo(2, 10);
    const tDay2Later = isoDaysAgo(2, 14);
    const tToday1 = isoDaysAgo(0, 9);
    const tToday2 = isoDaysAgo(0, 11);
    const tToday3 = isoDaysAgo(0, 13);

    db.insertTelemetryEvent({
      event: 'model_download',
      modelId: 'komz-mini-v4',
      modelVersion: '4.0',
      platform: 'ios',
      appVersion: '0.4.0',
      source: null,
      success: true,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: 4000,
      createdAt: tOld,
    });
    db.insertTelemetryEvent({
      event: 'model_download',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0',
      platform: 'macos',
      appVersion: '0.4.0',
      source: null,
      success: true,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: 12000,
      createdAt: tDay2,
    });
    db.insertTelemetryEvent({
      event: 'model_download',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0',
      platform: 'android',
      appVersion: '0.4.0',
      source: null,
      success: false,
      audioDurationMs: null,
      inferenceDurationMs: null,
      downloadDurationMs: 1500,
      createdAt: tToday1,
    });
    db.insertTelemetryEvent({
      event: 'transcription',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0',
      platform: 'macos',
      appVersion: '0.4.0',
      source: 'mic',
      success: null,
      audioDurationMs: 60_000,
      inferenceDurationMs: 2_000,
      downloadDurationMs: null,
      createdAt: tDay2Later,
    });
    db.insertTelemetryEvent({
      event: 'transcription',
      modelId: 'komz-pro-v4',
      modelVersion: '4.0',
      platform: 'ios',
      appVersion: '0.4.0',
      source: 'import',
      success: null,
      audioDurationMs: 30_000,
      inferenceDurationMs: 1_500,
      downloadDurationMs: null,
      createdAt: tToday2,
    });
    db.insertTelemetryEvent({
      event: 'transcription',
      modelId: 'komz-mini-v4',
      modelVersion: '4.0',
      platform: 'ios',
      appVersion: '0.4.0',
      source: 'mic',
      success: null,
      audioDurationMs: 90_000,
      inferenceDurationMs: null,
      downloadDurationMs: null,
      createdAt: tToday3,
    });

    // Unfiltered stats (default days=30 -> excludes 40-day-old event from daily)
    const statsRes = await app.request('/v1/admin/telemetry/stats', { headers: authHeaders });
    expect(statsRes.status).toBe(200);
    const stats = (await statsRes.json()) as TelemetryStats;

    expect(stats.totalEvents).toBe(6);
    expect(stats.oldestCreatedAt).toBe(tOld);
    expect(stats.newestCreatedAt).toBe(tToday3);

    expect(stats.modelDownloads).toEqual({
      total: 3,
      succeeded: 2,
      failed: 1,
      byModel: { 'komz-mini-v4': 1, 'komz-pro-v4': 2 },
      byPlatform: { ios: 1, macos: 1, android: 1 },
    });

    expect(stats.transcriptions).toEqual({
      total: 3,
      totalAudioDurationMs: 180_000,
      totalAudioMinutes: 3,
      averageAudioDurationMs: 60_000,
      totalInferenceDurationMs: 3_500,
      byModel: {
        'komz-pro-v4': { count: 2, audioDurationMs: 90_000 },
        'komz-mini-v4': { count: 1, audioDurationMs: 90_000 },
      },
      byPlatform: {
        macos: { count: 1, audioDurationMs: 60_000 },
        ios: { count: 2, audioDurationMs: 120_000 },
      },
      bySource: {
        mic: { count: 2, audioDurationMs: 150_000 },
        import: { count: 1, audioDurationMs: 30_000 },
      },
    });

    // Default daily window (30 days): only day2 and today (sorted ascending)
    expect(stats.daily).toEqual([
      {
        date: tDay2.slice(0, 10),
        downloads: 1,
        transcriptions: 1,
        audioDurationMs: 60_000,
      },
      {
        date: tToday1.slice(0, 10),
        downloads: 1,
        transcriptions: 2,
        audioDurationMs: 120_000,
      },
    ]);

    // Filter with days=1 -> daily includes only today
    const days1Res = await app.request('/v1/admin/telemetry/stats?days=1', { headers: authHeaders });
    expect(days1Res.status).toBe(200);
    const days1 = (await days1Res.json()) as TelemetryStats;
    expect(days1.daily).toEqual([
      {
        date: tToday1.slice(0, 10),
        downloads: 1,
        transcriptions: 2,
        audioDurationMs: 120_000,
      },
    ]);

    // Filter with days=60 -> daily includes 40-day-old event too
    const days60Res = await app.request('/v1/admin/telemetry/stats?days=60', {
      headers: authHeaders,
    });
    expect(days60Res.status).toBe(200);
    const days60 = (await days60Res.json()) as TelemetryStats;
    expect(days60.daily).toHaveLength(3);
    expect(days60.daily[0]).toEqual({
      date: tOld.slice(0, 10),
      downloads: 1,
      transcriptions: 0,
      audioDurationMs: 0,
    });

    // Filter by platform and modelId
    const filteredRes = await app.request(
      '/v1/admin/telemetry/stats?platform=ios&modelId=komz-mini-v4',
      { headers: authHeaders },
    );
    expect(filteredRes.status).toBe(200);
    const filtered = (await filteredRes.json()) as TelemetryStats;
    expect(filtered.totalEvents).toBe(2);
    expect(filtered.modelDownloads.total).toBe(1);
    expect(filtered.transcriptions.total).toBe(1);
    expect(filtered.transcriptions.totalAudioDurationMs).toBe(90_000);

    // Filter by since/until range
    const rangeRes = await app.request(
      `/v1/admin/telemetry/stats?since=${encodeURIComponent(tDay2)}&until=${encodeURIComponent(tDay2Later)}`,
      { headers: authHeaders },
    );
    expect(rangeRes.status).toBe(200);
    const rangeStats = (await rangeRes.json()) as TelemetryStats;
    expect(rangeStats.totalEvents).toBe(2);
    expect(rangeStats.daily).toEqual([
      {
        date: tDay2.slice(0, 10),
        downloads: 1,
        transcriptions: 1,
        audioDurationMs: 60_000,
      },
    ]);

    // Invalid query params -> 400
    expect(
      (await app.request('/v1/admin/telemetry/stats?platform=invalid', { headers: authHeaders }))
        .status,
    ).toBe(400);
    expect(
      (await app.request('/v1/admin/telemetry/stats?days=0', { headers: authHeaders })).status,
    ).toBe(400);
  });

  it('GET /v1/admin/telemetry/events returns paginated most-recent events with filters', async () => {
    const app = createApp({ config, db, storage });
    const authHeaders = { Authorization: `Bearer ${config.adminToken}` };

    const timestamps = [
      '2026-12-01T10:00:00.000Z',
      '2026-12-02T10:00:00.000Z',
      '2026-12-03T10:00:00.000Z',
      '2026-12-04T10:00:00.000Z',
      '2026-12-05T10:00:00.000Z',
    ];

    const inserted = [
      db.insertTelemetryEvent({
        event: 'model_download',
        modelId: 'komz-mini-v4',
        modelVersion: '4.0',
        platform: 'ios',
        appVersion: '0.4.0',
        source: null,
        success: true,
        audioDurationMs: null,
        inferenceDurationMs: null,
        downloadDurationMs: 3000,
        createdAt: timestamps[0],
      }),
      db.insertTelemetryEvent({
        event: 'transcription',
        modelId: 'komz-mini-v4',
        modelVersion: '4.0',
        platform: 'ios',
        appVersion: '0.4.0',
        source: 'mic',
        success: null,
        audioDurationMs: 5000,
        inferenceDurationMs: 400,
        downloadDurationMs: null,
        createdAt: timestamps[1],
      }),
      db.insertTelemetryEvent({
        event: 'transcription',
        modelId: 'komz-pro-v4',
        modelVersion: '4.0',
        platform: 'android',
        appVersion: '0.4.0',
        source: 'import',
        success: null,
        audioDurationMs: 12000,
        inferenceDurationMs: 900,
        downloadDurationMs: null,
        createdAt: timestamps[2],
      }),
      db.insertTelemetryEvent({
        event: 'model_download',
        modelId: 'komz-pro-v4',
        modelVersion: '4.0',
        platform: 'macos',
        appVersion: '0.4.0',
        source: null,
        success: false,
        audioDurationMs: null,
        inferenceDurationMs: null,
        downloadDurationMs: 1200,
        createdAt: timestamps[3],
      }),
      db.insertTelemetryEvent({
        event: 'transcription',
        modelId: 'komz-pro-v4',
        modelVersion: '4.0',
        platform: 'macos',
        appVersion: '0.4.0',
        source: 'mic',
        success: null,
        audioDurationMs: 8000,
        inferenceDurationMs: 600,
        downloadDurationMs: null,
        createdAt: timestamps[4],
      }),
    ];

    // Paginated page 1 (limit=2, offset=0) -> newest 2
    const page1Res = await app.request('/v1/admin/telemetry/events?limit=2&offset=0', {
      headers: authHeaders,
    });
    expect(page1Res.status).toBe(200);
    const page1 = (await page1Res.json()) as {
      items: Array<{ id: number }>;
      total: number;
      limit: number;
      offset: number;
    };
    expect(page1.total).toBe(5);
    expect(page1.limit).toBe(2);
    expect(page1.offset).toBe(0);
    expect(page1.items.map((i) => i.id)).toEqual([inserted[4]!.id, inserted[3]!.id]);

    // Paginated page 2 (limit=2, offset=2)
    const page2Res = await app.request('/v1/admin/telemetry/events?limit=2&offset=2', {
      headers: authHeaders,
    });
    expect(page2Res.status).toBe(200);
    const page2 = (await page2Res.json()) as { items: Array<{ id: number }>; total: number };
    expect(page2.total).toBe(5);
    expect(page2.items.map((i) => i.id)).toEqual([inserted[2]!.id, inserted[1]!.id]);

    // Filter by event + modelId + since + until
    const filteredRes = await app.request(
      '/v1/admin/telemetry/events?event=transcription&modelId=komz-pro-v4&since=2026-12-03T00:00:00Z&until=2026-12-04T00:00:00Z',
      { headers: authHeaders },
    );
    expect(filteredRes.status).toBe(200);
    const filtered = (await filteredRes.json()) as { items: Array<{ id: number }>; total: number };
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.id).toBe(inserted[2]!.id);

    // Invalid query params -> 400
    expect(
      (await app.request('/v1/admin/telemetry/events?event=bad', { headers: authHeaders })).status,
    ).toBe(400);
    expect(
      (await app.request('/v1/admin/telemetry/events?limit=501', { headers: authHeaders })).status,
    ).toBe(400);
    expect(
      (await app.request('/v1/admin/telemetry/events?limit=0', { headers: authHeaders })).status,
    ).toBe(400);
    expect(
      (await app.request('/v1/admin/telemetry/events?offset=-1', { headers: authHeaders })).status,
    ).toBe(400);
  });
});
