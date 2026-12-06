# Komz Desktop

Offline speech-to-text desktop app for **macOS**, **Windows**, and **Linux**, built with **Tauri 2**, **Rust**, **sherpa-onnx v2.0.3**, and **Svelte 5**.

Everything runs locally on your computer: no user accounts, no audio or transcript leaves your device by default. Network access is used to download Breton voice models (and silent OTA catalog updates from `https://komz.bzh/catalog.json` with a GitHub mirror fallback), to send 100% anonymous usage telemetry (model download outcomes/durations and transcription audio/inference durations to `https://feedback.komz.bzh/v1/telemetry`, with zero audio, text, or identifiers — opt-out anytime in Settings), and to upload voluntary feedback once the user explicitly accepts one-time consent (revocable anytime in Settings).

---

## Architecture

```text
apps/desktop/
├── Cargo.toml                  # Rust workspace
├── crates/
│   ├── komz-core/              # Platform-independent ASR/VAD/audio/catalog/installer/feedback core
│   └── komz-cli/               # Standalone CLI (`komz-cli`) for scripting & model QA
├── src-tauri/                  # Tauri 2 desktop shell + cpal microphone capture
│   ├── resources/silero_vad.onnx
│   ├── icons/
│   ├── Info.plist              # macOS microphone usage description (FR + EN)
│   └── tauri.conf.json
└── src/                        # Svelte 5 + TypeScript frontend (imports tokens & i18n from ../../design/generated/web)
```

### Shared Design System

Colors, typography, spacing, radii, component sizes, and FR/EN UI strings are imported directly from `design/generated/web/` via the `@design` Vite/TypeScript alias (no copied tokens or duplicate string catalogs). Only a minimal desktop-specific override map lives in `src/lib/i18n/desktop-overrides.ts`.

### Native `sherpa-onnx` Linking

`komz-core` depends on the official `sherpa-onnx = "2.0.3"` crate with its default `static` feature. During `cargo build`, `sherpa-onnx-sys` automatically downloads and statically links the prebuilt native libraries for the target OS/architecture (`linux-x64`, `osx-arm64`, `osx-x64`, `win-x64`). Because the native engine is linked statically into the executable, no extra `.so`, `.dylib`, or `.dll` files need to be bundled at runtime.

---

## Prerequisites

- **Rust** (stable via [rustup](https://rustup.rs))
- **Node.js 22+** and **pnpm 10+**
- **OS-specific Tauri 2 prerequisites**:
  - **Linux (Ubuntu/Debian)**:
    ```bash
    sudo apt-get update
    sudo apt-get install -y \
      libwebkit2gtk-4.1-dev \
      libgtk-3-dev \
      libayatana-appindicator3-dev \
      librsvg2-dev \
      patchelf \
      libasound2-dev
    ```
  - **macOS**: Xcode Command Line Tools (`xcode-select --install`). For universal builds, add both targets:
    ```bash
    rustup target add aarch64-apple-darwin x86_64-apple-darwin
    ```
  - **Windows**: Visual Studio Build Tools (C++ workload) and WebView2 Runtime (preinstalled on Windows 11).

---

## Development

```bash
cd apps/desktop
pnpm install
pnpm tauri dev
```

Optional build-time feedback/telemetry server URL override (defaults to `https://feedback.komz.bzh`):

```bash
KOMZ_FEEDBACK_URL="https://feedback.example.org" pnpm tauri dev
```

---

## Building Desktop Bundles

### Linux (`.deb`, `.rpm`, `.AppImage`)

```bash
cd apps/desktop
pnpm install
NO_STRIP=true pnpm tauri build
```

### macOS (Universal Apple Silicon + Intel `.dmg` / `.app`)

```bash
cd apps/desktop
pnpm install
rustup target add aarch64-apple-darwin x86_64-apple-darwin
pnpm tauri build --target universal-apple-darwin
```

Or native-arch only:

```bash
pnpm tauri build
```

### Windows x64 (`.msi`, `.exe` NSIS installer)

```powershell
cd apps\desktop
pnpm install
pnpm tauri build
```

Bundles are written under `apps/desktop/target/release/bundle/` (or `target/<triple>/release/bundle/`).

---

## Running Tests

```bash
cd apps/desktop

# Rust unit tests (core + CLI)
cargo test -p komz-core -p komz-cli

# Full workspace tests (requires OS Tauri/audio dev libraries on Linux)
cargo test --workspace

# Optional real ASR integration test (transcribes a local WAV with a local model dir)
KOMZ_TEST_MODEL_DIR=/path/to/komz-mini-v4 \
KOMZ_TEST_WAV=/path/to/breton.wav \
cargo test -p komz-core optional_integration_transcribe_local_model -- --nocapture

# Frontend typecheck, unit tests, and production bundle check
pnpm check
pnpm test
pnpm build
```

---

## Using `komz-cli`

`komz-cli` exposes the exact same `komz-core` audio decode, Silero VAD, and `OfflineRecognizer` (`nemo_transducer`) pipeline used by the desktop app. It is useful for automated tests and for the ASR modeling team to validate new Breton packs before publishing them.

```bash
cd apps/desktop

# List packs in the OTA catalog (falls back to mirror then embedded catalog)
cargo run -p komz-cli -- list-packs

# Download, verify (SHA-256), and install Komz Mini v4 locally (default pack)
cargo run -p komz-cli -- install-pack komz-mini-v4 --dest ./models-local

# Or install Komz Pro v4 (Breton + 25 languages, featureDim=128)
cargo run -p komz-cli -- install-pack komz-pro-v4 --dest ./models-local

# Transcribe any supported audio file (wav, mp3, m4a/aac, flac, ogg)
cargo run -p komz-cli -- transcribe ./sample.wav --model-dir ./models-local/komz-mini-v4

# Output JSON with per-segment timestamps
cargo run -p komz-cli -- transcribe ./sample.wav --model-dir ./models-local/komz-mini-v4 --json
```

---

## Code Signing, Notarization & Releases

Automated signed releases are built and published by [`.github/workflows/desktop-release.yml`](../../.github/workflows/desktop-release.yml). See [`docs/desktop-release.md`](../../docs/desktop-release.md) for setup and verification details:

- **macOS**: Hardened Runtime and microphone entitlements are configured in `src-tauri/Entitlements.plist`. When `APPLE_CERTIFICATE` and `APPLE_CERTIFICATE_PASSWORD` (alongside App Store Connect API key secrets) are set in the `desktop-release` environment, Universal `.app` and `.dmg` bundles are signed, notarized, stapled, and verified automatically.
- **Linux**: `.deb` and `.rpm` bundles include the `AudioVideo;Utility;` desktop launcher and icons, `.AppImage` is marked executable, and release checksums + packages are signed with GPG (`SHA256SUMS.txt.asc`, `komz-release-key.asc`).
- **Windows**: `.exe` (NSIS) and `.msi` installers are currently built unsigned; Authenticode signing can be added later in `src-tauri/tauri.conf.json`.
