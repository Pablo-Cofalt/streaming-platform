import { describe, expect, it } from "vitest";
import { validateEnv } from "./env.js";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5433/db",
  JWT_SECRET: "x".repeat(32),
};

describe("validateEnv", () => {
  it("applies defaults and coerces values", () => {
    const env = validateEnv({
      ...base,
      PORT: "4000",
      CORS_ORIGINS: " https://a.test, https://b.test",
    });
    expect(env).toEqual({
      ...base,
      NODE_ENV: "development",
      PORT: 4000,
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      CORS_ORIGINS: ["https://a.test", "https://b.test"],
      TRUST_PROXY: false,
    });
  });

  it("lists every invalid variable", () => {
    expect(() => validateEnv({ ...base, NODE_ENV: "staging", DATABASE_URL: "mysql://x" })).toThrow(
      /NODE_ENV[\s\S]*DATABASE_URL/,
    );
  });

  it("requires DATABASE_URL and a strong JWT_SECRET", () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
    expect(() => validateEnv({ ...base, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
  });

  it("refuses the example secret in production", () => {
    const example = { ...base, JWT_SECRET: "change-me-to-a-random-value-of-at-least-32-chars" };
    expect(() => validateEnv({ ...example, NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
    expect(() => validateEnv(example)).not.toThrow();
  });

  it("caps token lifetimes", () => {
    expect(() => validateEnv({ ...base, ACCESS_TOKEN_TTL_SECONDS: "86400" })).toThrow();
    expect(() => validateEnv({ ...base, REFRESH_TOKEN_TTL_DAYS: "365" })).toThrow();
  });
});
