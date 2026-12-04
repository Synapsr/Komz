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

`apps/web/nixpacks.toml` configures static deployment with Nixpacks and `serve`:

- **Root / build directory**: `apps/web`
- **Build**: installs `pnpm@12.23.0` and `serve` locally into `/opt/komz-tools`, runs `/opt/komz-tools/node_modules/.bin/pnpm install --frozen-lockfile`, and builds the static bundle with `/opt/komz-tools/node_modules/.bin/pnpm run build` into `dist/`
- **Serve**: serves `dist/` via `/opt/komz-tools/node_modules/.bin/serve -s dist -l tcp://0.0.0.0:${PORT:-80}`
- **Port**: listens on `PORT` when provided, defaulting to `80`
