import crypto from 'node:crypto';
import type { HttpBindings } from '@hono/node-server';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { ServerConfig } from './config.js';
import type {
  FeedbackDatabase,
  FeedbackRecord,
  ListFeedbackQuery,
  ListTelemetryEventsQuery,
  TelemetryStatsQuery,
} from './db/sqlite.js';
import { exportToTarGz, toHuggingFaceRow } from './export/huggingface.js';
import { createLogger, type Logger } from './logger.js';
import { adminAuthMiddleware } from './middleware/auth.js';
import { InMemoryRateLimiter } from './middleware/rate-limit.js';
import type { BlobStorage } from './storage/types.js';
import {
  PLATFORMS,
  RATINGS,
  createFeedbackMetadataSchema,
  idempotencyKeySchema,
  type Platform,
  type Rating,
} from './validation/metadata.js';
import {
  MAX_TELEMETRY_BODY_BYTES,
  TELEMETRY_EVENTS,
  telemetryEventSchema,
} from './validation/telemetry.js';
import { WavValidationError, validateWav } from './validation/wav.js';

export interface AppDependencies {
  config: ServerConfig;
  db: FeedbackDatabase;
  storage: BlobStorage;
  logger?: Logger;
  ipRateLimiter?: InMemoryRateLimiter;
  clientRateLimiter?: InMemoryRateLimiter;
  telemetryIpRateLimiter?: InMemoryRateLimiter;
}

type AppEnv = {
  Bindings: Partial<HttpBindings>;
};

// Allow up to 512 KiB of multipart headers + JSON metadata on top of maxAudioBytes
const MULTIPART_ENVELOPE_OVERHEAD_BYTES = 512 * 1024;

function extractClientIp(c: Context<AppEnv>, trustProxy: boolean): string {
  if (trustProxy) {
    const xff = c.req.header('x-forwarded-for');
    if (xff) {
      const first = xff.split(',')[0]?.trim();
      if (first) return first;
    }
    const realIp = c.req.header('x-real-ip')?.trim();
    if (realIp) return realIp;
  }
  const remote = c.env?.incoming?.socket?.remoteAddress;
  return remote && remote.length > 0 ? remote : 'local';
}

const adminFilterSchema = z.object({
  rating: z.enum(RATINGS).optional(),
  modelId: z.string().min(1).max(128).optional(),
  platform: z.enum(PLATFORMS).optional(),
  clientId: z.string().uuid().optional(),
  since: z.string().datetime({ offset: true }).optional(),
  until: z.string().datetime({ offset: true }).optional(),
});

