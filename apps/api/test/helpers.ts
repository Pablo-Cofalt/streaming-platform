import { randomInt, randomUUID } from "node:crypto";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import pg from "pg";
import { createApp } from "../src/app.js";

/**
 * Tests get their own database (created by global-setup), so the data they create never
 * mixes with the development database or its sample catalog.
 */
export const DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://mira:mira@localhost:5433/mira_test";
export const JWT_SECRET = "test-secret-that-is-long-enough-for-hs256-0123456789";

export const device = { name: "Living room TV", type: "tv", platform: "androidtv" } as const;

/** Migrations run once in test/global-setup.ts. */
export async function startApp(env: Record<string, string> = {}): Promise<NestFastifyApplication> {
  const app = await createApp({
    logger: false,
    env: { DATABASE_URL, JWT_SECRET, CORS_ORIGINS: "https://web.mira.test", ...env },
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

/** A distinct client IP per test user, so per-IP rate limits don't leak between tests. */
export const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

export const randomEmail = () => `user-${randomUUID()}@mira.test`;

export interface Client {
  ip: string;
  call(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    opts?: { body?: unknown; token?: string; headers?: Record<string, string> },
  ): ReturnType<NestFastifyApplication["inject"]>;
}

export function client(app: NestFastifyApplication, ip = randomIp()): Client {
  return {
    ip,
    call: (method, url, { body, token, headers = {} } = {}) =>
      app.inject({
        method,
        url,
        remoteAddress: ip,
        payload: body as object,
        headers: { ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) },
      }),
  };
}

export interface SignedUp {
  email: string;
  password: string;
  accessToken: string;
  refreshToken: string;
  profileId: string;
  c: Client;
}

export async function signUp(app: NestFastifyApplication): Promise<SignedUp> {
  const c = client(app);
  const email = randomEmail();
  const password = "correct horse battery staple";
  const res = await c.call("POST", "/auth/signup", {
    body: { email, password, name: "Ana", device },
  });
  if (res.statusCode !== 201) throw new Error(`signup failed: ${res.body}`);
  const body = res.json();
  return {
    email,
    password,
    accessToken: body.tokens.accessToken,
    refreshToken: body.tokens.refreshToken,
    profileId: body.profiles[0].id,
    c,
  };
}

/** Sets an account's role directly, like the admin:grant script does. */
export async function setRole(email: string, role: "viewer" | "admin"): Promise<void> {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1 });
  try {
    await pool.query("update accounts set role = $1 where email = $2", [role, email]);
  } finally {
    await pool.end();
  }
}
