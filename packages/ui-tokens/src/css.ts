import { colors, type ColorToken } from "./colors.js";
import { radius } from "./devices.js";
import { fonts } from "./typography.js";

const kebab = (s: string) => s.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`);

/**
 * CSS custom properties using the shadcn/ui variable names, for the web,
 * Smart TV and admin apps (Tailwind reads them as bg-primary, text-muted-foreground…).
 */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const key of Object.keys(colors) as ColorToken[]) {
    vars[`--${kebab(key)}`] = colors[key];
  }
  vars["--radius"] = `${radius.md}px`;
  vars["--font-display"] = `"${fonts.display.family}", system-ui, sans-serif`;
  vars["--font-body"] = `"${fonts.body.family}", system-ui, sans-serif`;
  return vars;
}

export function toCss(selector = ":root"): string {
  const body = Object.entries(cssVariables())
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");
  return `${selector} {\n  color-scheme: dark;\n${body}\n}\n`;
}
