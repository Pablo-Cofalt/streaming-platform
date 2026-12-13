import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, useTheme } from "./theme";

/**
 * Screen container: background, safe areas (notches on phones, overscan on TVs) and,
 * for forms, scrolling that keeps the focused field above the keyboard.
 */
export function Screen({
  children,
  scroll = false,
  center = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  center?: boolean;
}) {
  const { screenPadding, tv } = useTheme();
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: Math.max(insets.top, screenPadding.y),
    paddingBottom: Math.max(insets.bottom, screenPadding.y),
    paddingLeft: Math.max(insets.left, screenPadding.x),
    paddingRight: Math.max(insets.right, screenPadding.x),
  };
  const content = [padding, center && styles.center];

  if (!scroll || tv) {
    return <View style={[styles.root, content]}>{children}</View>;
  }
  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.grow, content]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  grow: { flexGrow: 1 },
  center: { justifyContent: "center" },
});
