import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Platform, Rating, Source } from '../validation/metadata.js';
import type { TelemetryEventType } from '../validation/telemetry.js';

export interface FeedbackRecord {
  id: string;
  idempotencyKey: string | null;
  clientId: string;
  rating: Rating;
  transcript: string;
  correctedText: string | null;
  modelId: string;
  modelVersion: string | null;
  source: Source;
  durationMs: number;
  wavDurationMs: number;
  audioBytes: number;
  audioKey: string;
  metadataKey: string;
  locale: string;
  platform: Platform;
  appVersion: string;
  consentVersion: string;
  consentAcceptedAt: string;
  createdAt: string;
}

export interface ListFeedbackQuery {
  limit?: number;
  offset?: number;
  rating?: Rating;
  modelId?: string;
  platform?: Platform;
  clientId?: string;
  since?: string;
  until?: string;
}

export interface FeedbackStats {
  total: number;
  byRating: Record<string, number>;
  byModel: Record<string, number>;
  byPlatform: Record<string, number>;
  totalAudioBytes: number;
  totalDurationMs: number;
  oldestCreatedAt: string | null;
  newestCreatedAt: string | null;
}

export interface TelemetryEventInput {
  event: TelemetryEventType;
  modelId: string;
  modelVersion: string | null;
  platform: Platform;
  appVersion: string;
  source: Source | null;
  success: boolean | null;
  audioDurationMs: number | null;
  inferenceDurationMs: number | null;
  downloadDurationMs: number | null;
  createdAt?: string;
}

export interface TelemetryEventRecord {
  id: number;
  event: TelemetryEventType;
  modelId: string;
  modelVersion: string | null;
  platform: Platform;
  appVersion: string;
  source: Source | null;
  success: boolean | null;
  audioDurationMs: number | null;
  inferenceDurationMs: number | null;
  downloadDurationMs: number | null;
  createdAt: string;
}

export interface TelemetryFilterQuery {
  event?: TelemetryEventType;
  modelId?: string;
  platform?: Platform;
  since?: string;
  until?: string;
}

export interface ListTelemetryEventsQuery extends TelemetryFilterQuery {
  limit?: number;
  offset?: number;
}

export interface TelemetryStatsQuery {
  modelId?: string;
  platform?: Platform;
  since?: string;
  until?: string;
  days?: number;
}

export interface TelemetryTranscriptionBreakdown {
  count: number;
  audioDurationMs: number;
}

export interface TelemetryDailyEntry {
  date: string;
  downloads: number;
  transcriptions: number;
  audioDurationMs: number;
}

export interface TelemetryStats {
  totalEvents: number;
  modelDownloads: {
    total: number;
    succeeded: number;
    failed: number;
    byModel: Record<string, number>;
    byPlatform: Record<string, number>;
  };
  transcriptions: {
    total: number;
    totalAudioDurationMs: number;
    totalAudioMinutes: number;
    averageAudioDurationMs: number;
    totalInferenceDurationMs: number;
    byModel: Record<string, TelemetryTranscriptionBreakdown>;
    byPlatform: Record<string, TelemetryTranscriptionBreakdown>;
    bySource: Record<string, TelemetryTranscriptionBreakdown>;
  };
  daily: TelemetryDailyEntry[];
  oldestCreatedAt: string | null;
  newestCreatedAt: string | null;
}

interface FeedbackRow {
  id: string;
  idempotency_key: string | null;
  client_id: string;
  rating: Rating;
  transcript: string;
  corrected_text: string | null;
  model_id: string;
  model_version: string | null;
  source: Source;
  duration_ms: number;
  wav_duration_ms: number;
  audio_bytes: number;
  audio_key: string;
  metadata_key: string;
  locale: string;
  platform: Platform;
  app_version: string;
  consent_version: string;
  consent_accepted_at: string;
  created_at: string;
}

