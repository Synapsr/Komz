# Allo (Round 0) — Komz Typeface

Komz v2 uses **Allo** by Josh Puckett (a redrawing of Inter 4.1 with `ROND=0`), matching Synapsr’s Sondine studio family.

- **License:** SIL Open Font License 1.1 — see [`OFL.txt`](OFL.txt) (must stay alongside the font files when bundled or redistributed).
- **Glyph coverage:** 716 codepoints verified with `fontTools` — 100% coverage of French & Breton diacritics (`é è ê ë à â ä ù û ü î ï ô ö ç œ æ ñ` upper & lower), straight `'` and curly `’` apostrophes (`c'h` / `c’h`), guillemets `« »`, dashes `— –`, ellipsis `…`, and narrow no-break space `U+202F`.
- **Variable axes:** `opsz` (`9–32`, Display named instances at `32`), `wght` (`100–900`).

## Files by Platform

| File | Platforms | Integration |
| --- | --- | --- |
| `AlloRound0.woff2` | Desktop / Web (Tauri), iOS (CoreText) | Referenced directly by `design/generated/web/tokens.css` (`@font-face`) and `KomzTheme.swift` (`CTFontManagerRegisterFontsForURL`). |
| `allo_round0.ttf` | Android (`res/font/`), optional iOS fallback | Variable TTF decompressed from `AlloRound0.woff2` via `fontTools`. Android Compose loads it via `Font(R.font.allo_round0, weight = ..., variationSettings = ...)`. |
| `OFL.txt` | All platforms | Ship alongside bundled font files and reference in Settings → Open-source licenses. |
