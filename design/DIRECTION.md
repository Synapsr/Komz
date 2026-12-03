# Komz Design v2 — Visual & UX Direction

Komz v2 is a full visual and UX refresh designed as a studio sibling to Synapsr’s **Sondine** (`github.com/Synapsr/sondine`): monochrome clarity, tactile neutrality, tight modern typography, radical Granola-like simplicity, and one calm Breton coastal signature accent used with restraint.

---

## 1. Core Principles

1. **Monochrome first, color as atmosphere.** Retire `#1E4E8C` as the UI accent. Everyday chrome uses pure neutral surfaces and ink (`#0A0A0B` on white, `#FFFFFF` on charcoal `#141416`). Color appears only where voice comes alive or for clear semantic states.
2. **Surface separation without borders.** Replace heavy bordered cards and boxy chips with tonal shifts (`#FFFFFF` / `#FBFBFB` / `#F4F4F4` in light; `#141416` / `#1B1B1E` / `#232326` in dark) and soft, large diffused shadows on floating elements. Keep WCAG 1.4.11 `control-border` (≥ 3:1) strictly for checkboxes, focused fields, and high-contrast outlines.
3. **One dominant action per screen.** Primary CTAs are bold monochrome **pills** (`radius: 9999px`): black in light mode, white in dark mode. Secondary actions stay quiet (soft neutral fill or plain icon+label).
4. **Radical text minimalism (Granola-like).** Keep every resting screen under ~25–30 words of UI copy. Move pack details, offline badges, and long explanations out of the primary recording flow into Settings or contextual sheets.
5. **Accessible to everyone.** Designed for older Breton speakers as much as power users: large readable type (`17–20px` transcript text), ≥ 48dp / 44pt touch targets, WCAG 2.1 AA contrast (≥ 4.5:1 text, ≥ 3:1 controls), Dynamic Type / `sp` / `rem` scaling, plain warm French & English, and first-class dark mode.

---

## 2. Color System

### Neutral Surfaces & Ink (Monochrome Base)

| Role | Light | Dark | Usage |
| --- | --- | --- | --- |
| `background` (canvas) | `#FFFFFF` | `#141416` | Main app canvas, editorial transcript background |
| `surface` (raised) | `#FBFBFB` | `#1B1B1E` | Desktop sidebar, bottom sheet, floating cards |
| `surface-variant` (recessed) | `#F4F4F4` | `#232326` | Grouped list blocks, secondary pills, inputs, inline feedback strip |
| `surface-pressed` | `#E7E7E7` | `#2C2C30` | Pressed/hover row or pill fill |
| `accent` (primary action) | `#0A0A0B` | `#FFFFFF` | Primary pill CTA, idle record button, active icons |
| `text-on-accent` | `#FFFFFF` | `#141416` | Foreground on primary ink fills |
| `text-primary` | `#0A0A0B` | `#FFFFFF` | Headings, transcript copy, active labels |
| `text-secondary` | `#636369` | `#A1A1A6` | Subtitles, metadata, quiet hints (≥ 5.4:1 on all surfaces) |
| `border` (hairline) | `#E7E7E7` | `#2B2B2F` | Optional whisper hairlines (sticky bars, dividers) |
| `control-border` | `#76767C` | `#7A7A82` | Interactive checkboxes & focused inputs (WCAG 1.4.11 ≥ 3:1) |

### Komz Signature Accent — Breton Sea-Glass & Coastal Light

Distinct from Sondine’s sunset orange-to-sky gradient, Komz’s signature atmosphere evokes the Iroise sea and coastal light of Finistère:

| Token | Value | Role |
| --- | --- | --- |
| `signature-deep` | `#0F766E` (light) / `#2DD4BF` (dark) | Active recording control, live waveform core, AA-safe accent text (5.4:1 on `#FFFFFF`; 10.7:1 on `#141416`) |
| `signature-mid` | `#14B8A6` | Mid-tone sea-glass teal for atmospheric gradient & waveform bars |
| `signature-mist` | `#99E6D8` | Luminous sea-foam horizon highlight |
| `signature-sand` | `#F0D5B8` | Subtle warm Breton sand/granite highlight that warms the gradient |
| `recording-dot` | `#E5484D` (light) / `#FF6B6B` (dark) | Minimal live-mic indicator dot beside the timer (universal hardware cue) |

**Where the signature gradient is allowed (strictly limited to 4 places):**
1. Onboarding hero artwork (grainy atmospheric sea-glass → aqua → warm sand field + Komz waveform mark)
2. Active recording state (the morphed record button + gentle breathing halo)
3. Live audio level / waveform bars while speech is captured
4. The Komz app icon

### Semantic States
- `success`: `#16794B` (light) / `#4CD495` (dark)
- `warning`: `#9A5800` (light) / `#F0B94D` (dark)
- `danger`: `#C92A2A` (light) / `#F57670` (dark)

---

## 3. Typography — Allo (Round 0, SIL OFL-1.1)

