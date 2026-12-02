# Komz

**Komz** (*"speech"* in Breton) is an open-source, **offline** Breton speech-to-text application built by [Synapsr](https://github.com/Synapsr) (Brest, Brittany). Speak into your device or import an audio file, copy or share the transcription, and optionally contribute recordings and corrections to help improve the open Breton ASR model.

All speech recognition runs **100% locally on your device** using [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and Silero VAD — no account, no cloud transcription, no analytics, and no telemetry.

> **Temporary French models:** The open Breton speech recognition model is currently being trained. In the meantime, Komz ships temporary French NeMo Transducer models with the exact same architecture and file contract, so switching to the Breton model will be a **drop-in catalog swap with zero code change**.

## Platforms

- **iOS** (iPhone) — Native Swift & SwiftUI (`apps/ios/`)
- **Android** — Native Kotlin & Jetpack Compose (`apps/android/`)
- **Desktop** (macOS, Windows, Linux) — Tauri 2 + Rust + CLI (`apps/desktop/`)
- **Feedback Server** — Self-hostable TypeScript / Hono intake & dataset export service (`server/`)

## Screenshots

<!-- Replace placeholders with real captures from each platform build -->
| iOS | Android | Desktop |
| :---: | :---: | :---: |
| *Screenshot coming soon* | *Screenshot coming soon* | *Screenshot coming soon* |

## Repository Layout

```text
Komz/
├── apps/
│   ├── ios/              # Native iPhone app (Swift + SwiftUI)
│   ├── android/          # Native Android app (Kotlin + Jetpack Compose)
│   └── desktop/          # Cross-platform desktop app (Tauri 2) + komz-cli
├── server/               # Self-hostable feedback intake service & HF dataset exporter
├── models/
│   └── catalog.json      # Default model pack catalog (VAD + Light & Pro packs)
├── docs/
│   ├── model-contract.md # ASR contract, catalog format, model swap & CLI testing
│   ├── feedback-api.md   # HTTP Feedback API specification & curl examples
│   └── privacy.md        # Bilingual (FR/EN) privacy notice for consented feedback
├── CONTRIBUTING.md       # Contribution & UI translation guide (including Breton `br`)
└── LICENSE               # Apache-2.0
```

## Building & Running Each Component

Each platform has its own build instructions and prerequisites:

- **iOS**: see [`apps/ios/README.md`](apps/ios/README.md)
- **Android**: see [`apps/android/README.md`](apps/android/README.md)
- **Desktop & `komz-cli`**: see [`apps/desktop/README.md`](apps/desktop/README.md)
- **Feedback Server**: see [`server/README.md`](server/README.md)

## How the Model Swap Works

Every Komz app follows the strict [Model Contract](docs/model-contract.md):

1. Recognition uses `sherpa-onnx` (`OfflineRecognizer` with `OfflineTransducerModelConfig` and `modelType = "nemo_transducer"`).
2. Each model pack is a flat directory containing `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`, and `config.json` (which supplies `featureDim`, `sampleRate`, etc.).
3. Model output is displayed **verbatim** in UTF-8 (preserving Breton apostrophes such as `c'h`, diacritics `ñ ù ê é è à`, capitals, and punctuation).
4. Apps embed [`models/catalog.json`](models/catalog.json) and also support an optional remote catalog URL as well as **"Import a model folder"** in Settings.

When the open Breton FastConformer / Parakeet TDT packs are published, adding them to `models/catalog.json` (or importing the folder locally) makes them immediately usable across iOS, Android, and Desktop with **zero application code changes**.

## How Feedback & Data Work

Komz is **offline-first and privacy-first**:

- **No network traffic during normal use**: the network is used only to download model packs and, if you explicitly opt in, to upload feedback.
- **Explicit per-submission consent**: after a transcription, you can tap 👍 or 👎, optionally edit the corrected text, and choose whether to check the consent box (unchecked by default). Without consent, **nothing leaves your device**.
- **Privacy by design**: the feedback server ([`server/`](server/README.md)) never stores IP addresses or `User-Agent` headers. Submissions are tagged only with a random per-install `clientId` shown in app Settings so users can request GDPR deletion at any time.
- **Open dataset export**: consented recordings and corrections can be exported in Hugging Face `audiofolder` format (`metadata.jsonl` + `audio/*.wav`, without `clientId`) to train and evaluate the open Breton ASR model.

See [`docs/feedback-api.md`](docs/feedback-api.md) and [`docs/privacy.md`](docs/privacy.md) for full details.

## Contributing

Contributions, bug reports, model testing, and UI translations (especially Breton `br` by human speakers!) are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

Komz is licensed under the [Apache License 2.0](LICENSE).
