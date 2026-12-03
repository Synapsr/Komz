#!/usr/bin/env bash
set -euo pipefail

APP_ID="io.synapsr.komz"
TEST_APP_ID="${APP_ID}.test"
MAIN_ACTIVITY="${APP_ID}/com.synapsr.komz.MainActivity"

find_apk() {
  local name="$1"
  local dir
  for dir in \
    /tmp/komz-apks \
    apps/android/app/build/outputs/apk/debug \
    apps/android/app/build/outputs/apk/androidTest/debug \
    apps/android/app/build/outputs/apk/release \
    apps/android/app/build/outputs/apk/androidTest/release; do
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
RELEASE_APP_APK="$(find_apk 'app-release.apk')"
RELEASE_TEST_APK="$(find_apk 'app-release-androidTest.apk')"
MODEL_SRC="${KOMZ_MODEL_SRC:-/tmp/komz-light-model}"
SCREENSHOT_DIR="${KOMZ_SCREENSHOT_DIR:-/tmp/komz-screenshots}"

if [[ -z "$APP_APK" || -z "$TEST_APK" ]]; then
  echo "Missing debug APKs: APP_APK='$APP_APK' TEST_APK='$TEST_APK'" >&2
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

# Suppress and dismiss system ANR/crash dialogs (e.g. "Pixel Launcher isn't responding"
# on 2-vCPU CI emulators) so they never cover screenshots or steal clipboard focus.
dismiss_system_dialogs() {
  adb shell settings put global hide_error_dialogs 1 || true
  adb shell settings put secure anr_show_background 0 || true
  adb shell am force-stop com.google.android.apps.nexuslauncher || true
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS || true
  if adb shell dumpsys window windows 2>/dev/null | grep -qi "Application Not Responding"; then
    adb shell input keyevent 20 || true # KEYCODE_DPAD_DOWN
    adb shell input keyevent 66 || true # KEYCODE_ENTER
    sleep 1
  fi
}
dismiss_system_dialogs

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

mkdir -p "$SCREENSHOT_DIR"

# Warm up once so AppCompat's one-time autoStoreLocales sync finishes before per-app locale switches.
dismiss_system_dialogs
adb shell am start -W -n "$MAIN_ACTIVITY" || true
sleep 2
adb shell am force-stop "$APP_ID" || true

run_screenshot_suite() {
  local locale="$1"
  local lang="$2"
  echo "Capturing Komz Design v2 screenshots (locale: $locale, lang: $lang)..."
  adb shell am force-stop "$APP_ID" || true
  adb shell cmd locale set-app-locales "$APP_ID" --locales "$locale"
  dismiss_system_dialogs
  local out
  out="$(adb shell am instrument -w -e komz_capture_lang "$lang" -e class com.synapsr.komz.KomzDesignV2ScreenshotTest "${TEST_APP_ID}/androidx.test.runner.AndroidJUnitRunner" 2>&1)"
  echo "$out"
  if echo "$out" | grep -q "FAILURES!!!"; then
    echo "Screenshot capture reported FAILURES for $locale!" >&2
    exit 1
  fi
}

run_screenshot_suite "fr-FR" "fr"
run_screenshot_suite "en-US" "en"

echo "Pulling captured v2 screenshots from app internal filesDir..."
adb shell "run-as ${APP_ID} sh -c 'cd files/v2_screenshots && tar -cf - .'" | tar -xf - -C "$SCREENSHOT_DIR"
ls -la "$SCREENSHOT_DIR"

echo "Installing Light model pack directly into app internal filesDir via run-as..."
adb shell am force-stop "$APP_ID" || true
adb shell cmd locale set-app-locales "$APP_ID" --locales "" || true
tar -cf - -C "$MODEL_SRC" . | adb shell "run-as ${APP_ID} sh -c 'mkdir -p files/models/fr-fastconformer-115m-int8 && tar -xf - -C files/models/fr-fastconformer-115m-int8'"

echo "Running KomzEndToEndInstrumentedTest (debug: real sherpa-onnx French WAV ASR + Copy + Feedback)..."
adb shell am force-stop "$APP_ID" || true
dismiss_system_dialogs
adb logcat -c || true
OUTPUT="$(adb shell am instrument -w -e komz_require_asr_test true -e class com.synapsr.komz.KomzEndToEndInstrumentedTest "${TEST_APP_ID}/androidx.test.runner.AndroidJUnitRunner" 2>&1)"
echo "$OUTPUT"

echo "--- KomzE2E logcat ---"
adb logcat -d -s KomzE2E || true

if echo "$OUTPUT" | grep -q "FAILURES!!!"; then
  echo "Debug instrumented tests reported FAILURES!" >&2
  exit 1
fi
if ! echo "$OUTPUT" | grep -qE "OK \([0-9]+ tests?\)"; then
  echo "Debug instrumented test runner did not report OK!" >&2
  exit 1
fi

if [[ -n "$RELEASE_APP_APK" && -n "$RELEASE_TEST_APK" ]]; then
  echo "Running KomzReleaseSmokeInstrumentedTest against R8-minified RELEASE build..."
  adb uninstall "$APP_ID" || true
  adb uninstall "$TEST_APP_ID" || true
  install_with_retry "$RELEASE_APP_APK"
  install_with_retry "$RELEASE_TEST_APK"

  # Release builds are non-debuggable (no run-as), so stage the Light pack in the app's own external files dir.
  EXT_MODEL_DIR="/sdcard/Android/data/${APP_ID}/files/models/fr-fastconformer-115m-int8"
  adb shell "mkdir -p '${EXT_MODEL_DIR}'"
  adb push "${MODEL_SRC}/." "${EXT_MODEL_DIR}/"

  adb shell am force-stop "$APP_ID" || true
  dismiss_system_dialogs
  adb logcat -c || true
  RELEASE_OUTPUT="$(adb shell am instrument -w -e komz_require_asr_test true -e komz_expect_release true -e class com.synapsr.komz.KomzReleaseSmokeInstrumentedTest "${TEST_APP_ID}/androidx.test.runner.AndroidJUnitRunner" 2>&1)"
  echo "$RELEASE_OUTPUT"

  echo "--- KomzReleaseSmoke logcat ---"
  adb logcat -d -s KomzReleaseSmoke || true

  if echo "$RELEASE_OUTPUT" | grep -q "FAILURES!!!"; then
    echo "Release smoke instrumented tests reported FAILURES!" >&2
    exit 1
  fi
  if ! echo "$RELEASE_OUTPUT" | grep -qE "OK \([0-9]+ tests?\)"; then
    echo "Release smoke instrumented test runner did not report OK!" >&2
    exit 1
  fi
elif [[ "${KOMZ_REQUIRE_RELEASE_SMOKE:-false}" == "true" ]]; then
  echo "Release smoke test was required but APKs were not found: RELEASE_APP_APK='$RELEASE_APP_APK' RELEASE_TEST_APK='$RELEASE_TEST_APK'" >&2
  exit 1
fi

echo "All Android emulator instrumented tests (debug + release smoke) and v2 screenshot captures passed!"
