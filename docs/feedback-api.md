# Komz Feedback API

The Komz Feedback API allows iOS, Android, and Desktop clients to submit **explicitly consented** audio recordings and transcription feedback to help improve the open Breton ASR model.

The reference implementation lives in [`server/`](../server/README.md).

## Privacy & Client Rules

- Feedback is **opt-in per submission**. The consent checkbox in the app is unchecked by default. Without consent, nothing leaves the device.
- The server **never stores IP addresses or `User-Agent` headers** in the database, object storage, or logs.
- `clientId` is a random UUID generated once per app installation (not linked to any user identity) and displayed in Settings so a user can request GDPR deletion.
- Clients retry transient failures (`5xx`, network errors, `429`) with exponential backoff and persist the upload queue across restarts, reusing the same `Idempotency-Key` per submission.

---

## Public Endpoints

### `GET /v1/health`

Health check endpoint.

**Response `200 OK`**

```json
{ "ok": true }
```

Returns `503 Service Unavailable` (`{"ok": false}`) if the database is unreachable.

---

### `POST /v1/feedback`

Uploads one consented recording and its transcription metadata.

- **Content-Type**: `multipart/form-data`
- **Headers**:
  - `Idempotency-Key` *(recommended)*: Unique key per submission (e.g. UUID v4, 1–128 chars matching `[A-Za-z0-9._:-]`). Repeating a request with the same key returns `200 OK` with the original `id` and does not create a duplicate.

#### Multipart Form Fields

| Field | Type | Constraints |
| --- | --- | --- |
| `audio` | File (`audio/wav`) | Valid RIFF/WAVE, **PCM (format 1)**, **16 kHz**, **mono (1 channel)**, **16-bit**. Max **25 MiB** (`26,214,400` bytes) and max **13 minutes** (`780` s). Must match exactly what the ASR model heard. |
| `metadata` | JSON string (or `application/json` part) | Strict JSON object matching the schema below. |

#### `metadata` JSON Schema

```json
{
  "clientId": "550e8400-e29b-41d4-a716-446655440000",
  "rating": "bad",
  "transcript": "Demat deoc'h",
  "correctedText": "Demat deoc'h, penaos emañ ar bed ?",
  "modelId": "fr-fastconformer-115m-int8",
  "modelVersion": "1.0.0",
  "source": "mic",
  "durationMs": 2450,
  "locale": "fr-FR",
  "app": {
    "platform": "ios",
    "version": "0.1.0"
  },
  "consent": {
    "accepted": true,
    "version": "2026-12-01",
    "acceptedAt": "2026-12-02T20:15:00Z"
  }
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `clientId` | string (UUID) | Random per-install UUID |
| `rating` | `"good" \| "bad"` | User thumbs-up / thumbs-down rating |
| `transcript` | string | Verbatim model output (max 50,000 chars; never trimmed or normalized) |
| `correctedText` | string \| `null` | Optional user correction (max 50,000 chars; verbatim) |
| `modelId` | string | Active model pack ID (1–128 chars) |
| `modelVersion` | string \| `null` | Optional model pack version |
| `source` | `"mic" \| "import"` | Whether audio came from live microphone or imported file |
| `durationMs` | number | Positive audio duration in ms (max `780000`) |
| `locale` | string | App UI/device BCP-47 locale tag (e.g. `fr-FR`, `en-US`, `br`) |
| `app.platform` | `"ios" \| "android" \| "macos" \| "windows" \| "linux"` | Client platform |
| `app.version` | string | App version string (e.g. `0.1.0`) |
| `consent.accepted` | `true` | **Must be `true`**. Any other value is rejected with `400`. |
| `consent.version` | string | Privacy/consent text version (e.g. `2026-12-01`) |
| `consent.acceptedAt` | string (ISO 8601) | Timestamp with timezone offset (`Z` or `+HH:MM`) |

#### Status Codes

| Status | Meaning | Response Body |
| --- | --- | --- |
| `201 Created` | New feedback stored | `{"id": "<uuid>"}` |
| `200 OK` | Duplicate `Idempotency-Key` | `{"id": "<existing-uuid>"}` |
| `400 Bad Request` | Invalid JSON/schema, `consent.accepted !== true`, invalid WAV header/format, duration > 13 min, invalid `Idempotency-Key` | `{"error": "...", "message": "...", "issues"?: [...]}` |
| `413 Payload Too Large` | Audio > 25 MiB or multipart body too large | `{"error": "payload_too_large", "message": "..."}` |
| `429 Too Many Requests` | In-memory IP or `clientId` rate limit exceeded (default 30/hour). Includes `Retry-After` header in seconds. | `{"error": "rate_limit_exceeded", "message": "...", "retryAfterSeconds": ...}` |
| `5xx` | Temporary server/storage error — client should retry with backoff | `{"error": "...", "message": "..."}` |

#### `curl` Example

```bash
IDEMPOTENCY_KEY=$(uuidgen)
CLIENT_ID=$(uuidgen)

curl -i -X POST "http://localhost:3000/v1/feedback" \
  -H "Idempotency-Key: ${IDEMPOTENCY_KEY}" \
  -F "audio=@sample_16k_mono.wav;type=audio/wav" \
  -F "metadata={\"clientId\":\"${CLIENT_ID}\",\"rating\":\"bad\",\"transcript\":\"Demat\",\"correctedText\":\"Demat deoc'h !\",\"modelId\":\"fr-fastconformer-115m-int8\",\"modelVersion\":\"1.0.0\",\"source\":\"mic\",\"durationMs\":1000,\"locale\":\"fr-FR\",\"app\":{\"platform\":\"linux\",\"version\":\"0.1.0\"},\"consent\":{\"accepted\":true,\"version\":\"2026-12-01\",\"acceptedAt\":\"2026-12-02T20:15:00Z\"}}"
```

Repeating the exact same command with the same `Idempotency-Key` returns `200 OK` with the same `{"id": "..."}`.

---

## Admin Endpoints

All `/v1/admin/*` endpoints require `Authorization: Bearer <ADMIN_TOKEN>`. If `ADMIN_TOKEN` is not configured on the server, they return `503 Service Unavailable`.

### `GET /v1/admin/stats`

Returns aggregate counts and storage metrics.

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/stats"
```

### `GET /v1/admin/feedback`

Lists feedback records (paginated, newest first).

Query parameters: `limit` (1–500, default 50), `offset` (default 0), `rating` (`good` | `bad`), `modelId`, `platform`, `clientId`, `since` (ISO 8601), `until` (ISO 8601).

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/feedback?rating=bad&limit=20"
```

### `GET /v1/admin/feedback/:id`

Returns a single feedback record by UUID.

### `DELETE /v1/admin/feedback/:id`

Deletes a single feedback record from SQLite and removes its `audio.wav` and `metadata.json` from storage.

```bash
curl -X DELETE -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/feedback/<feedback-uuid>"
```

### `DELETE /v1/admin/clients/:clientId`

**GDPR erasure**: deletes **all** feedback records and stored audio/metadata blobs associated with `clientId`.

```bash
curl -X DELETE -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/clients/<client-uuid>"
```

### `GET /v1/admin/export`

Exports a Hugging Face `audiofolder`–compatible dataset (`metadata.jsonl` + `audio/<id>.wav`, excluding `clientId`).

Query parameters: `format` (`targz` default, or `jsonl`), `rating`, `modelId`, `platform`, `since`, `until`.

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  "http://localhost:3000/v1/admin/export" \
  -o komz-dataset.tar.gz
```
