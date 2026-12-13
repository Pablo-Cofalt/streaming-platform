// Writes openapi.json, the contract the shared API client (#14) is generated from.
// Runs from the build (SWC keeps decorator metadata; tsx would not). CI fails if the committed file is stale.
import { writeFile } from "node:fs/promises";
import { buildOpenApi, createApp } from "./app.js";

// No connection is opened: the pool connects lazily and nothing queries it.
const app = await createApp({
  logger: false,
  env: {
    DATABASE_URL: "postgres://unused@localhost:5432/unused",
    JWT_SECRET: "unused-placeholder-for-spec-generation-only",
  },
});
const spec = buildOpenApi(app);
await writeFile(new URL("../openapi.json", import.meta.url), `${JSON.stringify(spec, null, 2)}\n`);
await app.close();
console.log("openapi.json written");
