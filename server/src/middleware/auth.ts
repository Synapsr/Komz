import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';

function timingSafeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function adminAuthMiddleware(adminToken: string | undefined): MiddlewareHandler {
  return async (c, next) => {
    if (!adminToken) {
      return c.json(
        { error: 'admin_disabled', message: 'Admin API is disabled (ADMIN_TOKEN is not configured)' },
        503,
      );
    }

    const header = c.req.header('authorization');
    if (!header || !header.startsWith('Bearer ')) {
      c.header('WWW-Authenticate', 'Bearer realm="komz-admin"');
      return c.json({ error: 'unauthorized', message: 'Missing or invalid Bearer token' }, 401);
    }

    const provided = header.slice('Bearer '.length).trim();
    if (!provided || !timingSafeEquals(provided, adminToken)) {
      c.header('WWW-Authenticate', 'Bearer realm="komz-admin"');
      return c.json({ error: 'unauthorized', message: 'Invalid admin token' }, 401);
    }

    await next();
  };
}
