import { describe, expect, it } from "vitest";
import { validateEnv } from "./env.js";

describe("validateEnv", () => {
  it("applies defaults and coerces the port", () => {
    const env = validateEnv({ DATABASE_URL: "postgres://u:p@localhost:5433/db", PORT: "4000" });
    expect(env).toEqual({
      NODE_ENV: "development",
      PORT: 4000,
      DATABASE_URL: "postgres://u:p@localhost:5433/db",
    });
  });

  it("lists every invalid variable", () => {
    expect(() => validateEnv({ NODE_ENV: "staging", DATABASE_URL: "mysql://x" })).toThrow(
      /NODE_ENV[\s\S]*DATABASE_URL/,
    );
  });

  it("requires DATABASE_URL", () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });
});
