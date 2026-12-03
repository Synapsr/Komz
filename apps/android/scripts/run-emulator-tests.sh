#!/usr/bin/env bash
set -euo pipefail

find_apk() {
  local name="$1"
  local dir
  for dir in /tmp/komz-apks apps/android/app/build/outputs/apk/debug apps/android/app/build/outputs/apk/androidTest/debug; do
    if [[ -d "$dir" ]]; then
      local found
      found="$(find "$dir" -name "$name" -print -quit 2>/dev/null || true)"
      if [[ -n "$found" ]]; then
        echo "$found"
        return 0
      fi
    fi
  done
}

APP_APK="$(find_apk 'app-debug.apk')"
TEST_APK="$(find_apk 'app-debug-androidTest.apk')"
MODEL_SRC="${KOMZ_MODEL_SRC:-/tmp/komz-light-model}"
SCREENSHOT_DIR="${KOMZ_SCREENSHOT_DIR:-/tmp/komz-screenshots}"

if [[ -z "$APP_APK" || -z "$TEST_APK" ]]; then
  echo "Missing APKs: APP_APK='$APP_APK' TEST_APK='$TEST_APK'" >&2
  exit 1
fi

echo "Waiting for emulator adb and full boot completion..."
adb wait-for-device
for _ in $(seq 1 60); do
  BOOT="$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')"
  if [[ "$BOOT" == "1" ]]; then
    break
  fi
  sleep 2
done
adb shell svc power stayon true || true
adb shell wm dismiss-keyguard || true
adb shell input keyevent 224 || true # KEYCODE_WAKEUP

install_with_retry() {
  local apk="$1"
  for attempt in 1 2 3; do
    echo "Installing $apk (attempt $attempt)..."
    if adb install -r -t "$apk"; then
      return 0
    fi
    sleep 5
  done
  return 1
}

install_with_retry "$APP_APK"
install_with_retry "$TEST_APK"

echo "Capturing onboarding screenshot (sticky bottom CTA)..."
mkdir -p "$SCREENSHOT_DIR"
adb shell am start -W -n com.synapsr.komz/.MainActivity || true
sleep 4
adb exec-out screencap -p > "$SCREENSHOT_DIR/onboarding.png" || true

echo "Installing Light model pack directly into app internal filesDir via run-as..."
adb shell am force-stop com.synapsr.komz || true
tar -cf - -C "$MODEL_SRC" . | adb shell "run-as com.synapsr.komz sh -c 'mkdir -p files/models/fr-fastconformer-115m-int8 && tar -xf - -C files/models/fr-fastconformer-115m-int8'"

echo "Capturing main screen screenshot (with Light pack active)..."
adb shell am start -W -n com.synapsr.komz/.MainActivity || true
sleep 4
adb exec-out screencap -p > "$SCREENSHOT_DIR/main-idle.png" || true

echo "Running KomzEndToEndInstrumentedTest (real sherpa-onnx French WAV ASR + Copy + Feedback)..."
adb logcat -c || true
OUTPUT="$(adb shell am instrument -w -e komz_require_asr_test true -e class com.synapsr.komz.KomzEndToEndInstrumentedTest com.synapsr.komz.test/androidx.test.runner.AndroidJUnitRunner 2>&1)"
echo "$OUTPUT"

echo "--- KomzE2E logcat ---"
adb logcat -d -s KomzE2E || true

if echo "$OUTPUT" | grep -q "FAILURES!!!"; then
  echo "Instrumented tests reported FAILURES!" >&2
  exit 1
fi
if ! echo "$OUTPUT" | grep -qE "OK \([0-9]+ tests?\)"; then
  echo "Instrumented test runner did not report OK!" >&2
  exit 1
fi

echo "All Android emulator instrumented tests passed!"
