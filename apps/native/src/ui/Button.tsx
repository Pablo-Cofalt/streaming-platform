import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Focusable } from "./Focusable";
import { Text } from "./Text";
import { colors, radius, spacing, useTheme } from "./theme";

type Variant = "primary" | "secondary" | "ghost";

const backgrounds: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.secondary,
  ghost: "transparent",
};
const foregrounds: Record<Variant, string> = {
  primary: colors.primaryForeground,
  secondary: colors.secondaryForeground,
  ghost: colors.foreground,
};

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  preferredFocus,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  /** Shows a spinner and blocks presses, so a slow request can't be sent twice. */
  loading?: boolean;
  disabled?: boolean;
  preferredFocus?: boolean;
  testID?: string;
}) {
  const { controlHeight } = useTheme();
  return (
    <Focusable
      onPress={onPress}
      disabled={disabled || loading}
      preferredFocus={preferredFocus}
      accessibilityLabel={label}
      testID={testID}
    >
      <View
        style={[styles.button, { height: controlHeight, backgroundColor: backgrounds[variant] }]}
      >
        {loading ? (
          <ActivityIndicator color={foregrounds[variant]} />
        ) : (
          <Text style={{ color: foregrounds[variant], fontWeight: "700" }}>{label}</Text>
        )}
      </View>
    </Focusable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    paddingHorizontal: spacing[6],
    alignItems: "center",
    justifyContent: "center",
  },
});
