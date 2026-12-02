# Komz Desktop

Offline speech-to-text desktop app for **macOS**, **Windows**, and **Linux**, built with **Tauri 2**, **Rust**, **sherpa-onnx v2.0.3**, and **Svelte 5**.

Everything runs locally on your computer: no analytics, no telemetry, no user accounts. Network access is used strictly to download model packs and to upload voluntary feedback when the user explicitly checks the consent box.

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

Optional build-time feedback server default URL:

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
KOMZ_TEST_MODEL_DIR=/path/to/model_dir \
KOMZ_TEST_WAV=/path/to/french.wav \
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

# List packs in the embedded (or remote) catalog
cargo run -p komz-cli -- list-packs

# Download, verify, and install a pack locally
cargo run -p komz-cli -- install-pack fr-fastconformer-115m-int8 --dest ./models-local

# Transcribe any supported audio file (wav, mp3, m4a/aac, flac, ogg)
cargo run -p komz-cli -- transcribe ./sample.wav --model-dir ./models-local/fr-fastconformer-115m-int8

# Output JSON with per-segment timestamps
cargo run -p komz-cli -- transcribe ./sample.wav --model-dir ./models-local/fr-fastconformer-115m-int8 --json
```

---

## Code Signing & Notarization (TODO)

Release bundles are currently built **unsigned**. Before public distribution:

- **macOS**:
  - Configure an Apple Developer ID Application certificate (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`) and notarization credentials (`APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` or App Store Connect API key) in GitHub Actions secrets.
  - Add hardened runtime entitlements (including `com.apple.security.device.audio-input` for microphone capture).
- **Windows**:
  - Configure an Authenticode code-signing certificate (or Azure Trusted Signing) in `src-tauri/tauri.conf.json` (`bundle.windows.certificateThumbprint` / `signCommand`).
- **Linux**:
  - Optionally sign `.deb`/`.AppImage` releases with GPG and publish SHA-256 checksums on GitHub Releases.
