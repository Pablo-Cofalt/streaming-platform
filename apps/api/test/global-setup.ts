import { runMigrations } from "../src/database/migrate.js";
import { DATABASE_URL } from "./helpers.js";

/** Once per run, before any test file: files run in parallel and share the database. */
export default async function setup() {
  await runMigrations(DATABASE_URL);
}
