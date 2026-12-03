# Komz for Android

Native offline speech-to-text app for Android built with Kotlin, Jetpack Compose, Material 3, and [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) v2.0.3 (`OfflineRecognizer` + `nemo_transducer` + bundled Silero VAD).

## Requirements

- **JDK 17**
- **Android SDK** with `platforms;android-36` and `build-tools;36.0.0` (minSdk **26**, target/compileSdk **36**)
- Internet access on first build to download Gradle dependencies and the official `sherpa-onnx-2.0.3.aar` (verified by SHA-256).

## Architecture

| Package | Responsibility |
| --- | --- |
| `audio/` | `AudioRecorder` (`AudioRecord` 16 kHz mono `VOICE_RECOGNITION`), `AudioFileDecoder` (`MediaExtractor` + `MediaCodec` + WAV fast-path), `AudioResampler`, `WavReader`, `StreamingWavWriter` |
| `asr/` | `SherpaOfflineRecognizerEngine` (`nemo_transducer`, `greedy_search`), `SherpaSileroVad` (bundled `silero_vad.onnx`), `ModelPackConfig` (`config.json` reader), `TranscriptionPipeline` (progressive VAD-to-ASR glue) |
| `data/model/` | `ModelCatalogRepository` (embedded catalog + optional remote override), `ModelPackManager` (atomic install, SHA-256/size verify, `tar.bz2` extraction via Apache Commons Compress, disk space check, SAF custom folder import), `ModelDownloadWorker` (WorkManager foreground resumable HTTP Range download) |
| `data/feedback/` | `FeedbackModels`, `FeedbackApiClient` (OkHttp multipart `POST /v1/feedback` + `GET /v1/health`), `FeedbackRepository` (strict consent gate), `FeedbackUploadWorker` (WorkManager network constraint + exponential backoff) |
| `data/history/` | Room `KomzDatabase`, `TranscriptionDao`, `FeedbackQueueDao`, `HistoryRepository` (prunes old unreferenced audio files) |
| `data/settings/` | `AppPreferences` (random per-install `clientId`, active pack, URL overrides, interface language) |
| `ui/` | Jetpack Compose Material 3 screens (`OnboardingScreen`, `MainScreen`, `HistoryScreen`, `SettingsScreen`, `FeedbackSheet`, `PrivacyDialog`, `AboutDialog`) and `KomzViewModel` |

## Design system & localization

The app consumes the shared Komz design system directly via Gradle `sourceSets` (without copying generated files):
- Theme & tokens: `design/generated/android/KomzTheme.kt` (`io.synapsr.komz.design.KomzTheme`, dynamic color OFF)
- Localized strings: `design/generated/android/res/` (French default + English `values-en`), supplemented by a small local override file in `app/src/main/res/values*/strings.xml` for Android-specific keys.
- Model pack names resolve via `names[uiLanguage] ?? name` from the model catalog (`fr` and `en` embedded, ready for `br`).

## Fetching `sherpa-onnx-2.0.3.aar`

`app/libs/sherpa-onnx-2.0.3.aar` is gitignored and fetched reproducibly from the official `v2.0.3` GitHub release (SHA-256 verified):

- **Automatic**: running any Gradle task (`./gradlew assembleDebug`) downloads and verifies the AAR automatically if missing.
- **Manual**: run `./scripts/fetch-sherpa-onnx.sh` or `./gradlew :app:downloadSherpaOnnxAar`.

Supported ABIs: `arm64-v8a`, `armeabi-v7a`, `x86_64`.

## Build & Run

From `apps/android/`:

```bash
# Lint + JVM unit tests + debug APK
./gradlew lint test assembleDebug
```

Optional build-time configuration (can also be overridden in-app under **Settings → Advanced**):

```bash
KOMZ_FEEDBACK_URL="https://feedback.example.org" \
KOMZ_CATALOG_URL="https://models.example.org/catalog.json" \
./gradlew assembleDebug
```

### Run on an emulator or device

```bash
# Install the debug APK
adb install -r app/build/outputs/apk/debug/app-debug.apk

# Launch Komz
adb shell am start -n io.synapsr.komz/com.synapsr.komz.MainActivity
```

## Testing

### Unit tests (JVM)

```bash
./gradlew testDebugUnitTest
```

Covers embedded/remote catalog parsing, `config.json` defaults, atomic `tar.bz2` & per-file pack install/verification, resumable HTTP Range downloads, disk-space checks, PCM/WAV downmixing & resampling, VAD windowing & exact text preservation, and consent-gated feedback queue + MockWebServer API contract.

### Instrumented tests (emulator / device)

```bash
./gradlew connectedDebugAndroidTest
```

`KomzEndToEndInstrumentedTest` runs:
1. Full UI test for transcript rendering, clipboard Copy, Feedback sheet default-unchecked consent, editable correction, and multipart upload to a local `MockWebServer`.
2. Real `sherpa-onnx` v2.0.3 + Silero VAD transcription of `fr-french.wav` when the Light pack (`fr-fastconformer-115m-int8`) is installed in `filesDir/models/` or pushed to `/sdcard/Android/data/io.synapsr.komz/files/models/fr-fastconformer-115m-int8/` (skipped gracefully via `Assume.assumeTrue` if absent).

## Rotation & Background Behavior

- **Screen rotation / configuration change**: active microphone recording and transcription are owned by `KomzViewModel`, so recording continues uninterrupted across device rotations.
- **Moving to the background**: when `MainActivity.onStop()` runs and `!isChangingConfigurations`, an active microphone recording stops cleanly, flushes the VAD, finalizes any buffered speech, saves the transcript, and releases the microphone immediately.

## Release Builds & Google Play Signing

- **Application ID**: `io.synapsr.komz` (namespace `com.synapsr.komz`).
- **Versioning**: `versionName` is `0.1.0`; `versionCode` defaults to `1` and can be overridden via `KOMZ_VERSION_CODE` (CI passes `github.run_number`).
- **R8 & Resource Shrinking**: `release` enables `isMinifyEnabled = true` and `isShrinkResources = true` with keep rules in `app/proguard-rules.pro` for `com.k2fsa.sherpa.onnx.**` JNI classes, `kotlinx.serialization`, WorkManager workers, and Room.
- **Upload Key Signing**: `signingConfigs.release` is configured automatically only when all four environment variables are set (local/debug builds remain unaffected):
  - `KOMZ_UPLOAD_STORE_FILE`
  - `KOMZ_UPLOAD_STORE_PASSWORD`
  - `KOMZ_UPLOAD_KEY_ALIAS`
  - `KOMZ_UPLOAD_KEY_PASSWORD`
- **Play Internal Testing AAB**: `.github/workflows/android-release.yml` builds signed `:app:bundleRelease` AABs on `main` pushes and manual dispatches using the GitHub `play` environment (verifying the signature with `jarsigner -verify` and uploading artifact `komz-android-release-aab` for 30 days), and validates an unsigned `:app:bundleRelease` on pull requests.
