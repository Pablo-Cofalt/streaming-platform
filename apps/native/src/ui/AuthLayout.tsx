import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "./Screen";
import { Text } from "./Text";
import { spacing, useTheme } from "./theme";
import { Wordmark } from "./Wordmark";

/** Sign-in and sign-up frame. TV: brand left, form right, no scrolling. Phone: one column. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { tv, formFactor } = useTheme();
  const brand = (
    <View style={styles.brand}>
      <Wordmark />
      <Text tone="muted">Películas, series y TV en vivo.</Text>
    </View>
  );
  const form = (
    <View style={[styles.form, formFactor !== "mobile" && styles.formWide]}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );

  if (tv) {
    return (
      <Screen>
        <View style={styles.tvRow}>
          {brand}
          {form}
        </View>
      </Screen>
    );
  }
  return (
    <Screen scroll center>
      <View style={styles.column}>
        {brand}
        {form}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { gap: spacing[2] },
  form: { gap: spacing[5], width: "100%" },
  formWide: { maxWidth: 440, alignSelf: "center" },
  column: { gap: spacing[10] },
  tvRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[16],
  },
});
