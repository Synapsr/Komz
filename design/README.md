# Komz Design System

Single source of truth for the visual language, design tokens, localized copy, app icon assets, and reference screen mockups shared by all three Komz clients:

- **iOS** (`apps/ios/`, SwiftUI)
- **Android** (`apps/android/`, Jetpack Compose + Material 3)
- **Desktop** (`apps/desktop/`, Tauri 2 web frontend)

> **Contract rule:** Apps reference files under `design/generated/` directly from their builds — **never copy** generated files into `apps/*`.

---

## Design Principles

1. **Calm and reassuring** — Komz is built for everyone, including older Breton speakers who are not tech-savvy. Avoid dense dashboards, technical jargon, and visual noise.
2. **One obvious action per screen** — Primary actions are large (`52pt` height; `96pt` diameter for the record button), generously spaced, and clearly labeled.
3. **Offline by default** — Show clearly when Komz works offline (`Hors ligne` / `Offline`). Network activity only ever occurs for model pack downloads and explicitly consented feedback.
4. **System typography** — Use native system fonts (SF Pro on iOS, Roboto on Android, system UI stack on Desktop) with relative sizing so Dynamic Type, Android font scaling, and browser zoom work without clipping.
5. **Deep maritime blue identity (`#1E4E8C`)** — Consistent across all platforms; Android Material You dynamic color is intentionally disabled.

---

## Directory Structure

```text
design/
├── tokens.json                       # W3C Design Tokens (light & dark colors, type, spacing, radii, sizes, motion)
├── strings/
│   ├── fr.json                       # Source UI strings (French, plain & warm)
│   └── en.json                       # English UI strings
├── generated/                        # Committed build outputs consumed directly by apps
│   ├── ios/
│   │   ├── KomzTheme.swift
│   │   └── Localizable.xcstrings
│   ├── android/
│   │   ├── KomzTheme.kt
│   │   └── res/
│   │       ├── values/strings.xml        # French (default)
│   │       └── values-en/strings.xml     # English
│   └── web/
│       ├── tokens.css
│       ├── tokens.ts
│       └── i18n/
│           ├── fr.json
│           └── en.json
├── icon/
│   ├── komz-icon.svg                 # Master 1024×1024 SVG waveform icon
│   ├── komz-icon-monochrome.svg      # Monochrome SVG waveform
│   ├── ios/AppIcon-1024.png          # Opaque 1024×1024 iOS App Store icon
│   ├── tauri/icon-1024.png           # 1024×1024 source PNG for `tauri icon`
│   └── android/                      # Adaptive icon XMLs (foreground/background/monochrome) + PNG exports
├── mockups/
│   ├── index.html                    # Filterable visual gallery of all 21 screens × 4 variants
│   ├── styles.css                    # Shared mockup stylesheet built solely on tokens.css
│   ├── *.html                        # 21 standalone static screen/state mockups
│   └── png/*.png                     # 84 high-DPI Chromium renders (390×844 & 960×640, light & dark)
├── scripts/
│   ├── generate.mjs                  # Regenerates all files in design/generated/
│   ├── build-mockups.mjs             # Builds the 21 HTML mockups + gallery from strings/fr.json
│   ├── render-mockups.mjs            # Renders 84 mockup PNGs via Playwright Chromium
│   └── render-icons.mjs              # Renders platform icon PNGs via Playwright Chromium
└── tests/
    ├── contrast.test.mjs             # WCAG 2.1 AA text (>=4.5:1) & UI boundary (>=3:1) contrast tests
    ├── strings.test.mjs              # Key, placeholder, plural, consent verbatim & no-colour-only checks
    ├── generated.test.mjs            # Contract path, freshness, xcstrings, XML, Swift/Kotlin checks
    └── kotlin-stubs/*.kt             # Minimal Compose stubs for `kotlinc` CI verification
```

### Commands

```bash
# Regenerate all platform files in design/generated/
pnpm --dir design build

# Verify generated files match sources (used in CI)
pnpm --dir design check:generated

# Run contrast, string, and schema tests
pnpm --dir design test

# Rebuild HTML mockups and re-render all 84 PNGs
pnpm --dir design render:mockups

# Re-render icon PNG exports from SVG sources
pnpm --dir design render:icons
```