**Decision:** Adopt **Allo** (`AlloRound0.woff2`, by Josh Puckett, redrawn from Inter 4.1, roundness axis fixed at `ROND=0`), bundled with `design/fonts/OFL.txt`.

**Evaluation summary:**
- **French & Breton coverage:** Verified against the font binary’s 716-codepoint `cmap` table — **0 missing glyphs** across all French & Breton characters (`é è ê ë à â ä ù û ü î ï ô ö ç œ æ ñ` upper & lower, straight `'` and curly `’` apostrophes for `c'h` / `c’h`, guillemets `« »`, em/en dashes `— –`, ellipsis `…`, and French narrow no-break space `U+202F`).
- **Optical sizing & weights:** Native variable `opsz` (`9–32`, with dedicated Display cuts at `opsz=32`) and `wght` (`100–900`).
- **Dynamic Type & scaling:**
  - **iOS:** CoreText loads `AlloRound0.woff2` natively (`Font.custom("AlloVariable-...", size: ..., relativeTo: style)` — identical to Sondine’s `theme.swift`), scaling seamlessly with Dynamic Type.
  - **Android:** Decompress `AlloRound0.woff2` → `AlloRound0.ttf` (via `fontTools`) for `res/font/allo_round0.ttf` (variable TTF supported on API 26+), scaled with Compose `sp`.
  - **Desktop / Web:** `@font-face` on `AlloRound0.woff2` with `font-optical-sizing: auto` and `rem` sizing.
- **License:** SIL Open Font License 1.1 (`design/fonts/OFL.txt`), compatible with Apache-2.0 app distribution when `OFL.txt` is kept alongside the font file. No Reserved Font Name.

### Type Scale

| Role | Size / Line | Weight | Tracking | Notes |
| --- | --- | --- | --- | --- |
| `display` | `32px / 38px` | `640` | `-0.035em` | Onboarding title, hero headings (`opsz=32`) |
| `title` | `24px / 29px` | `640` | `-0.025em` | Screen titles, wordmark (`opsz=32`) |
| `headline` | `18px / 24px` | `600` | `-0.015em` | Section titles, sheet headings |
| `transcript` | `20px / 32px` | `400` | `-0.008em` | Live recording & result transcript (editorial hero text) |
| `body` | `17px / 26px` | `400` | `-0.005em` | Default readable copy, form inputs |
| `callout` | `15px / 21px` | `500` | `0em` | Buttons, row titles, secondary labels |
| `caption` | `13px / 18px` | `400` | `0.005em` | Timestamps, sizes, quiet footnotes |
| `timer` | `44px / 48px` | `500` | `-0.035em` | Tabular numerals (`tnum` / `monospacedDigit()`), never jitters |

---

## 4. Spacing, Radii, Shadows & Motion

- **Spacing (4pt grid):** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`. Generous breathing room on idle and result canvases (`24px` phone margins, `40px` desktop padding).
- **Corner radii:** `xs: 8px`, `sm: 12px` (small controls/sidebar items), `md: 18px` (grouped containers, feedback strip, inputs), `lg: 28px` (hero art, sheets, modal dialogs), `full: 9999px` (all primary/secondary pills, record button, icon circles).
- **Shadows (no borders on floating elements):**
  - `shadow-sm`: `0 1px 3px 0 rgba(0, 0, 0, 0.06)`
  - `shadow-md`: `0 12px 32px -8px rgba(0, 0, 0, 0.12)` (record button, floating controls)
  - `shadow-lg`: `0 24px 64px -16px rgba(0, 0, 0, 0.16)` (modals, sheets)
- **Motion (matching Sondine’s curves):**
  - Small controls (`fast`): `200ms`, `cubic-bezier(0.16, 1, 0.3, 1)` (`scale(0.97)` on press).
  - Screens & sheets (`large`): `360ms`, `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Live voice: waveform bars and atmospheric halo respond directly to mic RMS (no gratuitous idle animation).
  - Reduced motion: all transitions collapse to instant or `<= 100ms` opacity fade; halo becomes static.

---

## 5. Icon Set — Phosphor Icons (MIT)

**Decision:** Standardize on **Phosphor Icons** (MIT license — 100% open-source, no paid key required for contributors) using **Regular** (1.75px clean geometric stroke) for resting controls and **Fill** for active navigation tabs and selected states.

- **Desktop / Web:** Inline SVG subset (or `@phosphor-icons/core`) committed cleanly under `design/`.
- **iOS & Android:** Apps may either bundle the small Phosphor SVG/vector subset (~20 glyphs) for pixel-identical parity with Desktop, or map 1-to-1 to **SF Symbols** (regular/fill) and **Material Symbols Rounded** (outlined/filled) via the platform table in `design/README.md`.

---

## 6. Per-Screen Layout Rules (What Stays & What Was Removed)

