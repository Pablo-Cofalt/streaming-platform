#!/usr/bin/env bash
# Measures poster-grid navigation of one app on a TV, the same way for every app.
# Usage: ./measure-grid.sh <tv-ip> <apk> <package> <label> [keys to open the grid]
# Three rounds: burst with empty image cache, burst with warm cache, human pace.
# Frame times come from `dumpsys gfxinfo` (UI/render thread), comparable across
# React Native and Compose.
set -euo pipefail

IP=${1:?usage: measure-grid.sh <tv-ip> <apk> <package> <label> [open-keys]}
APK=$2
PKG=$3
LABEL=$4
OPEN_KEYS=${5:-}
ADB=${ADB:-$(ls /mnt/c/Users/*/AppData/Local/Android/Sdk/platform-tools/adb.exe 2>/dev/null | head -1)}
ADB=${ADB:-adb}
DEV="$IP:5555"
OUT=${OUT:-results}/$LABEL

a() { "$ADB" -s "$DEV" "$@"; }
key() { a shell input keyevent "$@"; }
mkdir -p "$OUT"
"$ADB" connect "$DEV" >/dev/null

if [[ -n "${SKIP_INSTALL:-}" ]]; then
  :
elif [[ "$ADB" == *.exe ]]; then
  WIN_TMP=$(wslpath "$(cmd.exe /c 'echo %TEMP%' 2>/dev/null | tr -d '\r')")
  cp "$APK" "$WIN_TMP/$PKG.apk"
  a install -r "$(wslpath -w "$WIN_TMP/$PKG.apk")" >/dev/null
else
  a install -r "$APK" >/dev/null
fi

# Optional: compile like a Play Store install (cloud/baseline profiles) before measuring.
if [[ -n "${PLAY_COMPILE:-}" ]]; then
  a shell cmd package compile -m speed-profile -f "$PKG" >/dev/null
fi

open_grid() {
  a shell am force-stop "$PKG"
  a shell monkey -p "$PKG" -c android.intent.category.LEANBACK_LAUNCHER 1 >/dev/null 2>&1
  sleep 5
  [[ -n "$OPEN_KEYS" ]] && key $OPEN_KEYS
  sleep 3
  a shell dumpsys gfxinfo "$PKG" reset >/dev/null
}

burst() {
  for _ in 1 2 3; do
    key DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT
    key DPAD_DOWN DPAD_DOWN
    key DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_LEFT DPAD_LEFT
  done
  key DPAD_DOWN DPAD_DOWN DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP
}

paced() {
  # One adb call per key: about 3-4 presses per second, like holding a key on a remote.
  for k in $(printf 'DPAD_RIGHT %.0s' {1..12}) DPAD_DOWN DPAD_DOWN $(printf 'DPAD_LEFT %.0s' {1..6}) DPAD_DOWN \
    $(printf 'DPAD_RIGHT %.0s' {1..8}) DPAD_UP DPAD_UP DPAD_UP; do
    key "$k"
  done
}

summary() {
  local round=$1
  a shell dumpsys gfxinfo "$PKG" | tr -d '\r' >"$OUT/$round.gfxinfo.txt"
  local frames janky p50 p90 p99
  frames=$(grep -m1 "Total frames rendered" "$OUT/$round.gfxinfo.txt" | awk '{print $4}')
  janky=$(grep -m1 "Janky frames" "$OUT/$round.gfxinfo.txt" | grep -oE '\([0-9.]+%\)' | tr -d '()')
  p50=$(grep -m1 "50th percentile" "$OUT/$round.gfxinfo.txt" | awk '{print $3}')
  p90=$(grep -m1 "90th percentile" "$OUT/$round.gfxinfo.txt" | awk '{print $3}')
  p99=$(grep -m1 "99th percentile" "$OUT/$round.gfxinfo.txt" | awk '{print $3}')
  echo "$LABEL | $round | frames $frames | janky $janky | p50 $p50 | p90 $p90 | p99 $p99" | tee -a "$OUT/summary.txt"
}

: >"$OUT/summary.txt"

[[ -z "${KEEP_CACHE:-}" ]] && a shell pm clear "$PKG" >/dev/null
open_grid
burst
sleep 2
summary burst-cold

open_grid
burst
sleep 2
summary burst-warm

open_grid
paced
sleep 2
summary paced

a shell dumpsys meminfo "$PKG" | tr -d '\r' | grep -m1 -E "TOTAL PSS|TOTAL:" | tee -a "$OUT/summary.txt"
a shell am force-stop "$PKG"
