import { defineConfig } from "vitest/config";

// Unit tests cover plain TypeScript modules (rules, formatting). Screens are
// checked on real devices, where smoothness is what matters.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