---

## Component Rules & States

### 1. Record Button (`size.record-button` = `96pt`)

| State | Fill | Icon / Glyph | Outer Ring | Behavior & Accessibility |
| --- | --- | --- | --- | --- |
| **Idle** | `accent` (`#1E4E8C` light / `#7BB3F5` dark) | Microphone (`icon-lg`, `text-on-accent`) | None | Single tap (or `Space` on desktop) starts recording. Label: `a11y.record_button_start`. |
| **Recording** | `recording` (`#C43425` light / `#F47A6B` dark) | Rounded square stop (`32pt`, `radius-sm`, `text-on-recording`) | `116pt` ring (`recording-subtle` fill, `2pt` `recording` border), calm `1400ms` breathing pulse (static when reduced motion is enabled) | Single tap (or `Space`) stops recording. Label: `a11y.record_button_stop`. |
| **Processing** | `surface-variant` with `control-border` | Native indeterminate spinner (`accent`) | None | Shown briefly while final VAD segment finishes transcribing. Disabled against double-tap. Label: `a11y.record_button_processing`. |
| **Disabled** | `surface-variant` (50% opacity) | Microphone (`text-secondary`) | None | Used only if no model pack is loaded or mic permission is denied. Always pair with an actionable explanation. |

### 2. Live Audio Level Meter

- Height: `size.level-meter-height` (`48pt`).
- Bars: `12–16` vertically centered rounded pill bars, `6pt` wide (`level-meter-bar-width`), `4pt` gap (`level-meter-bar-gap`).
- Colors: `meter-inactive` for silence, `meter-active` for normal speech, `meter-peak` for loud peaks (> 85% RMS).
- Smooth RMS updates (~30 fps). Under reduced motion, lower update cadence (~4 Hz) with no spring overshoot.
- Accessibility: group as one element with `a11y.level_meter` (never announce individual bars).

### 3. Recording Timer

- Format: `MM:SS` (switch to `H:MM:SS` past 1 hour).
- Typography: `title` size (`24pt`) bold with **tabular figures** (`monospacedDigit()` on iOS, `fontFeatureSettings = "tnum"` on Android, `font-variant-numeric: tabular-nums` + `--komz-font-mono` on Desktop) so digits never jitter horizontally.
- Accessibility: label with `a11y.recording_timer`; avoid announcing every second to screen readers (announce on focus or every 30s).

### 4. Transcript Card

