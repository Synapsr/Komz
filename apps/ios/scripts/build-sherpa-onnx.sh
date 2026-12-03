#!/usr/bin/env bash
set -euo pipefail

# Fetches or builds sherpa-onnx v2.0.3 + onnxruntime 1.28.2 static XCFrameworks
# and downloads the bundled Silero VAD ONNX model (643854 bytes).
#
# Usage:
#   ./scripts/build-sherpa-onnx.sh                # Download verified official v2.0.3 prebuilt XCFrameworks (fast)
#   ./scripts/build-sherpa-onnx.sh --from-source  # Clone sherpa-onnx v2.0.3 and build XCFrameworks via build-ios.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IOS_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
FRAMEWORKS_DIR="${IOS_DIR}/Frameworks"
MODELS_DIR="${IOS_DIR}/Komz/Resources/Models"
CACHE_DIR="${IOS_DIR}/.cache/sherpa-onnx-v2.0.3"

SHERPA_VERSION="v2.0.3"
ONNXRUNTIME_VERSION="1.28.2"

SHERPA_URL="https://github.com/k2-fsa/sherpa-onnx/releases/download/xcframework/sherpa-onnx-${SHERPA_VERSION}-ios-static.xcframework.zip"
SHERPA_SHA256="36603efc0908a18a3b4b5ec1a81a15accddbe9948720bf4d931ee14506f42481"

ORT_URL="https://github.com/csukuangfj/onnxruntime-libs/releases/download/v${ONNXRUNTIME_VERSION}/onnxruntime-ios-static-xcframework-${ONNXRUNTIME_VERSION}.xcframework.zip"
ORT_SHA256="2c2299acbb461d26d4bac4bc85985d40e7c7177ed6072703ae0846d88b0b4599"

SILERO_VAD_URL="https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx"
SILERO_VAD_SIZE=643854

MODE="prebuilt"
for arg in "$@"; do
  case "$arg" in
    --from-source) MODE="source" ;;
    --prebuilt) MODE="prebuilt" ;;
    -h|--help)
      echo "Usage: $0 [--prebuilt | --from-source]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

verify_sha256() {
  local file="$1"
  local expected="$2"
  local actual
  if command -v shasum >/dev/null 2>&1; then
    actual="$(shasum -a 256 "$file" | awk '{print $1}')"
  else
    actual="$(sha256sum "$file" | awk '{print $1}')"
  fi
  if [[ "$actual" != "$expected" ]]; then
    echo "SHA-256 mismatch for $file" >&2
    echo "  expected: $expected" >&2
    echo "  actual:   $actual" >&2
    exit 1
  fi
}

download_file() {
  local url="$1"
  local dest="$2"
  mkdir -p "$(dirname "$dest")"
  local tmp="${dest}.tmp.$$"
  curl -fL --retry 3 --retry-delay 2 -o "$tmp" "$url"
  mv "$tmp" "$dest"
}

mkdir -p "${FRAMEWORKS_DIR}" "${MODELS_DIR}" "${CACHE_DIR}"

# 1. Silero VAD model bundled in the app
VAD_DEST="${MODELS_DIR}/silero_vad.onnx"
if [[ ! -f "${VAD_DEST}" ]] || [[ "$(wc -c < "${VAD_DEST}" | tr -d ' ')" != "${SILERO_VAD_SIZE}" ]]; then
  echo "Downloading silero_vad.onnx..."
  download_file "${SILERO_VAD_URL}" "${VAD_DEST}"
  ACTUAL_SIZE="$(wc -c < "${VAD_DEST}" | tr -d ' ')"
  if [[ "${ACTUAL_SIZE}" != "${SILERO_VAD_SIZE}" ]]; then
    echo "Unexpected silero_vad.onnx size: got ${ACTUAL_SIZE}, expected ${SILERO_VAD_SIZE}" >&2
    rm -f "${VAD_DEST}"
    exit 1
  fi
else
  echo "Using cached ${VAD_DEST} (${SILERO_VAD_SIZE} bytes)"
fi

# 2. XCFrameworks
if [[ -d "${FRAMEWORKS_DIR}/sherpa-onnx.xcframework" && -d "${FRAMEWORKS_DIR}/onnxruntime.xcframework" ]]; then
  echo "Using existing XCFrameworks in ${FRAMEWORKS_DIR}"
  exit 0
fi

if [[ "${MODE}" == "prebuilt" ]]; then
  SHERPA_ZIP="${CACHE_DIR}/sherpa-onnx-${SHERPA_VERSION}-ios-static.xcframework.zip"
  ORT_ZIP="${CACHE_DIR}/onnxruntime-ios-static-xcframework-${ONNXRUNTIME_VERSION}.xcframework.zip"

  if [[ ! -f "${SHERPA_ZIP}" ]]; then
    echo "Downloading sherpa-onnx ${SHERPA_VERSION} static iOS XCFramework..."
    download_file "${SHERPA_URL}" "${SHERPA_ZIP}"
  fi
  verify_sha256 "${SHERPA_ZIP}" "${SHERPA_SHA256}"

  if [[ ! -f "${ORT_ZIP}" ]]; then
    echo "Downloading onnxruntime ${ONNXRUNTIME_VERSION} static iOS XCFramework..."
    download_file "${ORT_URL}" "${ORT_ZIP}"
  fi
  verify_sha256 "${ORT_ZIP}" "${ORT_SHA256}"

  echo "Extracting XCFrameworks to ${FRAMEWORKS_DIR}..."
  rm -rf "${FRAMEWORKS_DIR}/sherpa-onnx.xcframework" "${FRAMEWORKS_DIR}/onnxruntime.xcframework"
  unzip -q "${SHERPA_ZIP}" -d "${FRAMEWORKS_DIR}"
  unzip -q "${ORT_ZIP}" -d "${FRAMEWORKS_DIR}"
else
  if [[ "$(uname -s)" != "Darwin" ]]; then
    echo "--from-source requires macOS with Xcode and CMake." >&2
    exit 1
  fi

  SRC_DIR="${CACHE_DIR}/sherpa-onnx-src"
  if [[ ! -d "${SRC_DIR}" ]]; then
    echo "Cloning sherpa-onnx ${SHERPA_VERSION}..."
    git clone --depth 1 --branch "${SHERPA_VERSION}" https://github.com/k2-fsa/sherpa-onnx.git "${SRC_DIR}"
  fi

  echo "Building sherpa-onnx ${SHERPA_VERSION} for iOS via build-ios.sh..."
  pushd "${SRC_DIR}" >/dev/null
  SHERPA_ONNX_ONNXRUNTIME_VERSION="${ONNXRUNTIME_VERSION}" ./build-ios.sh
  popd >/dev/null

  rm -rf "${FRAMEWORKS_DIR}/sherpa-onnx.xcframework" "${FRAMEWORKS_DIR}/onnxruntime.xcframework"
  cp -R "${SRC_DIR}/build-ios/sherpa-onnx.xcframework" "${FRAMEWORKS_DIR}/sherpa-onnx.xcframework"
  cp -R "${SRC_DIR}/build-ios/ios-onnxruntime/${ONNXRUNTIME_VERSION}/onnxruntime.xcframework" "${FRAMEWORKS_DIR}/onnxruntime.xcframework"
fi

echo "Ready:"
echo "  - ${FRAMEWORKS_DIR}/sherpa-onnx.xcframework"
echo "  - ${FRAMEWORKS_DIR}/onnxruntime.xcframework"
echo "  - ${VAD_DEST}"
