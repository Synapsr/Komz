import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { BlobStorage } from './types.js';

export class LocalBlobStorage implements BlobStorage {
  readonly kind = 'local' as const;
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/^\/+/, '');
    const target = path.resolve(this.rootDir, normalized);
    const relative = path.relative(this.rootDir, target);
    if (relative.startsWith('..') || path.isAbsolute(relative) || relative === '') {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return target;
  }

  async put(key: string, data: Uint8Array, _contentType: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    const dir = path.dirname(targetPath);
    await fs.mkdir(dir, { recursive: true });

    const tmpPath = `${targetPath}.${crypto.randomBytes(8).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, data);
    await fs.rename(tmpPath, targetPath);
  }

  async get(key: string): Promise<Buffer | null> {
    const targetPath = this.resolveSafePath(key);
    try {
      return await fs.readFile(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async delete(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    try {
      await fs.unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }

    // Best-effort cleanup of empty parent directory inside rootDir
    let parent = path.dirname(targetPath);
    while (parent !== this.rootDir && parent.startsWith(this.rootDir + path.sep)) {
      try {
        await fs.rmdir(parent);
        parent = path.dirname(parent);
      } catch {
        break;
      }
    }
  }
}
