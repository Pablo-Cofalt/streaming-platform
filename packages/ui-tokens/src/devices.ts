export const devices = ["tv", "pc", "tablet", "mobile"] as const;
export type Device = (typeof devices)[number];

/** Spacing scale in px (dp on native), 4 px base. */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/** Corner radius. Noir is almost square: 4 px for most surfaces. */
export const radius = {
  none: 0,
  sm: 2,
  md: 4,
  lg: 8,
  full: 9999,
} as const;

export interface DeviceLayout {
  screenPadding: { x: number; y: number };
  /** Gap between cards in a row and between grid items. */
  gap: number;
  /** Width of a portrait poster (2:3). */
  posterWidth: number;
  /** Width of a landscape card (16:9): continue watching, live channels. */
  landscapeWidth: number;
  /** Hero height; on mobile the hero uses heroAspect instead. */
  heroHeight: number | null;
  /** Columns in the browse grid. */
  gridColumns: number;
  navigation: "sidebar" | "topbar" | "rail" | "tabbar";
}

export const layout: Record<Device, DeviceLayout> = {
  tv: {
    screenPadding: { x: 48, y: 40 },
    gap: 20,
    posterWidth: 176,
    landscapeWidth: 288,
    heroHeight: 440,
    gridColumns: 6,
    navigation: "sidebar",
  },
  pc: {
    screenPadding: { x: 40, y: 32 },
    gap: 16,
    posterWidth: 144,
    landscapeWidth: 256,
    heroHeight: 360,
    gridColumns: 6,
    navigation: "topbar",
  },
  tablet: {
    screenPadding: { x: 28, y: 24 },
    gap: 12,
    posterWidth: 128,
    landscapeWidth: 224,
    heroHeight: 360,
    gridColumns: 4,
    navigation: "rail",
  },
  mobile: {
    screenPadding: { x: 16, y: 16 },
    gap: 12,
    posterWidth: 112,
    landscapeWidth: 208,
    heroHeight: null,
    gridColumns: 3,
    navigation: "tabbar",
  },
};

export const aspectRatios = {
  poster: 2 / 3,
  landscape: 16 / 9,
  mobileHero: 4 / 5,
} as const;

/** Navigation widths in px. */
export const navigation = {
  tvSidebarWidth: 240,
  tabletRailWidth: 80,
} as const;

/** Web breakpoints (min width in px). TV is chosen by platform, not width. */
export const breakpoints = {
  tablet: 768,
  pc: 1024,
} as const;
