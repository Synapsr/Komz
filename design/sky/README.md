# Komz Sky — Grainy Animated Atmospheric Surface (Apache-2.0)

**Komz Sky** is a clean-room Apache-2.0 shader giving Komz its signature tactile Breton sea-and-light atmosphere — printed risograph / 35mm film grain over slow, organic, domain-warped coastal clouds of deep sea-glass teal, luminous aqua mist, and warm Finistère sand.

---

## Visual & Technical Spec

### Parameters

| Parameter | Default | Role |
| --- | --- | --- |
| `uTime` drift scale | `0.16` | Calm, unhurried coastal drift (`driftA = (+0.48t, -0.34t)`, `driftB = (-0.31t, +0.42t)`) |
| `uLoopSeconds` | `0.0` (continuous) | When `> 0`, orbits warp offsets along a periodic circle (`2π * fract(t / T)`) for seamless video loops |
| `uDark` | `0.0` / `1.0` | Light coastal morning vs dark midnight tide with soft `#141416` atmospheric openings |
| `uIntensity` | `0.0` (`0..1`) | Optional live voice RMS modulation (increases secondary warp fold subtly from `0.72` to `0.96`) |
| `uGrain` | `0.052` | Per-pixel triangular-distribution (TPDF) grain amplitude (`±5.2%` luma + `±0.8%` warm/cool micro-chroma) |
| `uVignette` | `0.0` (`0` rect / `1` disc) | Premultiplied radial feathering for the live recording halo |
| Backing resolution | `0.5× CSS px` (`2pt` / `2dp` grain cell) | Half-resolution drawing makes every grain texel visibly organic and eliminates banding |
| Frame cap | `30 fps` | Low GPU/battery footprint; pauses when hidden/offscreen; static frame under Reduced Motion |

### Palette Stops

- **Light:** Deep Sea-Glass `#0B5855` → Luminous Aqua `#2EB1A4` → Sea-Foam Mist `#AAE7DA` → Warm Breton Sand `#F4DAB9`
- **Dark:** Near-Black Ink `#0D1012` → Abyssal Sea Teal `#052A2C` → Deep Sea Teal `#096560` → Luminous Aqua Band `#22C4B4` → faint warm sand crest `#F4DEBE` (`<= 28%` at the very peak, zero grey/olive midtones)

### Where It Is Used (Strictly 4 Places)
1. **Onboarding hero artwork** (`uVignette = 0`, full bleed inside `radius: 28–32px` hero card)
2. **Live recording halo** (`uVignette = 1`, subtle `148px` feathered radial aura behind the `96px` Stop button, driven by mic RMS via `uIntensity`)
3. **App icon** (static shader frame baked into `design/icon/`)
4. **Website / blog / README covers** (static frames in `design/sky/frames/`)

---

## Platform Implementations

| Platform | Files | Requirements & Fallback |
| --- | --- | --- |
| **Canonical GLSL** | [`komz-sky.vert.glsl`](komz-sky.vert.glsl), [`komz-sky.frag.glsl`](komz-sky.frag.glsl) | WebGL2 / GLSL ES 3.00 reference source |
| **Desktop / Web** | [`komz-sky.ts`](komz-sky.ts) | Zero-dependency WebGL2 module (`mountKomzSky`). Half-res `ResizeObserver`, `30 fps`, pauses on `visibilitychange` & `IntersectionObserver`, static frame under `prefers-reduced-motion`, fallback to `fallbackImageUrl` if WebGL2 fails. |
| **iOS (SwiftUI)** | [`ios/KomzSky.metal`](ios/KomzSky.metal), [`ios/KomzSkyView.swift`](ios/KomzSkyView.swift) | Metal `.colorEffect(ShaderLibrary.komzSky(...))` on iOS 17+ / macOS 14+; bundles static PNG fallback from `frames/` below iOS 17. |
| **Android (Compose)** | [`android/KomzSkyShader.kt`](android/KomzSkyShader.kt) | AGSL `RuntimeShader` on Android 13+ (API 33+); respects `ANIMATOR_DURATION_SCALE == 0`; static grainy bitmap fallback from `frames/` below API 33. |

---

## Pre-Rendered Static Frames & Previews

### Static Frames (`design/sky/frames/`)
- `komz-sky-1200x630-light.png` / `komz-sky-1200x630-dark.png` — Blog / OpenGraph social card
- `komz-sky-1600x900-light.png` / `komz-sky-1600x900-dark.png` — 16:9 website hero
- `komz-sky-1080x1080-light.png` / `komz-sky-1080x1080-dark.png` — Square social / showcase
- `komz-sky-readme-light.png` / `komz-sky-readme-dark.png` — `1280×420` README banner hero
- `komz-sky-icon-1024.png` — Static app icon background
- `komz-sky-hero-phone-{light,dark}.png`, `komz-sky-hero-desktop-{light,dark}.png`, `komz-sky-halo-{light,dark}.png` — UI & fallback assets

### Animated Previews & Grain Close-Up (`design/sky/preview/`)
- `grain-crop-400pct.png` — 400% nearest-neighbor magnification showing the half-resolution film grain texture up close (light & dark)
- `komz-sky-loop.webm` — 6-second seamless loop (VP9, 30 fps)
- `komz-sky-loop.mp4` — 6-second seamless loop (H.264 `yuv420p`, 30 fps)
- `komz-sky-loop.gif` — 6-second seamless loop (`< 5 MB`, optimized palette)

Regenerate all static frames, grain crop, and preview videos sequentially with:

```bash
pnpm --dir design render:sky
```
