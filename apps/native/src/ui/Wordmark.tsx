import { brand, fonts } from "@streaming/ui-tokens";
import { Text } from "react-native";
import { colors, useTheme } from "./theme";

/** "MIRÁ." with the gold dot. */
export function Wordmark({ size }: { size?: number }) {
  const { type } = useTheme();
  const fontSize = size ?? type.title * 1.4;
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={brand.name}
      style={{
        fontFamily: fonts.display.family,
        fontWeight: String(brand.wordmark.weight) as "600",
        fontSize,
        letterSpacing: fontSize * brand.wordmark.letterSpacingEm,
        color: colors.foreground,
      }}
    >
      {brand.wordmark.text}
      <Text style={{ color: brand.wordmark.suffixColor }}>{brand.wordmark.suffix}</Text>
    </Text>
  );
}
