export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

/**
 * Privacy-by-design structured JSON logger.
 * Never log IP addresses, User-Agent headers, transcript content, clientId, or tokens.
 */
export interface Logger {
  debug(event: string, fields?: Record<string, unknown>): void;
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}

const FORBIDDEN_KEYS = new Set([
  'ip',
  'ipaddress',
  'remoteaddress',
  'x-forwarded-for',
  'useragent',
  'user-agent',
  'authorization',
  'token',
  'admintoken',
  'secret',
  'transcript',
  'correctedtext',
  'clientid',
]);

function sanitizeFields(fields?: Record<string, unknown>): Record<string, unknown> {
  if (!fields) return {};
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) continue;
    safe[key] = value;
  }
  return safe;
}

export function createLogger(level: LogLevel = 'info'): Logger {
  const minWeight = LEVEL_WEIGHT[level];

  const write = (entryLevel: Exclude<LogLevel, 'silent'>, event: string, fields?: Record<string, unknown>) => {
    if (LEVEL_WEIGHT[entryLevel] < minWeight) return;
    const payload = {
      ts: new Date().toISOString(),
      level: entryLevel,
      event,
      ...sanitizeFields(fields),
    };
    const line = JSON.stringify(payload);
    if (entryLevel === 'error' || entryLevel === 'warn') {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  };

  return {
    debug: (event, fields) => write('debug', event, fields),
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}
