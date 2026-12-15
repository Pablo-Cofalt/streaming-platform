import { sql } from "drizzle-orm";
import { ageRatings, titleKinds } from "@streaming/domain";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const citext = customType<{ data: string }>({ dataType: () => "citext" });
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
};

/** viewer: a subscriber. admin: manages the catalog; granted only with the admin:grant script. */
export const accountRole = pgEnum("account_role", ["viewer", "admin"]);

export const accounts = pgTable("accounts", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: citext("email").notNull().unique(),
  /** argon2id PHC string. Never returned by the API. */
  passwordHash: text("password_hash").notNull(),
  role: accountRole("role").notNull().default("viewer"),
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

// ---------- Catalog ----------

export const ageRating = pgEnum("age_rating", ageRatings);
export const titleKind = pgEnum("title_kind", titleKinds);

const updatedAt = timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const genres = pgTable("genres", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  slug: varchar("slug", { length: 60 }).notNull().unique(),
  name: varchar("name", { length: 40 }).notNull(),
  ...timestamps,
});

/** A movie or a series. Only published titles are visible to viewers. */
export const titles = pgTable(
  "titles",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    kind: titleKind("kind").notNull(),
    slug: varchar("slug", { length: 140 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    synopsis: varchar("synopsis", { length: 2000 }).notNull().default(""),
    year: smallint("year"),
    rating: ageRating("rating").notNull(),
    /** Movies only; series take it from their episodes. */
    runtimeMinutes: smallint("runtime_minutes"),
    posterUrl: varchar("poster_url", { length: 500 }),
    backdropUrl: varchar("backdrop_url", { length: 500 }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /**
     * Search fields, kept by database triggers (migration 0003): the name without
     * accents for typo-tolerant matching, and the weighted words of name, genres and
     * synopsis. Never written by the app.
     */
    searchName: text("search_name").notNull().default(""),
    searchVector: tsvector("search_vector")
      .notNull()
      .default(sql`''::tsvector`),
    ...timestamps,
    updatedAt,
  },
  (t) => [
    index("titles_published_idx").on(t.publishedAt),
    index("titles_search_name_idx").using("gin", t.searchName.op("gin_trgm_ops")),
    index("titles_search_vector_idx").using("gin", t.searchVector),
    check("titles_year_check", sql`${t.year} between 1880 and 2100`),
  ],
);

export const titleGenres = pgTable(
  "title_genres",
  {
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.titleId, t.genreId] }),
    index("title_genres_genre_idx").on(t.genreId),
  ],
);

export const seasons = pgTable(
  "seasons",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    number: smallint("number").notNull(),
    name: varchar("name", { length: 120 }),
    ...timestamps,
  },
  (t) => [unique("seasons_title_number_key").on(t.titleId, t.number)],
);

export const episodes = pgTable(
  "episodes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    number: smallint("number").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    synopsis: varchar("synopsis", { length: 2000 }).notNull().default(""),
    runtimeMinutes: smallint("runtime_minutes"),
    stillUrl: varchar("still_url", { length: 500 }),
    ...timestamps,
  },
  (t) => [unique("episodes_season_number_key").on(t.seasonId, t.number)],
);

/** A row on the home screen ("Clásicos del terror"), with its titles in order. */
export const rails = pgTable("rails", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 60 }).notNull(),
  position: integer("position").notNull(),
  published: boolean("published").notNull().default(false),
  ...timestamps,
  updatedAt,
});

export const railItems = pgTable(
  "rail_items",
  {
    railId: uuid("rail_id")
      .notNull()
      .references(() => rails.id, { onDelete: "cascade" }),
    titleId: uuid("title_id")
      .notNull()
      .references(() => titles.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.railId, t.titleId] })],
);
