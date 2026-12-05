# Komz Model Contract & Catalog

This document defines the strict ASR model contract shared by all Komz clients (iOS, Android, and Desktop). Following this contract guarantees that publishing new open Breton ASR model versions (such as `komz-mini-v4`, `komz-pro-v3`, or future releases) requires **zero application code changes**.

## 1. Runtime & Engine Contract

- **Engine**: [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (v2.0.3).
- **Recognizer**: `OfflineRecognizer` configured with `OfflineTransducerModelConfig` and `modelType = "nemo_transducer"` (NOT Whisper).
- **Decoding**: `decodingMethod = "greedy_search"`.
- **Threads**: `numThreads = 2` on mobile (up to 4 on high-end devices), `4` on desktop.
- **Audio input**: PCM **16 kHz**, **mono**, `float32` samples normalized in `[-1.0, 1.0]`. Resampling and channel downmixing happen on device before VAD and recognition.
- **VAD**: Silero VAD (`silero_vad.onnx`, 643,854 bytes), bundled inside every app. Suggested defaults:
  - `threshold`: `0.5`
  - `minSpeechDuration`: `0.25` s
  - `minSilenceDuration`: `0.5` s
  - `maxSpeechDuration`: `20.0` s
- **Output text handling**: Display recognizer output **verbatim** as UTF-8. Never lowercase, normalize, filter, or strip inner characters or apostrophes (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`, native punctuation, and capitalization). Join consecutive VAD segment transcripts with a single space (`" "`).

## 2. Model Pack Directory Layout

Every installed (or locally imported) model pack is a flat folder `modelDir` containing exactly these four model files plus an optional `config.json`:

```text
<modelDir>/
├── encoder.int8.onnx
├── decoder.int8.onnx
├── joiner.int8.onnx
├── tokens.txt
└── config.json          # optional (written automatically on catalog install)
```

- `tokens.txt`: UTF-8 text, one `<token> <id>` entry per line.
- `config.json` (optional):

```json
{
  "id": "komz-mini-v4",
  "name": "Komz Mini v4 — Breton (Recommended)",
  "language": "br",
  "version": "4.0",
  "featureDim": 80,
  "sampleRate": 16000,
  "modelType": "nemo_transducer",
  "numThreads": 2
}
```

### Defaults & `featureDim`

If `config.json` is absent or omits a key, clients fall back to:
- `featureDim`: `80`
- `sampleRate`: `16000`
- `modelType`: `"nemo_transducer"`

Clients **must** read `featureDim` from `config.json` when present, because architectures differ:
- **Komz Mini v4 (FastConformer 115M)**: `featureDim = 80`
- **Komz Pro v3 (Parakeet-TDT 0.6B)**: `featureDim = 128`

## 3. Catalog Format (`models/catalog.json`)

The canonical catalog lives at [`models/catalog.json`](../models/catalog.json) and is embedded in each app. Apps also refresh the OTA catalog from `https://komz.synapsr.io/catalog.json` (or a custom remote catalog URL in Settings) to discover new versions.

```json
{
  "version": 1,
  "vad": {
    "name": "silero_vad.onnx",
    "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
    "size": 643854
  },
  "packs": [
    {
      "id": "komz-mini-v4",
      "name": "Komz Mini v4 — Breton (Recommended)",
      "names": {
        "fr": "Komz Mini v4 — Breton (Recommandé)",
        "en": "Komz Mini v4 — Breton (Recommended)",
        "br": "Komz Mini v4 — Brezhoneg (Erbedet)"
      },
      "language": "br",
      "tier": "mini",
      "version": "4.0",
      "featureDim": 80,
      "downloadSize": 177807530,
      "recommendedFor": ["mobile", "desktop"],
      "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v4",
      "files": [
        {
          "name": "encoder.int8.onnx",
          "size": 172433701,
          "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/encoder.int8.onnx",
          "sha256": "2a34dc9b52ffc2c370986296c44d5b80831c17f8ca53c933070c8a0a4cf12a2a"
        },
        {
          "name": "decoder.int8.onnx",
          "size": 3955864,
          "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/decoder.int8.onnx",
          "sha256": "2f20ecafab2f3b3c127f4cf8fefcf350c9ae07c4d9beb50e77f24734a28a49ff"
        },
        {
          "name": "joiner.int8.onnx",
          "size": 1408182,
          "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/joiner.int8.onnx",
          "sha256": "4887baf483ddc2d58c063db2476f37697c30be20720ebeb78dd66fb5bcef8e15"
        },
        {
          "name": "tokens.txt",
          "size": 9783,
          "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/tokens.txt",
          "sha256": "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad"
        }
      ]
    },
    {
      "id": "komz-pro-v3",
      "name": "Komz Pro v3 — Breton (Parakeet-TDT)",
      "names": {
        "fr": "Komz Pro v3 — Breton (Parakeet-TDT)",
        "en": "Komz Pro v3 — Breton (Parakeet-TDT)",
        "br": "Komz Pro v3 — Brezhoneg (Parakeet-TDT)"
      },
      "language": "br",
      "tier": "pro",
      "version": "3.0",
      "featureDim": 128,
      "downloadSize": 670576822,
      "recommendedFor": ["desktop"],
      "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v3",
      "files": [
        {
          "name": "encoder.int8.onnx",
          "size": 652282332,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/encoder.int8.onnx",
          "sha256": "9d1d4f8489a5a0833f44ac836139ed807cc17b7c91fd817ec0fcf16078781fba"
        },
        {
          "name": "decoder.int8.onnx",
          "size": 11845274,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/decoder.int8.onnx",
          "sha256": "1f2b4634ff79c5f03a77a53061500bbe2f2e6ba2f96e594bd12c52736210476f"
        },
        {
          "name": "joiner.int8.onnx",
          "size": 6355277,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/joiner.int8.onnx",
          "sha256": "5fddd2c048474dfd30ce39ea5743d0f682249815bc00f01b3f20b4a08b8b4814"
        },
        {
          "name": "tokens.txt",
          "size": 93939,
          "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/tokens.txt",
          "sha256": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"
        }
      ]
    }
  ]
}
```

### Localized pack names (`names`)

Each pack keeps `"name"` as its required English fallback and includes a `"names"` object mapping UI language codes (`"fr"`, `"en"`, `"br"`) to localized display names:

```json
"name": "Komz Mini v4 — Breton (Recommended)",
"names": {
  "fr": "Komz Mini v4 — Breton (Recommandé)",
  "en": "Komz Mini v4 — Breton (Recommended)",
  "br": "Komz Mini v4 — Brezhoneg (Erbedet)"
}
```

- Clients display `names[uiLanguage] ?? name` (matching the active UI language code, e.g. `"fr"`, `"br"`, or `"en"`, and falling back to `"name"` when `"names"` is absent or does not contain the active UI language).
- `"name"` must always remain present as the English fallback for older clients and `config.json`.
- Official packs in [`models/catalog.json`](../models/catalog.json) provide `"fr"`, `"en"`, and `"br"` entries in `"names"`.

### Delivery modes & verification

A pack uses **either**:
- **`files`**: per-file downloads (preferred for Hugging Face repositories; supports resuming individual files).
- **`archive`**: a `tar.bz2` archive. Archive contents often sit in a nested subfolder; installers locate the encoder, decoder, joiner, and `tokens.txt` files and place them flat in `modelDir` using the exact contract filenames.

Integrity & atomic installation:
- Each file or archive entry may include an optional `"sha256"` hex digest. When present, clients verify SHA-256; otherwise they verify exact byte sizes.
- Downloads always target a temporary directory first, are verified, and then moved atomically into place.
- After installation, the app writes `config.json` into `modelDir` using the pack's catalog metadata (`id`, `name`, `language`, `version`, `featureDim`, `sampleRate: 16000`, `modelType: "nemo_transducer"`).

## 4. Publishing a New Breton Model Version

When a new open Breton `nemo_transducer` checkpoint (e.g. `komz-mini-v4` or `komz-pro-v4`) is exported to int8 ONNX for `sherpa-onnx`:

1. Upload `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, and `tokens.txt` to a public Hugging Face model repository (e.g. `Synapsr/komz-mini-v4`).
2. Measure exact file byte sizes and SHA-256 digests:
   ```bash
   ls -l encoder.int8.onnx decoder.int8.onnx joiner.int8.onnx tokens.txt
   sha256sum encoder.int8.onnx decoder.int8.onnx joiner.int8.onnx tokens.txt
   ```
3. Add or update the pack entry in [`models/catalog.json`](../models/catalog.json) with `"language": "br"`, `"tier"` (`"mini"` or `"pro"`), `"version"`, the right `"featureDim"` (`80` for FastConformer 115M, `128` for Parakeet-TDT 0.6B), `"recommendedFor"` (`["mobile", "desktop"]` or `["desktop"]`), `"huggingfaceUrl"`, and the verified `files` array with exact `size` and `sha256` fields.
4. Once the new packs are verified locally with `komz-cli`, sync the updated catalog into the apps and publish it to `https://komz.synapsr.io/catalog.json`.

## 5. Testing a Model Pack Locally with `komz-cli`

Before publishing a pack to the catalog, verify it locally with the Desktop CLI (`komz-cli`, built in `apps/desktop/`):

1. Place `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`, and `config.json` in a folder (e.g. `./komz-mini-v4/`).
2. Run `komz-cli` against a test audio file:
   ```bash
   komz-cli transcribe sample.wav --model-dir ./komz-mini-v4
   ```
3. Verify:
   - `config.json` `featureDim` matches the encoder's expected mel feature dimension (80 or 128).
   - Output is valid UTF-8 with expected Breton characters (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`) and no garbled tokens or missing spaces.
   - Real-time factor (latency) is acceptable on target hardware.
4. You can also test the exact same folder directly in any Komz app via **Settings → Import a model folder**.
