import type { Device } from "./devices.js";

export const fonts = {
  display: { family: "Sora", weights: [400, 600, 700] },
  body: { family: "Manrope", weights: [400, 500, 700] },
} as const;

export const fontWeights = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

export interface TypeScale {
  /** Hero titles (home, series detail). Display font, bold. */
  hero: number;
  /** Row and section titles. Display font, semibold. */
  title: number;
  /** Synopsis, episode titles, form fields. */
  body: number;
  /** Metadata, chips, secondary labels. */
  small: number;
  /** Badges such as "EN VIVO". */
  caption: number;
}

/** Font sizes in px (dp on native). TV is read from about 3 m away. */
export const typeScale: Record<Device, TypeScale> = {
  tv: { hero: 60, title: 24, body: 18, small: 16, caption: 14 },
  pc: { hero: 48, title: 20, body: 16, small: 14, caption: 12 },
  tablet: { hero: 36, title: 18, body: 14, small: 12, caption: 11 },
  mobile: { hero: 30, title: 16, body: 14, small: 12, caption: 10 },
};

export const lineHeights = {
  hero: 1.02,
  tight: 1.25,
  normal: 1.5,
} as const;

/** Letter spacing in em. */
export const letterSpacing = {
  logo: 0.35,
  eyebrow: 0.3,
  label: 0.25,
  code: 0.15,
} as const;
