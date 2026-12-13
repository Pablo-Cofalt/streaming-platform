import { colors, layout, radius, spacing, tvSafeArea, typeScale } from "@streaming/ui-tokens";
import { useMemo } from "react";
import { useFormFactor } from "../device/device";

export { colors, radius, spacing };

export function useTheme() {
  const formFactor = useFormFactor();
  return useMemo(() => {
    const tv = formFactor === "tv";
    return {
      formFactor,
      tv,
      type: typeScale[formFactor],
      layout: layout[formFactor],
      /** Outer padding; on TV it keeps content inside the overscan-safe area. */
      screenPadding: tv
        ? { x: tvSafeArea.horizontal, y: tvSafeArea.vertical }
        : layout[formFactor].screenPadding,
      /** Height of buttons and inputs: larger targets on TV. */
      controlHeight: tv ? 56 : 48,
    };
  }, [formFactor]);
}

export type Theme = ReturnType<typeof useTheme>;
