import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { colors, radius, spacing } from "./theme";

/** Form-level message, e.g. wrong password or no connection. Read out by screen readers. */
export function Banner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Text variant="small">{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.card,
    borderLeftWidth: 3,
    borderLeftColor: colors.destructive,
    borderRadius: radius.md,
    padding: spacing[3],
  },
});
