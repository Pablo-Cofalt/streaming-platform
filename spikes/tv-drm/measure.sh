#!/usr/bin/env bash
# Installs the spike on the TV and measures it with simulated remote presses.
# Usage: ./measure.sh <tv-ip> [apk]
# Needs adb; from WSL it uses the Windows adb.exe from Android Studio (ADB env var overrides).
set -euo pipefail

IP=${1:?usage: measure.sh <tv-ip> [apk]}
APK=${2:-android/app/build/outputs/apk/release/app-release.apk}
PKG=com.streaming.tvspike
ADB=${ADB:-$(ls /mnt/c/Users/*/AppData/Local/Android/Sdk/platform-tools/adb.exe 2>/dev/null | head -1)}
ADB=${ADB:-adb}
DEV="$IP:5555"
OUT=${OUT:-results}

a() { "$ADB" -s "$DEV" "$@"; }
key() { a shell input keyevent "$@"; }
mkdir -p "$OUT"

"$ADB" connect "$DEV" >/dev/null

# Windows adb.exe cannot read WSL paths: copy the APK to a Windows temp folder first.
if [[ "$ADB" == *.exe ]]; then
  WIN_TMP=$(wslpath "$(cmd.exe /c 'echo %TEMP%' 2>/dev/null | tr -d '\r')")
  cp "$APK" "$WIN_TMP/tv-spike.apk"
  a install -r "$(wslpath -w "$WIN_TMP/tv-spike.apk")" >/dev/null
else
  a install -r "$APK" >/dev/null
fi
echo "Installed $(du -h "$APK" | cut -f1) APK"

a logcat -c
a shell am force-stop "$PKG"
a shell sync
echo "== Cold start" | tee "$OUT/startup.txt"
a shell am start -W -n "$PKG/.MainActivity" | tr -d '\r' | grep -E "TotalTime|WaitTime" | tee -a "$OUT/startup.txt"
sleep 4

echo "== Widevine playback (15 s)"
key DPAD_CENTER
sleep 15
key BACK
sleep 2

echo "== Clear playback (15 s)"
key DPAD_RIGHT DPAD_CENTER
sleep 15
key BACK
sleep 2

echo "== Poster grid navigation"
a shell dumpsys gfxinfo "$PKG" reset >/dev/null
key DPAD_RIGHT DPAD_RIGHT DPAD_CENTER
sleep 3
for _ in 1 2 3; do
  key DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT
  key DPAD_DOWN DPAD_DOWN
  key DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_LEFT
done
key DPAD_DOWN DPAD_DOWN DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP
sleep 2
a shell dumpsys gfxinfo "$PKG" | tr -d '\r' >"$OUT/gfxinfo.txt"
key BACK
sleep 2

a shell dumpsys meminfo "$PKG" | tr -d '\r' >"$OUT/meminfo.txt"
a logcat -d -s ReactNativeJS:I | tr -d '\r' | grep -o 'SPIKE .*' >"$OUT/metrics.log" || true

echo "== Results"
cat "$OUT/metrics.log"
grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile" "$OUT/gfxinfo.txt" | head -6
grep -E "TOTAL PSS|TOTAL:" "$OUT/meminfo.txt" | head -1
