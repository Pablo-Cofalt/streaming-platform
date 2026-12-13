import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { SignJWT } from "jose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAX_SESSIONS } from "../src/identity/identity.service.js";
import { client, device, randomEmail, signUp, startApp } from "./helpers.js";

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await startApp();
});

afterAll(async () => {
  await app?.close();
});

describe("sign up", () => {
  it("creates the account, first profile and a session, without leaking the hash", async () => {
    const c = client(app);
    const email = randomEmail();
    const res = await c.call("POST", "/auth/signup", {
      body: { email: email.toUpperCase(), password: "long enough pw", name: "Ana", device },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.account.email).toBe(email);
    expect(body.profiles).toEqual([expect.objectContaining({ name: "Ana", isKids: false })]);
    expect(body.tokens).toMatchObject({ accessTokenExpiresIn: 900 });
    expect(res.body).not.toMatch(/argon2|password/i);
  });

  it("rejects a taken e-mail in any letter case", async () => {
    const user = await signUp(app);
    const res = await client(app).call("POST", "/auth/signup", {
      body: {
        email: ` ${user.email.toUpperCase()} `,
        password: "another password",
        name: "B",
        device,
      },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe("EMAIL_TAKEN");
  });

  it.each([
    ["short password", { password: "short" }],
    ["invalid e-mail", { email: "not-an-email" }],
    ["password equal to e-mail", { email: "same@mira.test", password: "same@mira.test" }],
    ["unknown device type", { device: { ...device, type: "fridge" } }],
    ["oversized name", { name: "x".repeat(31) }],
  ])("validates input: %s", async (_, patch) => {
    const res = await client(app).call("POST", "/auth/signup", {
      body: { email: randomEmail(), password: "long enough pw", name: "Ana", device, ...patch },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe("VALIDATION_FAILED");
  });
});

describe("login", () => {
  it("returns tokens and profiles", async () => {
    const user = await signUp(app);
    const res = await client(app).call("POST", "/auth/login", {
      body: { email: user.email, password: user.password, device },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().profiles).toHaveLength(1);
  });

  it("gives the same answer for a wrong password and an unknown e-mail", async () => {
    const user = await signUp(app);
    const wrong = await client(app).call("POST", "/auth/login", {
      body: { email: user.email, password: "wrong password", device },
    });
    const unknown = await client(app).call("POST", "/auth/login", {
      body: { email: randomEmail(), password: "wrong password", device },
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json()).toEqual(unknown.json());
    expect(wrong.json().code).toBe("INVALID_CREDENTIALS");
  });
});

describe("access tokens", () => {
  it("are required on private routes", async () => {
    const res = await client(app).call("GET", "/auth/me");
    expect(res.statusCode).toBe(401);
    expect(res.json().code).toBe("UNAUTHENTICATED");
  });

  it("are rejected when tampered, unsigned or signed with another key", async () => {
    const user = await signUp(app);
    const [header, payload, signature] = user.accessToken.split(".");
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString());
    const otherAccount = Buffer.from(
      JSON.stringify({ ...claims, sub: "00000000-0000-4000-8000-000000000000" }),
    ).toString("base64url");
    const none = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const foreign = await new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256" })
      .sign(new TextEncoder().encode("a-different-secret-that-is-also-32-chars-long"));

    for (const token of [
      `${header}.${otherAccount}.${signature}`,
      `${none}.${payload}.`,
      foreign,
      "garbage",
    ]) {
      const res = await user.c.call("GET", "/auth/me", { token });
      expect(res.statusCode, token).toBe(401);
    }
    expect((await user.c.call("GET", "/auth/me", { token: user.accessToken })).statusCode).toBe(
      200,
    );
  });

  it("stop working as soon as the user signs out", async () => {
    const user = await signUp(app);
    expect(
      (await user.c.call("POST", "/auth/logout", { token: user.accessToken })).statusCode,
    ).toBe(204);
    expect((await user.c.call("GET", "/auth/me", { token: user.accessToken })).statusCode).toBe(
      401,
    );
    const refresh = await user.c.call("POST", "/auth/refresh", {
      body: { refreshToken: user.refreshToken },
    });
    expect(refresh.statusCode).toBe(401);
  });
});

describe("refresh tokens", () => {
  it("rotate on every use", async () => {
    const user = await signUp(app);
    const res = await user.c.call("POST", "/auth/refresh", {
      body: { refreshToken: user.refreshToken },
    });
    expect(res.statusCode).toBe(200);
    const next = res.json();
    expect(next.refreshToken).not.toBe(user.refreshToken);
    expect((await user.c.call("GET", "/auth/me", { token: next.accessToken })).statusCode).toBe(
      200,
    );
  });

  it("revoke the whole session when an old token is replayed", async () => {
    const user = await signUp(app);
    const legit = (
      await user.c.call("POST", "/auth/refresh", { body: { refreshToken: user.refreshToken } })
    ).json();

    // An attacker replays the stolen, already-used token.
    const replay = await user.c.call("POST", "/auth/refresh", {
      body: { refreshToken: user.refreshToken },
    });
    expect(replay.statusCode).toBe(401);

    // The legitimate device is signed out too, so the stolen session is dead.
    expect((await user.c.call("GET", "/auth/me", { token: legit.accessToken })).statusCode).toBe(
      401,
    );
    const again = await user.c.call("POST", "/auth/refresh", {
      body: { refreshToken: legit.refreshToken },
    });
    expect(again.statusCode).toBe(401);
  });

  it("reject malformed and unknown tokens", async () => {
    for (const refreshToken of ["nope", `00000000-0000-4000-8000-000000000000.${"a".repeat(43)}`]) {
      const res = await client(app).call("POST", "/auth/refresh", { body: { refreshToken } });
      expect(res.statusCode).toBe(401);
    }
  });
});

describe("devices", () => {
  it("lists signed-in devices and signs one out", async () => {
    const user = await signUp(app);
    const phone = (
      await user.c.call("POST", "/auth/login", {
        body: {
          email: user.email,
          password: user.password,
          device: { name: "Pixel", type: "mobile", platform: "android" },
        },
      })
    ).json();

    const list = (await user.c.call("GET", "/auth/sessions", { token: user.accessToken })).json();
    expect(list).toHaveLength(2);
    expect(list.find((s: { current: boolean }) => s.current).deviceName).toBe("Living room TV");
    const phoneSession = list.find((s: { deviceName: string }) => s.deviceName === "Pixel");

    const res = await user.c.call("DELETE", `/auth/sessions/${phoneSession.id}`, {
      token: user.accessToken,
    });
    expect(res.statusCode).toBe(204);
    expect(
      (await user.c.call("GET", "/auth/me", { token: phone.tokens.accessToken })).statusCode,
    ).toBe(401);
  });

  it("can't sign out another account's device", async () => {
    const alice = await signUp(app);
    const bob = await signUp(app);
    const bobSession = (
      await bob.c.call("GET", "/auth/sessions", { token: bob.accessToken })
    ).json()[0];
    const res = await alice.c.call("DELETE", `/auth/sessions/${bobSession.id}`, {
      token: alice.accessToken,
    });
    expect(res.statusCode).toBe(404);
    expect((await bob.c.call("GET", "/auth/me", { token: bob.accessToken })).statusCode).toBe(200);
  });

  it(`keeps at most ${MAX_SESSIONS} devices, signing out the least recently used`, async () => {
    const user = await signUp(app);
    for (let i = 0; i < MAX_SESSIONS; i++) {
      const res = await user.c.call("POST", "/auth/login", {
        body: { email: user.email, password: user.password, device },
      });
      expect(res.statusCode).toBe(200);
    }
    expect((await user.c.call("GET", "/auth/me", { token: user.accessToken })).statusCode).toBe(
      401,
    );
  });
});
