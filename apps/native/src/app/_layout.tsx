import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { isTV } from "@/device/device";
import { SessionProvider, useSession } from "@/session/session";
import { colors, ThemeProvider } from "@/ui/theme";

// Keep the splash until the saved session is checked: no sign-in screen flashes by.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SessionProvider>
          <StatusBar style="light" />
          <Navigator />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const session = useSession();

  useEffect(() => {
    if (session.status === "loading") return;
    void SplashScreen.hideAsync();
    // Start-up measurement mark (scripts/measure.sh); local test builds only.
    if (process.env.EXPO_PUBLIC_LOCAL_HTTP === "1") console.log(`mira:ready ${session.status}`);
  }, [session.status]);

  if (session.status === "loading") return null;
  const signedIn = session.status === "signed-in";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // TV: instant cut, as most TV apps do. Animating while a low-end TV builds the
        // next screen drops most frames (measured: p90 89 ms with a fade).
        animation: isTV ? "none" : "default",
      }}
    >
      <Stack.Protected guard={signedIn && !!session.profile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="title/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !session.profile}>
        <Stack.Screen name="profiles" />
      </Stack.Protected>
      <Stack.Protected guard={session.status === "signed-out"}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
      <Stack.Protected guard={session.status === "offline"}>
        <Stack.Screen name="offline" />
      </Stack.Protected>
    </Stack>
  );
}
