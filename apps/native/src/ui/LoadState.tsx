import { ApiError } from "@streaming/api-client";
import { errorMessage } from "@streaming/domain";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Text } from "./Text";
import { colors, spacing } from "./theme";

/** Spinner while loading; the reason and "Reintentar" when it failed. */
export function LoadState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (!error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  const code = error instanceof ApiError ? error.code : "NETWORK";
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Text tone="muted" style={styles.text}>
        {errorMessage(code)}
      </Text>
      <Button label="Reintentar" onPress={onRetry} preferredFocus />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing[4] },
  text: { textAlign: "center" },
});
