import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const citext = customType<{ data: string }>({ dataType: () => "citext" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

export const accounts = pgTable("accounts", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: citext("email").notNull().unique(),
  /** argon2id PHC string. Never returned by the API. */
  passwordHash: text("password_hash").notNull(),
  ...timestamps,
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 30 }).notNull(),
    isKids: boolean("is_kids").notNull().default(false),
    avatar: varchar("avatar", { length: 40 }),
    ...timestamps,
  },
  (t) => [index("profiles_account_id_idx").on(t.accountId)],
);

export const deviceType = pgEnum("device_type", ["tv", "mobile", "tablet", "web"]);

/**
 * One row per signed-in device. The refresh token is `<id>.<secret>`; only the
 * SHA-256 of the secret is stored, and it changes on every refresh.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    deviceName: varchar("device_name", { length: 60 }).notNull(),
    deviceType: deviceType("device_type").notNull(),
    platform: varchar("platform", { length: 20 }).notNull(),
    ...timestamps,
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("sessions_account_id_idx").on(t.accountId)],
);
