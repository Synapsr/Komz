# Komz Design v2 — Visual & UX Direction

Komz v2 is a full visual and UX refresh designed as a studio sibling to Synapsr’s **Sondine** (`github.com/Synapsr/sondine`): monochrome clarity, tactile neutrality, tight modern typography, radical Granola-like simplicity, and one calm Breton coastal signature accent used with restraint.

This document is the implementation blueprint for the three app threads (`apps/ios/`, `apps/android/`, `apps/desktop/`). Every screen listed below has a matching reference PNG (Phone 390px & Desktop 960px, Light & Dark) in [`design/mockups/png/`](mockups/index.html).

---

## 1. Core Principles

1. **Monochrome first, color as atmosphere.** `#1E4E8C` is retired. Everyday chrome uses pure neutral surfaces and ink (`#0A0A0B` on `#FFFFFF`; `#FFFFFF` on `#141416`). Color appears only where voice comes alive or for clear semantic states.
2. **Surface separation without borders.** Replace heavy bordered cards and boxy chips with tonal shifts (`#FFFFFF` / `#FBFBFB` / `#F4F4F4` light; `#141416` / `#1B1B1E` / `#232326` dark) and soft diffused shadows on floating elements. Keep WCAG 1.4.11 `control-border` (≥ 3:1) strictly for checkboxes and text inputs.
3. **One dominant action per screen.** Primary CTAs are monochrome **pills** (`radius: 9999px`): black in light mode, white in dark mode. Secondary actions stay quiet (`surface-variant` pill or circular icon button).
4. **Radical text minimalism (Granola-like).** Keep every resting screen under ~25–30 words of UI copy. Move active pack info, offline reassurance, and settings details out of the primary recording screen.
5. **Accessible to everyone.** Built for older Breton speakers as much as power users: large readable type (`17px` body, `20–22px` editorial transcript), ≥ 48dp / 44pt touch targets, WCAG 2.1 AA contrast (≥ 4.5:1 text, ≥ 3:1 controls), Dynamic Type / `sp` / `rem` scaling, plain warm copy, zero colour-only wording, and first-class dark mode.

---

## 2. Palette & Atmosphere

### Monochrome Neutrals

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `background` | `#FFFFFF` | `#141416` | Pure app canvas & editorial transcript surface |
| `surface` | `#FBFBFB` | `#1B1B1E` | Desktop sidebar, modal sheets, raised panels |
| `surface-variant` | `#F4F4F4` | `#232326` | Grouped list blocks, secondary pills, inputs, inline feedback strip |
| `surface-pressed` | `#E7E7E7` | `#2C2C30` | Pressed/hovered row or segmented track |
| `accent` (primary CTA) | `#0A0A0B` | `#FFFFFF` | Primary monochrome pill CTA & idle record button |
| `text-on-accent` | `#FFFFFF` | `#141416` | Label/icon on primary monochrome pill |
| `text-primary` | `#0A0A0B` | `#FFFFFF` | Headings, transcript text, active nav items |
| `text-secondary` | `#636369` | `#A1A1A6` | Subtitles, timestamps, quiet hints (≥ 5.4:1 on all surfaces) |
| `border` | `#ECECEE` | `#27272B` | Whisper hairline (tab bar top edge, settings row dividers) |
| `control-border` | `#76767C` | `#7A7A82` | Checkboxes & text inputs (WCAG 1.4.11 ≥ 3:1) |

### Signature Accent — Breton Sea-Glass & Coastal Light

Distinct from Sondine’s orange-to-sky gradient, Komz evokes Finistère’s Iroise sea and coastal sunlight:

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `signature` / `recording` | `#0F766E` | `#2DD4BF` | Active recording stop orb, live waveform core, progress bars (≥ 4.9:1 on light surfaces, ≥ 9.5:1 on dark) |
| `signature-mid` | `#14B8A6` | `#14B8A6` | Mid-tone sea-glass gradient stop |
| `signature-mist` | `#99E6D8` | `#5EEAD4` | Luminous sea-foam horizon highlight |
| `signature-sand` | `#F0D5B8` | `#E7CAA6` | Warm Breton coastal sand sunlight bloom |
| `text-on-signature` | `#FFFFFF` | `#06211E` | Stop square / foreground on signature fill |
| `recording-dot` | `#D9383E` | `#FF6B6B` | Minimal `9px` live-mic dot beside timer |

**Allowed uses of the Komz Sky grainy atmosphere (4 places only — see [`design/sky/`](sky/README.md)):**
1. Onboarding hero artwork — live animated **Komz Sky** shader (WebGL2 / Metal / AGSL) with domain-warped sea-glass → aqua → warm sand clouds, half-resolution risograph film grain, and a clean deep dark variant (near-black ink → deep sea teal → luminous aqua band) + 5-bar waveform mark (never a flat CSS/SVG gradient)
2. Active recording control + soft breathing grainy halo (`148px` feathered `uVignette = 1` Komz Sky aura around `96px` Stop button, reacting to mic RMS via `uIntensity`)
3. Live audio waveform bars while speech is captured (plus download/import progress fills)
4. The Komz app icon (`design/icon/`, baked from `design/sky/frames/komz-sky-icon-1024.png`) and website/blog/README static covers (`design/sky/frames/`)

