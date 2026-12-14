# Spike: DRM and performance on a real Android TV (#8)

**Decision (2026-12-12): React Native for every app, TV included.** Compose for TV is somewhat smoother, but the gap is small on the cheapest hardware we target, and one codebase for phone, tablet, Android TV and Apple TV matters more for a one-person team. The measurement script stays in the repo as a performance budget for the TV app (#28, #32).

## Test device

RCA-branded TCL "UnionTV", Android TV 9 (API 28), Realtek RTD284x, 32-bit only (`armeabi-v7a`), 1.4 GB RAM, 1280×720 UI. A typical cheap TV: the worst case we design for.

## DRM and playback

React Native 0.88 (react-native-tvos) + Expo 58, `expo-video` (Media3), Google's public Widevine test streams, release build.

|                            | Result                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------- |
| Widevine                   | **L1** (hardware secure decoder), version 14.0.0. No PlayReady (not needed on Android). |
| HDCP                       | "Disconnected": built-in panel, no HDMI link.                                           |
| Hardware decode            | H.264, HEVC, VP9 up to **1080p**. No 4K.                                                |
| Cold start                 | 1.3 s to first screen                                                                   |
| First frame, clear DASH    | 2.1 s (1920×856)                                                                        |
| First frame, Widevine DASH | 4.9 s (started at 1280×570)                                                             |

The extra ~2.8 s with DRM is mostly the license round trip to Google's test proxy in the US. To fix in #24/#25: a license server close to users, request the license before the user presses play, and start at a low bitrate.

## Navigation smoothness

Same poster grid in both stacks: 8 rows × 24 posters (176×264 dp, same images), gold focus ring and 1.04 scale. Frame times from `dumpsys gfxinfo`, apps precompiled like a Play Store install (`speed-profile`). Lower is better; 16 ms is one frame at 60 Hz.

| Round                    | React Native (optimized) | Compose for TV | TV launcher (native) |
| ------------------------ | ------------------------ | -------------- | -------------------- |
| Human pace, p50 / p90    | **14 / 23 ms**           | **12 / 18 ms** | —                    |
| Human pace, janky frames | 27 %                     | 14 %           | —                    |
| Key bursts, p50 / p90    | 15 / 30 ms               | 13 / 65 ms     | 10 / 25 ms           |
| Key bursts, janky frames | 41 %                     | 35 %           | 27 %                 |
| Memory (PSS)             | ~95 MB                   | ~49 MB         | —                    |
| APK size                 | 18 MB                    | 1.3 MB         | —                    |

The first, unoptimized React Native grid had p50 40 ms. What brought it to 14–15 ms, and what the TV app must keep doing:

- **Focus feedback on the native driver** (`Animated`, `useNativeDriver: true`): focusing a poster never re-renders React.
- **`expo-image`** with memory/disk cache, images requested at display size, first rows prefetched.
- **`FlashList`** for rows and the vertical list.

Pablo also tried the grid with the remote and found it smooth.

## Why React Native

- One app for phone, tablet, Android TV and Apple TV, sharing types and the API client with the backend. Compose would mean a second TV app to build and maintain: screens, player, focus handling, tests.
- Compose is ahead by ~2 ms per frame and half the jank at human pace, on the weakest device we target. On better TVs the gap shrinks.
- 95 MB fits comfortably in 1.4 GB.

Revisit if the real TV home (#28) misses the budget below after optimization. Only the TV UI would move to Compose; the API and API client stay shared.

**TV performance budget** (this device, human pace, Play-style compile): p50 ≤ 16 ms, p90 ≤ 33 ms, cold start ≤ 3 s to the first usable screen.

> Revised in #15. The 1.3 s cold start above is `am start -W` TotalTime, the first Android frame, before any JavaScript runs. Measured from process start to the first usable screen (`apps/native/scripts/measure.sh`), an empty Expo + React Native TV app takes 2.1 s on this TV, so the start-up budget is 3 s.

## Toolchain notes

- `react-native-tvos` versions are `0.88.1-0`; npm nests a second stock `react-native` to satisfy peers asking for `0.88.1`, and the app crashes with `"main" has not been registered`. Fix: `legacy-peer-deps=true` in `.npmrc`.
- Building Android in WSL needs JDK 17 and the Android SDK inside WSL. Install over adb with Android Studio's Windows `adb.exe`.

## Reproduce

Code in [`spikes/`](../../spikes): `tv-drm` (React Native: playback, Widevine level, grid) and `tv-native` (Compose grid).

```bash
cd spikes/tv-drm && npm install && npx expo prebuild --platform android && (cd android && ./gradlew assembleRelease)
./measure.sh <tv-ip>                       # playback, Widevine level, cold start
cd .. && ./measure-grid.sh <tv-ip> tv-drm/android/app/build/outputs/apk/release/app-release.apk \
  com.streaming.tvspike react-native "DPAD_RIGHT DPAD_RIGHT DPAD_CENTER"
```

Set `PLAY_COMPILE=1` to precompile like a Play Store install.
