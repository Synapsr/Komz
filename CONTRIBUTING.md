# Contributing to Komz

Thank you for your interest in contributing to **Komz**! Komz is an open-source offline Breton speech-to-text project maintained by Synapsr (Brest) under the [Apache-2.0](LICENSE) license.

## Repository Structure

Komz is a monorepo with four independent areas:

| Path | Area | Stack | CI Workflow |
| --- | --- | --- | --- |
| `apps/ios/` | iPhone app | Swift, SwiftUI | `.github/workflows/ios.yml` |
| `apps/android/` | Android app | Kotlin, Jetpack Compose | `.github/workflows/android.yml` |
| `apps/desktop/` | Desktop app & `komz-cli` | Tauri 2, Rust, Web UI | `.github/workflows/desktop.yml` |
| `server/` | Feedback intake service | TypeScript, Node >= 22, Hono, SQLite | `.github/workflows/server.yml` |
| `docs/`, `models/` | Shared specs & model catalog | Markdown, JSON | `.github/workflows/server.yml` |

## Getting Started

1. Fork the repository and create a feature branch from `main` (e.g. `feat/my-change` or `fix/issue-name`).
2. Follow the setup and test instructions in the area you are modifying:
   - [`apps/ios/README.md`](apps/ios/README.md)
   - [`apps/android/README.md`](apps/android/README.md)
   - [`apps/desktop/README.md`](apps/desktop/README.md)
   - [`server/README.md`](server/README.md)
3. Keep pull requests focused on a single area when possible so platform CI workflows stay fast and clear.
4. Add or update unit/contract tests for non-UI logic changes.
5. Make sure linters, typechecks, and tests pass before opening your PR.

## Strict Product & Privacy Principles

All contributions must preserve these core principles:

- **Offline first**: speech recognition always runs locally on the device. Never add cloud ASR endpoints, analytics, crash trackers, or telemetry.
- **Explicit consent**: nothing leaves the device without an explicit user action (model download or checked consent box on feedback).
- **Verbatim ASR output**: never lowercase, normalize, filter, or strip punctuation/apostrophes from model transcripts (`c'h`, `ñ`, `ù`, `ê`, `é`, `è`, `à` must pass through untouched).
- **Accessibility**: keep controls large, clear, screen-reader labeled, high contrast (WCAG AA), and respectful of system font scaling and dark mode.
- **No secrets**: never commit tokens, signing keys, or `.env` files.

## Adding a UI Translation (such as Breton `br`)

Komz ships with **French (`fr`, default)** and **English (`en`)** UI strings, all externalized so community contributors can add **Breton (`br`)** and other languages cleanly.

> **Important:** Please **do not machine-generate Breton (`br`) UI strings**. Breton translations should be written or reviewed by human Breton speakers so the interface feels natural, welcoming, and accurate for everyday speakers.

### General translation guidelines

- Keep wording simple, calm, and jargon-free — Komz is designed to be usable by everyone, including older speakers who are not tech-savvy.
- Preserve format placeholders (`%@`, `%1$s`, `{count}`, etc.) exactly as in the French/English source strings.
- Pay special attention to the **consent statement** and **privacy link**: translations must remain legally and factually faithful to [`docs/privacy.md`](docs/privacy.md).

### Where strings live in each app

1. **iOS (`apps/ios/`)**
   - Look for the Xcode String Catalog (`Localizable.xcstrings`) or `*.lproj/Localizable.strings` files under `apps/ios/`.
   - Add the `br` locale entry and translate every key present in `fr` / `en`.
   - Test in Xcode or Simulator by setting the app/scheme language to Breton (`br`).

2. **Android (`apps/android/`)**
   - Look for `res/values/strings.xml` and `res/values-fr/strings.xml` (or `values-en/`) under `apps/android/`.
   - Create `res/values-br/strings.xml` containing all string keys from the default `strings.xml`.
   - Escape apostrophes (`\'`) inside Android XML strings (especially common in Breton, e.g. `c\'h`).

3. **Desktop (`apps/desktop/`)**
   - Look for the i18n locale files (e.g. `fr.json` and `en.json`) inside `apps/desktop/`.
   - Add `br.json` matching every key from `fr.json` / `en.json`, and register `br` in the desktop language selector / i18n loader.
   - Check the layout at default window size and zoomed font scale so longer Breton labels do not clip.

4. **Privacy notice (`docs/privacy.md`)**
   - Once the French and English privacy text is finalized before public release, a Breton section can be added directly to `docs/privacy.md`.

## Testing Model Packs

If you are contributing or testing a new ONNX ASR model pack (such as a Breton checkpoint), follow [`docs/model-contract.md`](docs/model-contract.md) and test it with `komz-cli transcribe` before proposing a catalog update in `models/catalog.json`.

## License

By contributing to Komz, you agree that your contributions will be licensed under the [Apache License 2.0](LICENSE).
