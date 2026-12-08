# Komz Cloud API (`api/`)

Official cloud speech inference backend for **Komz** (`https://api.komz.bzh`).

- **Free for open-source and non-commercial projects** (`community_free` tier): API key granted on request with generous fair-use quotas (`60 req/h`, `18,000 s/month` / 5 h audio, `25 MB` max file size) and access to the entire Komz lineup.
- **Scalable commercial usage on request** (`commercial` tier): custom high or unlimited quotas, GPU priority for **Komz Max v5**, and multi-worker horizontal scaling.
- **100% OpenAI Audio API compatible**: drop-in replacement for `openai` Python/JS SDKs and `curl` on `POST /v1/audio/transcriptions` and `GET /v1/models`.
- **Live Breton, Gwenedeg & Gallo translation (`Troer`)**: `POST /v1/translate` (API key / Console session) and `POST /v1/public/translate` (IP rate-limited) run **`troer-mini-v2`** (`Synapsr/troer-mini-v2`, 100% MIT) live on CPU, while `GET /v1/models` and `GET /v1/public/translate/models` expose **`troer-max-v4`** (`63.73` chrF++, #1 BrezhBench v1) and **`troer-pro-v1`** (`49.30` chrF++, Apache-2.0) with transparent GPU-only status.
- **Komz-TTS v1 open-weights catalog**: exposes `komz-tts-max-v1`, `komz-tts-mini-v1` (with `komz-tts-v1` / `komz-tts` aliases) in `GET /v1/models` with Hugging Face links, licenses, and official benchmarks, while keeping `POST /v1/audio/speech` on a clean `501 Not Implemented` contract until hosted TTS launches.

---

## Served Models

| Model ID | Alias | Engine | Params / Size | Speed & Highlights | Status |
| --- | --- | --- | --- | --- | --- |
| `komz-max-v5` | `komz-max`, `komz-max-v4` | `faster_whisper` (`Synapsr/komz-max-v5`) | 809M · 819 MB INT8 / 1.62 GB FP16 · MIT | GPU FP16 65.8× RT / INT8 72.2× RT (beam=5, RTX 5080; CPU INT8 fallback) · **14.42% Selaou WER** (INT8; 14.11% FP16) · **12.50% Gwenedeg WER** (FP16, with `prompt=Gwenedeg`, forwarded as `initial_prompt`) · **11.28% French radio WER** · Breton & French (`br`, `fr`) | Available |
| `komz-mini-v4` | `komz-mini` | `sherpa_onnx` (`Synapsr/komz-mini-v4`) | 115M · 177.8 MB | CPU **125.5× RT** · **44.48% Public Gold WER** | Available |
| `komz-pro-v4` | `komz-pro`, `komz-pro-v3` | `sherpa_onnx` (`Synapsr/komz-pro-v4`) | 627M · 922.7 MB | CPU **49.0× RT** / GPU **610.2× RT** · **#1 non-Whisper (18.15% Selaou WER / 9.47% CER)** · Breton & French (`br`, `fr`) · 0 hallucination loops | Available |
| `komz-tts-max-v1` | `komz-tts-max`, `komz-tts-v1`, `komz-tts` | `qwen3_tts` (`Synapsr/komz-tts-max-v1`) | 1.92B · Apache-2.0 | 24 kHz studio · Composite **86.3/100** · WER **10.29%** / CER **3.85%** · SECS **0.826** · DNSMOS **3.35/4.14** · 3 s voice cloning + 5 KLTG dialects | Open weights (Cloud deploying) |
| `komz-tts-mini-v1` | `komz-tts-mini` | `pocket_tts` (`Synapsr/komz-tts-mini-v1`) | 100M · 418 MB · CC-BY-4.0 | CPU **2.15× RT** / GPU **96× RT** · Composite **81.8/100** · WER **12.16%** / CER **5.49%** · SECS **0.802** · DNSMOS **3.27/4.08** | Open weights (Cloud deploying) |
| `troer-max-v4` | `troer-max` | `peft_llm` (`Synapsr/troer-max-v4`) | 12B PEFT · 588 MB adapter · Gemma | **#1 BrezhBench v1 (63.73 chrF++ Peak / 62.26 Fast · 68.74 Breton · 72.4 BR→FR · 67.1 FR→BR · 36.4 Gallo · 53.94 Vannetais)** · **99.52%** grammar | GPU only (Cloud GPU soon) |
| `troer-pro-v1` | `troer-pro` | `madlad_t5` (`Synapsr/troer-pro-v1`) | 3B T5 · 400 MB · Apache-2.0 | **100% Apache-2.0 · 49.30 chrF++ global** (51.69 Breton · 54.1 FR→BR · 36.2 Gallo · 75.01 Mutations) · **99.19%** grammar | GPU only (Cloud GPU soon) |
| `troer-mini-v2` | `troer-mini` | `m2m100` (`Synapsr/troer-mini-v2`) | 484M · 974.9 MB · MIT | **Live CPU · 100% MIT · 48.44 chrF++** global (52.46 Breton · 67.4 BR→FR · 45.7 FR→BR · 26.5 Gallo · 51.99 Oral Radio) · **95.95%** grammar | **Available (CPU)** |
| `troer-max-v3` | — | `peft_llm` (`Synapsr/troer-max-v3`) | 12B PEFT · 588 MB · Gemma | Previous v3.0 release (`61.91` global / `65.68` Breton) — superseded by `troer-max-v4` | Legacy |

All ASR outputs are returned **verbatim** in UTF-8, preserving Breton orthography (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`), punctuation, and capitalization untouched.

---

## Quickstart with OpenAI SDKs & `curl`

### Python (`openai` SDK)

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://api.komz.bzh/v1",
    api_key="kmz_live_your_key_here",
)

# List available Komz models
for model in client.models.list():
    print(model.id)

# Transcribe Breton audio
with open("sample.wav", "rb") as audio_file:
    transcript = client.audio.transcriptions.create(
        model="komz-max-v5",
        file=audio_file,
        language="br",
        response_format="verbose_json",
    )

print(transcript.text)
```

### Node.js / TypeScript (`openai` SDK)

```ts
import fs from "node:fs";
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://api.komz.bzh/v1",
  apiKey: process.env.KOMZ_API_KEY,
});

const transcript = await client.audio.transcriptions.create({
  model: "komz-mini-v4",
  file: fs.createReadStream("sample.wav"),
  language: "br",
});

console.log(transcript.text);
```

### `curl`

```bash
curl -sS https://api.komz.bzh/v1/audio/transcriptions \
  -H "Authorization: Bearer kmz_live_your_key_here" \
  -F "file=@sample.wav" \
  -F "model=komz-max-v5" \
  -F "language=br" \
  -F "response_format=json"
```

Supported `response_format` values: `json`, `verbose_json`, `text`, `srt`, `vtt`.
API keys can be passed either via `Authorization: Bearer <key>` or `X-API-Key: <key>`.

---

## API Endpoints

### Public & OpenAI-Compatible

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | None | Liveness/readiness check (DB status, backend mode, available ASR models) |
| `GET` | `/v1/models` | None | OpenAI-compatible list of Komz models (including `komz-tts-v1` roadmap entry) |
| `GET` | `/v1/models/{model_id}` | None | Single model metadata (supports aliases `komz-max`, `komz-mini`, `komz-pro`, legacy `komz-max-v4` and `komz-pro-v3`) |
| `POST` | `/v1/audio/transcriptions` | API key | OpenAI-compatible audio transcription (`json`, `verbose_json`, `text`, `srt`, `vtt`) |
| `POST` | `/v1/audio/speech` | API key | Breton TTS roadmap contract (returns clean `501 Not Implemented` JSON) |
| `POST` | `/v1/translate` | API key | Live Breton, Oral KLT, Gwenedeg & Gallo ↔ French translation (`troer-mini-v2`, max 2,000 chars) |
| `POST` | `/v1/public/translate` | Public (IP rate-limited) | Public translator endpoint for `komz.bzh` (20 req/min, 150 req/day, max 400 chars) |
| `GET` | `/v1/public/translate/models` | None | Public status, benchmarks, and supported languages for Troer (`troer-mini-v2`, `troer-pro-v1`, `troer-max-v4`) |
| `GET` | `/v1/me/usage` | API key | Current key tier, quota limits, hourly rate status, monthly consumption & per-model breakdown |
| `POST` | `/v1/access-requests` | Public (IP rate-limited) | Request an open-source/non-commercial free key or a commercial scalable key |

### Admin API (`KOMZ_API_ADMIN_TOKEN`)

Pass `Authorization: Bearer $KOMZ_API_ADMIN_TOKEN` or `X-Admin-Token: $KOMZ_API_ADMIN_TOKEN`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/v1/admin/access-requests` | List access requests (optional `?status=pending\|approved\|rejected`) |
| `POST` | `/v1/admin/access-requests/{id}/approve` | Approve request, mint API key with tier/custom quotas, email key (optional `send_email`, default `true`), return secret **once** |
| `POST` | `/v1/admin/access-requests/{id}/reject` | Reject a pending access request with optional `review_note` and email notification (`send_email`, default `true`) |
| `POST` | `/v1/admin/keys` | Create an API key directly (`community_free` or `commercial`), optionally email key (`send_email`, default `false`), return secret **once** |
| `GET` | `/v1/admin/keys` | List keys (prefixes, tiers, status, current month usage — hashes/secrets never returned) |
| `DELETE` | `/v1/admin/keys/{id}` | Immediately revoke an API key |
| `GET` | `/v1/admin/usage` | Platform-wide monthly usage stats (`?month=YYYY-MM`) by model, tier, and top keys |

### Transactional Emails (Resend)

Komz Cloud API integrates with **Resend** (`https://api.resend.com/emails`) to automate transactional emails while remaining strictly fault-tolerant (Resend failures never fail API routes):

| Variable | Default | Purpose |
| --- | --- | --- |
| `RESEND_API_KEY` | `""` (disabled) | Resend API key; leave empty in dev/CI to disable email sending cleanly |
| `KOMZ_EMAIL_FROM` | `Komz Cloud <komz@lumy.agency>` | Verified sender address (`lumy.agency`) |
| `KOMZ_EMAIL_REPLY_TO` | `contact@synapsr.io` | Reply-To address for outgoing transactional emails |
| `KOMZ_ADMIN_NOTIFY_EMAIL` | `contact@synapsr.io` | Team inbox notified on new `/v1/access-requests` (leave empty to disable) |
| `KOMZ_CONSOLE_URL` | `https://console.komz.bzh` | Console base URL linked in emails (`/keys`, `/admin`) |

### Quota & Rate-Limit Headers

Every transcription response (and `429 Too Many Requests` error) includes:

- `X-RateLimit-Limit` / `X-RateLimit-Remaining` / `X-RateLimit-Reset`
- `X-Quota-Seconds-Limit` (`unlimited` when uncapped) / `X-Quota-Seconds-Used`
- `Retry-After` (on `429` responses)

All error responses use the OpenAI error envelope:

```json
{
  "error": {
    "message": "Monthly audio quota exceeded ...",
    "type": "rate_limit_error",
    "code": "monthly_quota_exceeded"
  }
}
```

---

## Local Development & Testing

```bash
cd api
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# Run linter and test suite (uses KOMZ_INFERENCE_BACKEND=mock automatically in fixtures)
ruff check .
pytest -v

# Start local server with deterministic mock inference
KOMZ_INFERENCE_BACKEND=mock KOMZ_API_ADMIN_TOKEN=dev-admin-token \
  uvicorn komz_api.main:app --reload --port 8000
```

To run real local inference weights:

```bash
pip install -e ".[whisper,sherpa]"
KOMZ_INFERENCE_BACKEND=auto KOMZ_API_ADMIN_TOKEN=dev-admin-token \
  uvicorn komz_api.main:app --port 8000
```

---

## Deployment (CPU, GPU & Horizontal Scaling)

### Docker Compose (CPU profile)

Ideal for serving `komz-mini-v4` (125.5× RT CPU), `komz-pro-v4` (49.0× RT CPU), and CPU INT8 fallback for `komz-max-v5`:

```bash
cd api
cp .env.example .env
# Edit KOMZ_API_ADMIN_TOKEN in .env
docker compose --profile cpu up -d --build
```

### Docker Compose (GPU CUDA profile)

Recommended for production `komz-max-v5` workloads (FP16 65.8× RT / INT8 72.2× RT at beam=5 on an RTX 5080 — Easypanel GPU, RunPod, or dedicated CUDA hosts):

```bash
cd api
cp .env.example .env
docker compose --profile gpu up -d --build
```

### Horizontal Scaling Notes

- **Concurrency per container**: tune `KOMZ_MAX_CONCURRENT_JOBS` to match available CPU cores or GPU VRAM (`4` on CPU hosts, `8`+ on A10G/L4/L40S/A100 GPUs).
- **Shared model cache**: mount `KOMZ_MODELS_CACHE_DIR` on persistent storage so replicas skip repeated Hugging Face downloads.
- **Database persistence**: SQLite runs in WAL mode by default (`KOMZ_API_DB_PATH=/data/komz_api.db`), suitable for single-node deployments. For multi-node active-active scaling behind a load balancer, implement the `Repository` protocol in `komz_api/db.py` backed by PostgreSQL while keeping all route, auth, and quota code unchanged.
