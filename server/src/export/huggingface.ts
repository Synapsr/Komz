import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import type { FeedbackDatabase, FeedbackRecord, ListFeedbackQuery } from '../db/sqlite.js';
import type { BlobStorage } from '../storage/types.js';

const gzip = promisify(zlib.gzip);

export type ExportFilters = Omit<ListFeedbackQuery, 'limit' | 'offset'>;

/**
 * Hugging Face `audiofolder` metadata row.
 * Intentionally excludes clientId and any personal identifiers.
 */
export interface HuggingFaceMetadataRow {
  file_name: string;
  text: string;
  transcript: string;
  rating: 'good' | 'bad';
  model_id: string;
  duration: number;
  platform: string;
  created_at: string;
}

export interface ExportResult {
  exportedCount: number;
  skippedMissingAudio: number;
  metadataPath: string;
  audioDir: string;
}

export function toHuggingFaceRow(record: FeedbackRecord): HuggingFaceMetadataRow {
  return {
    file_name: `audio/${record.id}.wav`,
    text: record.correctedText ?? record.transcript,
    transcript: record.transcript,
    rating: record.rating,
    model_id: record.modelId,
    duration: Number((record.wavDurationMs / 1000).toFixed(3)),
    platform: record.platform,
    created_at: record.createdAt,
  };
}

/**
 * Exports feedback records into a Hugging Face `audiofolder` dataset directory:
 * - `<outDir>/metadata.jsonl`
 * - `<outDir>/audio/<id>.wav`
 */
export async function exportToDirectory(
  db: FeedbackDatabase,
  storage: BlobStorage,
  outDir: string,
  filters: ExportFilters = {},
): Promise<ExportResult> {
  const resolvedOut = path.resolve(outDir);
  const audioDir = path.join(resolvedOut, 'audio');
  await fs.mkdir(audioDir, { recursive: true });

  const records = db.listAllForExport(filters);
  const lines: string[] = [];
  let exportedCount = 0;
  let skippedMissingAudio = 0;

  for (const record of records) {
    const audio = await storage.get(record.audioKey);
    if (!audio) {
      skippedMissingAudio += 1;
      continue;
    }

    const audioFilePath = path.join(audioDir, `${record.id}.wav`);
    await fs.writeFile(audioFilePath, audio);
    lines.push(JSON.stringify(toHuggingFaceRow(record)));
    exportedCount += 1;
  }

  const metadataPath = path.join(resolvedOut, 'metadata.jsonl');
  const content = lines.length > 0 ? `${lines.join('\n')}\n` : '';
  await fs.writeFile(metadataPath, content, 'utf8');

  return {
    exportedCount,
    skippedMissingAudio,
    metadataPath,
    audioDir,
  };
}

/**
 * Builds a POSIX ustar tar entry (512-byte header + padded data).
 */
function buildTarEntry(name: string, data: Buffer): Buffer {
  const header = Buffer.alloc(512, 0);
  const nameBytes = Buffer.from(name, 'utf8');
  if (nameBytes.length > 100) {
    throw new Error(`Tar entry name too long: ${name}`);
  }
  nameBytes.copy(header, 0);

  // Mode: 0644
  header.write('0000644\0', 100, 'ascii');
  // UID / GID: 0
  header.write('0000000\0', 108, 'ascii');
  header.write('0000000\0', 116, 'ascii');
  // Size (octal, 11 digits + NUL)
  header.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124, 'ascii');
  // Mtime (octal seconds)
  const mtime = Math.floor(Date.now() / 1000);
  header.write(`${mtime.toString(8).padStart(11, '0')}\0`, 136, 'ascii');
  // Checksum field filled with spaces before calculation
  header.fill(0x20, 148, 156);
  // Typeflag: '0' (regular file)
  header.write('0', 156, 'ascii');
  // USTAR magic + version
  header.write('ustar\0', 257, 'ascii');
  header.write('00', 263, 'ascii');

  let checksum = 0;
  for (let i = 0; i < 512; i++) {
    checksum += header[i] ?? 0;
  }
  header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');

  const padLen = (512 - (data.length % 512)) % 512;
  return padLen > 0 ? Buffer.concat([header, data, Buffer.alloc(padLen, 0)]) : Buffer.concat([header, data]);
}

/**
 * Exports feedback records as a `.tar.gz` archive containing `metadata.jsonl` and `audio/<id>.wav`.
 */
export async function exportToTarGz(
  db: FeedbackDatabase,
  storage: BlobStorage,
  filters: ExportFilters = {},
): Promise<{ archive: Buffer; exportedCount: number; skippedMissingAudio: number }> {
  const records = db.listAllForExport(filters);
  const chunks: Buffer[] = [];
  const lines: string[] = [];
  let exportedCount = 0;
  let skippedMissingAudio = 0;

  for (const record of records) {
    const audio = await storage.get(record.audioKey);
    if (!audio) {
      skippedMissingAudio += 1;
      continue;
    }

    const row = toHuggingFaceRow(record);
    lines.push(JSON.stringify(row));
    chunks.push(buildTarEntry(row.file_name, audio));
    exportedCount += 1;
  }

  const metadataBuf = Buffer.from(lines.length > 0 ? `${lines.join('\n')}\n` : '', 'utf8');
  chunks.unshift(buildTarEntry('metadata.jsonl', metadataBuf));
  // Standard tar end-of-archive marker (two 512-byte zero blocks)
  chunks.push(Buffer.alloc(1024, 0));

  const tarBuffer = Buffer.concat(chunks);
  const archive = await gzip(tarBuffer);

  return { archive, exportedCount, skippedMissingAudio };
}
