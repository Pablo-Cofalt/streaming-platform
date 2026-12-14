import { placeholderGradients } from "@streaming/ui-tokens";
import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { colors, radius } from "./theme";

/** Same colour for a profile on every device: derived from its id. */
function colorFor(id: string): string {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return placeholderGradients[Math.abs(hash) % placeholderGradients.length]![0];
}

/** Profile tile: initial on a colour until avatar images exist. */
export function Avatar({ id, name, size }: { id: string; name: string; size: number }) {
  return (
    <View
      style={[styles.tile, { width: size, height: size, backgroundColor: colorFor(id) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text variant="hero" style={{ fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {name.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
});
