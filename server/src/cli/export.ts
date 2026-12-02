#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { loadConfig } from '../config.js';
import { FeedbackDatabase } from '../db/sqlite.js';
import { exportToDirectory, type ExportFilters } from '../export/huggingface.js';
import { createBlobStorage } from '../storage/index.js';
import { PLATFORMS, RATINGS, type Platform, type Rating } from '../validation/metadata.js';

function printUsage(): void {
  console.error(
    [
      'Usage: komz-export --out <directory> [options]',
      '',
      'Options:',
      '  -o, --out <dir>        Output directory for Hugging Face dataset (metadata.jsonl + audio/)',
      '  --rating <good|bad>    Filter by rating',
      '  --model-id <id>        Filter by modelId',
      '  --platform <platform>  Filter by platform (ios|android|macos|windows|linux)',
      '  --since <iso8601>      Filter records created at or after timestamp',
      '  --until <iso8601>      Filter records created at or before timestamp',
      '  -h, --help             Show this help message',
    ].join('\n'),
  );
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      out: { type: 'string', short: 'o' },
      rating: { type: 'string' },
      'model-id': { type: 'string' },
      platform: { type: 'string' },
      since: { type: 'string' },
      until: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help || !values.out) {
    printUsage();
    process.exit(values.help ? 0 : 1);
  }

  const filters: ExportFilters = {};

  if (values.rating) {
    if (!(RATINGS as readonly string[]).includes(values.rating)) {
      console.error(`Invalid --rating "${values.rating}". Expected one of: ${RATINGS.join(', ')}`);
      process.exit(1);
    }
    filters.rating = values.rating as Rating;
  }

  if (values.platform) {
    if (!(PLATFORMS as readonly string[]).includes(values.platform)) {
      console.error(
        `Invalid --platform "${values.platform}". Expected one of: ${PLATFORMS.join(', ')}`,
      );
      process.exit(1);
    }
    filters.platform = values.platform as Platform;
  }

  if (values['model-id']) {
    filters.modelId = values['model-id'];
  }
  if (values.since) {
    filters.since = values.since;
  }
  if (values.until) {
    filters.until = values.until;
  }

  const config = loadConfig();
  const db = new FeedbackDatabase(config.databasePath);
  const storage = createBlobStorage(config);

  try {
    const result = await exportToDirectory(db, storage, values.out, filters);
    console.log(JSON.stringify(result, null, 2));
  } finally {
    db.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
