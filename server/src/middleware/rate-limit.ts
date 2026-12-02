import crypto from 'node:crypto';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  timestamps: number[];
}

/**
 * Privacy-preserving in-memory sliding-window rate limiter.
 * Keys (such as client IP addresses) are HMAC-hashed with an ephemeral per-process
 * secret so raw IPs are never stored in memory, logs, or disk.
 */
export class InMemoryRateLimiter {
  private readonly secret: Buffer;
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly buckets = new Map<string, Bucket>();
  private readonly nowFn: () => number;
  private lastCleanupAt: number;

  constructor(options: { windowMs: number; maxRequests: number; now?: () => number }) {
    this.secret = crypto.randomBytes(32);
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.nowFn = options.now ?? (() => Date.now());
    this.lastCleanupAt = this.nowFn();
  }

  private hashKey(rawKey: string): string {
    return crypto.createHmac('sha256', this.secret).update(rawKey).digest('hex');
  }

  private pruneExpired(now: number): void {
    const cutoff = now - this.windowMs;
    for (const [key, bucket] of this.buckets.entries()) {
      const recent = bucket.timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.buckets.delete(key);
      } else {
        bucket.timestamps = recent;
      }
    }
    this.lastCleanupAt = now;
  }

  consume(rawKey: string): RateLimitDecision {
    const now = this.nowFn();
    if (now - this.lastCleanupAt >= Math.min(this.windowMs, 60_000) || this.buckets.size > 10_000) {
      this.pruneExpired(now);
    }

    const hashed = this.hashKey(rawKey);
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(hashed);
    const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(oldest + this.windowMs - now, 1000);
      if (existing) existing.timestamps = recent;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.buckets.set(hashed, { timestamps: recent });
    return {
      allowed: true,
      remaining: Math.max(this.maxRequests - recent.length, 0),
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}
