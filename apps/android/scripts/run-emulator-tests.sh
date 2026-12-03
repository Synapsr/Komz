#!/usr/bin/env bash
set -euo pipefail

APP_APK="apps/android/app/build/outputs/apk/debug/app-debug.apk"
TEST_APK="apps/android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk"
MODEL_SRC="/tmp/komz-light-model"
MODEL_DST="/sdcard/Android/data/com.synapsr.komz/files/models/fr-fastconformer-115m-int8"

adb shell svc power stayon true || true
adb shell wm dismiss-keyguard || true
adb shell input keyevent 224 || true # KEYCODE_WAKEUP

echo "Installing app and androidTest APKs..."
adb install -r -t "$APP_APK"
adb install -r -t "$TEST_APK"

echo "Pushing Light model pack to app external files dir..."
adb shell mkdir -p "$MODEL_DST"
adb push "$MODEL_SRC/." "$MODEL_DST/"

echo "Capturing launch screenshot..."
mkdir -p /tmp/komz-screenshots
adb shell am start -W -n com.synapsr.komz/.MainActivity || true
sleep 3
adb exec-out screencap -p > /tmp/komz-screenshots/onboarding.png || true

echo "Running KomzEndToEndInstrumentedTest (with real sherpa-onnx French WAV transcription)..."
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
