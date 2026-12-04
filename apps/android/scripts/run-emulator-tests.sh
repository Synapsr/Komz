#!/usr/bin/env bash
set -euo pipefail

APP_ID="io.synapsr.komz"
TEST_APP_ID="${APP_ID}.test"
MAIN_ACTIVITY="${APP_ID}/com.synapsr.komz.MainActivity"
LIGHT_PACK_ID="komz-mini-v3"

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

dump_failure_logcat() {
  local label="$1"
  echo "=== Filtered logcat after ${label} failure ===" >&2
  adb logcat -d AndroidRuntime:E TestRunner:V KomzE2E:V KomzReleaseSmoke:V ActivityManager:W System.err:W '*:S' 2>&1 | tail -n 200 >&2 || true
  echo "=== Recent full logcat tail (last 80 lines) ===" >&2
  adb logcat -d -t 80 >&2 || true
}

run_instrument_with_timeout() {
  local label="$1"
  local timeout_secs="$2"
  shift 2
  local log_file
  log_file="$(mktemp)"
  local rc=0
  local logcat_pid=""
  adb logcat -v threadtime AndroidRuntime:E TestRunner:V KomzE2E:V KomzReleaseSmoke:V System.err:W '*:S' &
  logcat_pid=$!
  set +e
  timeout --kill-after=30 "$timeout_secs" adb shell am instrument -r -w "$@" 2>&1 | tee "$log_file"
  rc="${PIPESTATUS[0]}"
  set -e
  if [[ -n "$logcat_pid" ]]; then
    kill "$logcat_pid" 2>/dev/null || true
    wait "$logcat_pid" 2>/dev/null || true
  fi
  if [[ "$rc" -eq 124 || "$rc" -eq 137 ]]; then
    echo "${label} TIMED OUT after ${timeout_secs}s!" >&2
    dump_failure_logcat "$label"
    rm -f "$log_file"
    exit 1
  fi
  if [[ "$rc" -ne 0 ]]; then
    echo "${label} exited with code ${rc}!" >&2
    dump_failure_logcat "$label"
    rm -f "$log_file"
    exit 1
  fi
  if grep -q "FAILURES!!!" "$log_file" \
    || grep -q "INSTRUMENTATION_STATUS_CODE: -2" "$log_file" \
    || grep -q "INSTRUMENTATION_FAILED" "$log_file" \
    || grep -q "Process crashed" "$log_file"; then
    echo "${label} reported FAILURES!" >&2
    dump_failure_logcat "$label"
    rm -f "$log_file"
    exit 1
  fi
  if ! grep -qE "OK \([0-9]+ tests?\)" "$log_file"; then
    echo "${label} did not report OK!" >&2
    dump_failure_logcat "$label"
    rm -f "$log_file"
    exit 1
  fi
  rm -f "$log_file"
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
  adb logcat -c || true
  run_instrument_with_timeout "KomzDesignV2ScreenshotTest ($locale)" 300 \
    -e komz_capture_lang "$lang" \
    -e class com.synapsr.komz.KomzDesignV2ScreenshotTest \
    "${TEST_APP_ID}/androidx.test.runner.AndroidJUnitRunner"
}

run_screenshot_suite "fr-FR" "fr"
run_screenshot_suite "en-US" "en"

echo "Pulling captured v2 screenshots from app internal filesDir..."
adb shell "run-as ${APP_ID} sh -c 'cd files/v2_screenshots && tar -cf - .'" | tar -xf - -C "$SCREENSHOT_DIR"
ls -la "$SCREENSHOT_DIR"

echo "Installing Komz Mini v3 model pack (${LIGHT_PACK_ID}) directly into app internal filesDir via run-as..."
adb shell am force-stop "$APP_ID" || true
adb shell cmd locale set-app-locales "$APP_ID" --locales "" || true
tar -cf - -C "$MODEL_SRC" . | adb shell "run-as ${APP_ID} sh -c 'mkdir -p files/models/${LIGHT_PACK_ID} && tar -xf - -C files/models/${LIGHT_PACK_ID}'"

echo "Running KomzEndToEndInstrumentedTest (debug: real sherpa-onnx Komz Mini v3 ASR + Copy + Feedback)..."
adb shell am force-stop "$APP_ID" || true
dismiss_system_dialogs
adb logcat -c || true
run_instrument_with_timeout "KomzEndToEndInstrumentedTest (debug)" 600 \
  -e komz_require_asr_test true \
  -e class com.synapsr.komz.KomzEndToEndInstrumentedTest \
  "${TEST_APP_ID}/androidx.test.runner.AndroidJUnitRunner"

