import { describe, expect, it } from "vitest";
import {
  brand,
  colors,
  cssVariables,
  devices,
  layout,
  placeholderGradients,
  textPairs,
  toCss,
  tvFocus,
  tvMinFocusTarget,
  tvSafeArea,
  typeScale,
} from "./index.js";

const HEX = /^#[0-9A-F]{6}([0-9A-F]{2})?$/;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("colors", () => {
  it("uses uppercase sRGB hex for every token", () => {
    for (const value of Object.values(colors)) expect(value).toMatch(HEX);
    for (const pair of placeholderGradients) for (const value of pair) expect(value).toMatch(HEX);
  });

  it.each(textPairs)("%s on %s meets WCAG AA (4.5:1)", (text, background) => {
    expect(contrast(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("type scale", () => {
  it("never gets smaller as the screen gets farther away", () => {
    const order = ["mobile", "tablet", "pc", "tv"] as const;
    for (const key of ["hero", "title", "body", "small", "caption"] as const) {
      const sizes = order.map((d) => typeScale[d][key]);
      expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    }
  });

  it("keeps TV text at 14 px or more", () => {
    expect(Math.min(...Object.values(typeScale.tv))).toBeGreaterThanOrEqual(14);
  });
});

describe("layout", () => {
  it("defines every device", () => {
    expect(Object.keys(layout).sort()).toEqual([...devices].sort());
  });

  it("keeps TV screen padding inside the overscan-safe area", () => {
    expect(layout.tv.screenPadding.x).toBeGreaterThanOrEqual(tvSafeArea.horizontal);
    expect(layout.tv.screenPadding.y).toBeGreaterThanOrEqual(tvSafeArea.vertical);
  });
});

describe("tv focus", () => {
  it("uses the primary color and a visible ring", () => {
    expect(tvFocus.ringColor).toBe(colors.primary);
    expect(tvFocus.ringWidth).toBeGreaterThanOrEqual(2);
    expect(tvMinFocusTarget).toBeGreaterThanOrEqual(48);
  });
});

describe("brand", () => {
  it("shows the provisional name Mirá", () => {
    expect(brand.name).toBe("Mirá");
    expect(brand.wordmark.text).toBe(brand.name.toUpperCase());
  });
});

describe("css", () => {
  it("exposes the shadcn variable names", () => {
    const vars = cssVariables();
    for (const name of [
      "--background",
      "--foreground",
      "--primary",
      "--primary-foreground",
      "--muted-foreground",
      "--card",
      "--border",
      "--ring",
      "--radius",
    ]) {
      expect(vars).toHaveProperty(name);
    }
    expect(vars["--surface-2"]).toBe(colors.surface2);
  });

  it("renders a dark :root block", () => {
    const css = toCss();
    expect(css.startsWith(":root {")).toBe(true);
    expect(css).toContain("color-scheme: dark;");
    expect(css).toContain(`--primary: ${colors.primary};`);
  });
});