const adminListQuerySchema = adminFilterSchema.extend({
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const adminTelemetryStatsQuerySchema = z.object({
  modelId: z.string().min(1).max(128).optional(),
  platform: z.enum(PLATFORMS).optional(),
  since: z.string().datetime({ offset: true }).optional(),
  until: z.string().datetime({ offset: true }).optional(),
  days: z.coerce.number().int().min(1).max(3650).optional(),
});

const adminTelemetryEventsQuerySchema = z.object({
  event: z.enum(TELEMETRY_EVENTS).optional(),
  modelId: z.string().min(1).max(128).optional(),
  platform: z.enum(PLATFORMS).optional(),
  since: z.string().datetime({ offset: true }).optional(),
  until: z.string().datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const uuidParamSchema = z.string().uuid();

export function createApp(deps: AppDependencies): Hono<AppEnv> {
  const { config, db, storage } = deps;
  const logger = deps.logger ?? createLogger(config.logLevel);
  const ipRateLimiter =
    deps.ipRateLimiter ??
    new InMemoryRateLimiter({
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitIpMax,
    });
  const clientRateLimiter =
    deps.clientRateLimiter ??
    new InMemoryRateLimiter({
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitClientMax,
    });
  const telemetryIpRateLimiter =
    deps.telemetryIpRateLimiter ??
    new InMemoryRateLimiter({
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitTelemetryIpMax,
    });

  const metadataSchema = createFeedbackMetadataSchema({
    maxTextLength: config.maxTextLength,
    maxDurationSeconds: config.maxDurationSeconds,
  });

  const app = new Hono<AppEnv>();

  // Privacy-safe request logging: never logs IP, User-Agent, tokens, clientId, or transcripts
  app.use('*', async (c, next) => {
    const start = Date.now();
    await next();
    const durationMs = Date.now() - start;
    if (c.req.path !== '/v1/health') {
      logger.info('http_request', {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs,
      });
    }
  });

  // Health endpoint
  app.get('/v1/health', (c) => {
    try {
      if (!db.ping()) {
        return c.json({ ok: false }, 503);
      }
      return c.json({ ok: true }, 200);
    } catch {
      return c.json({ ok: false }, 503);
    }
  });

  // Feedback intake endpoint
  app.post(
    '/v1/feedback',
    async (c, next) => {
      // 1. In-memory IP rate limit (hashed, never stored)
      const ip = extractClientIp(c, config.trustProxy);
      const ipDecision = ipRateLimiter.consume(ip);
      if (!ipDecision.allowed) {
        c.header('Retry-After', String(ipDecision.retryAfterSeconds));
        return c.json(
          {
            error: 'rate_limit_exceeded',
            message: 'Too many requests. Please retry later.',
            retryAfterSeconds: ipDecision.retryAfterSeconds,
          },
          429,
        );
      }
      await next();
    },
    bodyLimit({
      maxSize: config.maxAudioBytes + MULTIPART_ENVELOPE_OVERHEAD_BYTES,
      onError: (c) =>
        c.json(
          {
            error: 'payload_too_large',
            message: `Request body exceeds maximum allowed size (${config.maxAudioBytes} bytes for audio)`,
          },
          413,
        ),
    }),
    async (c) => {
      // 2. Validate optional Idempotency-Key and short-circuit duplicates
      const rawIdempotencyKey = c.req.header('idempotency-key');
      let idempotencyKey: string | null = null;
      if (rawIdempotencyKey !== undefined) {
        const trimmed = rawIdempotencyKey.trim();
        const parsedKey = idempotencyKeySchema.safeParse(trimmed);
        if (!parsedKey.success) {
          return c.json(
            {
              error: 'invalid_idempotency_key',
              message: parsedKey.error.issues[0]?.message ?? 'Invalid Idempotency-Key header',
            },
            400,
          );
        }
        idempotencyKey = parsedKey.data;

        const existing = db.findByIdempotencyKey(idempotencyKey);
        if (existing) {
          return c.json({ id: existing.id }, 200);
        }
      }

      // 3. Parse multipart/form-data
      const contentType = c.req.header('content-type') ?? '';
      if (!contentType.toLowerCase().includes('multipart/form-data')) {
        return c.json(
          {
            error: 'invalid_content_type',
            message: 'Content-Type must be multipart/form-data',
          },
          400,
        );
      }

      let formData: FormData;
      try {
        formData = await c.req.formData();
      } catch {
        return c.json(
          {
            error: 'invalid_multipart',
            message: 'Failed to parse multipart/form-data body',
          },
          400,
        );
      }

      const audioPart = formData.get('audio');
      const metadataPart = formData.get('metadata');

      if (!audioPart || typeof audioPart === 'string') {
        return c.json(
          { error: 'missing_audio', message: 'Multipart field "audio" (WAV file) is required' },
          400,
        );
      }
      if (!metadataPart) {
        return c.json(
          { error: 'missing_metadata', message: 'Multipart field "metadata" (JSON) is required' },
          400,
        );
      }

      // 4. Parse and validate metadata JSON
      let metadataRawText: string;
      if (typeof metadataPart === 'string') {
        metadataRawText = metadataPart;
      } else {
        if (metadataPart.size > MULTIPART_ENVELOPE_OVERHEAD_BYTES) {
          return c.json(
            { error: 'payload_too_large', message: 'Metadata field is too large' },
            413,
          );
        }
        metadataRawText = await metadataPart.text();
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(metadataRawText);
      } catch {
        return c.json(
          { error: 'invalid_metadata_json', message: 'Field "metadata" must be valid JSON' },
          400,
        );
      }

      const parsedMeta = metadataSchema.safeParse(parsedJson);
      if (!parsedMeta.success) {
        return c.json(
          {
            error: 'invalid_metadata',
            message: 'Metadata failed schema validation',
            issues: parsedMeta.error.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          },
          400,
        );
      }
      const metadata = parsedMeta.data;

      // 5. In-memory per-clientId rate limit
      const clientDecision = clientRateLimiter.consume(metadata.clientId);
      if (!clientDecision.allowed) {
        c.header('Retry-After', String(clientDecision.retryAfterSeconds));
        return c.json(
          {
            error: 'rate_limit_exceeded',
            message: 'Too many submissions from this client. Please retry later.',
            retryAfterSeconds: clientDecision.retryAfterSeconds,
          },
          429,
        );
      }

      // 6. Validate audio size and WAV header (RIFF/WAVE, PCM, 16 kHz, mono, 16-bit, <= 13 min)
      if (audioPart.size > config.maxAudioBytes) {
        return c.json(
          {
            error: 'payload_too_large',
            message: `Audio file exceeds maximum allowed size of ${config.maxAudioBytes} bytes`,
          },
          413,
        );
      }

      const audioBuffer = Buffer.from(await audioPart.arrayBuffer());
      let wavInfo;
      try {
        wavInfo = validateWav(audioBuffer, {
          maxAudioBytes: config.maxAudioBytes,
          maxDurationSeconds: config.maxDurationSeconds,
        });
      } catch (err) {
        if (err instanceof WavValidationError) {
          return c.json(
            {
              error: err.code === 'TOO_LARGE' ? 'payload_too_large' : 'invalid_audio',
              code: err.code,
              message: err.message,
            },
            err.httpStatus,
          );
        }
        throw err;
      }

      // 7. Persist audio + metadata JSON to blob storage, then index in SQLite
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const audioKey = `feedback/${id}/audio.wav`;
      const metadataKey = `feedback/${id}/metadata.json`;

      const storedMetadataPayload = {
        id,
        createdAt,
        audioBytes: audioBuffer.byteLength,
        wavDurationMs: wavInfo.durationMs,
        ...metadata,
      };
      const metadataBytes = Buffer.from(JSON.stringify(storedMetadataPayload, null, 2), 'utf8');

      try {
        await storage.put(audioKey, audioBuffer, 'audio/wav');
        try {
          await storage.put(metadataKey, metadataBytes, 'application/json');
        } catch (err) {
          await storage.delete(audioKey).catch(() => undefined);
          throw err;
        }
      } catch (err) {
        logger.error('storage_write_failed', {
          feedbackId: id,
          reason: err instanceof Error ? err.message : 'unknown',
        });
        return c.json(
          { error: 'storage_error', message: 'Failed to store feedback payload' },
          500,
        );
      }

      const record: FeedbackRecord = {
        id,
        idempotencyKey,
        clientId: metadata.clientId,
        rating: metadata.rating,
        transcript: metadata.transcript,
        correctedText: metadata.correctedText,
        modelId: metadata.modelId,
        modelVersion: metadata.modelVersion,
        source: metadata.source,
        durationMs: metadata.durationMs,
        wavDurationMs: wavInfo.durationMs,
        audioBytes: audioBuffer.byteLength,
        audioKey,
        metadataKey,
        locale: metadata.locale,
        platform: metadata.app.platform,
        appVersion: metadata.app.version,
        consentVersion: metadata.consent.version,
        consentAcceptedAt: metadata.consent.acceptedAt,
        createdAt,
      };

      try {
        const result = db.insert(record);
        if (!result.inserted) {
          // Concurrent duplicate Idempotency-Key: clean up orphaned blobs and return existing ID
          await Promise.allSettled([storage.delete(audioKey), storage.delete(metadataKey)]);
          return c.json({ id: result.record.id }, 200);
        }
      } catch (err) {
        await Promise.allSettled([storage.delete(audioKey), storage.delete(metadataKey)]);
        logger.error('db_insert_failed', {
          feedbackId: id,
          reason: err instanceof Error ? err.message : 'unknown',
        });
        return c.json({ error: 'database_error', message: 'Failed to index feedback' }, 500);
      }

      logger.info('feedback_ingested', {
        feedbackId: id,
        rating: record.rating,
        modelId: record.modelId,
        platform: record.platform,
        audioBytes: record.audioBytes,
        wavDurationMs: record.wavDurationMs,
      });

      return c.json({ id }, 201);
    },
  );

  // Anonymous telemetry intake endpoint (no IP, clientId, User-Agent, transcript, or audio stored)
  app.post(
    '/v1/telemetry',
    async (c, next) => {
      // 1. In-memory IP rate limit (HMAC-hashed, never persisted or logged)
      const ip = extractClientIp(c, config.trustProxy);
      const ipDecision = telemetryIpRateLimiter.consume(ip);
      if (!ipDecision.allowed) {
        c.header('Retry-After', String(ipDecision.retryAfterSeconds));
        return c.json(
          {
            error: 'rate_limit_exceeded',
            message: 'Too many requests. Please retry later.',
            retryAfterSeconds: ipDecision.retryAfterSeconds,
          },
          429,
        );
      }
      await next();
    },
    bodyLimit({
      maxSize: MAX_TELEMETRY_BODY_BYTES,
      onError: (c) =>
        c.json(
          {
            error: 'payload_too_large',
            message: `Request body exceeds maximum allowed size (${MAX_TELEMETRY_BODY_BYTES} bytes)`,
          },
          413,
        ),
    }),
    async (c) => {
      const contentType = c.req.header('content-type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        return c.json(
          {
            error: 'invalid_content_type',
            message: 'Content-Type must be application/json',
          },
          400,
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = await c.req.json();
      } catch {
        return c.json(
          {
            error: 'invalid_telemetry_payload',
            message: 'Request body must be valid JSON',
          },
          400,
        );
      }

      const parsed = telemetryEventSchema.safeParse(parsedJson);
      if (!parsed.success) {
        return c.json(
          {
            error: 'invalid_telemetry_payload',
            message: 'Telemetry payload failed schema validation',
            issues: parsed.error.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          },
          400,
        );
      }

      const payload = parsed.data;
      try {
        if (payload.event === 'model_download') {
          db.insertTelemetryEvent({
            event: 'model_download',
            modelId: payload.modelId,
            modelVersion: payload.modelVersion,
            platform: payload.platform,
            appVersion: payload.appVersion,
            source: null,
            success: payload.success,
            audioDurationMs: null,
            inferenceDurationMs: null,
            downloadDurationMs: payload.durationMs,
          });
        } else {
          db.insertTelemetryEvent({
            event: 'transcription',
            modelId: payload.modelId,
            modelVersion: payload.modelVersion,
            platform: payload.platform,
            appVersion: payload.appVersion,
            source: payload.source,
            success: null,
            audioDurationMs: payload.audioDurationMs,
            inferenceDurationMs: payload.inferenceDurationMs,
            downloadDurationMs: null,
          });
        }
      } catch (err) {
        logger.error('telemetry_db_insert_failed', {
          reason: err instanceof Error ? err.message : 'unknown',
        });
        return c.json(
          { error: 'database_error', message: 'Failed to store telemetry event' },
          500,
        );
      }

      logger.info('telemetry_ingested', {
        telemetryEvent: payload.event,
        modelId: payload.modelId,
        platform: payload.platform,
      });

      return c.json({ ok: true }, 202);
    },
  );

  // Admin API (Bearer ADMIN_TOKEN)
  const admin = new Hono<AppEnv>();
  admin.use('*', adminAuthMiddleware(config.adminToken));

  admin.get('/stats', (c) => {
    return c.json(db.stats(), 200);
  });

  admin.get('/telemetry/stats', (c) => {
    const rawDays = c.req.query('days');
    const parsed = adminTelemetryStatsQuerySchema.safeParse({
      modelId: c.req.query('modelId') || undefined,
      platform: c.req.query('platform') || undefined,
      since: c.req.query('since') || undefined,
      until: c.req.query('until') || undefined,
      days: rawDays !== undefined && rawDays !== '' ? rawDays : undefined,
    });
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_query',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        400,
      );
    }

    const query: TelemetryStatsQuery = parsed.data;
    return c.json(db.telemetryStats(query), 200);
  });

  admin.get('/telemetry/events', (c) => {
    const parsed = adminTelemetryEventsQuerySchema.safeParse({
      event: c.req.query('event') || undefined,
      modelId: c.req.query('modelId') || undefined,
      platform: c.req.query('platform') || undefined,
      since: c.req.query('since') || undefined,
      until: c.req.query('until') || undefined,
      limit: c.req.query('limit') || undefined,
      offset: c.req.query('offset') || undefined,
    });
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_query',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        400,
      );
    }

    const query: ListTelemetryEventsQuery = parsed.data;
    const { items, total } = db.listTelemetryEvents(query);
    return c.json(
      {
        items,
        total,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      },
      200,
    );
  });

  admin.get('/feedback', (c) => {
    const parsed = adminListQuerySchema.safeParse({
      limit: c.req.query('limit'),
      offset: c.req.query('offset'),
      rating: c.req.query('rating') || undefined,
      modelId: c.req.query('modelId') || undefined,
      platform: c.req.query('platform') || undefined,
      clientId: c.req.query('clientId') || undefined,
      since: c.req.query('since') || undefined,
      until: c.req.query('until') || undefined,
    });
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_query',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        400,
      );
    }

    const query: ListFeedbackQuery = parsed.data;
    const { items, total } = db.list(query);
    return c.json(
      {
        items,
        total,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      },
      200,
    );
  });

  admin.get('/feedback/:id', (c) => {
    const id = c.req.param('id');
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      return c.json({ error: 'invalid_id', message: 'Feedback id must be a valid UUID' }, 400);
    }

    const record = db.findById(parsedId.data);
    if (!record) {
      return c.json({ error: 'not_found', message: 'Feedback record not found' }, 404);
    }
    return c.json(record, 200);
  });

  admin.delete('/feedback/:id', async (c) => {
    const id = c.req.param('id');
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      return c.json({ error: 'invalid_id', message: 'Feedback id must be a valid UUID' }, 400);
    }

    const deleted = db.deleteById(parsedId.data);
    if (!deleted) {
      return c.json({ error: 'not_found', message: 'Feedback record not found' }, 404);
    }

    await Promise.allSettled([
      storage.delete(deleted.audioKey),
      storage.delete(deleted.metadataKey),
    ]);

    logger.info('feedback_deleted', { feedbackId: deleted.id });
    return c.json({ deleted: true, id: deleted.id }, 200);
  });

  // GDPR erasure by clientId
  admin.delete('/clients/:clientId', async (c) => {
    const clientId = c.req.param('clientId');
    const parsedClient = uuidParamSchema.safeParse(clientId);
    if (!parsedClient.success) {
      return c.json({ error: 'invalid_client_id', message: 'clientId must be a valid UUID' }, 400);
    }

    const deletedRecords = db.deleteByClientId(parsedClient.data);
    await Promise.allSettled(
      deletedRecords.flatMap((rec) => [
        storage.delete(rec.audioKey),
        storage.delete(rec.metadataKey),
      ]),
    );

    logger.info('client_data_erased', { deletedCount: deletedRecords.length });
    return c.json(
      {
        clientId: parsedClient.data,
        deletedCount: deletedRecords.length,
      },
      200,
    );
  });

  // Hugging Face dataset export endpoint (tar.gz with metadata.jsonl + audio/*.wav, or jsonl only)
  admin.get('/export', async (c) => {
    const parsed = adminFilterSchema.safeParse({
      rating: (c.req.query('rating') || undefined) as Rating | undefined,
      modelId: c.req.query('modelId') || undefined,
      platform: (c.req.query('platform') || undefined) as Platform | undefined,
      clientId: c.req.query('clientId') || undefined,
      since: c.req.query('since') || undefined,
      until: c.req.query('until') || undefined,
    });
    if (!parsed.success) {
      return c.json(
        {
          error: 'invalid_query',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        400,
      );
    }

    const format = (c.req.query('format') ?? 'targz').toLowerCase();
    if (format === 'jsonl') {
      const records = db.listAllForExport(parsed.data);
      const body =
        records.length > 0
          ? `${records.map((rec) => JSON.stringify(toHuggingFaceRow(rec))).join('\n')}\n`
          : '';
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Content-Disposition': 'attachment; filename="metadata.jsonl"',
        },
      });
    }

    if (format !== 'targz') {
      return c.json(
        { error: 'invalid_format', message: 'Supported export formats: targz, jsonl' },
        400,
      );
    }

    const { archive, exportedCount, skippedMissingAudio } = await exportToTarGz(
      db,
      storage,
      parsed.data,
    );

    logger.info('dataset_exported', { exportedCount, skippedMissingAudio });
    return new Response(new Uint8Array(archive), {
      status: 200,
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': 'attachment; filename="komz-feedback-dataset.tar.gz"',
        'X-Exported-Count': String(exportedCount),
        'X-Skipped-Missing-Audio': String(skippedMissingAudio),
      },
    });
  });

  app.route('/v1/admin', admin);

  app.notFound((c) => c.json({ error: 'not_found', message: 'Route not found' }, 404));

  app.onError((err, c) => {
    logger.error('unhandled_error', {
      path: c.req.path,
      method: c.req.method,
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return c.json({ error: 'internal_error', message: 'Internal server error' }, 500);
  });

  return app;
}
