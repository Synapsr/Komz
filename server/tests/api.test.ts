import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import type { ServerConfig } from '../src/config.js';
import { FeedbackDatabase } from '../src/db/sqlite.js';
import { exportToDirectory } from '../src/export/huggingface.js';
import type { Logger } from '../src/logger.js';
import { LocalBlobStorage } from '../src/storage/local.js';
import { makeFeedbackFormData, makeMetadata, makeWavBuffer } from './helpers.js';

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
    logLevel: 'silent',
    ...overrides,
  };
}

function parseTarEntries(tarBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 512 <= tarBuffer.length) {
    const header = tarBuffer.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) break;
    const rawName = header.subarray(0, 100).toString('utf8');
    const name = rawName.split('\0')[0] ?? '';
    const sizeOctal = header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim();
    const size = parseInt(sizeOctal, 8);
    const dataStart = offset + 512;
    const data = Buffer.from(tarBuffer.subarray(dataStart, dataStart + size));
    entries.set(name, data);
    const padded = Math.ceil(size / 512) * 512;
    offset = dataStart + padded;
  }
  return entries;
}

describe('Komz Feedback Server API contract', () => {
  let tmpDir: string;
  let db: FeedbackDatabase;
  let storage: LocalBlobStorage;
  let config: ServerConfig;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'komz-api-test-'));
    config = createTestConfig(tmpDir);
    db = new FeedbackDatabase(config.databasePath);
    storage = new LocalBlobStorage(config.storageLocalDir);
  });

  afterEach(async () => {
    db.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('GET /v1/health returns 200 { ok: true }', async () => {
    const app = createApp({ config, db, storage });
    const res = await app.request('/v1/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('POST /v1/feedback accepts valid upload, preserves exact UTF-8 Breton text, and stores audio + metadata', async () => {
    const app = createApp({ config, db, storage });
    const wav = makeWavBuffer({ durationSeconds: 0.75 });
    const meta = makeMetadata({
      rating: 'bad',
      transcript: "  Demat deoc'h ! ",
      correctedText: "  Demat deoc'h, penaos emañ ar bed ? Ñ ù ê é è à  ",
    });

    const res = await app.request('/v1/feedback', {
      method: 'POST',
      headers: {
        'Idempotency-Key': crypto.randomUUID(),
        'X-Forwarded-For': '203.0.113.10',
        'User-Agent': 'Komz-iOS/0.1.0',
      },
      body: makeFeedbackFormData(wav, meta),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string };
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);

    // Verify SQLite row preserves exact text (no trimming, no lowercasing)
    const row = db.findById(body.id);
    expect(row).not.toBeNull();
    expect(row?.transcript).toBe("  Demat deoc'h ! ");
    expect(row?.correctedText).toBe("  Demat deoc'h, penaos emañ ar bed ? Ñ ù ê é è à  ");
    expect(row?.wavDurationMs).toBe(750);

    // Verify stored audio and metadata files exist and contain NO IP or User-Agent
    const storedAudio = await storage.get(`feedback/${body.id}/audio.wav`);
    expect(storedAudio?.equals(wav)).toBe(true);

    const storedMetaBuf = await storage.get(`feedback/${body.id}/metadata.json`);
    const storedMetaText = storedMetaBuf?.toString('utf8') ?? '';
    expect(storedMetaText).not.toContain('203.0.113.10');
    expect(storedMetaText).not.toContain('Komz-iOS');
    const storedMeta = JSON.parse(storedMetaText) as Record<string, unknown>;
    expect(storedMeta.id).toBe(body.id);
    expect(storedMeta.transcript).toBe("  Demat deoc'h ! ");
  });

  it('rejects submissions when consent.accepted is false (400)', async () => {
    const app = createApp({ config, db, storage });
    const wav = makeWavBuffer();
    const meta = makeMetadata({
      consent: {
        accepted: false,
        version: '2026-12-01',
        acceptedAt: '2026-12-02T20:00:00Z',
      },
    });

    const res = await app.request('/v1/feedback', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: makeFeedbackFormData(wav, meta),
    });

    expect(res.status).toBe(400);
    expect(db.stats().total).toBe(0);
  });

  it('rejects invalid rating enum and excessive text length (400)', async () => {
    const smallTextConfig = createTestConfig(tmpDir, { maxTextLength: 20 });
    const app = createApp({ config: smallTextConfig, db, storage });
    const wav = makeWavBuffer();

    const badRating = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(wav, makeMetadata({ rating: 'meh', transcript: 'ok' })),
    });
    expect(badRating.status).toBe(400);

    const longText = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(wav, makeMetadata({ transcript: 'a'.repeat(25) })),
    });
    expect(longText.status).toBe(400);
  });

  it('rejects bad WAV files (wrong header, stereo, wrong sample rate) with 400', async () => {
    const app = createApp({ config, db, storage });

    const notWav = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(Buffer.from('not a wav file at all'), makeMetadata()),
    });
    expect(notWav.status).toBe(400);

    const stereo = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(makeWavBuffer({ numChannels: 2 }), makeMetadata()),
    });
    expect(stereo.status).toBe(400);

    const wrongRate = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(makeWavBuffer({ sampleRate: 48_000 }), makeMetadata()),
    });
    expect(wrongRate.status).toBe(400);
  });

  it('rejects audio exceeding maxAudioBytes with 413', async () => {
    const tightConfig = createTestConfig(tmpDir, { maxAudioBytes: 4096 });
    const app = createApp({ config: tightConfig, db, storage });

    // ~16 KB WAV exceeds 4096 bytes
    const bigWav = makeWavBuffer({ durationSeconds: 0.5 });
    const res = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(bigWav, makeMetadata()),
    });
    expect(res.status).toBe(413);
  });

  it('deduplicates repeated Idempotency-Key with 200 and same id', async () => {
    const app = createApp({ config, db, storage });
    const key = crypto.randomUUID();
    const wav = makeWavBuffer();
    const meta = makeMetadata();

    const first = await app.request('/v1/feedback', {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: makeFeedbackFormData(wav, meta),
    });
    expect(first.status).toBe(201);
    const firstBody = (await first.json()) as { id: string };

    const second = await app.request('/v1/feedback', {
      method: 'POST',
      headers: { 'Idempotency-Key': key },
      body: makeFeedbackFormData(wav, meta),
    });
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as { id: string };
    expect(secondBody.id).toBe(firstBody.id);

    expect(db.stats().total).toBe(1);
  });

  it('enforces in-memory rate limits per IP and per clientId with 429 and Retry-After', async () => {
    const rlConfig = createTestConfig(tmpDir, {
      rateLimitIpMax: 2,
      rateLimitClientMax: 2,
      rateLimitWindowMs: 60_000,
    });
    const app = createApp({ config: rlConfig, db, storage });
    const wav = makeWavBuffer();

    // Two requests from same IP succeed
    for (let i = 0; i < 2; i++) {
      const r = await app.request('/v1/feedback', {
        method: 'POST',
        headers: { 'X-Forwarded-For': '198.51.100.1' },
        body: makeFeedbackFormData(wav, makeMetadata()),
      });
      expect(r.status).toBe(201);
    }

    // Third request from same IP -> 429 with Retry-After
    const ipBlocked = await app.request('/v1/feedback', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.1' },
      body: makeFeedbackFormData(wav, makeMetadata()),
    });
    expect(ipBlocked.status).toBe(429);
    expect(Number(ipBlocked.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);

    // Per-clientId rate limit across different IPs
    const sharedClientId = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const r = await app.request('/v1/feedback', {
        method: 'POST',
        headers: { 'X-Forwarded-For': `198.51.100.${10 + i}` },
        body: makeFeedbackFormData(wav, makeMetadata({ clientId: sharedClientId })),
      });
      expect(r.status).toBe(201);
    }

    const clientBlocked = await app.request('/v1/feedback', {
      method: 'POST',
      headers: { 'X-Forwarded-For': '198.51.100.99' },
      body: makeFeedbackFormData(wav, makeMetadata({ clientId: sharedClientId })),
    });
    expect(clientBlocked.status).toBe(429);
    expect(Number(clientBlocked.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);
  });

  it('never logs personal data (IP, User-Agent, transcript, clientId, admin token)', async () => {
    const logged: Array<{ event: string; fields?: Record<string, unknown> }> = [];
    const captureLogger: Logger = {
      debug: (event, fields) => logged.push({ event, fields }),
      info: (event, fields) => logged.push({ event, fields }),
      warn: (event, fields) => logged.push({ event, fields }),
      error: (event, fields) => logged.push({ event, fields }),
    };

    const app = createApp({ config, db, storage, logger: captureLogger });
    const secretClientId = crypto.randomUUID();
    const res = await app.request('/v1/feedback', {
      method: 'POST',
      headers: {
        'X-Forwarded-For': '192.0.2.42',
        'User-Agent': 'SecretAgent/9.9',
      },
      body: makeFeedbackFormData(
        makeWavBuffer(),
        makeMetadata({
          clientId: secretClientId,
          transcript: 'PRIVATE_SPOKEN_TEXT_12345',
          correctedText: 'PRIVATE_CORRECTED_TEXT_67890',
        }),
      ),
    });
    expect(res.status).toBe(201);

    const serialized = JSON.stringify(logged);
    expect(serialized).not.toContain('192.0.2.42');
    expect(serialized).not.toContain('SecretAgent');
    expect(serialized).not.toContain(secretClientId);
    expect(serialized).not.toContain('PRIVATE_SPOKEN_TEXT_12345');
    expect(serialized).not.toContain('PRIVATE_CORRECTED_TEXT_67890');
    expect(serialized).not.toContain('super-secret-admin-token');
  });

  it('protects admin endpoints, supports stats/list/delete/GDPR erasure, and exports HF datasets', async () => {
    // 1. Admin disabled when ADMIN_TOKEN is missing
    const noAdminApp = createApp({
      config: createTestConfig(tmpDir, { adminToken: undefined }),
      db,
      storage,
    });
    const disabledRes = await noAdminApp.request('/v1/admin/stats');
    expect(disabledRes.status).toBe(503);

    // 2. Admin auth rejection
    const app = createApp({ config, db, storage });
    expect((await app.request('/v1/admin/stats')).status).toBe(401);
    expect(
      (
        await app.request('/v1/admin/stats', {
          headers: { Authorization: 'Bearer wrong-token' },
        })
      ).status,
    ).toBe(401);

    const authHeaders = { Authorization: `Bearer ${config.adminToken}` };
    const clientA = crypto.randomUUID();
    const clientB = crypto.randomUUID();
    const wav1 = makeWavBuffer({ durationSeconds: 0.5 });
    const wav2 = makeWavBuffer({ durationSeconds: 1.0 });

    // Ingest 3 items (2 from clientA, 1 from clientB)
    const r1 = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(
        wav1,
        makeMetadata({
          clientId: clientA,
          rating: 'good',
          transcript: 'Bonjour le monde',
          correctedText: null,
          app: { platform: 'ios', version: '0.1.0' },
        }),
      ),
    });
    const id1 = ((await r1.json()) as { id: string }).id;

    const r2 = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(
        wav2,
        makeMetadata({
          clientId: clientA,
          rating: 'bad',
          transcript: 'Kenavo ar vech all',
          correctedText: "Kenavo ar wech all !",
          modelId: 'fr-parakeet-tdt-0.6b-v3-int8',
          app: { platform: 'linux', version: '0.1.0' },
        }),
      ),
    });
    const id2 = ((await r2.json()) as { id: string }).id;

    const r3 = await app.request('/v1/feedback', {
      method: 'POST',
      body: makeFeedbackFormData(
        wav1,
        makeMetadata({
          clientId: clientB,
          rating: 'good',
          transcript: 'Degemer mat',
          correctedText: null,
          app: { platform: 'android', version: '0.1.0' },
        }),
      ),
    });
    const id3 = ((await r3.json()) as { id: string }).id;

    // Stats check
    const statsRes = await app.request('/v1/admin/stats', { headers: authHeaders });
    expect(statsRes.status).toBe(200);
    const stats = (await statsRes.json()) as {
      total: number;
      byRating: Record<string, number>;
      byPlatform: Record<string, number>;
    };
    expect(stats.total).toBe(3);
    expect(stats.byRating).toEqual({ good: 2, bad: 1 });
    expect(stats.byPlatform).toEqual({ ios: 1, linux: 1, android: 1 });

    // List with filter
    const listRes = await app.request(`/v1/admin/feedback?clientId=${clientA}&limit=10`, {
      headers: authHeaders,
    });
    expect(listRes.status).toBe(200);
    const list = (await listRes.json()) as { items: Array<{ id: string }>; total: number };
    expect(list.total).toBe(2);
    expect(list.items.map((i) => i.id).sort()).toEqual([id1, id2].sort());

    // Directory export (Hugging Face audiofolder)
    const exportDir = path.join(tmpDir, 'hf-dataset');
    const expResult = await exportToDirectory(db, storage, exportDir);
    expect(expResult.exportedCount).toBe(3);
    expect(expResult.skippedMissingAudio).toBe(0);

    const jsonlRaw = await fs.readFile(path.join(exportDir, 'metadata.jsonl'), 'utf8');
    const rows = jsonlRaw
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(rows).toHaveLength(3);

    const row1 = rows.find((r) => r.file_name === `audio/${id1}.wav`);
    expect(row1).toMatchObject({
      file_name: `audio/${id1}.wav`,
      text: 'Bonjour le monde',
      transcript: 'Bonjour le monde',
      rating: 'good',
      model_id: 'fr-fastconformer-115m-int8',
      duration: 0.5,
      platform: 'ios',
    });
    expect(row1).not.toHaveProperty('client_id');
    expect(row1).not.toHaveProperty('clientId');

    const row2 = rows.find((r) => r.file_name === `audio/${id2}.wav`);
    expect(row2).toMatchObject({
      file_name: `audio/${id2}.wav`,
      text: 'Kenavo ar wech all !',
      transcript: 'Kenavo ar vech all',
      rating: 'bad',
      model_id: 'fr-parakeet-tdt-0.6b-v3-int8',
      duration: 1,
      platform: 'linux',
    });

    // Verify exported audio files match uploaded WAVs
    const exportedAudio2 = await fs.readFile(path.join(exportDir, 'audio', `${id2}.wav`));
    expect(exportedAudio2.equals(wav2)).toBe(true);

    // HTTP tar.gz export endpoint check
    const tarGzRes = await app.request('/v1/admin/export?rating=bad', { headers: authHeaders });
    expect(tarGzRes.status).toBe(200);
    expect(tarGzRes.headers.get('content-type')).toBe('application/gzip');
    const tarBuf = zlib.gunzipSync(Buffer.from(await tarGzRes.arrayBuffer()));
    const tarEntries = parseTarEntries(tarBuf);
    expect(tarEntries.has('metadata.jsonl')).toBe(true);
    expect(tarEntries.has(`audio/${id2}.wav`)).toBe(true);
    expect(tarEntries.has(`audio/${id1}.wav`)).toBe(false);
    expect(tarEntries.get(`audio/${id2}.wav`)?.equals(wav2)).toBe(true);

    // HTTP jsonl export endpoint check
    const jsonlRes = await app.request('/v1/admin/export?format=jsonl', { headers: authHeaders });
    expect(jsonlRes.status).toBe(200);
    const jsonlLines = (await jsonlRes.text()).trim().split('\n');
    expect(jsonlLines).toHaveLength(3);

    // Delete single record by id
    const delSingle = await app.request(`/v1/admin/feedback/${id3}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    expect(delSingle.status).toBe(200);
    expect(await storage.get(`feedback/${id3}/audio.wav`)).toBeNull();
    expect(db.findById(id3)).toBeNull();

    // GDPR erasure by clientId (deletes both id1 and id2 + their files)
    const gdprRes = await app.request(`/v1/admin/clients/${clientA}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    expect(gdprRes.status).toBe(200);
    expect(await gdprRes.json()).toEqual({ clientId: clientA, deletedCount: 2 });
    expect(db.stats().total).toBe(0);
    expect(await storage.get(`feedback/${id1}/audio.wav`)).toBeNull();
    expect(await storage.get(`feedback/${id2}/metadata.json`)).toBeNull();
  });
});