- Container: `surface` fill, `1pt` `border`, `radius-lg` (`16pt`), `card-padding` (`20pt`), `elevation.sm`.
- Text: `body` (`17pt`, line height `26pt`), `text-primary`, selectable.
- **Strict ASR output rule:** display recognizer output **verbatim** — never lowercase, trim inner characters, strip punctuation, or normalize diacritics/apostrophes (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`). Only join consecutive VAD segments with a single ASCII space (`" "`).
- While recording, append segments progressively with a subtle `accent` cursor bar; show `recording.live_placeholder` until the first segment completes.

### 5. Copy Toast

- High-contrast floating pill (`text-primary` background, `background` text) with checkmark icon and `result.copied_toast` (`Texte copié` / `Text copied`).
- Non-blocking, auto-dismisses after `2.5s`, and posts an accessibility status announcement (`UIAccessibility.post(.announcement)` / `LiveRegionMode.Polite` / `role="status"`).

### 6. Feedback Prompt & 👍 / 👎 Buttons

- Displayed directly beneath the primary result actions, separated by a `1pt` `border` hairline.
- Question: `feedback.prompt` (`headline`).
- Two equal-width outlined secondary buttons (`min-height: 52pt`, `1.5pt` `control-border`), always pairing the thumb icon **with** text (`feedback.thumb_up` / `feedback.thumb_down`) — never icon-only.

### 7. Feedback Sheet

- Presentation: native bottom sheet on phone (top corners `radius-xl` `24pt`, `36×4pt` drag handle) and centered modal dialog (`max-width: 520px`, `scrim` backdrop) on desktop.
- Fields:
  1. **Correct text (optional):** multiline text field prefilled with the exact transcript, `1.5pt` `control-border`, `radius-md`.
  2. **Consent box:** distinct container with `1.5pt` `control-border` (`accent` + `accent-subtle` once checked), **unchecked by default**, displaying `feedback.consent.label` verbatim plus `feedback.consent.privacy_link`.
- Without consent: helper note (`feedback.consent.local_note`) explains nothing leaves the device; primary button reads `feedback.save_local`.
- With consent: primary button reads `feedback.send`.
- All states are mocked in `design/mockups/feedback-*.html`: `unchecked`, `checked`, `sending`, `queued-offline`, `sent`, and `unconfigured` (empty `FEEDBACK_URL`).

### 8. Model Pack Card & Progress

- Displays localized pack name (`pack.names[uiLanguage] ?? pack.name`, matching `packs.light.full_name` / `packs.pro.full_name`), recommendation badge (`packs.light.badge` on mobile, `packs.pro.badge` on desktop), and plain description with size.
- States:
  - **Active:** `2pt` `accent` border + `pill-success` (`Actif` / `Active`).
  - **Installed:** `pill-accent` (`Installé` / `Installed`) + `Utiliser ce pack` and `Supprimer` buttons.
  - **Available:** `pill-neutral` (`Disponible` / `Available`) + primary `Télécharger ({size})` button.
  - **Downloading:** `accent` border + `pill-accent` percentage + `8pt` linear progress bar (`progress-bar-height`) + `downloaded / total` caption + `Annuler` button.
  - **Import folder:** dedicated card with `folder` icon and `packs.import_folder.cta` for custom/dev model directories.

### 9. List Rows (History & Settings)

- History rows are individual cards (`radius-lg`, `card-padding`) with source pill (`Micro` / `Fichier`), timestamp & duration, optional `Avis en attente` (`pill-warning`) badge, 2-line transcript excerpt, and clear `48pt+` row actions (`Copier`, `Ouvrir`, `Supprimer`).
- Settings rows keep `min-height: 48pt`, separated by `1pt` `border` hairlines inside grouped cards.

### 10. Empty States & Error Cards

- Centered single card with a `64pt` tinted circular icon (`icon-circle`), plain `title`, warm non-technical `body`, and one clear primary CTA (e.g., `Ouvrir les réglages`, `Réessayer`, `Choisir un autre fichier`, `Faire un premier enregistrement`).

---

## Layout, Motion & Accessibility Rules

### Layout
- **Spacing grid:** strict `4pt` multiples (`space1` = 4 through `space16` = 64). Default screen padding: `20pt` on phone, `32–40pt` on desktop.
- **Phone (`< 720px`, reference `390×844`):** single column, compact top bar (Komz mark + offline pill), 3-tab bottom navigation (`Enregistrer`, `Historique`, `Réglages`).
- **Desktop (`>= 720px`, reference `960×640`):** `224px` left sidebar navigation with active pack/offline footer; centered content column capped at `max-content-width-desktop` (`720px`).
- **Sticky bottom primary action:** on any screen whose body can scroll on phones (or under large Dynamic Type / Android font scaling) and that has a single primary progression CTA — notably onboarding pack selection (`onboarding-choose-pack`) — pin the primary button and its immediate contextual hint (e.g. Wi-Fi recommendation) in a sticky bottom bar above the safe area (`safeAreaInset(edge: .bottom)` on iOS, `Scaffold(bottomBar = ...)` on Android, flex footer outside the scroll region on Desktop). The main action must **always** remain visible without scrolling.
- **Stacked sheet/dialog action pairs on phones:** on narrow phone viewports (`< 720px`), stack primary + secondary/cancel actions full-width vertically (primary action on top, cancel/dismiss below) instead of squeezing two buttons side-by-side so French labels such as `Enregistrer en local` or `Choisir un autre fichier` never wrap onto multiple lines. On desktop (`>= 720px`), place them side-by-side (`Cancel` left, primary action right).

### Motion & Reduced Motion
- Durations: `instant` (`0ms`), `fast` (`150ms`), `normal` (`250ms`), `slow` (`400ms`), `pulse` (`1400ms`).
- Easing: `standard` `(0.2, 0, 0, 1)`, `decelerate` `(0, 0, 0.2, 1)`, `accelerate` `(0.3, 0, 1, 1)`.
- **Reduced motion rule:** when reduced motion is active (`@Environment(\.accessibilityReduceMotion)` on iOS, `Settings.Global.ANIMATOR_DURATION_SCALE == 0` on Android, `@media (prefers-reduced-motion: reduce)` on Web), disable the recording pulse animation and slide/scale transitions; use instant swaps or `<= 100ms` opacity fades.

### Accessibility Checklist
- **Text contrast (WCAG 2.1 AA):** all text/background pairs pass `>= 4.5:1` in light and dark modes (enforced automatically by `design/tests/contrast.test.mjs`).
- **Control boundaries (WCAG 1.4.11):** interactive inputs, textareas, checkboxes, radio dots, and outlined buttons MUST use `control-border` (`>= 3:1` against `background`, `surface`, and `surface-variant`), never decorative `border`.
- **No colour-only instructions (WCAG 1.4.1 / 1.3.3):** never instruct users by colour ("tap the blue button"); refer to labels or icons instead (enforced by `design/tests/strings.test.mjs`).
- **Touch targets:** every interactive element must be at least `48×48pt/dp/px` (`size.min-touch-target`).
- **Font scaling:** never hardcode fixed pixel container heights around text; allow wrapping and scrolling up to 200% font scale.
- **Focus visibility:** desktop/keyboard focus uses a `3px` `focus-ring` outline with `2px` offset.

---

## Platform Adaptation & Icon Mapping

Keep native navigation and controls on mobile so Komz feels at home on every OS, while sharing identical tokens, copy, hierarchy, and visual calm:

- **iOS (`apps/ios/`):** SwiftUI `TabView`, `.sheet` / `.confirmationDialog`, native `ShareLink`, SF Symbols, `KomzTheme` colors & Dynamic Type fonts.
- **Android (`apps/android/`):** Jetpack Compose Material 3 (`NavigationBar`, `ModalBottomSheet`, `AlertDialog`, Android share intent) wrapped in `KomzTheme` (dynamic color **OFF**), Material Symbols Rounded.
- **Desktop (`apps/desktop/`):** Matches the HTML mockups in `design/mockups/` directly using `tokens.css` and `tokens.ts`, adding drag-and-drop audio import and `Space` to start/stop recording.

### Cross-Platform Icon Mapping

| Concept | iOS (SF Symbols) | Android (Material Symbols) | Desktop (Lucide / Inline SVG) |
| --- | --- | --- | --- |
| Record / Microphone | `mic.fill` | `mic` | `mic` |
| Microphone denied | `mic.slash.fill` | `mic_off` | `mic-off` |
| Stop recording | `stop.fill` (32pt rounded rect) | `stop` (32dp rounded rect) | 32px rounded square |
| History | `clock.arrow.circlepath` | `history` | `clock` |
| Settings | `gearshape` | `settings` | `settings` |
| Import audio file | `doc.badge.arrow.up` | `audio_file` / `upload_file` | `file-up` |
| Copy | `doc.on.doc` | `content_copy` | `copy` |
| Share | `square.and.arrow.up` | `share` | `share` |
| Feedback good | `hand.thumbsup` | `thumb_up` | `thumbs-up` |
| Feedback needs fixes | `hand.thumbsdown` | `thumb_down` | `thumbs-down` |
| Download pack | `arrow.down.circle` | `download` | `download` |
| Import model folder | `folder` | `folder_open` | `folder` |
| Delete / Trash | `trash` | `delete` | `trash-2` |
| Offline / Privacy shield | `checkmark.shield` | `verified_user` | `shield` |
| Wi-Fi hint | `wifi` | `wifi` | `wifi` |
| Queued offline / No net | `icloud.slash` | `cloud_off` | `cloud-off` |
| Storage full | `internaldrive` | `storage` | `hard-drive` |
| Unsupported file | `doc.badge.ellipsis` | `file_present` / `error_outline` | `file-x` |
| Info / Temporary note | `info.circle` | `info` | `info` |
| Success checkmark | `checkmark` | `check` | `check` |

---

## How Each App Consumes `design/`

### iOS (`apps/ios/` — XcodeGen)

Reference the generated files directly in `apps/ios/project.yml` (do not copy them):

```yaml
targets:
  Komz:
    sources:
      - path: Sources
      - path: ../../design/generated/ios/KomzTheme.swift
      - path: ../../design/generated/ios/Localizable.xcstrings
```

Use `design/icon/ios/AppIcon-1024.png` as the single 1024×1024 universal app icon inside `Assets.xcassets/AppIcon.appiconset`.

Usage in SwiftUI:

```swift
Text("main.idle.hint")
    .font(KomzTheme.Typography.body)
    .foregroundStyle(KomzTheme.Colors.textSecondary)
```

### Android (`apps/android/` — Gradle Kotlin DSL)

Add the generated Kotlin source and Android resource directories directly in `apps/android/app/build.gradle.kts`:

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

Adaptive icon XMLs (`ic_launcher_foreground.xml`, `ic_launcher_background.xml`, `ic_launcher_monochrome.xml`, `ic_launcher.xml`) live in `design/icon/android/` and can be referenced or linked directly into `res/drawable` & `res/mipmap-anydpi-v26`.

Usage in Jetpack Compose:

```kotlin
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzTheme
import io.synapsr.komz.design.KomzThemeTokens

KomzTheme {
    // MaterialTheme.colorScheme uses KomzLightColorScheme / KomzDarkColorScheme
    // Extra semantic tokens (recording, success, warning, controlBorder, meter*):
    val borderColor = KomzThemeTokens.colors.controlBorder
    val recordSize = Dimens.recordButton
}
```

### Desktop (`apps/desktop/` — Vite + Tauri 2)

Allow Vite to import from `../../design` in `apps/desktop/vite.config.ts`:

```ts
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  resolve: {
    alias: {
      '@komz/design': path.resolve(__dirname, '../../design/generated/web'),
    },
  },
  server: {
    fs: {
      allow: ['..', '../..'],
    },
  },
});
```

Then import directly in your frontend entry point:

```ts
import '@komz/design/tokens.css';
import { komzTokens, type KomzStringKey } from '@komz/design/tokens';
import frStrings from '@komz/design/i18n/fr.json';
import enStrings from '@komz/design/i18n/en.json';
```

Generate all desktop platform icons (`.icns`, `.ico`, `.png`) from the shared source:

```bash
pnpm --dir apps/desktop tauri icon ../../design/icon/tauri/icon-1024.png
```

---

## Adding Breton (`br.json`) Later

No Breton UI strings are shipped yet (and machine-translated Breton must **never** be committed). Once native Breton speakers are ready to translate the interface:

1. Copy `design/strings/fr.json` to `design/strings/br.json`.
2. Translate every value into natural, warm Breton:
   - Keep every key name unchanged.
   - Keep placeholder names exact (`{packName}`, `{size}`, `{count}`, `{percent}`, `{downloaded}`, `{total}`, `{needed}`, `{available}`, `{duration}`, `{fileName}`, `{version}`). You may freely reorder placeholders within a sentence — the generator emits positional format specifiers for both iOS and Android.
   - Keep plural objects (`one` / `other`, and add CLDR Breton plural categories `two`, `few`, `many` if needed for iOS/Android).
   - Keep the consent string (`feedback.consent.label`) legally faithful to the French/English spec sentence.
   - Avoid colour-only UI instructions (WCAG 1.3.3).
3. Update `design/tests/strings.test.mjs` to include `br.json` in the key/placeholder parity checks and remove the temporary guard asserting `br.json` is absent.
4. Run:
   ```bash
   pnpm --dir design build
   pnpm --dir design test
   ```
   The generator auto-discovers every `design/strings/*.json` file, so `Localizable.xcstrings`, `android/res/values-br/strings.xml`, and `web/i18n/br.json` are generated automatically with zero generator changes.

---

## Reference Mockup Gallery

Open [`design/mockups/index.html`](mockups/index.html) in any browser to browse all **21 screens/states** across Phone (`390×844`) and Desktop (`960×640`), Light and Dark modes.