### Onboarding (`onboarding`)
- **Kept:** Komz atmospheric sea-glass hero art + waveform mark, one-line value proposition, compact temporary-French-model note, sticky bottom primary pill CTA preselecting the platform’s recommended pack (**Léger · 107 Mo** on phone, **Pro · 670 Mo** on desktop), quiet Wi-Fi line, and one subtle `Choisir un autre modèle` link.
- **Removed:** Dual competing radio cards on the first screen, loud blue info box, 3-step progress dots, secondary subheadings.

### Main Idle (`main-idle`)
- **Kept:** Minimal navigation (frameless desktop sidebar / quiet 3-icon phone tab bar), centered `104px` monochrome circular Record button with soft shadow, one short prompt (`Appuyez pour parler` + quiet `Espace` hint on desktop), and one quiet `Importer un fichier` secondary pill.
- **Removed:** Green `Hors ligne` pill badge, `Pack actif : Léger` chip, redundant `Enregistrer` heading, heavy bordered button, dashed drag-and-drop frame (drop still works anywhere on the desktop window, revealing an atmospheric overlay only while dragging!).

### Recording (`recording`)
- **Kept:** Quiet top bar with live mic dot (`●`) + large tabular timer (`00:24`), borderless open editorial transcript area with large progressive text (`20px`) and sea-glass live cursor, live sea-glass waveform meter, and the morphed atmospheric sea-glass Stop button.
- **Removed:** Red `Enregistrement en cours` pill badge, boxed transcript card, `Les silences sont ignorés automatiquement` line, `Arrêter` text caption under the stop button.

### Result (`result`)
- **Kept:** Quiet top metadata (`00:18 · Aujourd’hui`), borderless full-page selectable transcript (`20px / 32px` — **the text IS the page**), one dominant monochrome **`Copier`** pill + quiet circular/pill `Partager` and `Nouveau` actions (≥ 48px targets), and a single light borderless inline feedback bar (`Bonne transcription ?` + two 48×48px thumb icon buttons).
- **Removed:** Bordered transcript card, header toast collision (toast floats gently at bottom when tapped), stacked 3-button wall, heavy divider and giant 2-button feedback section.

### Feedback Sheet, History & Settings (Phase 2)
- **Feedback sheet:** Borderless `surface` sheet (`radius-lg: 28px`), recessed `surface-variant` text field, lighter consent card with WCAG 1.4.11 `control-border` checkbox (unchecked by default, verbatim spec text + privacy link), single monochrome pill CTA.
- **History:** Plain chronological list on clean canvas, separated only by subtle spacing or whisper hairlines — no card borders, no repeated 3-button toolbars on every row (tap to open, single quiet Copy icon).
- **Settings:** Clean grouped sections on `surface-variant` (`radius-md: 18px`) with zero borders; active pack, offline reassurance, model manager, and advanced feedback URL live quietly here.

---

## 7. Before → After Summary (v1 → v2)

| Dimension | v1 (Corporate Blue) | v2 (Sondine-Sibling Monochrome + Breton Sea-Glass) |
| --- | --- | --- |
| Primary CTA & chrome | `#1E4E8C` blue rectangles (`radius 12px`) | Monochrome black/white **pills** (`#0A0A0B` / `#FFFFFF`, `radius 9999px`) |
| Surface hierarchy | White cards with `#D3DDE8` borders on `#F7F9FC` | Borderless tonal neutrals (`#FFFFFF` / `#FBFBFB` / `#F4F4F4`; dark `#141416` / `#1B1B1E` / `#232326`) + soft large shadows |
| Brand color usage | Everywhere (buttons, links, borders, pills, tabs) | Atmospheric **Breton sea-glass → aqua → warm sand** grainy gradient used strictly on onboarding hero, live recording, waveform, and app icon |
| Typography | System fonts, standard tracking | **Allo (Round 0, OFL-1.1)** variable font with optical sizing (`opsz`), tight `-0.035em` display tracking, editorial `20px` transcripts |
| Onboarding copy & layout | ~95 words, 2 full pack cards + blue alert box | ~26 words, atmospheric hero + preselected platform pack CTA + `Choisir un autre modèle` link |
| Main idle chrome | `Hors ligne` badge + `Pack actif` chip + drop box | Pure canvas, one `104px` monochrome record button, one quiet `Importer un fichier` pill |
| Result screen | Boxed card + 3 stacked buttons + 2 giant feedback buttons | Borderless full-page text, one `Copier` pill + quiet icon actions, single inline `Bonne transcription ?` strip |

---

## 8. Backward Compatibility Contract (Phase 2)

When `design/tokens.json` and `design/generated/*` are updated in Phase 2, **all existing symbol names** (`KomzTheme.Colors.*`, `KomzLightColorScheme`, `KomzDarkColorScheme`, `KomzThemeTokens.colors.*`, `Dimens.*`, `--komz-*`, `komzTokens.*`) will remain intact so `apps/ios/`, `apps/android/`, and `apps/desktop/` continue compiling without breaking. New v2 tokens (e.g. `signature-deep`, `signature-mid`, `signature-mist`, `signature-sand`, `surface-pressed`, `recording-dot`) will be **added** alongside updated values.