### Semantic States
- `success`: `#16794B` (light) / `#4CD495` (dark) · subtle `#E7F6EE` / `#113525`
- `warning`: `#9A5800` (light) / `#F0B94D` (dark) · subtle `#FEF4E0` / `#3A290B`
- `danger`: `#C92A2A` (light) / `#F57670` (dark) · subtle `#FDECEC` / `#421716`

---

## 3. Typography — Allo (Round 0, SIL OFL-1.1)

Bundled in [`design/fonts/`](fonts/README.md): `AlloRound0.woff2` (Web & iOS CoreText), `allo_round0.ttf` (Android `res/font/`), and `OFL.txt`. Verified 716 codepoints with **0 missing glyphs** across French & Breton (`é è ê ë à â ä ù û ü î ï ô ö ç œ æ ñ`, straight `'` and curly `’` for `c'h`, `« »`, `— – … ·`, `U+202F`).

| Role | Size / Line | Weight | Tracking | Usage |
| --- | --- | --- | --- | --- |
| `display` | `32px / 38px` (`36px` desktop) | `640` | `-0.035em` | Onboarding headline (`Parlez, c’est écrit.`), completion hero |
| `title` | `24px / 29px` | `640` | `-0.028em` | Screen titles, sheet headers, wordmark (`22px`) |
| `headline` | `18px / 24px` | `600` | `-0.015em` | Pack titles, privacy section headings |
| `transcript` | `20px / 32px` (`22px / 36px` desktop) | `400` | `-0.008em` | Live recording & result editorial transcript |
| `body` | `17px / 26px` | `400` | `-0.005em` | Explanations, inputs, history excerpts |
| `callout` | `15px / 21px` | `500–600` | `-0.01em` | Pill CTA labels, sidebar items, feedback prompt |
| `caption` | `13px / 18px` | `400` | `0.005em` | Timestamps, sizes, helper captions |
| `timer` | `28px / 32px` | `560` | `-0.03em` | Tabular numerals (`monospacedDigit()` / `tnum`) |

---

## 4. Spacing, Sizes, Radii, Shadows & Motion

- **Spacing (4pt grid):** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64`. Phone horizontal inset `24px`; desktop main padding `36px 48px`; desktop sidebar `212px`; desktop content max width `640px` (`sheet-max-width: 500px`).
- **Key component sizes:** idle record button `104px` (inside subtle `144px` neutral ring); active stop button `96px` (with `26px` rounded stop square inside `148px` sea-glass halo); pill button height `52px`; min touch target `48px`; icon circle buttons `52px` (actions) / `48px` (feedback thumbs & sheet close); waveform height `44px` (`5px` wide bars, `5px` gap); progress bar height `6px`.
- **Radii:** `xs: 8px`, `sm: 12px` (sidebar items), `md: 18px` (grouped blocks, inputs, feedback strip), `lg: 28px` (hero card, sheets, modals), `xl: 35px`, `full: 9999px` (all pills & circular controls).
- **Shadows:** `sm` (`0 1px 3px rgba(0,0,0,0.06)`), `md` (`0 12px 32px -8px rgba(0,0,0,0.12)`), `lg` (`0 24px 64px -16px rgba(0,0,0,0.16)`).
- **Motion:**
  - Controls & press (`fast`): `200ms`, `cubic-bezier(0.16, 1, 0.3, 1)`, subtle `scale(0.97)` on press.
  - Sheets & screens (`slow`): `360ms`, `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Live voice: waveform bars & sea-glass halo scale directly with microphone RMS (zero decorative idle loop).
  - Reduced motion: collapse transitions to `0ms` (or `<= 100ms` opacity fade) and keep halo static.

---

## 5. Icon Set — Phosphor Icons (MIT)

Official SVG subset (29 glyphs + MIT `LICENSE` + `manifest.json`) lives in [`design/icons/phosphor/`](icons/phosphor/manifest.json). Use **Regular** for resting controls and **Fill** for active navigation tabs and hero microphone. Native iOS/Android apps can use the exact 1-to-1 SF Symbols / Material Symbols Rounded table in [`design/README.md`](README.md).

---

## 6. Per-Screen Specification (What Stays & What Was Removed)

> **File size formatting rule (all platforms):** Decimal SI from catalog byte counts, no decimal at `>= 100 MB`, 1 decimal with locale separator below `100 MB`: Light (`106,902,947` B) = **`107 Mo`** / `107 MB`; Pro (`670,576,784` B) = **`671 Mo`** / `671 MB`.

