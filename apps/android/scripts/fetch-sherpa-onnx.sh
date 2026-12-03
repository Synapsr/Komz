#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
VERSION="2.0.3"
URL="https://github.com/k2-fsa/sherpa-onnx/releases/download/v${VERSION}/sherpa-onnx-${VERSION}.aar"
EXPECTED_SHA256="4c766e2e74c9d33d595338c21fe3b305c73ba45d47e96a235675c33142a2ec50"
TARGET="${ANDROID_DIR}/app/libs/sherpa-onnx-${VERSION}.aar"

mkdir -p "$(dirname "$TARGET")"

if [[ -f "$TARGET" ]]; then
  ACTUAL="$(sha256sum "$TARGET" | awk '{print $1}')"
  if [[ "$ACTUAL" == "$EXPECTED_SHA256" ]]; then
    echo "sherpa-onnx-${VERSION}.aar already present and verified."
    exit 0
  fi
  echo "Existing AAR checksum mismatch ($ACTUAL != $EXPECTED_SHA256), re-downloading..."
  rm -f "$TARGET"
fi

TMP="${TARGET}.download"
echo "Downloading ${URL}..."
curl -fL --retry 3 -o "$TMP" "$URL"
ACTUAL="$(sha256sum "$TMP" | awk '{print $1}')"
if [[ "$ACTUAL" != "$EXPECTED_SHA256" ]]; then
  rm -f "$TMP"
  echo "ERROR: SHA-256 mismatch! Expected ${EXPECTED_SHA256}, got ${ACTUAL}" >&2
  exit 1
fi

mv "$TMP" "$TARGET"
echo "Saved verified sherpa-onnx-${VERSION}.aar to ${TARGET}"
