# Komz Model Contract & Catalog

This document defines the strict ASR model contract shared by all Komz clients (iOS, Android, and Desktop). Following this contract guarantees that swapping the temporary French models for the open Breton ASR models requires **zero application code changes**.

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
  "id": "fr-fastconformer-115m-int8",
  "name": "Light — temporary French model",
  "language": "fr",
  "version": "1.0.0",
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
- **FastConformer 115M (Light)**: `featureDim = 80`
- **Parakeet TDT 0.6B (Pro)**: `featureDim = 128`

## 3. Catalog Format (`models/catalog.json`)

The canonical catalog lives at [`models/catalog.json`](../models/catalog.json) and is embedded in each app. Apps also allow specifying an optional remote catalog URL (build config or Settings) to override the embedded list.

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
      "id": "fr-fastconformer-115m-int8",
      "name": "Light — temporary French model",
      "names": {
        "fr": "Léger — modèle français temporaire",
        "en": "Light — temporary French model"
      },
      "language": "fr",
      "featureDim": 80,
      "downloadSize": 106902947,
      "recommendedFor": ["mobile"],
      "archive": {
        "format": "tar.bz2",
        "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-fast-conformer-transducer-en-de-es-fr-14288-int8.tar.bz2"
      }
    },
    {
      "id": "fr-parakeet-tdt-0.6b-v3-int8",
      "name": "Pro — temporary French model",
      "names": {
        "fr": "Pro — modèle français temporaire",
        "en": "Pro — temporary French model"
      },
      "language": "fr",
      "featureDim": 128,
      "downloadSize": 670576784,
      "recommendedFor": ["desktop"],
      "files": [
        { "name": "encoder.int8.onnx", "size": 652282294, "url": "https://huggingface.co/..." },
        { "name": "decoder.int8.onnx", "size": 11845274, "url": "https://huggingface.co/..." },
        { "name": "joiner.int8.onnx", "size": 6355277, "url": "https://huggingface.co/..." },
        { "name": "tokens.txt", "size": 93939, "url": "https://huggingface.co/..." }
      ]
    }
  ]
}
```

### Localized pack names (`names`)

Each pack keeps `"name"` as its required English fallback and may include an optional `"names"` object mapping UI language codes (`"fr"`, `"en"`, and later `"br"`) to localized display names:

```json
"name": "Light — temporary French model",
"names": {
  "fr": "Léger — modèle français temporaire",
  "en": "Light — temporary French model"
}
```

- Clients display `names[uiLanguage] ?? name` (matching the active UI language code, e.g. `"fr"` or `"en"`, and falling back to `"name"` when `"names"` is absent or does not contain the active UI language).
- `"name"` must always remain present as the English fallback for older clients and `config.json`.
- Official packs in [`models/catalog.json`](../models/catalog.json) should provide at least `"fr"` and `"en"` entries in `"names"` (and human-authored `"br"` entries once Breton UI localization is added).

### Delivery modes & verification

A pack uses **either**:
- **`files`**: per-file downloads (preferred for Hugging Face repositories; supports resuming individual files).
- **`archive`**: a `tar.bz2` archive. Archive contents often sit in a nested subfolder; installers locate the encoder, decoder, joiner, and `tokens.txt` files and place them flat in `modelDir` using the exact contract filenames.

Integrity & atomic installation:
- Each file or archive entry may include an optional `"sha256"` hex digest. When present, clients verify SHA-256; otherwise they verify exact byte sizes.
- Downloads always target a temporary directory first, are verified, and then moved atomically into place.
- After installation, the app writes `config.json` into `modelDir` using the pack's catalog metadata (`id`, `name`, `language`, `featureDim`, `sampleRate: 16000`, `modelType: "nemo_transducer"`).

## 4. How to Add the Breton Model Packs

When an open Breton `nemo_transducer` model is exported to int8 ONNX for `sherpa-onnx`:

1. Upload `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, and `tokens.txt` to a public host (e.g. a Hugging Face model repo).
2. Measure exact file byte sizes and SHA-256 digests:
   ```bash
   ls -l encoder.int8.onnx decoder.int8.onnx joiner.int8.onnx tokens.txt
   sha256sum encoder.int8.onnx decoder.int8.onnx joiner.int8.onnx tokens.txt
   ```
3. Add a pack entry to [`models/catalog.json`](../models/catalog.json) with `"language": "br"`, the right `"featureDim"` (`80` for FastConformer 115M, `128` for Parakeet TDT 0.6B), `"recommendedFor"` (`["mobile"]` or `["desktop"]`), and the `files` array:
   ```json
   {
     "id": "br-fastconformer-115m-int8",
     "name": "Light — Breton",
     "names": {
       "fr": "Léger — breton",
       "en": "Light — Breton"
     },
     "language": "br",
     "featureDim": 80,
     "downloadSize": 105000000,
     "recommendedFor": ["mobile"],
     "files": [
       {
         "name": "encoder.int8.onnx",
         "size": 100000000,
         "sha256": "<hex>",
         "url": "https://huggingface.co/Synapsr/komz-br-fastconformer-int8/resolve/main/encoder.int8.onnx"
       },
       {
         "name": "decoder.int8.onnx",
         "size": 3000000,
         "sha256": "<hex>",
         "url": "https://huggingface.co/Synapsr/komz-br-fastconformer-int8/resolve/main/decoder.int8.onnx"
       },
       {
         "name": "joiner.int8.onnx",
         "size": 1950000,
         "sha256": "<hex>",
         "url": "https://huggingface.co/Synapsr/komz-br-fastconformer-int8/resolve/main/joiner.int8.onnx"
       },
       {
         "name": "tokens.txt",
         "size": 50000,
         "sha256": "<hex>",
         "url": "https://huggingface.co/Synapsr/komz-br-fastconformer-int8/resolve/main/tokens.txt"
       }
     ]
   }
   ```
4. Once Breton packs are verified, remove or deprioritize the temporary French packs and sync the updated catalog into the apps (or publish it at the configured remote catalog URL).

## 5. Testing a Model Pack Locally with `komz-cli`

Before publishing a pack to the catalog, verify it locally with the Desktop CLI (`komz-cli`, built in `apps/desktop/`):

1. Place `encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`, and `config.json` in a folder (e.g. `./my-breton-pack/`).
2. Run `komz-cli` against a test audio file:
   ```bash
   komz-cli transcribe sample.wav --model-dir ./my-breton-pack
   ```
3. Verify:
   - `config.json` `featureDim` matches the encoder's expected mel feature dimension (80 or 128).
   - Output is valid UTF-8 with expected Breton characters (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à`) and no garbled tokens or missing spaces.
   - Real-time factor (latency) is acceptable on target hardware.
4. You can also test the exact same folder directly in any Komz app via **Settings → Import a model folder**.
