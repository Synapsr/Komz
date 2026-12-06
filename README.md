# Komz

**Komz** (*"speech"* in Breton) is an open-source, **offline** Breton & bilingual Breton–French speech-to-text application built in Brest, Brittany by [Synapsr](https://github.com/Synapsr) & Lumy. Speak into your device or import an audio file, copy or share the transcription, and optionally contribute recordings and corrections to help improve open Breton speech recognition.

All speech recognition runs **100% locally on your device** using [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) and Silero VAD — no account, no cloud transcription, no analytics, and no telemetry.

- **Website**: [komz.bzh](https://komz.bzh)
- **Public Models**: [komz.bzh/models](https://komz.bzh/models)
- **Cloud & API**: [komz.bzh/cloud](https://komz.bzh/cloud) · API [`https://api.komz.bzh`](https://api.komz.bzh) · Console [console.komz.bzh](https://console.komz.bzh)
- **OTA Model Catalog**: `https://komz.bzh/catalog.json`
- **Feedback Server**: `https://feedback.komz.bzh`

## Public Breton Models

Komz ships with two open, bilingual Breton–French (`br`) offline speech recognition models published on Hugging Face and distributed via the OTA catalog ([`models/catalog.json`](models/catalog.json)):

| Model | Pack ID | Architecture | Download Size | Recommended For | Hugging Face |
| --- | --- | --- | --- | --- | --- |
| **Komz Mini v4** *(Recommended)* | `komz-mini-v4` | NeMo FastConformer Transducer (int8, 80-dim) | ~178 MB | Mobile & Desktop | [Synapsr/komz-mini-v4](https://huggingface.co/Synapsr/komz-mini-v4) |
| **Komz Pro v4** *(#1 non-Whisper)* | `komz-pro-v4` | NeMo Parakeet-TDT (int8, 128-dim, BPE-2048) | ~923 MB | Desktop & high-accuracy offline | [Synapsr/komz-pro-v4](https://huggingface.co/Synapsr/komz-pro-v4) |

## Platforms

- **iOS** (iPhone) — Native Swift & SwiftUI (`apps/ios/`)
- **Android** — Native Kotlin & Jetpack Compose (`apps/android/`)
- **Desktop** (macOS, Windows, Linux) — Tauri 2 + Rust + CLI (`apps/desktop/`)
- **Web** — Public website & model catalog showcase (`apps/web/`)
- **Feedback Server** — Self-hostable TypeScript / Hono intake & dataset export service (`server/`)

## Repository Layout

```text
Komz/
├── apps/
│   ├── ios/              # Native iPhone app (Swift + SwiftUI)
│   ├── android/          # Native Android app (Kotlin + Jetpack Compose)
│   ├── desktop/          # Cross-platform desktop app (Tauri 2) + komz-cli
│   └── web/              # Public website (komz.bzh) & OTA catalog host
├── server/               # Self-hostable feedback intake service & HF dataset exporter
├── models/
│   └── catalog.json      # Canonical model pack catalog (VAD + Komz Mini v4 & Komz Pro v4)
├── docs/
│   ├── model-contract.md # ASR contract, catalog format, model updates & CLI testing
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

## Model Contract & OTA Updates

Every Komz app follows the strict [Model Contract](docs/model-contract.md):

1. Recognition uses `sherpa-onnx` (`OfflineRecognizer` with `OfflineTransducerModelConfig` and `modelType = "nemo_transducer"`).
2. Each model pack is a flat directory containing `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`, and `config.json` (which supplies `featureDim`, `sampleRate`, etc.).
3. Model output is displayed **verbatim** in UTF-8 (preserving Breton apostrophes such as `c'h`, diacritics `ñ ù ê é è à`, capitals, and punctuation).
4. Apps embed [`models/catalog.json`](models/catalog.json), refresh updates from `https://komz.bzh/catalog.json`, and also support **"Import a model folder"** in Settings.

Any new `nemo_transducer` checkpoint published to `models/catalog.json` (or imported locally as a folder) works immediately across iOS, Android, and Desktop with **zero application code changes**.

## How Feedback & Data Work

Komz is **offline-first and privacy-first**:

- **No network traffic during normal use**: the network is used only to download model packs and, if you explicitly opt in, to upload feedback to `https://feedback.komz.bzh` (or your own self-hosted instance).
- **Explicit per-submission consent**: after a transcription, you can tap 👍 or 👎, optionally edit the corrected text, and choose whether to check the consent box (unchecked by default). Without consent, **nothing leaves your device**.
- **Privacy by design**: the feedback server ([`server/`](server/README.md)) never stores IP addresses or `User-Agent` headers. Submissions are tagged only with a random per-install `clientId` shown in app Settings so users can request GDPR deletion at any time.
- **Open dataset export**: consented recordings and corrections can be exported in Hugging Face `audiofolder` format (`metadata.jsonl` + `audio/*.wav`, without `clientId`) to continue improving open Breton speech recognition models.

See [`docs/feedback-api.md`](docs/feedback-api.md) and [`docs/privacy.md`](docs/privacy.md) for full details.

## Contributing

Contributions, bug reports, model testing, and UI translations (especially Breton `br` by human speakers!) are welcome. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## License

Komz is licensed under the [Apache License 2.0](LICENSE).
