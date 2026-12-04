# Komz Design System (v2)

Single source of truth for the visual language, W3C design tokens, localized copy, **Allo** typeface, **Phosphor** icon subset, app icon exports, and reference screen mockups shared by all three Komz clients:

- **iOS** (`apps/ios/`, SwiftUI)
- **Android** (`apps/android/`, Jetpack Compose + Material 3)
- **Desktop** (`apps/desktop/`, Tauri 2 web frontend)

> **Read [`DIRECTION.md`](DIRECTION.md) first** for the v2 visual principles, palette, per-screen layout rules, and v1 → v2 changes.
> **Contract rule:** Apps reference files under `design/generated/`, `design/fonts/`, `design/icons/`, and `design/icon/` directly from their builds — **never copy** generated code into `apps/*`.

---

## Directory Structure

```text
design/
├── DIRECTION.md                      # Complete v2 visual & UX direction + per-screen checklist
├── tokens.json                       # W3C Design Tokens v2 (monochrome neutrals + Breton sea-glass + Allo)
├── strings/
│   ├── fr.json                       # Source UI strings (French, plain & concise)
│   ├── en.json                       # English UI strings
│   └── br.json                       # Verified Breton UI strings (Brezhoneg)
├── fonts/
│   ├── AlloRound0.woff2              # Variable WOFF2 (Desktop/Web & iOS CoreText)
│   ├── allo_round0.ttf               # Variable TTF (Android res/font/ & optional iOS)
│   ├── OFL.txt                       # SIL Open Font License 1.1 (bundle alongside fonts)
│   └── README.md                     # Provenance & glyph coverage verification
├── icons/
│   └── phosphor/                     # 29 official MIT Phosphor SVGs + LICENSE + manifest.json
├── sky/                              # Komz Sky: grainy animated atmospheric shader (Apache-2.0)
│   ├── README.md                     # Parameters, palette stops, platform ports & previews
│   ├── komz-sky.vert.glsl            # Canonical GLSL ES 3.00 vertex shader
│   ├── komz-sky.frag.glsl            # Canonical GLSL ES 3.00 fragment shader (domain warp + TPDF grain)
│   ├── komz-sky.ts                   # Zero-dep WebGL2 component (half-res, 30 fps, visibility/reduced-motion)
│   ├── ios/                          # SwiftUI Metal shader (KomzSky.metal + KomzSkyView.swift)
│   ├── android/                      # Jetpack Compose AGSL RuntimeShader (KomzSkyShader.kt)
│   ├── frames/                       # Pre-rendered static PNGs (OG 1200×630, 1600×900, 1080×1080, README, UI)
│   └── preview/                      # 6s seamless loop (.webm, .mp4, .gif) + 400% grain crop PNG
├── icon/
│   ├── komz-icon.svg                 # Master 1024×1024 Breton sea-glass waveform SVG
│   ├── komz-icon-monochrome.svg      # Monochrome SVG waveform
│   ├── ios/
│   │   ├── AppIcon-1024.png          # Opaque 1024×1024 universal iOS icon
│   │   └── AppIcon.appiconset/       # Ready-to-use Xcode AppIcon set (Contents.json + PNG)
│   ├── android/                      # Adaptive icon XMLs (foreground/background/monochrome) + PNGs
│   └── tauri/                        # icon-1024.png + all standard Tauri bundle PNG sizes
├── generated/                        # Committed build outputs consumed directly by apps (backward-compatible symbols)
│   ├── ios/
│   │   ├── KomzTheme.swift
│   │   └── Localizable.xcstrings
│   ├── android/
│   │   ├── KomzTheme.kt
│   │   └── res/
│   │       ├── values/strings.xml        # French (default)
│   │       ├── values-en/strings.xml     # English
│   │       └── values-br/strings.xml     # Breton (Brezhoneg)
│   └── web/
│       ├── tokens.css
│       ├── tokens.ts
│       └── i18n/
│           ├── fr.json
│           ├── en.json
│           └── br.json
├── mockups/
│   ├── index.html                    # Filterable visual gallery (28 screens × 4 variants + before/after)
│   ├── before-after.png              # Side-by-side v1 → v2 phone light comparison board
│   ├── styles.css                    # Shared v2 stylesheet consuming generated/web/tokens.css
│   ├── *.html                        # 28 standalone static screen/state mockups
│   └── png/*.png                     # 112 high-DPI Chromium renders (390px & 960px, light & dark)
├── scripts/
│   ├── generate.mjs                  # Regenerates all 11 files in design/generated/
│   ├── render-sky.mjs                # Renders Komz Sky static frames, 400% grain crop & 6s loop videos
│   ├── build-mockups.mjs             # Builds the 28 HTML mockups + gallery from strings/fr.json
│   ├── render-mockups.mjs            # Renders & verifies all 112 PNGs (0 clipping/edge defects)
│   ├── render-before-after.mjs       # Generates the v1 → v2 phone comparison board
│   └── render-icons.mjs              # Renders iOS, Android & Tauri icon PNGs from Komz Sky frame + waveform
└── tests/
    ├── contrast.test.mjs             # WCAG 2.1 AA text (>=4.5:1) & UI control (>=3:1) contrast tests
    ├── strings.test.mjs              # Key, placeholder, plural, verbatim consent & no-colour-only checks
    ├── generated.test.mjs            # Contract path, freshness, xcstrings, XML, Swift/Kotlin checks
    └── kotlin-stubs/*.kt             # Minimal Compose stubs for `kotlinc` CI verification
```

