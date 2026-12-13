import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAX_PROFILES } from "../src/identity/profiles.service.js";
import { signUp, startApp } from "./helpers.js";

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.close();
});

describe("profiles", () => {
  it("creates, renames and deletes profiles, including kids profiles", async () => {
    const user = await signUp(app);
    const token = user.accessToken;

    const created = await user.c.call("POST", "/profiles", {
      token,
      body: { name: "Tomi", isKids: true, avatar: "rocket" },
    });
    expect(created.statusCode).toBe(201);
    const kid = created.json();
    expect(kid).toMatchObject({ name: "Tomi", isKids: true, avatar: "rocket" });

    const renamed = await user.c.call("PATCH", `/profiles/${kid.id}`, {
      token,
      body: { name: "Tomás" },
    });
    expect(renamed.json()).toMatchObject({ name: "Tomás", isKids: true });

    const list = (await user.c.call("GET", "/profiles", { token })).json();
    expect(list.map((p: { name: string }) => p.name)).toEqual(["Ana", "Tomás"]);

    expect((await user.c.call("DELETE", `/profiles/${kid.id}`, { token })).statusCode).toBe(204);
    expect((await user.c.call("GET", "/profiles", { token })).json()).toHaveLength(1);
  });

  it(`allows at most ${MAX_PROFILES} profiles`, async () => {
    const user = await signUp(app);
    const create = (i: number) =>
      user.c.call("POST", "/profiles", { token: user.accessToken, body: { name: `P${i}` } });
    // Concurrent requests must not slip past the limit.
    const results = await Promise.all([1, 2, 3, 4, 5, 6].map(create));
    const codes = results.map((r) => r.statusCode).sort();
    expect(codes).toEqual([201, 201, 201, 201, 409, 409]);
    expect(
      (await user.c.call("GET", "/profiles", { token: user.accessToken })).json(),
    ).toHaveLength(MAX_PROFILES);
  });

  it("keeps the last profile", async () => {
    const user = await signUp(app);
    const res = await user.c.call("DELETE", `/profiles/${user.profileId}`, {
      token: user.accessToken,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe("LAST_PROFILE");
  });

  it("hides other accounts' profiles behind 404", async () => {
    const alice = await signUp(app);
    const bob = await signUp(app);
    const asAlice = { token: alice.accessToken };

    const patch = await alice.c.call("PATCH", `/profiles/${bob.profileId}`, {
      ...asAlice,
      body: { name: "Hacked" },
    });
    const del = await alice.c.call("DELETE", `/profiles/${bob.profileId}`, asAlice);
    expect(patch.statusCode).toBe(404);
    expect(del.statusCode).toBe(404);

    const bobs = (await bob.c.call("GET", "/profiles", { token: bob.accessToken })).json();
    expect(bobs).toEqual([expect.objectContaining({ id: bob.profileId, name: "Ana" })]);
  });

  it("validates ids and fields, ignoring fields it doesn't know", async () => {
    const user = await signUp(app);
    const token = user.accessToken;
    expect(
      (await user.c.call("PATCH", "/profiles/not-a-uuid", { token, body: { name: "x" } }))
        .statusCode,
    ).toBe(400);
    expect(
      (await user.c.call("PATCH", `/profiles/${user.profileId}`, { token, body: {} })).statusCode,
    ).toBe(400);
    expect(
      (await user.c.call("POST", "/profiles", { token, body: { name: "x", avatar: "../../etc" } }))
        .statusCode,
    ).toBe(400);

    const res = await user.c.call("POST", "/profiles", {
      token,
      body: { name: "Leo", accountId: "00000000-0000-4000-8000-000000000000" },
    });
    expect(res.statusCode).toBe(201);
    const list = (await user.c.call("GET", "/profiles", { token })).json();
    expect(list.map((p: { name: string }) => p.name)).toContain("Leo");
  });
});
