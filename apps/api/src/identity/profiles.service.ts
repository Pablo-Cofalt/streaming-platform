import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { limits } from "@streaming/domain";
import { type Database, DB } from "../database/database.module.js";
import { accounts, profiles } from "../database/schema.js";
import type { CreateProfileInput, UpdateProfileInput } from "./identity.schemas.js";

export const MAX_PROFILES = limits.profiles;

const columns = {
  id: profiles.id,
  name: profiles.name,
  isKids: profiles.isKids,
  avatar: profiles.avatar,
  createdAt: profiles.createdAt,
};

const notFound = () =>
  new NotFoundException({ code: "NOT_FOUND", message: "That profile doesn't exist." });

/**
 * Every query is scoped by account id, so another account's profile id is
 * indistinguishable from a missing one (404, never 403).
 */
@Injectable()
export class ProfilesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  list(accountId: string, db: Pick<Database, "select"> = this.db) {
    return db
      .select(columns)
      .from(profiles)
      .where(eq(profiles.accountId, accountId))
      .orderBy(asc(profiles.createdAt));
  }

  create(accountId: string, input: CreateProfileInput) {
    return this.db.transaction(async (tx) => {
      // Lock the account row so concurrent creates can't exceed the limit.
      await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.id, accountId))
        .for("update");
      const existing = await tx.$count(profiles, eq(profiles.accountId, accountId));
      if (existing >= MAX_PROFILES) {
        throw new ConflictException({
          code: "PROFILE_LIMIT",
          message: `An account can have up to ${MAX_PROFILES} profiles.`,
        });
      }
      const [profile] = await tx
        .insert(profiles)
        .values({ accountId, ...input })
        .returning(columns);
      return profile!;
    });
  }

  async update(accountId: string, profileId: string, input: UpdateProfileInput) {
    const [profile] = await this.db
      .update(profiles)
      .set(input)
      .where(and(eq(profiles.id, profileId), eq(profiles.accountId, accountId)))
      .returning(columns);
    if (!profile) throw notFound();
    return profile;
  }

  remove(accountId: string, profileId: string) {
    return this.db.transaction(async (tx) => {
      await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.id, accountId))
        .for("update");
      const [profile] = await tx
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.id, profileId), eq(profiles.accountId, accountId)));
      if (!profile) throw notFound();
      if ((await tx.$count(profiles, eq(profiles.accountId, accountId))) <= 1) {
        throw new ConflictException({
          code: "LAST_PROFILE",
          message: "An account needs at least one profile.",
        });
      }
      await tx.delete(profiles).where(eq(profiles.id, profileId));
    });
  }
}