### Commands

```bash
# Regenerate all platform files in design/generated/
pnpm --dir design build

# Verify committed generated files match sources (enforced in CI)
pnpm --dir design check:generated

# Run WCAG AA contrast, string parity, and generated schema tests
pnpm --dir design test

# Re-render Komz Sky static frames, 400% grain crop, and 6s preview videos
pnpm --dir design render:sky

# Rebuild all 28 HTML mockups and render + verify all 112 PNGs
pnpm --dir design render:mockups

# Re-render all iOS, Android, and Tauri icon PNG exports
pnpm --dir design render:icons
```

---

## Component Rules & States (v2)

### 1. Record Button (`idle` 104px → `recording` 96px)

| State | Fill | Icon / Glyph | Outer Halo / Ring | Behavior & Accessibility |
| --- | --- | --- | --- | --- |
| **Idle** | `accent` (`#0A0A0B` light / `#FFFFFF` dark) | `microphone-fill` (`34px`, `text-on-accent`) | Subtle `144px` concentric neutral hairline (`7–10%` opacity) | Single tap (or `Space` on desktop) starts recording. Label: `a11y.record_button_start`. |
| **Recording** | Signature sea-glass gradient (`#0F766E` light / `#2DD4BF` dark) | Rounded square stop (`26px`, `radius: 7px`, `text-on-recording`) | `148px` soft radial sea-glass → aqua → warm-sand halo responding to RMS | Single tap (or `Space`) stops recording. Label: `a11y.record_button_stop`. |
| **Processing** | `surface-variant` | Indeterminate spinner (`accent`) | None | Brief state while final VAD segment transcribes; prevents double-tap. Label: `a11y.record_button_processing`. |
| **Disabled** | `surface-variant` (`50%` opacity) | `microphone` (`text-secondary`) | None | Only when mic permission is denied or no pack is installed; always paired with clear recovery action. |

### 2. Live Audio Waveform & Timer
- **Timer:** `28px` semibold Allo with tabular numerals (`monospacedDigit()` / `tnum`), prefixed by a `9px` live dot (`recording-dot`: `#D9383E` light / `#FF6B6B` dark). Announce on focus or every 30s (never every second).
- **Waveform:** `44px` tall, 15–19 centered rounded pill bars (`5px` wide, `5px` gap). Silent edges in `meter-inactive`; active speech bars in sea-glass gradient (`#5EEAD4` → `#0F766E` light; `#99F6E4` → `#14B8A6` dark). Single grouped accessibility label (`a11y.level_meter`).

