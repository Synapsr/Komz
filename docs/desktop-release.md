# Komz Desktop Release & Signing Guide

This document describes how [`.github/workflows/desktop-release.yml`](../.github/workflows/desktop-release.yml) builds, signs, notarizes, and publishes Komz Desktop releases for macOS, Linux, and Windows.

---

## Triggering a Release

- **Tag push**: push a tag matching `v*` (for example `v0.1.0`):
  ```bash
  git tag v0.1.0
  git push origin v0.1.0
  ```
- **Manual trigger (`workflow_dispatch`)**: run **Desktop Release (Signed & Notarized)** from the GitHub Actions UI. Leaving `tag` empty automatically resolves `v<version>` from `apps/desktop/src-tauri/tauri.conf.json`.

All release jobs run inside the **`desktop-release`** GitHub Actions environment.

---

## Published Assets (Stable Direct-Download Names)

Every release publishes stable asset names suitable for 1-click links from `https://komz.synapsr.io`:

| Platform | Asset | Notes |
| --- | --- | --- |
| macOS Universal (Apple Silicon + Intel) | `Komz-macOS-universal.dmg` (+ `Komz-<version>-macOS-universal.dmg`) | Signed with Developer ID + Apple notarized & stapled when `.p12` secrets are configured |
| Linux x64 (Debian / Ubuntu) | `Komz-Linux-x64.deb` (+ `.asc`) | Includes `.desktop` entry (`AudioVideo;Utility;`) and icons |
| Linux x64 (Portable) | `Komz-Linux-x64.AppImage` (+ `.asc`) | Marked executable (`chmod +x`) |
| Linux x64 (Fedora / RHEL) | `Komz-Linux-x64.rpm` | Includes `.desktop` entry (`AudioVideo;Utility;`) and icons |
| Windows x64 | `Komz-Windows-x64-setup.exe`, `Komz-Windows-x64.msi` | Currently unsigned (ready for Authenticode later) |
| Checksums & GPG Key | `SHA256SUMS.txt`, `SHA256SUMS.txt.asc`, `komz-release-key.asc` | Detached ASCII-armored GPG signatures |

---

## GitHub Environment Secrets (`desktop-release`)

### macOS Developer ID Signing & Apple Notarization

| Secret | Description |
| --- | --- |
| `APPLE_SIGNING_IDENTITY` | Exact Developer ID certificate common name, e.g. `Developer ID Application: Synapsr (TEAMID)` |
| `APPLE_API_KEY` | App Store Connect API Key ID (e.g. `AB12CD34EF`) |
| `APPLE_API_ISSUER` | App Store Connect Issuer UUID |
| `APPLE_API_KEY_P8_BASE64` | Base64-encoded contents of the `AuthKey_<ID>.p8` private key file |
| `APPLE_CERTIFICATE` | Base64-encoded `.p12` export of the **Developer ID Application** certificate + private key |
| `APPLE_CERTIFICATE_PASSWORD` | Password protecting the `.p12` file |

> If `APPLE_CERTIFICATE` or `APPLE_CERTIFICATE_PASSWORD` is not yet configured, the workflow logs a warning and builds an unsigned macOS preview without failing. As soon as both secrets are added, the workflow automatically switches to signed + notarized + stapled builds and verifies them with `codesign --verify --deep --strict`, `spctl --assess`, and `xcrun stapler validate`.

#### Exporting `APPLE_CERTIFICATE` (`.p12` → base64)

1. Open **Keychain Access** on a Mac that holds your **Developer ID Application** certificate and private key.
2. Select the certificate, choose **File → Export Items…**, save as `DeveloperID.p12`, and set a strong password (`APPLE_CERTIFICATE_PASSWORD`).
3. Encode it to a single-line base64 string for `APPLE_CERTIFICATE`:
   ```bash
   base64 -i DeveloperID.p12 | tr -d '\n' | pbcopy
   ```

Hardened Runtime and microphone entitlements live in `apps/desktop/src-tauri/Entitlements.plist` (`com.apple.security.device.audio-input`, `com.apple.security.cs.allow-jit`, `com.apple.security.cs.allow-unsigned-executable-memory`).

### Linux GPG Signing

| Secret | Description |
| --- | --- |
| `LINUX_GPG_PRIVATE_KEY` | ASCII-armored (or base64-encoded) GPG private key used to sign release checksums and Linux packages |
| `LINUX_GPG_PASSPHRASE` | Passphrase for the GPG private key (leave empty if unprotected) |

---

## Verifying a Linux Release with GPG

Download the release package alongside `SHA256SUMS.txt`, `SHA256SUMS.txt.asc`, and `komz-release-key.asc`, then run:

```bash
# 1. Import the Komz release signing key
gpg --import komz-release-key.asc

# 2. Verify the signed checksum manifest
gpg --verify SHA256SUMS.txt.asc SHA256SUMS.txt

# 3. Verify the SHA-256 digest of your downloaded package
sha256sum -c --ignore-missing SHA256SUMS.txt
```

You can also verify the detached package signatures directly:

```bash
gpg --verify Komz-Linux-x64.AppImage.asc Komz-Linux-x64.AppImage
gpg --verify Komz-Linux-x64.deb.asc Komz-Linux-x64.deb
```
