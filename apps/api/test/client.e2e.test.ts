// The shared client against the real API: proves the generated types and the
// session handling match what the server does.
import { createMiraClient, type TokenStore } from "@streaming/api-client";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { device, randomEmail, startApp } from "./helpers.js";

let app: NestFastifyApplication;
let baseUrl: string;

beforeAll(async () => {
  app = await startApp();
  await app.listen(0, "127.0.0.1");
  baseUrl = await app.getUrl();
});

afterAll(async () => {
  await app?.close();
});

function newClient() {
  let saved: string | null = null;
  const store: TokenStore = {
    get: async () => saved,
    set: async (t) => void (saved = t),
    clear: async () => void (saved = null),
  };
  let time = Date.now();
  const mira = createMiraClient({ baseUrl, tokenStore: store, now: () => time });
  return { mira, store, saved: () => saved, advance: (s: number) => (time += s * 1000) };
}

describe("@streaming/api-client against the API", () => {
  it("signs up, manages profiles, renews the session and signs out", async () => {
    const { mira, saved, advance } = newClient();
    const email = randomEmail();
    const { account, profiles } = await mira.auth.signUp({
      email,
      password: "correct horse battery staple",
      name: "Ana",
      device,
    });
    expect(account.email).toBe(email);
    expect(profiles).toHaveLength(1);

    const kid = await mira.call(
      mira.api.POST("/profiles", { body: { name: "Tomi", isKids: true } }),
    );
    expect(kid.isKids).toBe(true);

    const first = saved();
    advance(900); // the access token is about to expire: the client renews it first
    const list = await mira.call(mira.api.GET("/profiles"));
    expect(list.map((p) => p.name)).toEqual(["Ana", "Tomi"]);
    expect(saved()).not.toBe(first);

    const sessions = await mira.call(mira.api.GET("/auth/sessions"));
    expect(sessions).toEqual([expect.objectContaining({ current: true, deviceType: "tv" })]);

    await mira.auth.logout();
    expect(saved()).toBeNull();
    await expect(mira.call(mira.api.GET("/profiles"))).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("resumes the session on a new launch", async () => {
    const before = newClient();
    await before.mira.auth.signUp({
      email: randomEmail(),
      password: "long enough pw",
      name: "B",
      device,
    });

    // A new launch: no access token in memory, only the saved refresh token.
    const saved = before.saved();
    const after = createMiraClient({
      baseUrl,
      tokenStore: { get: async () => saved, set: async () => {}, clear: async () => {} },
    });
    expect(await after.auth.restore()).toBe(true);
    await expect(after.call(after.api.GET("/auth/me"))).resolves.toMatchObject({
      id: expect.any(String),
    });
  });

  it("returns Spanish messages for API errors", async () => {
    const { mira } = newClient();
    await expect(
      mira.auth.login({ email: randomEmail(), password: "wrong password", device }),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "El email o la contraseña no son correctos.",
    });
  });
});
