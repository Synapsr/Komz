# Komz Cloud Console (`apps/console`)

Next.js (App Router) developer console & voice studio for **Komz Cloud** (`https://console.komz.synapsr.io`).

## Features

- **Transcription Studio (`/`)** — Live Breton & European speech-to-text over `POST /v1/audio/transcriptions` (`komz-max-v4`, `komz-mini-v4`, `komz-pro-v3`), supporting drag-and-drop audio upload, browser microphone recording (`MediaRecorder`), multiple output formats (`json`, `verbose_json`, `text`, `srt`, `vtt`), latency telemetry (`X-Komz-Latency-Ms`), and one-click copy/download.
- **Voice Synthesis Studio (`/tts`)** — ElevenLabs-inspired Breton TTS studio prepared for `komz-tts-v1` (`POST /v1/audio/speech`) with interactive contract snippets and early-access routing (no fake audio generated).
- **API Keys, Quotas & Access (`/keys`)** — Browser-local API key storage, real-time quota dashboard (`GET /v1/me/usage`), OpenAI SDK code examples (`curl`, Python, Node/TS), and public API access request intake (`POST /v1/access-requests` with `mailto:contact@synapsr.io` fallback).
- **Cloud Model Catalog (`/models`)** — Live `/v1/models` sync with embedded benchmark fallback and direct links to the Studio & `komz.synapsr.io` benchmarks.
- **Admin Panel (`/admin`)** — Session-memory-only `KOMZ_API_ADMIN_TOKEN` login to approve/reject access requests, mint API keys (shown once), and revoke keys.
- **Multilingual & Themed** — Full **FR / BR / EN** interface and Light / Dark mode aligned with Komz Design Tokens v2 (`design/tokens.json`).

## Local Development

```bash
cd apps/console
cp .env.example .env.local
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Quality Checks

```bash
pnpm check   # TypeScript strict check (tsc --noEmit)
pnpm lint    # ESLint (next/core-web-vitals + typescript)
pnpm test    # Vitest + React Testing Library
pnpm build   # Next.js standalone production build
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_KOMZ_API_URL` | `https://api.komz.synapsr.io` | Komz Cloud API base URL (no trailing slash). |
| `NEXT_PUBLIC_KOMZ_WEB_URL` | `https://komz.synapsr.io` | Public Komz website URL used for backlinks & benchmarks. |

> **Security note:** User API keys (`kmz_live_...`) are optionally stored in the user's browser `localStorage` only. The admin token (`KOMZ_API_ADMIN_TOKEN`) is kept strictly in React session memory and is never persisted to browser storage or embedded in the build.

## Docker & Easypanel Deployment

`apps/console/Dockerfile` builds a minimal non-root Node 22 standalone image exposing port `3000`.

```bash
docker build \
  --build-arg NEXT_PUBLIC_KOMZ_API_URL=https://api.komz.synapsr.io \
  --build-arg NEXT_PUBLIC_KOMZ_WEB_URL=https://komz.synapsr.io \
  -t komz-console ./apps/console

docker run --rm -p 3000:3000 komz-console
```

### Easypanel Configuration

1. Create an **App** service pointing to `github.com/Synapsr/Komz` (branch `main`).
2. Set **Build Path** to `apps/console` and **Dockerfile** to `Dockerfile`.
3. Optionally configure build args `NEXT_PUBLIC_KOMZ_API_URL` and `NEXT_PUBLIC_KOMZ_WEB_URL`.
4. Bind domain `console.komz.synapsr.io` to container port `3000`.
