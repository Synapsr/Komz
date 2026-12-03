#!/usr/bin/env bash
set -euo pipefail

APP_APK="$(find /tmp/komz-apks apps/android/app/build/outputs/apk/debug -name 'app-debug.apk' 2>/dev/null | head -n 1)"
TEST_APK="$(find /tmp/komz-apks apps/android/app/build/outputs/apk/androidTest/debug -name 'app-debug-androidTest.apk' 2>/dev/null | head -n 1)"
MODEL_SRC="/tmp/komz-light-model"
MODEL_DST="/sdcard/Android/data/com.synapsr.komz/files/models/fr-fastconformer-115m-int8"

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

echo "Pushing Light model pack to app external files dir..."
adb shell mkdir -p "$MODEL_DST"
adb push "$MODEL_SRC/." "$MODEL_DST/"

mkdir -p /tmp/komz-screenshots

echo "Capturing onboarding screenshot (sticky bottom CTA)..."
adb shell am start -W -n com.synapsr.komz/.MainActivity || true
sleep 4
adb exec-out screencap -p > /tmp/komz-screenshots/onboarding.png || true

echo "Installing Light model pack into app internal filesDir and capturing main screen screenshot..."
adb shell am force-stop com.synapsr.komz || true
adb shell "run-as com.synapsr.komz mkdir -p files/models/fr-fastconformer-115m-int8" || true
adb shell "run-as com.synapsr.komz cp -r $MODEL_DST/. files/models/fr-fastconformer-115m-int8/" || true
adb shell am start -W -n com.synapsr.komz/.MainActivity || true
sleep 4
adb exec-out screencap -p > /tmp/komz-screenshots/main-idle.png || true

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