| Screen | Reference Mockup | Elements Kept | Removed from v1 |
| --- | --- | --- | --- |
| **Onboarding (default)** | `onboarding-choose-pack` | Grainy Breton sea-glass hero (`256px` phone / `440px` split desktop), `Parlez, c’est écrit.`, 1-line subtitle, compact temp-model pill, ONE primary pill preselecting platform pack (**Léger · 107 Mo** on phone, **Pro · 671 Mo** on desktop), `Choisir un autre modèle` link. Sticky bottom bar on phone; **Wi-Fi hint on phone ONLY (never desktop)**. | Dual competing radio cards on initial screen, blue alert banner, 3-dot stepper, Wi-Fi note on desktop. |
| **Onboarding (other model)** | `onboarding-other-model` | Sheet listing Léger (`107 Mo`, recommended on phone) and Pro (`671 Mo`, recommended on desktop) as borderless tonal blocks + single install pill. | Heavy card borders & verbose descriptions. |
| **Onboarding (downloading / paused / done)** | `onboarding-downloading`, `onboarding-paused`, `onboarding-done` | Centered calm icon circle (`60px`), title, thin `6px` sea-glass progress bar, byte/percent line, Pause/Resume + Cancel pills; Done shows `Tout est prêt` + `Commencer`. | Outer boxed card & step dots. |
| **Main Idle** | `main-idle` | Minimal nav (frameless sidebar desktop / 3-tab phone bar), centered `104px` monochrome Record button in subtle `144px` ring, `Appuyez pour parler` (desktop adds `Espace` keycap + drop hint), quiet `Importer un fichier` secondary pill. | `Hors ligne` green badge, `Pack actif : Léger` chip, redundant `Enregistrer` heading, dashed drop-zone frame. |
| **Recording** | `recording-active` | Top live coral dot (`9px`) + tabular timer (`00:24`), borderless `20–22px` progressive transcript + sea-glass cursor, 19-bar sea-glass waveform, `96px` atmospheric sea-glass Stop orb in `148px` halo. | Red status pill, boxed transcript card, silence-skip helper line, `Arrêter` caption. |
| **Import in progress** | `importing-progress` | Filename caption, `Transcription… 68 %`, thin `6px` sea-glass progress bar, live preview excerpt, `Annuler` secondary pill. | Outer card box & format list clutter. |
| **Result** | `result` | Quiet top bar (`Aujourd’hui · 00:18` + `+ Nouveau`), **borderless full-page editorial text (`20–22px`)**, ONE dominant monochrome `Copier` pill + `52px` circular Share icon, light borderless inline feedback strip (`Bonne transcription ?` + two `48px` circular 👍/👎 buttons). | Boxed card around text, header toast collision, 3-button stacked wall, heavy divider + giant 2-button feedback block. |
| **Feedback Sheet** | `feedback-{unchecked,checked,sending,queued-offline,sent,unconfigured}` | Borderless `surface` sheet (`radius: 28px`), recessed `surface-variant` textarea (`control-border`), lighter consent container with `control-border` checkbox (unchecked by default, **verbatim spec consent sentence** + `Confidentialité` link), short local-only line, monochrome pill CTA (`Enregistrer en local` → `Envoyer`). Stacked full-width buttons on phone (`< 720px`). | Heavy outlined sheet chrome & verbose subtitles. |
| **History** | `history-{list,empty,detail,delete-confirm}` | Plain list of borderless `surface-variant` rows (timestamp/duration/source + optional pending badge + 2-line excerpt + quiet `48px` Copy icon); detail view matches Result layout + Delete icon; delete confirmation sheet uses danger pill. | Bordered cards with 3-button toolbars on every row. |
| **Settings & Packs** | `settings-{packs,packs-manager,packs-downloading,privacy,about}` | Plain grouped `surface-variant` blocks (`radius: 18px`), zero borders: active pack summary row → dedicated Packs Manager (active, available `671 Mo`, installed custom, downloading with `6px` progress bar, import folder), Appearance/Language pill segmented controls, Feedback server URL, Privacy & About/Licenses screens. | Bordered cards & inline blue alert banner. |
| **Errors** | `error-{mic-denied,storage-full,download-failed,unsupported-file}` | Centered calm layout: `60px` danger-subtle icon circle, short plain title + 1-sentence guidance, 1 primary pill + 1 secondary pill (stacked on phone). | Heavy error card boxes. |

---

## 7. Before → After Summary

| Area | v1 | v2 |
| --- | --- | --- |
| Primary CTA | `#1E4E8C` blue rounded rectangle (`12px`) | Monochrome black/white **pill** (`#0A0A0B` / `#FFFFFF`, `9999px`) |
| Containers | White cards with `#D3DDE8` borders | Borderless tonal fills (`#FFFFFF` / `#FBFBFB` / `#F4F4F4`; dark `#141416` / `#1B1B1E` / `#232326`) + soft shadows |
| Brand color | Applied across buttons, borders, pills, tabs | Breton sea-glass → aqua → warm sand grainy atmosphere used strictly for onboarding hero, live voice, waveform, and app icon |
| Typeface | System fonts | **Allo (Round 0, OFL-1.1)** with optical sizing (`opsz`), tight `-0.035em` titles, `20–22px` editorial transcripts |
| Icons | Custom inline SVGs | Official **Phosphor Icons (MIT)** subset (`design/icons/phosphor/`) + native SF/Material mapping |
| Copy density | ~95 words on onboarding, badges on main screen | ~26 words on onboarding, pure canvas on main/recording/result |
