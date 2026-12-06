import { z } from 'zod';
import { PLATFORMS, SOURCES } from './metadata.js';

export const TELEMETRY_EVENTS = ['model_download', 'transcription'] as const;
export type TelemetryEventType = (typeof TELEMETRY_EVENTS)[number];

export const MAX_TELEMETRY_BODY_BYTES = 8 * 1024; // 8 KiB
export const MAX_DOWNLOAD_DURATION_MS = 3_600_000; // 1 hour
export const MAX_AUDIO_DURATION_MS = 86_400_000; // 24 hours
export const MAX_INFERENCE_DURATION_MS = 3_600_000; // 1 hour

const modelIdSchema = z
  .string()
  .min(1, 'modelId is required')
  .max(128, 'modelId exceeds 128 characters')
  .regex(/^[A-Za-z0-9._:/-]+$/, 'modelId contains unsupported characters');

const modelVersionSchema = z
  .string()
  .min(1)
  .max(128)
  .nullable()
  .optional()
  .transform((val) => (val === undefined ? null : val));

const platformSchema = z.enum(PLATFORMS);
const appVersionSchema = z.string().min(1, 'appVersion is required').max(64);

export const modelDownloadTelemetrySchema = z
  .object({
    event: z.literal('model_download'),
    modelId: modelIdSchema,
    modelVersion: modelVersionSchema,
    platform: platformSchema,
    appVersion: appVersionSchema,
    success: z.boolean().optional().default(true),
    durationMs: z
      .number()
      .finite()
      .min(0, 'durationMs must be >= 0')
      .max(MAX_DOWNLOAD_DURATION_MS, `durationMs exceeds maximum of ${MAX_DOWNLOAD_DURATION_MS} ms`)
      .nullable()
      .optional()
      .transform((val) => (val === undefined || val === null ? null : Math.round(val) + 0)),
  })
  .strict();

export const transcriptionTelemetrySchema = z
  .object({
    event: z.literal('transcription'),
    modelId: modelIdSchema,
    modelVersion: modelVersionSchema,
    platform: platformSchema,
    appVersion: appVersionSchema,
    source: z.enum(SOURCES),
    audioDurationMs: z
      .number()
      .finite()
      .min(0, 'audioDurationMs must be >= 0')
      .max(MAX_AUDIO_DURATION_MS, `audioDurationMs exceeds maximum of ${MAX_AUDIO_DURATION_MS} ms`)
      .transform((val) => Math.round(val) + 0),
    inferenceDurationMs: z
      .number()
      .finite()
      .min(0, 'inferenceDurationMs must be >= 0')
      .max(
        MAX_INFERENCE_DURATION_MS,
        `inferenceDurationMs exceeds maximum of ${MAX_INFERENCE_DURATION_MS} ms`,
      )
      .nullable()
      .optional()
      .transform((val) => (val === undefined || val === null ? null : Math.round(val) + 0)),
  })
  .strict();

export const telemetryEventSchema = z.discriminatedUnion('event', [
  modelDownloadTelemetrySchema,
  transcriptionTelemetrySchema,
]);

export type ModelDownloadTelemetryEvent = z.infer<typeof modelDownloadTelemetrySchema>;
export type TranscriptionTelemetryEvent = z.infer<typeof transcriptionTelemetrySchema>;
export type TelemetryEventPayload = z.infer<typeof telemetryEventSchema>;