echo "--- KomzE2E logcat ---"
adb logcat -d -s KomzE2E || true

if [[ -n "$RELEASE_APP_APK" && -n "$RELEASE_TEST_APK" ]]; then
  echo "Running KomzReleaseSmokeInstrumentedTest against R8-minified RELEASE build..."
  adb uninstall "$APP_ID" || true
  adb uninstall "$TEST_APP_ID" || true
  install_with_retry "$RELEASE_APP_APK"
  install_with_retry "$RELEASE_TEST_APK"

  # 1. Verify the R8-minified release MainActivity launches and stays alive with zero fatal crashes.
  echo "Launching R8-minified release MainActivity smoke check..."
  adb shell am force-stop "$APP_ID" || true
  dismiss_system_dialogs
  adb logcat -c || true
  timeout --kill-after=10 30 adb shell am start -W -n "$MAIN_ACTIVITY"
  sleep 3
  RELEASE_PID="$(adb shell pidof "$APP_ID" 2>/dev/null | tr -d '\r' || true)"
  if [[ -z "$RELEASE_PID" ]]; then
    echo "Release MainActivity process (${APP_ID}) is not running after launch!" >&2
    dump_failure_logcat "Release MainActivity launch"
    exit 1
  fi
  if adb logcat -d AndroidRuntime:E '*:S' | grep -q "FATAL EXCEPTION"; then
    echo "Release MainActivity logged a FATAL EXCEPTION during launch!" >&2
    dump_failure_logcat "Release MainActivity launch"
    exit 1
  fi
  echo "Release MainActivity launched cleanly (pid=${RELEASE_PID})."

  # 2. Stage the Light model pack so the non-debuggable release APK can read it reliably.
  # Push each file explicitly into the app's external files dir AND, on rootable google_apis
  # emulators, also into internal filesDir with matching app ownership.
  EXT_MODEL_DIR="/sdcard/Android/data/${APP_ID}/files/models/${LIGHT_PACK_ID}"
  adb shell "mkdir -p '${EXT_MODEL_DIR}'"
  for model_file in "${MODEL_SRC}"/*; do
    if [[ -f "$model_file" ]]; then
      adb push "$model_file" "${EXT_MODEL_DIR}/$(basename "$model_file")"
    fi
  done
  echo "Staged release model files in ${EXT_MODEL_DIR}:"
  adb shell "ls -la '${EXT_MODEL_DIR}'" || true

  if adb root 2>/dev/null; then
    adb wait-for-device
    INT_MODEL_DIR="/data/user/0/${APP_ID}/files/models/${LIGHT_PACK_ID}"
    APP_OWNER="$(adb shell "stat -c '%u:%g' '/data/user/0/${APP_ID}'" 2>/dev/null | tr -d '\r' || true)"
    adb shell "mkdir -p '${INT_MODEL_DIR}' && cp '${EXT_MODEL_DIR}/'* '${INT_MODEL_DIR}/'" || true
    if [[ -n "$APP_OWNER" ]]; then
      adb shell "chown -R '${APP_OWNER}' '/data/user/0/${APP_ID}/files/models'" || true
    fi
    adb shell "ls -la '${INT_MODEL_DIR}'" || true
    adb unroot || true
    adb wait-for-device
  fi

  # 3. Run real sherpa-onnx + Silero VAD transcription smoke test inside the R8-minified release APK.
  adb shell am force-stop "$APP_ID" || true
  dismiss_system_dialogs
  adb logcat -c || true
  run_instrument_with_timeout "KomzReleaseSmokeRunner (release R8)" 300 \
    -e komz_require_asr_test true \
    -e komz_expect_release true \
    "${TEST_APP_ID}/com.synapsr.komz.KomzReleaseSmokeRunner"

  echo "--- KomzReleaseSmoke logcat ---"
  adb logcat -d -s KomzReleaseSmoke || true
elif [[ "${KOMZ_REQUIRE_RELEASE_SMOKE:-false}" == "true" ]]; then
  echo "Release smoke test was required but APKs were not found: RELEASE_APP_APK='$RELEASE_APP_APK' RELEASE_TEST_APK='$RELEASE_TEST_APK'" >&2
  exit 1
fi

echo "All Android emulator instrumented tests (debug + release smoke) and v2 screenshot captures passed!"
