# Komz Feedback Server

Small, self-hostable feedback intake service for [Komz](../README.md). It receives **consented** audio recordings and transcription feedback from the iOS, Android, and Desktop apps, indexes them in SQLite, stores audio + metadata JSON on disk or S3-compatible object storage, supports GDPR erasure by `clientId`, and exports Hugging Face–compatible (`audiofolder`) datasets.

See [docs/feedback-api.md](../docs/feedback-api.md) for the complete HTTP API contract and `curl` examples.

## Features

- **Exact Komz Feedback API**: `POST /v1/feedback` (`multipart/form-data` with `Idempotency-Key` deduplication) and `GET /v1/health`.
- **Strict validation**: Zod schema validation for `metadata`, mandatory `consent.accepted === true`, RIFF/WAVE header verification (PCM, 16 kHz, mono, 16-bit), max size 25 MiB, max duration 13 minutes, text length caps, verbatim UTF-8 preservation (never trims or lowercases Breton/French text).
- **Pluggable storage**: local filesystem (default) or any S3-compatible bucket (AWS S3, Scaleway, OVH, Cloudflare R2, MinIO, Garage) + SQLite index (built-in `node:sqlite`, zero native C++ build dependencies).
- **Privacy by design**: never stores IP addresses or `User-Agent` headers; in-memory sliding-window rate limiting per hashed IP and per `clientId`; structured logs without personal data.
- **Admin & dataset export** (Bearer `ADMIN_TOKEN`): stats, paginated listing, delete by `id`, GDPR erasure by `clientId`, and Hugging Face `audiofolder` export (CLI and HTTP `.tar.gz` / `.jsonl`).

## Quick Start (Docker Compose)

```bash
cd server
cp .env.example .env
# Optional: set ADMIN_TOKEN in .env to enable /v1/admin/*
docker compose up --build -d
curl http://localhost:3000/v1/health
# -> {"ok":true}
```

Stop and remove:

```bash
docker compose down
```

## Local Development

Requires **Node.js >= 22.13** (Node 24 recommended) and **pnpm**.

```bash
cd server
pnpm install
cp .env.example .env
pnpm dev
```

Useful scripts:

| Command | Description |
| --- | --- |
| `pnpm dev` | Run with watch reload (`tsx`) |
| `pnpm typecheck` | TypeScript type check (`tsc --noEmit`) |
| `pnpm lint` | ESLint across `src/` and `tests/` |
| `pnpm test` | Run Vitest unit & API contract tests |
| `pnpm build` | Compile TypeScript to `dist/` |
| `pnpm start` | Run compiled production server |
| `pnpm export -- --out ./dataset` | Export Hugging Face `audiofolder` dataset to disk |

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Bind address |
| `PORT` | `3000` | HTTP listen port |
| `DATA_DIR` | `./data` | Base directory for SQLite and local blob storage |
| `DATABASE_PATH` | `$DATA_DIR/komz-feedback.sqlite` | Explicit SQLite file path |
| `STORAGE_BACKEND` | `local` | `local` or `s3` |
| `STORAGE_LOCAL_DIR` | `$DATA_DIR/storage` | Directory for local audio + metadata blobs |
| `S3_BUCKET` | — | S3 bucket name (required when `STORAGE_BACKEND=s3`) |
| `S3_REGION` | `us-east-1` | S3 region |
| `S3_ENDPOINT` | — | Custom S3-compatible endpoint (e.g. Scaleway, R2, MinIO) |
| `S3_ACCESS_KEY_ID` | — | S3 access key (omit to use IAM role / default credential chain) |
| `S3_SECRET_ACCESS_KEY` | — | S3 secret key |
| `S3_FORCE_PATH_STYLE` | `true` if `S3_ENDPOINT` set | Use path-style S3 URLs |
| `S3_PREFIX` | `""` | Optional key prefix inside the bucket |
| `ADMIN_TOKEN` | `""` (disabled) | Bearer token for `/v1/admin/*`. Leave unset to disable admin routes (`503`). |
| `TRUST_PROXY` | `false` | Set `true` behind a trusted reverse proxy so rate limiting reads `X-Forwarded-For` / `X-Real-IP` |
| `MAX_AUDIO_BYTES` | `26214400` (25 MiB) | Maximum WAV file size in bytes |
| `MAX_DURATION_SECONDS` | `780` (13 min) | Maximum WAV audio duration in seconds |
| `MAX_TEXT_LENGTH` | `50000` | Maximum length for `transcript` and `correctedText` |
| `RATE_LIMIT_WINDOW_MS` | `3600000` (1 h) | Sliding window duration for rate limits |
| `RATE_LIMIT_IP_MAX` | `30` | Max `POST /v1/feedback` requests per IP per window |
| `RATE_LIMIT_CLIENT_MAX` | `30` | Max `POST /v1/feedback` requests per `clientId` per window |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error`, or `silent` |

## Exporting a Hugging Face Dataset

### Option 1: CLI (writes directly to a directory)

```bash
# Locally
pnpm export -- --out ./hf-dataset

# Or inside a running Docker container
docker compose exec komz-feedback node dist/cli/export.js --out /tmp/hf-dataset
```

Optional filter flags: `--rating good|bad`, `--model-id <id>`, `--platform ios|android|macos|windows|linux`, `--since <ISO8601>`, `--until <ISO8601>`.

Output layout:

```text
hf-dataset/
├── metadata.jsonl
└── audio/
    ├── <uuid-1>.wav
    └── <uuid-2>.wav
```

Each line in `metadata.jsonl` contains:

```json
{
  "file_name": "audio/<id>.wav",
  "text": "Corrected text if provided, otherwise transcript",
  "transcript": "Original model output",
  "rating": "bad",
  "model_id": "fr-fastconformer-115m-int8",
  "duration": 3.42,
  "platform": "ios",
  "created_at": "2026-12-02T20:15:00.000Z"
}
```

`clientId` is never included in exports. You can load the folder directly with Hugging Face `datasets`:

```python
from datasets import load_dataset

ds = load_dataset("audiofolder", data_dir="./hf-dataset")
```

### Option 2: Admin HTTP endpoint

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/export" \
  -o komz-feedback-dataset.tar.gz

mkdir -p hf-dataset && tar -xzf komz-feedback-dataset.tar.gz -C hf-dataset
```

## GDPR Erasure

Users can see their anonymous `clientId` in Komz Settings and request erasure. Delete all records and stored audio/metadata blobs for a `clientId`:

```bash
curl -X DELETE \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/clients/<client-uuid>"
```

## Production Deployment Example (Caddy + S3)

1. Configure `.env`:

   ```dotenv
   TRUST_PROXY=true
   STORAGE_BACKEND=s3
   S3_BUCKET=komz-feedback-prod
   S3_REGION=fr-par
   S3_ENDPOINT=https://s3.fr-par.scw.cloud
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   ADMIN_TOKEN=<output of openssl rand -hex 32>
   ```

2. Bind the container only to localhost (`127.0.0.1:3000:3000`) and terminate TLS in front with Caddy:

   ```caddyfile
   feedback.komz.example {
       request_body {
           max_size 26MB
       }
       reverse_proxy 127.0.0.1:3000
   }
   ```

   Note: if using nginx, set `client_max_body_size 26m;` and disable access-log IP retention if desired for full privacy alignment.
