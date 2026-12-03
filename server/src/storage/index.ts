import type { ServerConfig } from '../config.js';
import { LocalBlobStorage } from './local.js';
import { S3BlobStorage } from './s3.js';
import type { BlobStorage } from './types.js';

export type { BlobStorage } from './types.js';
export { LocalBlobStorage } from './local.js';
export { S3BlobStorage } from './s3.js';

export function createBlobStorage(config: ServerConfig): BlobStorage {
  if (config.storageBackend === 's3') {
    if (!config.s3) {
      throw new Error('Missing S3 configuration');
    }
    return new S3BlobStorage(config.s3);
  }
  return new LocalBlobStorage(config.storageLocalDir);
}
