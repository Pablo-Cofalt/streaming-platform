#!/usr/bin/env bash
# Start-up time and navigation smoothness of the app on a device (TV or phone).
# Usage: scripts/measure.sh <device-ip or ip:port> <label> [tv|phone]
# Needs the API running locally and the release test build installed (README, "Apps").
# Frame times come from `dumpsys gfxinfo`, like the TV spike (docs/spikes/tv-drm.md).
set -euo pipefail

IP=${1:?usage: measure.sh <device-ip> <label> [tv|phone]}
LABEL=${2:?label}
KIND=${3:-tv}
PKG=com.streaming.mira
ADB=${ADB:-$(ls /mnt/c/Users/*/AppData/Local/Android/Sdk/platform-tools/adb.exe 2>/dev/null | head -1)}
ADB=${ADB:-adb}
# TVs use adb on port 5555; phones with wireless debugging give their own ip:port.
[[ "$IP" == *:* ]] && DEV="$IP" || DEV="$IP:5555"
OUT=${OUT:-measurements}/$LABEL
mkdir -p "$OUT"

a() { "$ADB" -s "$DEV" "$@"; }
key() { a shell input keyevent "$@"; }
"$ADB" connect "$DEV" >/dev/null
a reverse tcp:3000 tcp:3000 >/dev/null
: >"$OUT/summary.txt"
say() { echo "$LABEL | $*" | tee -a "$OUT/summary.txt"; }

# Cold start: from the process starting (system log) until the first real screen is shown
# (splash gone, saved session checked). Both timestamps come from the device's log.
starts=()
for i in 1 2 3 4 5; do
  a shell am force-stop "$PKG"
  a logcat -c
  sleep 2
  a shell am start -n "$PKG/.MainActivity" >/dev/null
  line=""
  for _ in $(seq 1 100); do
    line=$(a logcat -d -v epoch | tr -d '\r' | grep -m1 "mira:ready" || true)
    [[ -n "$line" ]] && break
    sleep 0.1
  done
  t0=$(a logcat -d -v epoch | tr -d '\r' | grep -m1 "Start proc.*$PKG" | awk '{print $1}' || true)
  t1=$(awk '{print $1}' <<<"$line")
  starts+=("$(awk -v a="$t0" -v b="$t1" 'BEGIN { printf "%d", (b - a) * 1000 }')")
done
sorted=$(printf '%s\n' "${starts[@]}" | sort -n)
say "cold start to first screen (ms): $(echo $sorted) | median $(sed -n 3p <<<"$sorted")"

frames() {
  local round=$1
  a shell dumpsys gfxinfo "$PKG" | tr -d '\r' >"$OUT/$round.gfxinfo.txt"
  local f="$OUT/$round.gfxinfo.txt"
  say "$round | frames $(grep -m1 'Total frames rendered' "$f" | awk '{print $4}') | janky $(grep -m1 'Janky frames' "$f" | grep -oE '\([0-9.]+%\)' | tr -d '()') | p50 $(grep -m1 '50th percentile' "$f" | awk '{print $3}') | p90 $(grep -m1 '90th percentile' "$f" | awk '{print $3}') | p99 $(grep -m1 '99th percentile' "$f" | awk '{print $3}')"
}

open_app() {
  a shell am force-stop "$PKG"
  a shell am start -n "$PKG/.MainActivity" >/dev/null
  sleep 6
  a shell dumpsys gfxinfo "$PKG" reset >/dev/null
}

if [[ "$KIND" == tv ]]; then
  # Focus moves only, at remote-control pace.
  open_app
  for _ in 1 2 3 4 5 6; do
    for k in DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_UP DPAD_UP DPAD_UP; do key "$k"; done
  done
  sleep 2
  frames focus
  # Screen changes: open "Crear cuenta" and come back.
  open_app
  key DPAD_DOWN DPAD_DOWN DPAD_DOWN
  for _ in 1 2 3 4 5; do
    key DPAD_CENTER
    sleep 1.5
    key BACK
    sleep 1.5
  done
  frames screens
else
  # Screen changes by touch: tap "¿No tenés cuenta? Creá una", then go back.
  open_app
  a shell uiautomator dump /sdcard/mira-ui.xml >/dev/null
  center=$(a shell cat /sdcard/mira-ui.xml | tr -d '\r' | grep -m1 -oE '(text|content-desc)="¿No tenés cuenta\? Creá una"[^>]*bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' \
    | head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr '[],' '   ' | awk '{printf "%d %d", ($1+$3)/2, ($2+$4)/2}' || true)
  [[ -n "$center" ]] || { echo "sign-up link not found on screen" >&2; exit 1; }
  a shell dumpsys gfxinfo "$PKG" reset >/dev/null
  for _ in 1 2 3 4 5; do
    a shell input tap $center
    sleep 1.5
    key BACK
    sleep 1.5
  done
  sleep 1
  frames screens
fi

a shell dumpsys meminfo "$PKG" | tr -d '\r' | grep -m1 -E "TOTAL PSS|TOTAL:" | sed "s/^/$LABEL | /" | tee -a "$OUT/summary.txt"
