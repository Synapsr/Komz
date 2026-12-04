# Komz Web Landing (`apps/web/`)

Official download landing page for **Komz** — offline, open-source (Apache-2.0) Breton speech-to-text built by Synapsr in Brest.

## Stack

- Vite + React + TypeScript + Tailwind CSS v4
- WebGL2 GLSL coastal atmospheric gradient (`SkySurface` & `SkyWord`) with automatic offscreen pause (`IntersectionObserver`), CSS fallback, and `prefers-reduced-motion` support
- Bilingual FR (default) / EN interface using the bundled **Allo** typeface (`design/fonts/AlloRound0.woff2`) and Komz v2 design tokens (`design/tokens.json`)

## Development

```bash
cd apps/web
pnpm install
pnpm dev
```

## Verification

```bash
cd apps/web
pnpm typecheck
pnpm test
pnpm build
```

The production build outputs a static site in `apps/web/dist/` ready for any static host.

## Deployment (Nixpacks)

`apps/web/nixpacks.toml` and `apps/web/Caddyfile` configure static deployment with Nixpacks and Caddy:

- **Root / build directory**: `apps/web`
- **Build**: installs `pnpm@12.23.0`, runs `pnpm install --frozen-lockfile`, and builds the static bundle with `pnpm run build` into `dist/`
- **Serve**: starts Caddy via `caddy run --config Caddyfile --adapter caddyfile`
- **Port**: listens on `PORT` when provided, defaulting to `80` (`:{$PORT:80}`)
