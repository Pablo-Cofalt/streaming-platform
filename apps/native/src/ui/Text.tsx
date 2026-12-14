import { fonts, letterSpacing, lineHeights, type TypeScale } from "@streaming/ui-tokens";
import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { colors, useTheme } from "./theme";

type Variant = keyof TypeScale;
type Tone = "default" | "muted" | "primary" | "danger";

const variantStyle: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.display.family, fontWeight: "700" },
  title: { fontFamily: fonts.display.family, fontWeight: "600" },
  body: { fontFamily: fonts.body.family, fontWeight: "400" },
  small: { fontFamily: fonts.body.family, fontWeight: "500" },
  caption: { fontFamily: fonts.body.family, fontWeight: "700", textTransform: "uppercase" },
};

const toneColor: Record<Tone, string> = {
  default: colors.foreground,
  muted: colors.mutedForeground,
  primary: colors.primary,
  danger: colors.destructive,
};

export function Text({
  variant = "body",
  tone = "default",
  style,
  ...props
}: TextProps & { variant?: Variant; tone?: Tone }) {
  const { type } = useTheme();
  const size = type[variant];
  const lineHeight =
    variant === "hero"
      ? lineHeights.hero
      : variant === "title"
        ? lineHeights.tight
        : lineHeights.normal;
  return (
    <RNText
      {...props}
      style={[
        variantStyle[variant],
        {
          fontSize: size,
          lineHeight: Math.round(size * lineHeight),
          color: toneColor[tone],
          letterSpacing: variant === "caption" ? size * letterSpacing.label : undefined,
        },
        style,
      ]}
    />
  );
}
