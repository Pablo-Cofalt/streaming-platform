// Runs against a real PostgreSQL: `docker compose up -d postgres` locally, a service container in CI.
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildOpenApi, createApp } from "../src/app.js";
import { runMigrations } from "../src/database/migrate.js";

const DATABASE_URL = process.env.DATABASE_URL ?? "postgres://mira:mira@localhost:5433/mira";

describe("API", () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    await runMigrations(DATABASE_URL);
    app = await createApp({ logger: false, env: { DATABASE_URL } });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("GET /health reports the database up", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "ok", info: { database: { status: "up" } } });
  });

  it("applies migrations idempotently", async () => {
    await expect(runMigrations(DATABASE_URL)).resolves.toBeUndefined();
  });

  it("documents /health in the OpenAPI spec", () => {
    const spec = buildOpenApi(app);
    expect(spec.info.title).toBe("Mirá API");
    expect(spec.paths["/health"]?.get).toBeDefined();
  });
});

describe("API with the database down", () => {
  it("GET /health returns 503", async () => {
    const app = await createApp({
      logger: false,
      env: { DATABASE_URL: "postgres://mira:mira@127.0.0.1:1/mira" },
    });
    try {
      await app.init();
      await app.getHttpAdapter().getInstance().ready();
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({
        status: "error",
        error: { database: { status: "down" } },
      });
    } finally {
      await app.close();
    }
  });
});
