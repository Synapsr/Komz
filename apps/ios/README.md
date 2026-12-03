# Komz — Native iOS App

Native iOS speech-to-text app for **Komz** (Synapsr, Brest), built with **Swift 6 + SwiftUI (iOS 17+)** and **sherpa-onnx v2.0.3** (`OfflineRecognizer` with `nemo_transducer` + bundled Silero VAD).

All speech recognition runs **100% offline** on device. Network access is used exclusively for downloading model packs and sending feedback when the user explicitly checks the consent toggle.

## Architecture

- **`Packages/KomzCore/`** — pure Swift 6 package (testable via `swift test` and `xcodebuild test`):
  - `Models/`: embedded/remote `ModelCatalog`, `ModelPackConfig` (`config.json` with contract defaults), `ModelPackInstaller` (atomic `tar.bz2` & per-file install, SHA-256 / size verification, custom folder import, iCloud backup exclusion), `DiskSpaceChecker`.
  - `Audio/`: `WAVCodec` (16 kHz mono 16-bit PCM encode/decode + 25 MB feedback limit), `AudioResampler`, `AudioLevelMeter`.
  - `ASR/`: `ASREngineProtocol`, `VADEngineProtocol`, `TranscriptAssembler` (strict exact UTF-8 display contract), `VADSegmentationPipeline`.
  - `Feedback/`: `FeedbackModels`, `FeedbackMultipartBuilder`, `FeedbackQueueStore` (persisted on disk, strict consent gate), `FeedbackUploader` (exponential backoff, `Retry-After`, idempotency keys).
  - `History/`: `TranscriptionHistoryStore` (local JSON persistence; no long-term audio retention).
- **`Komz/`** — SwiftUI application:
  - `ASR/`: official sherpa-onnx v2.0.3 `SherpaOnnx.swift` + bridging header + actor-isolated `SherpaOnnxASREngine` and `SherpaOnnxVADEngine`.
  - `Audio/`: `MicrophoneCaptureService` (`AVAudioEngine` + `AVAudioConverter` → 16 kHz mono Float32, `AVAudioSession` interruption & route-change handling) and `AudioFileImporter` (`AVAudioFile` + `AVAssetReader` fallback).
  - `Models/`: `ModelDownloadManager` (background-capable resumable `URLSession`, disk-space check, Wi-Fi hint via `NWPathMonitor`).
  - `Feedback/`: `FeedbackService` (automatic retry on foreground & network restoration via `NWPathMonitor`).
  - `UI/`: Onboarding, Transcribe (record/import/result/feedback), History, Settings (Model Manager, Privacy, About & Open-Source Licenses). Styled directly from the shared design system (`../../design/generated/ios/KomzTheme.swift`) and localized directly from `../../design/generated/ios/Localizable.xcstrings` (referenced in `project.yml`, never copied), plus a tiny `KomzOverrides.strings` table for iOS-only/pending keys.
  - `Resources/`: French (`fr`, default) and English (`en`) `InfoPlist.strings` (microphone usage description) and `KomzOverrides.strings`.

## Prerequisites (macOS)

- macOS 15+ with Xcode 16+ (iOS 17+ SDK)
- [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`
- (Optional, only for `--from-source`): CMake (`brew install cmake`) and `wget`

## Setup & Build

1. **Fetch native dependencies (`sherpa-onnx` v2.0.3 + `onnxruntime` 1.28.2 + `silero_vad.onnx`)**:
   ```bash
   cd apps/ios
   ./scripts/build-sherpa-onnx.sh
   ```
   By default, this downloads and SHA-256-verifies the official v2.0.3 prebuilt static iOS XCFrameworks from `k2-fsa/sherpa-onnx` and `csukuangfj/onnxruntime-libs`, plus `silero_vad.onnx` (643,854 bytes).
   To compile `sherpa-onnx.xcframework` from the `v2.0.3` source tag instead:
   ```bash
   ./scripts/build-sherpa-onnx.sh --from-source
   ```

2. **Generate the Xcode project**:
   ```bash
   xcodegen generate
   ```

3. **Open and run on an iOS Simulator**:
   ```bash
   open Komz.xcodeproj
   ```
   Select the `Komz` scheme and an iPhone Simulator (iOS 17+), then press **Run (`⌘R`)**.

4. **Optional build-time configuration**:
   Pass `KOMZ_FEEDBACK_URL` or `KOMZ_CATALOG_URL` to `xcodebuild` (or override them at runtime in **Settings → Advanced**):
   ```bash
   xcodebuild build \
     -project Komz.xcodeproj \
     -scheme Komz \
     -destination 'platform=iOS Simulator,name=iPhone 16' \
     KOMZ_FEEDBACK_URL="https://feedback.komz.bzh" \
     CODE_SIGNING_ALLOWED=NO
   ```

## Running Tests

### Pure Swift unit tests (`KomzCore`)
```bash
cd apps/ios/Packages/KomzCore
swift test
```

### iOS Simulator unit & UI tests
```bash
cd apps/ios
xcodebuild test \
  -project Komz.xcodeproj \
  -scheme Komz \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  CODE_SIGNING_ALLOWED=NO
```

### Local ASR Integration Test (real Light pack + French WAV)
`ASRIntegrationTests` runs automatically when `TEST_RUNNER_KOMZ_TEST_MODEL_DIR` and `TEST_RUNNER_KOMZ_TEST_WAV_PATH` point to an unpacked model folder and WAV file (otherwise it skips cleanly):
```bash
TEST_RUNNER_KOMZ_TEST_MODEL_DIR=/path/to/fr-fastconformer-115m-int8 \
TEST_RUNNER_KOMZ_TEST_WAV_PATH=/path/to/fr-french.wav \
xcodebuild test \
  -project Komz.xcodeproj \
  -scheme Komz \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  -only-testing:KomzTests/ASRIntegrationTests \
  CODE_SIGNING_ALLOWED=NO
```

## Signing & Device / TestFlight Deployment (TODO)

This repository intentionally ships **unsigned** (`DEVELOPMENT_TEAM` is empty and CI builds with `CODE_SIGNING_ALLOWED=NO`).

To run on a physical iPhone or distribute via TestFlight / App Store:
1. Open `Komz.xcodeproj` → target **Komz** → **Signing & Capabilities**.
2. Select your Apple Developer Team (or pass `DEVELOPMENT_TEAM=<TEAM_ID>` to `xcodebuild`).
3. Update `PRODUCT_BUNDLE_IDENTIFIER` (`org.synapsr.komz` by default) if needed for your developer account.
4. Configure App Store Connect signing certificates / provisioning profiles in your release pipeline (never commit `.p12`, `.mobileprovision`, or API keys to this repository).
