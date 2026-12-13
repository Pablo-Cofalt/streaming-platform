// Runs against a real PostgreSQL: `docker compose up -d postgres` locally, a service container in CI.
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildOpenApi } from "../src/app.js";
import { runMigrations } from "../src/database/migrate.js";
import { DATABASE_URL, startApp } from "./helpers.js";

describe("API", () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await startApp();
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

  it("documents the endpoints in the OpenAPI spec", () => {
    const spec = buildOpenApi(app);
    expect(spec.info.title).toBe("Mirá API");
    expect(spec.paths["/health"]?.get).toBeDefined();
    for (const path of ["/auth/signup", "/auth/login", "/auth/refresh", "/profiles"]) {
      expect(spec.paths[path], path).toBeDefined();
    }
  });
});

describe("API with the database down", () => {
  it("GET /health returns 503", async () => {
    const app = await startApp({ DATABASE_URL: "postgres://mira:mira@127.0.0.1:1/mira" });
    try {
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
