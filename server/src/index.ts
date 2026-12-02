import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { FeedbackDatabase } from './db/sqlite.js';
import { createLogger } from './logger.js';
import { createBlobStorage } from './storage/index.js';

const config = loadConfig();
const logger = createLogger(config.logLevel);
const db = new FeedbackDatabase(config.databasePath);
const storage = createBlobStorage(config);
const app = createApp({ config, db, storage, logger });

const server = serve(
  {
    fetch: app.fetch,
    hostname: config.host,
    port: config.port,
  },
  (info) => {
    logger.info('server_started', {
      host: info.address,
      port: info.port,
      storageBackend: config.storageBackend,
      adminEnabled: Boolean(config.adminToken),
      trustProxy: config.trustProxy,
    });
  },
);

function shutdown(signal: string): void {
  logger.info('server_stopping', { signal });
  server.close(() => {
    db.close();
    logger.info('server_stopped');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
