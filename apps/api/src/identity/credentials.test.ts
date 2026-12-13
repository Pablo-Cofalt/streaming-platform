import type { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import type { Env } from "../config/env.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./passwords.js";
import { hashSecret, parseRefreshToken, sameHash, TokensService } from "./tokens.service.js";

describe("passwords", () => {
  it("hash with argon2id and a per-password salt", async () => {
    const [a, b] = await Promise.all([
      hashPassword("same password"),
      hashPassword("same password"),
    ]);
    expect(a).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword(a, "same password")).toBe(true);
    expect(await verifyPassword(a, "Same password")).toBe(false);
  });

  it("treat a corrupt hash as a failed check, not a crash", async () => {
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
    expect(await verifyAgainstDummy("x")).toBe(false);
  });
});

describe("tokens", () => {
  const config = {
    get: (key: keyof Env) =>
      ({ JWT_SECRET: "k".repeat(32), ACCESS_TOKEN_TTL_SECONDS: 60, REFRESH_TOKEN_TTL_DAYS: 1 })[
        key as string
      ],
  } as unknown as ConfigService<Env, true>;
  const tokens = new TokensService(config);
  const claims = { accountId: "a1", sessionId: "s1" };

  it("round-trips access token claims", async () => {
    expect(await tokens.verifyAccess(await tokens.signAccess(claims))).toEqual(claims);
  });

  it("rejects expired tokens", async () => {
    const expired = new TokensService({
      get: (k: string) => (k === "ACCESS_TOKEN_TTL_SECONDS" ? -1 : config.get(k as keyof Env)),
    } as unknown as ConfigService<Env, true>);
    expect(await tokens.verifyAccess(await expired.signAccess(claims))).toBeNull();
  });

  it("creates unguessable refresh secrets and stores only their hash", () => {
    const { secret, hash } = tokens.newRefreshSecret();
    expect(secret).toHaveLength(43); // 32 random bytes
    expect(hash).toBe(hashSecret(secret));
    expect(hash).not.toContain(secret);
    expect(sameHash(hash, hashSecret(secret))).toBe(true);
    expect(sameHash(hash, hashSecret(`${secret}x`))).toBe(false);
    expect(sameHash(hash, "abc")).toBe(false);
  });

  it("parses only well-formed refresh tokens", () => {
    const id = "6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
    const secret = "A".repeat(43);
    expect(parseRefreshToken(`${id}.${secret}`)).toEqual({ sessionId: id, secret });
    expect(parseRefreshToken(`${id}.${secret}x`)).toBeNull();
    expect(parseRefreshToken(`${id}'--.${secret}`)).toBeNull();
    expect(parseRefreshToken("")).toBeNull();
  });
});
