import {
  aspectRatios,
  colors,
  layout,
  navigation,
  radius,
  spacing,
  tvSafeArea,
  typeScale,
} from "@streaming/ui-tokens";
import { createContext, createElement, type ReactNode, useContext, useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { useFormFactor } from "../device/device";

export { colors, radius, spacing };

/**
 * Layout tokens are drawn on a 1080-high canvas, but Android TVs report about 540 dp.
 * Sizes of posters, hero and sidebar shrink by this factor on TV, so the screen keeps
 * the prototype's proportions next to the (already TV-sized) text.
 */
export function tvLayoutScale(heightDp: number): number {
  return Math.min(1, heightDp / 810);
}

function useComputedTheme() {
  const formFactor = useFormFactor();
  const { width, height } = useWindowDimensions();
  return useMemo(() => {
    const tv = formFactor === "tv";
    const base = layout[formFactor];
    const scale = tv ? tvLayoutScale(height) : 1;
    const screenPadding = tv
      ? { x: tvSafeArea.horizontal, y: tvSafeArea.vertical }
      : base.screenPadding;
    const posterWidth = Math.round(base.posterWidth * scale);
    const sideNav =
      base.navigation === "sidebar"
        ? Math.round(navigation.tvSidebarWidth * scale)
        : base.navigation === "rail"
          ? navigation.tabletRailWidth
          : 0;
    return {
      formFactor,
      tv,
      type: typeScale[formFactor],
      layout: base,
      /** Outer padding; on TV it keeps content inside the overscan-safe area. */
      screenPadding,
      /** Height of buttons and inputs: larger targets on TV. */
      controlHeight: tv ? 56 : 48,
      gap: Math.round(base.gap * scale),
      poster: { width: posterWidth, height: Math.round(posterWidth / aspectRatios.poster) },
      /** Hero height; phones use a 4:5 card as wide as the screen instead. */
      heroHeight: base.heroHeight
        ? Math.round(base.heroHeight * scale)
        : Math.round((width - screenPadding.x * 2) / aspectRatios.mobileHero),
      /** Width of the side navigation (TV sidebar, tablet rail); 0 with bottom tabs. */
      sideNav,
      /** Room for content next to the side navigation. */
      contentWidth: width - sideNav,
    };
  }, [formFactor, width, height]);
}

export type Theme = ReturnType<typeof useComputedTheme>;

const ThemeContext = createContext<Theme | null>(null);

/**
 * Computes the theme once for the whole app. Every Text reads it, so a screen with many
 * texts doesn't redo the work (or subscribe to window size) once per text.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return createElement(ThemeContext.Provider, { value: useComputedTheme() }, children);
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme outside ThemeProvider");
  return theme;
}
