/**
 * Noir Cinema palette. Values come from the Lovable design (OKLCH) converted
 * to sRGB hex, so they work the same in CSS and React Native.
 */
export const colors = {
  background: "#0F0D0C",
  foreground: "#F2EEE7",
  card: "#1A1816",
  cardForeground: "#F2EEE7",
  surface2: "#272320",
  primary: "#DA9E3F",
  primaryForeground: "#0F0D0C",
  secondary: "#272320",
  secondaryForeground: "#F2EEE7",
  muted: "#211F1C",
  mutedForeground: "#9E978E",
  accent: "#751E2D",
  accentForeground: "#F2EEE7",
  destructive: "#FF6467",
  destructiveForeground: "#0F0D0C",
  border: "#36322D",
  input: "#36322D",
  ring: "#DA9E3F",
  /** Primary at 35% alpha, used for the TV focus glow. */
  glow: "#DA9E3F59",
  /** Dark overlay at the bottom of posters so titles stay readable. */
  posterShade: "#070505E6",
} as const;

export type ColorToken = keyof typeof colors;

/** Text/background pairs that must stay readable (WCAG AA). */
export const textPairs: ReadonlyArray<readonly [text: ColorToken, background: ColorToken]> = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["foreground", "surface2"],
  ["mutedForeground", "background"],
  ["mutedForeground", "card"],
  ["primaryForeground", "primary"],
  ["accentForeground", "accent"],
  ["primary", "background"],
  ["primary", "card"],
  ["destructiveForeground", "destructive"],
];

/**
 * Two-stop gradients used as artwork placeholders while images load,
 * so empty rows never flash plain black.
 */
export const placeholderGradients = [
  ["#004A69", "#000C38"],
  ["#692F1A", "#2E0005"],
  ["#154F27", "#001C1A"],
  ["#692B37", "#220019"],
  ["#573160", "#140435"],
  ["#172A3E", "#00010A"],
  ["#005055", "#001C03"],
  ["#583D00", "#2C0000"],
] as const;
