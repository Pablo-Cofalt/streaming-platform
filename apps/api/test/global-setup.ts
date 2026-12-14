import pg from "pg";
import { runMigrations } from "../src/database/migrate.js";
import { DATABASE_URL } from "./helpers.js";

/** Once per run, before any test file: files run in parallel and share the database. */
export default async function setup() {
  await createDatabaseIfMissing(DATABASE_URL);
  await runMigrations(DATABASE_URL);
}

async function createDatabaseIfMissing(url: string) {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Unexpected test database name: ${name}`);
  // Connect to the server's default database to create the test one.
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (!rowCount) await client.query(`create database ${name}`);
  } finally {
    await client.end();
  }
}
