// Protections around every request: rate limits, headers, CORS, body size.
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterEach, describe, expect, it } from "vitest";
import { client, device, randomEmail, randomIp, signUp, startApp } from "./helpers.js";

let app: NestFastifyApplication | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("rate limiting", () => {
  it("blocks brute force on login from one IP", async () => {
    app = await startApp();
    const c = client(app);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await c.call("POST", "/auth/login", {
        body: { email: randomEmail(), password: "guess", device },
      });
      statuses.push(res.statusCode);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);

    const blocked = await c.call("POST", "/auth/login", {
      body: { email: randomEmail(), password: "guess", device },
    });
    expect(blocked.json()).toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("blocks guessing one account's password from many IPs", async () => {
    app = await startApp();
    const user = await signUp(app);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await client(app, randomIp()).call("POST", "/auth/login", {
        body: { email: user.email.toUpperCase(), password: `guess ${i}`, device },
      });
      statuses.push(res.statusCode);
    }
    expect(statuses[10]).toBe(429);
  });
});

describe("HTTP hardening", () => {
  it("sends security headers and hides the server stack", async () => {
    app = await startApp();
    const res = await client(app).call("GET", "/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("allows only configured browser origins", async () => {
    app = await startApp();
    const allowed = await app.inject({
      method: "OPTIONS",
      url: "/auth/login",
      headers: { origin: "https://web.mira.test", "access-control-request-method": "POST" },
    });
    const blocked = await app.inject({
      method: "OPTIONS",
      url: "/auth/login",
      headers: { origin: "https://evil.test", "access-control-request-method": "POST" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://web.mira.test");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("rejects bodies over 100 KB before parsing them", async () => {
    app = await startApp();
    const res = await client(app).call("POST", "/auth/login", {
      body: { email: "a@b.co", password: "x".repeat(200_000), device },
    });
    expect(res.statusCode).toBe(413);
  });

  it("refuses to start with a weak signing secret", async () => {
    await expect(startApp({ JWT_SECRET: "short" })).rejects.toThrow(/JWT_SECRET/);
  });
});
