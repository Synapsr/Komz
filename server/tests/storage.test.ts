import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { S3Client } from '@aws-sdk/client-s3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalBlobStorage } from '../src/storage/local.js';
import { S3BlobStorage } from '../src/storage/s3.js';

describe('LocalBlobStorage', () => {
  const dirs: string[] = [];

  afterEach(async () => {
    while (dirs.length > 0) {
      const dir = dirs.pop();
      if (dir) await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it('stores, reads, and deletes blobs and cleans empty directories', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'komz-local-storage-'));
    dirs.push(tmpDir);

    const storage = new LocalBlobStorage(tmpDir);
    const data = Buffer.from('hello komz');

    await storage.put('feedback/abc/audio.wav', data, 'audio/wav');
    const fetched = await storage.get('feedback/abc/audio.wav');
    expect(fetched?.toString('utf8')).toBe('hello komz');

    await storage.delete('feedback/abc/audio.wav');
    expect(await storage.get('feedback/abc/audio.wav')).toBeNull();

    // Parent dir should have been pruned
    await expect(fs.stat(path.join(tmpDir, 'feedback', 'abc'))).rejects.toThrow();
  });

  it('rejects path traversal keys', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'komz-local-storage-'));
    dirs.push(tmpDir);

    const storage = new LocalBlobStorage(tmpDir);
    await expect(storage.put('../escape.txt', Buffer.from('x'), 'text/plain')).rejects.toThrow(
      /Invalid storage key/,
    );
  });
});

describe('S3BlobStorage', () => {
  it('applies prefix and handles put/get/delete and NoSuchKey', async () => {
    const objects = new Map<string, Uint8Array>();

    const send = vi.fn(async (cmd: { constructor: { name: string }; input: Record<string, unknown> }) => {
      const name = cmd.constructor.name;
      const key = String(cmd.input.Key);
      if (name === 'PutObjectCommand') {
        objects.set(key, cmd.input.Body as Uint8Array);
        return {};
      }
      if (name === 'GetObjectCommand') {
        const val = objects.get(key);
        if (!val) {
          const err = new Error('NoSuchKey');
          err.name = 'NoSuchKey';
          throw err;
        }
        return {
          Body: {
            transformToByteArray: async () => val,
          },
        };
      }
      if (name === 'DeleteObjectCommand') {
        objects.delete(key);
        return {};
      }
      throw new Error(`Unexpected command ${name}`);
    });

    const storage = new S3BlobStorage(
      {
        bucket: 'komz-bucket',
        region: 'eu-west-3',
        forcePathStyle: true,
        prefix: 'prod/v1',
      },
      { send } as unknown as S3Client,
    );

    await storage.put('feedback/123/audio.wav', Buffer.from('wavdata'), 'audio/wav');
    expect(objects.has('prod/v1/feedback/123/audio.wav')).toBe(true);

    const fetched = await storage.get('feedback/123/audio.wav');
    expect(fetched?.toString('utf8')).toBe('wavdata');

    await storage.delete('feedback/123/audio.wav');
    expect(await storage.get('feedback/123/audio.wav')).toBeNull();
  });
});
