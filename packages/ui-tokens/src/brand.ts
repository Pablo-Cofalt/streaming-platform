import { colors } from "./colors.js";
import { fontWeights, letterSpacing } from "./typography.js";

/** Provisional name and wordmark. The brand may change; tokens do not depend on it. */
export const brand = {
  name: "Mirá",
  wordmark: {
    text: "MIRÁ",
    /** Gold dot after the wordmark: "MIRÁ." */
    suffix: ".",
    suffixColor: colors.primary,
    font: "display",
    weight: fontWeights.semibold,
    letterSpacingEm: letterSpacing.logo,
  },
  /** Single-letter mark for tight spaces (tablet rail, app icon draft). */
  mark: "M",
} as const;
