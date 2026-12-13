import { createRequire } from "node:module";
import type { ConfigContext, ExpoConfig } from "expo/config";
import { colors, fonts } from "@streaming/ui-tokens";

/**
 * One app, two builds: phone/tablet by default, TV with EXPO_TV=1 (Android TV now,
 * Apple TV in #34). Screens adapt at runtime; the build only changes the manifest
 * (leanback launcher, no touchscreen required) and the orientation.
 */
const isTV = process.env.EXPO_TV === "1";
/**
 * Local device testing only: lets a release build reach the API on this computer over
 * plain HTTP (through `adb reverse`). Store builds never set it.
 */
const localHttp = process.env.EXPO_PUBLIC_LOCAL_HTTP === "1";
const require = createRequire(import.meta.url);

const weightNames: Record<number, string> = {
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
};

/** Fonts are embedded in the build instead of loaded at launch: nothing to wait for on start. */
function fontFamily(family: string, weights: readonly number[]) {
  const pkg = `@expo-google-fonts/${family.toLowerCase()}`;
  return {
    fontFamily: family,
    fontDefinitions: weights.map((weight) => {
      const file = `${weight}${weightNames[weight]}/${family}_${weight}${weightNames[weight]}.ttf`;
      return { path: require.resolve(`${pkg}/${file}`), weight };
    }),
  };
}

const fontFamilies = [
  fontFamily(fonts.display.family, fonts.display.weights),
  fontFamily(fonts.body.family, fonts.body.weights),
];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Mirá",
  slug: "mira",
  scheme: "mira",
  version: "0.1.0",
  // Phones follow the device; TVs are always landscape.
  orientation: isTV ? "landscape" : "default",
  userInterfaceStyle: "dark",
  backgroundColor: colors.background,
  experiments: { typedRoutes: true },
  ios: {
    // Provisional id; settle it before publishing (#33).
    bundleIdentifier: "com.streaming.mira",
    supportsTablet: true,
  },
  android: {
    package: "com.streaming.mira",
    // Nothing to back up: tokens live in the Keystore and are bound to this device.
    allowBackup: false,
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-font",
      {
        android: { fonts: fontFamilies },
        ios: { fonts: fontFamilies.flatMap((f) => f.fontDefinitions.map((d) => d.path)) },
      },
    ],
    // Plain background until the first screen draws; the wordmark is drawn by the app.
    ["expo-splash-screen", { backgroundColor: colors.background }],
    ["@react-native-tvos/config-tv", { isTV }],
    [
      "expo-build-properties",
      {
        android: {
          minSdkVersion: 24,
          // Low-end TVs like the test one run 32-bit Android; most phones are 64-bit.
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          usesCleartextTraffic: localHttp,
        },
      },
    ],
  ],
  extra: { isTV },
});
