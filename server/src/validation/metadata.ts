import { z } from 'zod';
import { DEFAULT_MAX_DURATION_SECONDS, DEFAULT_MAX_TEXT_LENGTH } from '../config.js';

export const PLATFORMS = ['ios', 'android', 'macos', 'windows', 'linux'] as const;
export const RATINGS = ['good', 'bad'] as const;
export const SOURCES = ['mic', 'import'] as const;

export type Platform = (typeof PLATFORMS)[number];
export type Rating = (typeof RATINGS)[number];
export type Source = (typeof SOURCES)[number];

export interface MetadataValidationOptions {
  maxTextLength?: number;
  maxDurationSeconds?: number;
}

export function createFeedbackMetadataSchema(options: MetadataValidationOptions = {}) {
  const maxTextLength = options.maxTextLength ?? DEFAULT_MAX_TEXT_LENGTH;
  const maxDurationMs = (options.maxDurationSeconds ?? DEFAULT_MAX_DURATION_SECONDS) * 1000;

  return z
    .object({
      clientId: z.string().uuid('clientId must be a valid UUID'),
      rating: z.enum(RATINGS),
      // Preserve transcript and correctedText verbatim (no trimming, lowercasing, or normalization)
      transcript: z.string().max(maxTextLength, `transcript exceeds ${maxTextLength} characters`),
      correctedText: z
        .string()
        .max(maxTextLength, `correctedText exceeds ${maxTextLength} characters`)
        .nullable()
        .optional()
        .transform((val) => (val === undefined ? null : val)),
      modelId: z
        .string()
        .min(1, 'modelId is required')
        .max(128, 'modelId exceeds 128 characters')
        .regex(/^[A-Za-z0-9._:/-]+$/, 'modelId contains unsupported characters'),
      modelVersion: z
        .string()
        .min(1)
        .max(128)
        .nullable()
        .optional()
        .transform((val) => (val === undefined ? null : val)),
      source: z.enum(SOURCES),
      durationMs: z
        .number()
        .finite()
        .positive('durationMs must be positive')
        .max(maxDurationMs, `durationMs exceeds maximum of ${maxDurationMs} ms`)
        .transform((val) => Math.round(val)),
      locale: z
        .string()
        .min(2, 'locale must be a valid BCP-47 tag')
        .max(35, 'locale exceeds 35 characters')
        .regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, 'locale must be a valid BCP-47 tag'),
      app: z.object({
        platform: z.enum(PLATFORMS),
        version: z.string().min(1, 'app.version is required').max(64),
      }),
      consent: z.object({
        accepted: z.literal(true, {
          errorMap: () => ({ message: 'consent.accepted must be true' }),
        }),
        version: z.string().min(1, 'consent.version is required').max(64),
        acceptedAt: z
          .string()
          .datetime({ offset: true, message: 'consent.acceptedAt must be an ISO 8601 timestamp' }),
      }),
    })
    .strict();
}

export type FeedbackMetadata = z.infer<ReturnType<typeof createFeedbackMetadataSchema>>;

export const idempotencyKeySchema = z
  .string()
  .min(1, 'Idempotency-Key must not be empty')
  .max(128, 'Idempotency-Key exceeds 128 characters')
  .regex(/^[A-Za-z0-9._:-]+$/, 'Idempotency-Key contains invalid characters');
