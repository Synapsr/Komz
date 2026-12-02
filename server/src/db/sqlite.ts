import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Platform, Rating, Source } from '../validation/metadata.js';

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
