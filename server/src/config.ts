import path from 'node:path';

export type StorageBackend = 'local' | 's3';

export interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  forcePathStyle: boolean;
  prefix: string;
}

export interface ServerConfig {
  port: number;
  host: string;
  databasePath: string;
  storageBackend: StorageBackend;
  storageLocalDir: string;
  s3?: S3Config;
  adminToken?: string;
  trustProxy: boolean;
  maxAudioBytes: number;
  maxDurationSeconds: number;
  maxTextLength: number;
  rateLimitWindowMs: number;
  rateLimitIpMax: number;
  rateLimitClientMax: number;
  rateLimitTelemetryIpMax: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error' | 'silent';
}

export const DEFAULT_MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MiB
export const DEFAULT_MAX_DURATION_SECONDS = 13 * 60; // 13 minutes (780 s)
export const DEFAULT_MAX_TEXT_LENGTH = 50_000;
export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const DEFAULT_RATE_LIMIT_MAX = 30;
export const DEFAULT_TELEMETRY_RATE_LIMIT_IP_MAX = 300;

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid environment variable ${name}: expected a positive integer`);
  }
  return parsed;
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === '') return fallback;
  const normalized = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const storageBackendRaw = (env.STORAGE_BACKEND ?? 'local').trim().toLowerCase();
  if (storageBackendRaw !== 'local' && storageBackendRaw !== 's3') {
    throw new Error(`Invalid STORAGE_BACKEND "${storageBackendRaw}": must be "local" or "s3"`);
  }

  const dataDir = path.resolve(env.DATA_DIR ?? './data');
  const databasePath = env.DATABASE_PATH
    ? path.resolve(env.DATABASE_PATH)
    : path.join(dataDir, 'komz-feedback.sqlite');
  const storageLocalDir = env.STORAGE_LOCAL_DIR
    ? path.resolve(env.STORAGE_LOCAL_DIR)
    : path.join(dataDir, 'storage');

  let s3: S3Config | undefined;
  if (storageBackendRaw === 's3') {
    const bucket = env.S3_BUCKET?.trim();
    if (!bucket) {
      throw new Error('S3_BUCKET is required when STORAGE_BACKEND=s3');
    }
    const region = env.S3_REGION?.trim() || 'us-east-1';
    const prefix = (env.S3_PREFIX ?? '').replace(/^\/+|\/+$/g, '');
    s3 = {
      bucket,
      region,
      endpoint: env.S3_ENDPOINT?.trim() || undefined,
      accessKeyId: env.S3_ACCESS_KEY_ID?.trim() || undefined,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY?.trim() || undefined,
      forcePathStyle: parseBool(env.S3_FORCE_PATH_STYLE, Boolean(env.S3_ENDPOINT)),
      prefix,
    };
  }

  const logLevelRaw = (env.LOG_LEVEL ?? 'info').trim().toLowerCase();
  const validLevels = ['debug', 'info', 'warn', 'error', 'silent'] as const;
  const logLevel = (validLevels as readonly string[]).includes(logLevelRaw)
    ? (logLevelRaw as ServerConfig['logLevel'])
    : 'info';

  const adminToken = env.ADMIN_TOKEN?.trim() || undefined;

  return {
    port: parsePositiveInt(env.PORT, 3000, 'PORT'),
    host: env.HOST?.trim() || '0.0.0.0',
    databasePath,
    storageBackend: storageBackendRaw,
    storageLocalDir,
    s3,
    adminToken,
    trustProxy: parseBool(env.TRUST_PROXY, false),
    maxAudioBytes: parsePositiveInt(env.MAX_AUDIO_BYTES, DEFAULT_MAX_AUDIO_BYTES, 'MAX_AUDIO_BYTES'),
    maxDurationSeconds: parsePositiveInt(
      env.MAX_DURATION_SECONDS,
      DEFAULT_MAX_DURATION_SECONDS,
      'MAX_DURATION_SECONDS',
    ),
    maxTextLength: parsePositiveInt(env.MAX_TEXT_LENGTH, DEFAULT_MAX_TEXT_LENGTH, 'MAX_TEXT_LENGTH'),
    rateLimitWindowMs: parsePositiveInt(
      env.RATE_LIMIT_WINDOW_MS,
      DEFAULT_RATE_LIMIT_WINDOW_MS,
      'RATE_LIMIT_WINDOW_MS',
    ),
    rateLimitIpMax: parsePositiveInt(env.RATE_LIMIT_IP_MAX, DEFAULT_RATE_LIMIT_MAX, 'RATE_LIMIT_IP_MAX'),
    rateLimitClientMax: parsePositiveInt(
      env.RATE_LIMIT_CLIENT_MAX,
      DEFAULT_RATE_LIMIT_MAX,
      'RATE_LIMIT_CLIENT_MAX',
    ),
    rateLimitTelemetryIpMax: parsePositiveInt(
      env.RATE_LIMIT_TELEMETRY_IP_MAX,
      DEFAULT_TELEMETRY_RATE_LIMIT_IP_MAX,
      'RATE_LIMIT_TELEMETRY_IP_MAX',
    ),
    logLevel,
  };
}