function rowToRecord(row: FeedbackRow): FeedbackRecord {
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    clientId: row.client_id,
    rating: row.rating,
    transcript: row.transcript,
    correctedText: row.corrected_text,
    modelId: row.model_id,
    modelVersion: row.model_version,
    source: row.source,
    durationMs: row.duration_ms,
    wavDurationMs: row.wav_duration_ms,
    audioBytes: row.audio_bytes,
    audioKey: row.audio_key,
    metadataKey: row.metadata_key,
    locale: row.locale,
    platform: row.platform,
    appVersion: row.app_version,
    consentVersion: row.consent_version,
    consentAcceptedAt: row.consent_accepted_at,
    createdAt: row.created_at,
  };
}

interface TelemetryEventRow {
  id: number;
  event: TelemetryEventType;
  model_id: string;
  model_version: string | null;
  platform: Platform;
  app_version: string;
  source: Source | null;
  success: number | null;
  audio_duration_ms: number | null;
  inference_duration_ms: number | null;
  download_duration_ms: number | null;
  created_at: string;
}

function rowToTelemetryRecord(row: TelemetryEventRow): TelemetryEventRecord {
  return {
    id: row.id,
    event: row.event,
    modelId: row.model_id,
    modelVersion: row.model_version,
    platform: row.platform,
    appVersion: row.app_version,
    source: row.source,
    success: row.success === null ? null : row.success === 1,
    audioDurationMs: row.audio_duration_ms,
    inferenceDurationMs: row.inference_duration_ms,
    downloadDurationMs: row.download_duration_ms,
    createdAt: row.created_at,
  };
}

function formatWhere(clauses: string[]): string {
  return clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
}

function normalizeIsoTimestamp(value: string): string {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? value : new Date(parsed).toISOString();
}

export class FeedbackDatabase {
  private readonly db: DatabaseSync;

  constructor(databasePath: string) {
    if (databasePath !== ':memory:') {
      fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    }
    this.db = new DatabaseSync(databasePath);
    this.init();
  }

  private init(): void {
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS feedback (
        id TEXT PRIMARY KEY,
        idempotency_key TEXT UNIQUE,
        client_id TEXT NOT NULL,
        rating TEXT NOT NULL,
        transcript TEXT NOT NULL,
        corrected_text TEXT,
        model_id TEXT NOT NULL,
        model_version TEXT,
        source TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        wav_duration_ms INTEGER NOT NULL,
        audio_bytes INTEGER NOT NULL,
        audio_key TEXT NOT NULL,
        metadata_key TEXT NOT NULL,
        locale TEXT NOT NULL,
        platform TEXT NOT NULL,
        app_version TEXT NOT NULL,
        consent_version TEXT NOT NULL,
        consent_accepted_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_feedback_client_id ON feedback (client_id);
      CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback (created_at);
      CREATE INDEX IF NOT EXISTS idx_feedback_rating ON feedback (rating);
      CREATE INDEX IF NOT EXISTS idx_feedback_model_id ON feedback (model_id);
      CREATE INDEX IF NOT EXISTS idx_feedback_platform ON feedback (platform);

      CREATE TABLE IF NOT EXISTS telemetry_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event TEXT NOT NULL,
        model_id TEXT NOT NULL,
        model_version TEXT,
        platform TEXT NOT NULL,
        app_version TEXT NOT NULL,
        source TEXT,
        success INTEGER,
        audio_duration_ms INTEGER,
        inference_duration_ms INTEGER,
        download_duration_ms INTEGER,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_telemetry_events_created_at ON telemetry_events (created_at);
      CREATE INDEX IF NOT EXISTS idx_telemetry_events_event ON telemetry_events (event);
      CREATE INDEX IF NOT EXISTS idx_telemetry_events_model_id ON telemetry_events (model_id);
      CREATE INDEX IF NOT EXISTS idx_telemetry_events_platform ON telemetry_events (platform);
    `);
  }

  ping(): boolean {
    const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    return row?.ok === 1;
  }

  findByIdempotencyKey(key: string): FeedbackRecord | null {
    const row = this.db
      .prepare('SELECT * FROM feedback WHERE idempotency_key = ?')
      .get(key) as FeedbackRow | undefined;
    return row ? rowToRecord(row) : null;
  }

  findById(id: string): FeedbackRecord | null {
    const row = this.db
      .prepare('SELECT * FROM feedback WHERE id = ?')
      .get(id) as FeedbackRow | undefined;
    return row ? rowToRecord(row) : null;
  }

  findByClientId(clientId: string): FeedbackRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM feedback WHERE client_id = ? ORDER BY created_at ASC')
      .all(clientId) as unknown as FeedbackRow[];
    return rows.map(rowToRecord);
  }

  /**
   * Inserts a new feedback record. Returns `{ inserted: true, record }` on success,
   * or `{ inserted: false, record: existing }` if an identical `idempotencyKey` already exists
   * (protecting against concurrent duplicate uploads).
   */
  insert(record: FeedbackRecord): { inserted: boolean; record: FeedbackRecord } {
    const stmt = this.db.prepare(`
      INSERT INTO feedback (
        id, idempotency_key, client_id, rating, transcript, corrected_text,
        model_id, model_version, source, duration_ms, wav_duration_ms,
        audio_bytes, audio_key, metadata_key, locale, platform, app_version,
        consent_version, consent_accepted_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        record.id,
        record.idempotencyKey,
        record.clientId,
        record.rating,
        record.transcript,
        record.correctedText,
        record.modelId,
        record.modelVersion,
        record.source,
        record.durationMs,
        record.wavDurationMs,
        record.audioBytes,
        record.audioKey,
        record.metadataKey,
        record.locale,
        record.platform,
        record.appVersion,
        record.consentVersion,
        record.consentAcceptedAt,
        record.createdAt,
      );
      return { inserted: true, record };
    } catch (err) {
      if (record.idempotencyKey && isUniqueConstraintError(err)) {
        const existing = this.findByIdempotencyKey(record.idempotencyKey);
        if (existing) {
          return { inserted: false, record: existing };
        }
      }
      throw err;
    }
  }

