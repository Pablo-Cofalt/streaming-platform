// Grants or revokes the admin role, which allows managing the catalog.
// Deliberately not an API endpoint: it needs direct database access.
// Usage: pnpm --filter @streaming/api admin:grant <email>
//        pnpm --filter @streaming/api admin:revoke <email>
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { accounts } from "../database/schema.js";

const [action, email] = process.argv.slice(2);
if ((action !== "grant" && action !== "revoke") || !email) {
  console.error("Usage: admin-role.ts grant|revoke <email>");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  const updated = await drizzle(pool)
    .update(accounts)
    .set({ role: action === "grant" ? "admin" : "viewer" })
    // The column is citext, so the match ignores case.
    .where(eq(accounts.email, email.trim()))
    .returning({ email: accounts.email });
  if (!updated.length) {
    console.error(`No account with e-mail ${email}`);
    process.exitCode = 1;
  } else {
    console.log(`${updated[0]!.email} is now ${action === "grant" ? "an admin" : "a viewer"}.`);
  }
} finally {
  await pool.end();
}
