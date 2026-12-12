# Komz Landing Site (`site/`)

Static Astro landing page for [Komz](https://github.com/Synapsr/Komz) — offline, free, open-source voice transcription built for Breton by Synapsr (Brest).

## Highlights

- **100% static (`output: "static"`)**: zero SSR, zero UI framework runtime, zero external CDN requests.
- **Real Komz Sky WebGL2 shader**: imports `design/sky/komz-sky.ts` directly with optimized WebP fallbacks and strict `prefers-reduced-motion` support.
- **Bilingual (FR / EN) & Light / Dark**: `/` (FR), `/en/` (EN), `/privacy/` (FR), `/en/privacy/` (EN).
- **Deploy anywhere**: ready for Cloudflare Pages, GitHub Pages, or `openbot.site` (serve `site/dist/`).

## Commands

```bash
pnpm --dir site install
pnpm --dir site dev       # local dev server
pnpm --dir site check     # Astro + TypeScript checks
pnpm --dir site build     # build static output into site/dist/
pnpm --dir site verify    # validate HTML, internal links, zero-CDN, and size budget
```