### 3. Editorial Transcript (Live & Result)
- **No box or border:** text sits directly on `background` (`#FFFFFF` / `#141416`) at `20px / 32px` (phone) and `22px / 36px` (desktop), selectable.
- **Strict ASR output rule:** display recognizer output **verbatim** — never lowercase, trim inner characters, strip punctuation, or normalize diacritics/apostrophes (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`). Only join consecutive VAD segments with a single ASCII space.
- While recording, append segments progressively with a `2.5px` vertical `signature` cursor bar.

### 4. Primary Pills, Secondary Controls & Copy Toast
- Primary CTA: monochrome pill (`accent` fill, `text-on-accent` text, `52px` height, `radius: 9999px`, `scale(0.97)` press feedback on `200ms cubic-bezier(0.16, 1, 0.3, 1)`).
- Secondary CTA: borderless `surface-variant` pill (`52px` height) or circular icon button (`52×52px` for Share/Delete, `48×48px` for thumbs & sheet close).
- Copy toast: non-blocking high-contrast monochrome pill (`Copié` / `Copied`), auto-dismisses after `2.5s`, announces via VoiceOver / TalkBack / ARIA `role="status"`.

### 5. Inline Feedback Strip & Feedback Sheet
- **Inline strip (bottom of Result):** single borderless `surface-variant` bar (`radius: 18px`, `padding: 8px 10px 8px 18px`) with `Bonne transcription ?` left and two `48×48px` circular `thumbs-up` / `thumbs-down` buttons right (`background`/`surface` fill + `shadow-sm`).
- **Feedback sheet:** borderless `surface` sheet (`radius: 28px`, `36×4px` drag handle on phone, centered `max-width: 500px` modal on desktop). Contains prefilled editable `Correct text` field (`control-border`), unchecked-by-default consent box (`control-border` checkbox + verbatim spec consent sentence + `Confidentialité` link), short local-only note, and monochrome pill CTA (`Enregistrer en local` → `Envoyer`). Stack action buttons full-width vertically on phone (`< 720px`) so labels stay single-line.

### 6. Model Pack Rows, History Lists & Settings
- **Zero card borders:** group related rows inside `surface-variant` containers (`radius: 18px`) or separated plain list rows; mark the active/selected pack with a clean `2px` `accent` inset outline and `pill-success` (`Actif`).
- **Decimal SI sizes:** Light = `107 Mo` (`106,902,947` B), Pro = `671 Mo` (`670,576,784` B) — no decimals at `>= 100 MB`.
- **Sticky bottom action (phones):** pin single primary progression CTAs (such as onboarding pack install + phone-only Wi-Fi hint) in a sticky bottom bar above the safe area so the primary action is always visible without scrolling, even at 200% font scale. **Never show the Wi-Fi hint on desktop.**

---

## Accessibility & Motion Rules

- **WCAG 2.1 AA text contrast:** ≥ 4.5:1 for all text/background pairs in light and dark modes (verified by `design/tests/contrast.test.mjs`).
- **WCAG 1.4.11 control contrast:** ≥ 3.0:1 for `control-border` (checkboxes, text inputs) and `focus-ring` across `background`, `surface`, and `surface-variant`.
- **WCAG 1.4.1 / 1.3.3:** zero colour-only UI wording (enforced by `design/tests/strings.test.mjs`).
- **Touch targets:** every interactive control is `>= 48×48dp` / `>= 44×44pt`.
- **Reduced motion:** when `@Environment(\.accessibilityReduceMotion)` (iOS), `ANIMATOR_DURATION_SCALE == 0` (Android), or `prefers-reduced-motion: reduce` (Web) is active, disable press scales, sheet slides, and halo pulsing (`0ms` or `<= 100ms` opacity fade).

---

## Cross-Platform Icon Mapping (Phosphor MIT ↔ Native)

| Concept | Phosphor (`design/icons/phosphor/`) | iOS (SF Symbols) | Android (Material Symbols Rounded) |
| --- | --- | --- | --- |
| Record / Mic (active/hero) | `microphone-fill` | `mic.fill` | `mic` (filled) |
| Record / Mic (resting) | `microphone` | `mic` | `mic` (outlined) |
| Mic permission denied | `microphone-slash` | `mic.slash.fill` | `mic_off` |
| History (resting / active) | `clock-counter-clockwise` / `-fill` | `clock.arrow.circlepath` | `history` |
| Settings (resting / active) | `gear-six` / `-fill` | `gearshape` / `gearshape.fill` | `settings` |
| Import audio file | `file-arrow-up` | `doc.badge.arrow.up` | `upload_file` |
| Copy | `copy` | `doc.on.doc` | `content_copy` |
| Share | `export` | `square.and.arrow.up` | `share` |
| New recording | `plus` | `plus` | `add` |
| Feedback good / bad | `thumbs-up` / `thumbs-down` | `hand.thumbsup` / `hand.thumbsdown` | `thumb_up` / `thumb_down` |
| Download pack | `download-simple` | `arrow.down.circle` | `download` |
| Pause / Resume | `pause` / `play` | `pause.fill` / `play.fill` | `pause` / `play_arrow` |
| Import model folder | `folder-open` | `folder` | `folder_open` |
| Delete | `trash` | `trash` | `delete` |
| Check / Close / Back / Caret | `check`, `x`, `arrow-left`, `caret-right` | `checkmark`, `xmark`, `chevron.left`, `chevron.right` | `check`, `close`, `arrow_back`, `chevron_right` |
| Offline / Privacy shield | `shield-check` | `checkmark.shield` | `verified_user` |
| Wi-Fi / Offline / Storage / Warn / Bad file | `wifi-high`, `cloud-slash`, `hard-drive`, `warning-circle`, `file-x` | `wifi`, `icloud.slash`, `internaldrive`, `exclamationmark.circle`, `doc.badge.ellipsis` | `wifi`, `cloud_off`, `storage`, `error_outline`, `file_present` |

---

## How Each App Consumes `design/` (Backward-Compatible)

All v1 symbol names remain intact in `KomzTheme.swift`, `KomzTheme.kt`, `tokens.css`, and `tokens.ts`; v2 tokens (`signature`, `signatureMid`, `signatureMist`, `signatureSand`, `surfacePressed`, `recordingDot`, `transcript`) are additive.

### iOS (`apps/ios/` — XcodeGen)

```yaml
targets:
  Komz:
    sources:
      - path: Sources
      - path: ../../design/generated/ios/KomzTheme.swift
      - path: ../../design/generated/ios/Localizable.xcstrings
      - path: ../../design/fonts/AlloRound0.woff2
        buildPhase: resources
      - path: ../../design/fonts/OFL.txt
        buildPhase: resources
```

- `KomzTheme.Typography.*` automatically registers `AlloRound0.woff2` via CoreText (and falls back gracefully to system fonts if the font resource has not been wired yet), scaling cleanly with Dynamic Type.
- **Komz Sky (animated grainy atmosphere):** include `design/sky/ios/KomzSky.metal` + `design/sky/ios/KomzSkyView.swift` (iOS 17+ `.colorEffect(ShaderLibrary.komzSky(...))`, with bundled static PNG fallback from `design/sky/frames/` below iOS 17).
- App icon set ready at `design/icon/ios/AppIcon.appiconset/` (plus `design/icon/ios/AppIcon-1024.png`).

### Android (`apps/android/` — Gradle Kotlin DSL)

```kotlin
android {
    sourceSets {
        getByName("main") {
            kotlin.srcDir("../../design/generated/android")
            res.srcDir("../../design/generated/android/res")
        }
    }
}
```

- Copy or symlink `design/fonts/allo_round0.ttf` into `res/font/allo_round0.ttf` (with `OFL.txt` in assets/licenses) and construct a variable `FontFamily` passed to `KomzTheme(fontFamily = KomzAlloFontFamily)` (defaulting cleanly to `FontFamily.Default` until wired).
- **Komz Sky (animated grainy atmosphere):** reference `design/sky/android/KomzSkyShader.kt` (`RuntimeShader` AGSL on API 33+, bundled static PNG fallback from `design/sky/frames/` below API 33).
- Adaptive icon drawables (`ic_launcher.xml`, `ic_launcher_background.xml`, `ic_launcher_foreground.xml`, `ic_launcher_monochrome.xml`) live in `design/icon/android/`.
- Dynamic color (Material You) stays **OFF** inside `KomzTheme`.

### Desktop (`apps/desktop/` — Vite + Tauri 2)

```ts
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      '@komz/design': path.resolve(__dirname, '../../design/generated/web'),
      '@komz/icons': path.resolve(__dirname, '../../design/icons/phosphor'),
    },
  },
  server: { fs: { allow: ['..', '../..'] } },
});
```

- Importing `@komz/design/tokens.css` automatically loads `../../fonts/AlloRound0.woff2` via `@font-face` and exposes `--komz-gradient-signature`, light/dark tokens, and `prefers-reduced-motion`.
- **Komz Sky (animated grainy atmosphere):** mount `design/sky/komz-sky.ts` (`mountKomzSky(canvas, { dark, intensity, fallbackImageUrl })`) in the onboarding hero and live recording halo; pass static frames from `design/sky/frames/` as `fallbackImageUrl`.
- Desktop icons are pre-exported in `design/icon/tauri/` (or regenerate `.icns`/`.ico` with `pnpm --dir apps/desktop tauri icon ../../design/icon/tauri/icon-1024.png`).

---

## Localization (`fr`, `en`, `br`)

All three UI locales — **Français** (`design/strings/fr.json`), **English** (`design/strings/en.json`), and verified **Brezhoneg** (`design/strings/br.json`) — are maintained with strict key, shape, and placeholder parity:

1. Edit the source JSON files in `design/strings/{fr,en,br}.json` (preserving all keys, `{placeholder}` names, plural shapes, language autonyms `Français` / `English` / `Brezhoneg`, verbatim consent wording, and no colour-only UI wording).
2. Run `pnpm --dir design build && pnpm --dir design test` — `ios/Localizable.xcstrings`, `android/res/values{,-en,-br}/strings.xml`, and `web/i18n/{fr,en,br}.json` regenerate and are verified automatically.

---

## Visual Reference Gallery

Open [`design/mockups/index.html`](mockups/index.html) to browse all **28 v2 screens/states × 4 variants (112 PNGs)** plus the side-by-side [`before-after.png`](mockups/before-after.png) comparison board.