  private buildWhereClause(query: Omit<ListFeedbackQuery, 'limit' | 'offset'>): {
    whereSql: string;
    params: SQLInputValue[];
  } {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];

    if (query.rating) {
      clauses.push('rating = ?');
      params.push(query.rating);
    }
    if (query.modelId) {
      clauses.push('model_id = ?');
      params.push(query.modelId);
    }
    if (query.platform) {
      clauses.push('platform = ?');
      params.push(query.platform);
    }
    if (query.clientId) {
      clauses.push('client_id = ?');
      params.push(query.clientId);
    }
    if (query.since) {
      clauses.push('created_at >= ?');
      params.push(query.since);
    }
    if (query.until) {
      clauses.push('created_at <= ?');
      params.push(query.until);
    }

    return {
      whereSql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
      params,
    };
  }

  list(query: ListFeedbackQuery = {}): { items: FeedbackRecord[]; total: number } {
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 500);
    const offset = Math.max(query.offset ?? 0, 0);
    const { whereSql, params } = this.buildWhereClause(query);

    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM feedback ${whereSql}`)
      .get(...params) as { count: number };

    const rows = this.db
      .prepare(
        `SELECT * FROM feedback ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as unknown as FeedbackRow[];

    return {
      items: rows.map(rowToRecord),
      total: countRow.count,
    };
  }

  listAllForExport(query: Omit<ListFeedbackQuery, 'limit' | 'offset'> = {}): FeedbackRecord[] {
    const { whereSql, params } = this.buildWhereClause(query);
    const rows = this.db
      .prepare(`SELECT * FROM feedback ${whereSql} ORDER BY created_at ASC, id ASC`)
      .all(...params) as unknown as FeedbackRow[];
    return rows.map(rowToRecord);
  }

  deleteById(id: string): FeedbackRecord | null {
    const existing = this.findById(id);
    if (!existing) return null;
    this.db.prepare('DELETE FROM feedback WHERE id = ?').run(id);
    return existing;
  }

  deleteByClientId(clientId: string): FeedbackRecord[] {
    const records = this.findByClientId(clientId);
    if (records.length === 0) return [];
    this.db.prepare('DELETE FROM feedback WHERE client_id = ?').run(clientId);
    return records;
  }

  stats(): FeedbackStats {
    const totals = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(audio_bytes), 0) AS total_audio_bytes,
          COALESCE(SUM(wav_duration_ms), 0) AS total_duration_ms,
          MIN(created_at) AS oldest_created_at,
          MAX(created_at) AS newest_created_at
        FROM feedback
      `)
      .get() as {
      total: number;
      total_audio_bytes: number;
      total_duration_ms: number;
      oldest_created_at: string | null;
      newest_created_at: string | null;
    };

    const byRating: Record<string, number> = {};
    for (const row of this.db
      .prepare('SELECT rating AS key, COUNT(*) AS count FROM feedback GROUP BY rating')
      .all() as Array<{ key: string; count: number }>) {
      byRating[row.key] = row.count;
    }

    const byModel: Record<string, number> = {};
    for (const row of this.db
      .prepare('SELECT model_id AS key, COUNT(*) AS count FROM feedback GROUP BY model_id')
      .all() as Array<{ key: string; count: number }>) {
      byModel[row.key] = row.count;
    }

    const byPlatform: Record<string, number> = {};
    for (const row of this.db
      .prepare('SELECT platform AS key, COUNT(*) AS count FROM feedback GROUP BY platform')
      .all() as Array<{ key: string; count: number }>) {
      byPlatform[row.key] = row.count;
    }

    return {
      total: totals.total,
      byRating,
      byModel,
      byPlatform,
      totalAudioBytes: totals.total_audio_bytes,
      totalDurationMs: totals.total_duration_ms,
      oldestCreatedAt: totals.oldest_created_at,
      newestCreatedAt: totals.newest_created_at,
    };
  }

  insertTelemetryEvent(input: TelemetryEventInput): TelemetryEventRecord {
    const createdAt = input.createdAt
      ? normalizeIsoTimestamp(input.createdAt)
      : new Date().toISOString();
    const successInt = input.success === null ? null : input.success ? 1 : 0;

    const result = this.db
      .prepare(`
        INSERT INTO telemetry_events (
          event, model_id, model_version, platform, app_version,
          source, success, audio_duration_ms, inference_duration_ms,
          download_duration_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.event,
        input.modelId,
        input.modelVersion,
        input.platform,
        input.appVersion,
        input.source,
        successInt,
        input.audioDurationMs,
        input.inferenceDurationMs,
        input.downloadDurationMs,
        createdAt,
      );

    return {
      id: Number(result.lastInsertRowid),
      event: input.event,
      modelId: input.modelId,
      modelVersion: input.modelVersion,
      platform: input.platform,
      appVersion: input.appVersion,
      source: input.source,
      success: input.success,
      audioDurationMs: input.audioDurationMs,
      inferenceDurationMs: input.inferenceDurationMs,
      downloadDurationMs: input.downloadDurationMs,
      createdAt,
    };
  }

  private buildTelemetryWhere(query: TelemetryFilterQuery): {
    clauses: string[];
    params: SQLInputValue[];
  } {
    const clauses: string[] = [];
    const params: SQLInputValue[] = [];

    if (query.event) {
      clauses.push('event = ?');
      params.push(query.event);
    }
    if (query.modelId) {
      clauses.push('model_id = ?');
      params.push(query.modelId);
    }
    if (query.platform) {
      clauses.push('platform = ?');
      params.push(query.platform);
    }
    if (query.since) {
      clauses.push('created_at >= ?');
      params.push(normalizeIsoTimestamp(query.since));
    }
    if (query.until) {
      clauses.push('created_at <= ?');
      params.push(normalizeIsoTimestamp(query.until));
    }

    return { clauses, params };
  }

  listTelemetryEvents(query: ListTelemetryEventsQuery = {}): {
    items: TelemetryEventRecord[];
    total: number;
  } {
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 500);
    const offset = Math.max(query.offset ?? 0, 0);
    const { clauses, params } = this.buildTelemetryWhere(query);
    const whereSql = formatWhere(clauses);

    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM telemetry_events ${whereSql}`)
      .get(...params) as { count: number };

    const rows = this.db
      .prepare(
        `SELECT * FROM telemetry_events ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as unknown as TelemetryEventRow[];

    return {
      items: rows.map(rowToTelemetryRecord),
      total: countRow.count,
    };
  }

  telemetryStats(query: TelemetryStatsQuery = {}): TelemetryStats {
    const base = this.buildTelemetryWhere({
      modelId: query.modelId,
      platform: query.platform,
      since: query.since,
      until: query.until,
    });
    const baseWhereSql = formatWhere(base.clauses);

    const overall = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total_events,
          MIN(created_at) AS oldest_created_at,
          MAX(created_at) AS newest_created_at
        FROM telemetry_events
        ${baseWhereSql}
      `)
      .get(...base.params) as {
      total_events: number;
      oldest_created_at: string | null;
      newest_created_at: string | null;
    };

    // Model downloads aggregation
    const downloadClauses = [...base.clauses, "event = 'model_download'"];
    const downloadWhereSql = formatWhere(downloadClauses);

    const downloadTotals = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END), 0) AS succeeded,
          COALESCE(SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END), 0) AS failed
        FROM telemetry_events
        ${downloadWhereSql}
      `)
      .get(...base.params) as {
      total: number;
      succeeded: number;
      failed: number;
    };

    const downloadsByModel: Record<string, number> = {};
    for (const row of this.db
      .prepare(
        `SELECT model_id AS key, COUNT(*) AS count FROM telemetry_events ${downloadWhereSql} GROUP BY model_id`,
      )
      .all(...base.params) as Array<{ key: string; count: number }>) {
      downloadsByModel[row.key] = row.count;
    }

    const downloadsByPlatform: Record<string, number> = {};
    for (const row of this.db
      .prepare(
        `SELECT platform AS key, COUNT(*) AS count FROM telemetry_events ${downloadWhereSql} GROUP BY platform`,
      )
      .all(...base.params) as Array<{ key: string; count: number }>) {
      downloadsByPlatform[row.key] = row.count;
    }

    // Transcriptions aggregation
    const transcriptionClauses = [...base.clauses, "event = 'transcription'"];
    const transcriptionWhereSql = formatWhere(transcriptionClauses);

    const transcriptionTotals = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(audio_duration_ms), 0) AS total_audio_duration_ms,
          COALESCE(SUM(inference_duration_ms), 0) AS total_inference_duration_ms
        FROM telemetry_events
        ${transcriptionWhereSql}
      `)
      .get(...base.params) as {
      total: number;
      total_audio_duration_ms: number;
      total_inference_duration_ms: number;
    };

    const transcriptionsByModel: Record<string, TelemetryTranscriptionBreakdown> = {};
    for (const row of this.db
      .prepare(`
        SELECT
          model_id AS key,
          COUNT(*) AS count,
          COALESCE(SUM(audio_duration_ms), 0) AS audio_duration_ms
        FROM telemetry_events
        ${transcriptionWhereSql}
        GROUP BY model_id
      `)
      .all(...base.params) as Array<{ key: string; count: number; audio_duration_ms: number }>) {
      transcriptionsByModel[row.key] = {
        count: row.count,
        audioDurationMs: row.audio_duration_ms,
      };
    }

    const transcriptionsByPlatform: Record<string, TelemetryTranscriptionBreakdown> = {};
    for (const row of this.db
      .prepare(`
        SELECT
          platform AS key,
          COUNT(*) AS count,
          COALESCE(SUM(audio_duration_ms), 0) AS audio_duration_ms
        FROM telemetry_events
        ${transcriptionWhereSql}
        GROUP BY platform
      `)
      .all(...base.params) as Array<{ key: string; count: number; audio_duration_ms: number }>) {
      transcriptionsByPlatform[row.key] = {
        count: row.count,
        audioDurationMs: row.audio_duration_ms,
      };
    }

    const transcriptionsBySource: Record<string, TelemetryTranscriptionBreakdown> = {};
    const sourceWhereSql = formatWhere([...transcriptionClauses, 'source IS NOT NULL']);
    for (const row of this.db
      .prepare(`
        SELECT
          source AS key,
          COUNT(*) AS count,
          COALESCE(SUM(audio_duration_ms), 0) AS audio_duration_ms
        FROM telemetry_events
        ${sourceWhereSql}
        GROUP BY source
      `)
      .all(...base.params) as Array<{ key: string; count: number; audio_duration_ms: number }>) {
      transcriptionsBySource[row.key] = {
        count: row.count,
        audioDurationMs: row.audio_duration_ms,
      };
    }

    // Daily aggregation (sorted by YYYY-MM-DD ascending)
    const dailyClauses = [...base.clauses];
    const dailyParams = [...base.params];
    const effectiveDays =
      query.days !== undefined
        ? Math.max(1, Math.floor(query.days))
        : query.since === undefined
          ? 30
          : undefined;

    if (effectiveDays !== undefined) {
      const anchor = query.until ? new Date(normalizeIsoTimestamp(query.until)) : new Date();
      const startUtc = new Date(
        Date.UTC(
          anchor.getUTCFullYear(),
          anchor.getUTCMonth(),
          anchor.getUTCDate() - (effectiveDays - 1),
        ),
      );
      dailyClauses.push('created_at >= ?');
      dailyParams.push(startUtc.toISOString());
    }

    const dailyWhereSql = formatWhere(dailyClauses);
    const dailyRows = this.db
      .prepare(`
        SELECT
          substr(created_at, 1, 10) AS date,
          COALESCE(SUM(CASE WHEN event = 'model_download' THEN 1 ELSE 0 END), 0) AS downloads,
          COALESCE(SUM(CASE WHEN event = 'transcription' THEN 1 ELSE 0 END), 0) AS transcriptions,
          COALESCE(
            SUM(CASE WHEN event = 'transcription' THEN COALESCE(audio_duration_ms, 0) ELSE 0 END),
            0
          ) AS audio_duration_ms
        FROM telemetry_events
        ${dailyWhereSql}
        GROUP BY substr(created_at, 1, 10)
        ORDER BY date ASC
      `)
      .all(...dailyParams) as Array<{
      date: string;
      downloads: number;
      transcriptions: number;
      audio_duration_ms: number;
    }>;

    const daily: TelemetryDailyEntry[] = dailyRows.map((row) => ({
      date: row.date,
      downloads: row.downloads,
      transcriptions: row.transcriptions,
      audioDurationMs: row.audio_duration_ms,
    }));

    const totalAudioDurationMs = transcriptionTotals.total_audio_duration_ms;
    const totalTranscriptions = transcriptionTotals.total;

    return {
      totalEvents: overall.total_events,
      modelDownloads: {
        total: downloadTotals.total,
        succeeded: downloadTotals.succeeded,
        failed: downloadTotals.failed,
        byModel: downloadsByModel,
        byPlatform: downloadsByPlatform,
      },
      transcriptions: {
        total: totalTranscriptions,
        totalAudioDurationMs,
        totalAudioMinutes: Number((totalAudioDurationMs / 60_000).toFixed(2)),
        averageAudioDurationMs:
          totalTranscriptions > 0 ? Math.round(totalAudioDurationMs / totalTranscriptions) : 0,
        totalInferenceDurationMs: transcriptionTotals.total_inference_duration_ms,
        byModel: transcriptionsByModel,
        byPlatform: transcriptionsByPlatform,
        bySource: transcriptionsBySource,
      },
      daily,
      oldestCreatedAt: overall.oldest_created_at,
      newestCreatedAt: overall.newest_created_at,
    };
  }

  close(): void {
    this.db.close();
  }
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.message.includes('UNIQUE constraint failed') ||
    (err as { errcode?: number }).errcode === 2067
  );
}
