import { colors } from "./colors.js";

/**
 * TV (10-foot) specifics. On TV there is no pointer: the focused element must
 * be obvious from across the room.
 */
export const tvFocus = {
  ringWidth: 3,
  ringColor: colors.ring,
  glowColor: colors.glow,
  glowBlur: 32,
  glowSpread: 4,
  /** Focused posters grow slightly. */
  scale: 1.04,
  durationMs: 150,
} as const;

/**
 * Overscan-safe margins in dp, on Android TV's 960x540 dp canvas (5% per side
 * vertically, 48 dp horizontally). Keep text and focusable items inside.
 */
export const tvSafeArea = {
  horizontal: 48,
  vertical: 27,
} as const;

/** Minimum focusable target on TV, in dp. */
export const tvMinFocusTarget = 48;

export const motion = {
  fastMs: 150,
  baseMs: 200,
  slowMs: 300,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
} as const;
