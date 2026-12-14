import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { asc, desc, eq, ilike, sql } from "drizzle-orm";
import { mapDbError } from "../common/db-errors.js";
import { type Database, DB } from "../database/database.module.js";
import {
  episodes,
  genres,
  railItems,
  rails,
  seasons,
  titleGenres,
  titles,
} from "../database/schema.js";
import type { AuthContext } from "../identity/auth.decorators.js";
import { cardColumns, genreColumns, loadTitleDetail } from "./catalog.queries.js";
import type {
  AdminTitleListQuery,
  EpisodeInput,
  EpisodeUpdate,
  GenreInput,
  GenreUpdate,
  RailInput,
  RailUpdate,
  SeasonInput,
  SeasonUpdate,
  TitleInput,
  TitleUpdate,
} from "./catalog.schemas.js";
import { CatalogCache } from "./catalog.service.js";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const missing = (what: string) =>
  new NotFoundException({ code: "NOT_FOUND", message: `That ${what} doesn't exist.` });
const invalid = (message: string) =>
  new BadRequestException({ code: "VALIDATION_FAILED", message });

const seasonColumns = {
  id: seasons.id,
  titleId: seasons.titleId,
  number: seasons.number,
  name: seasons.name,
};
const episodeColumns = {
  id: episodes.id,
  seasonId: episodes.seasonId,
  number: episodes.number,
  name: episodes.name,
  synopsis: episodes.synopsis,
  runtimeMinutes: episodes.runtimeMinutes,
  stillUrl: episodes.stillUrl,
};

/**
 * Catalog management, for admin accounts only (enforced by @AdminOnly on the controller).
 * Every change clears the viewer cache and is logged with the admin's account id.
 */
@Injectable()
export class CatalogAdminService {
  private readonly log = new Logger("CatalogAdmin");

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly cache: CatalogCache,
  ) {}

  private async change<T>(auth: AuthContext, action: string, run: () => Promise<T>): Promise<T> {
    let result: T;
    try {
      result = await run();
    } catch (error) {
      throw mapDbError(error);
    }
    this.cache.clear();
    const id = (result as { id?: string } | undefined)?.id;
    this.log.log(`account=${auth.accountId} ${action}${id ? ` id=${id}` : ""}`);
    return result;
  }

  // ---------- Titles ----------

  async listTitles({ q, limit, offset }: AdminTitleListQuery) {
    const rows = await this.db
      .select({ ...cardColumns, publishedAt: titles.publishedAt })
      .from(titles)
      // Escape LIKE wildcards so a search for "100%" means the text "100%".
      .where(q ? ilike(titles.name, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined)
      .orderBy(desc(titles.updatedAt), asc(titles.id))
      .limit(limit + 1)
      .offset(offset);
    const more = rows.length > limit;
    return { items: rows.slice(0, limit), nextOffset: more ? offset + limit : null };
  }

  async getTitle(id: string) {
    const title = await loadTitleDetail(this.db, id);
    if (!title) throw missing("title");
    return title;
  }

  createTitle(auth: AuthContext, input: TitleInput) {
    const { genreIds, ...values } = input;
    if (values.kind === "series" && values.runtimeMinutes !== null) {
      throw invalid("A series takes its runtime from its episodes.");
    }
    return this.change(auth, "title.create", async () => {
      const id = await this.db.transaction(async (tx) => {
        const [row] = await tx.insert(titles).values(values).returning({ id: titles.id });
        await setGenres(tx, row!.id, genreIds);
        return row!.id;
      });
      return this.getTitle(id);
    });
  }

  updateTitle(auth: AuthContext, id: string, input: TitleUpdate) {
    const { genreIds, ...values } = input;
    return this.change(auth, "title.update", async () => {
      await this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(titles)
          .set({ ...values, updatedAt: sql`now()` })
          .where(eq(titles.id, id))
          .returning({ kind: titles.kind, runtimeMinutes: titles.runtimeMinutes });
        if (!row) throw missing("title");
        if (row.kind === "series" && row.runtimeMinutes !== null) {
          throw invalid("A series takes its runtime from its episodes.");
        }
        if (genreIds) await setGenres(tx, id, genreIds);
      });
      return this.getTitle(id);
    });
  }

  setPublished(auth: AuthContext, id: string, published: boolean) {
    return this.change(auth, published ? "title.publish" : "title.unpublish", async () => {
      const [row] = await this.db
        .update(titles)
        // Publishing again keeps the original date, so "recently added" order doesn't jump.
        .set({
          publishedAt: published ? sql`coalesce(${titles.publishedAt}, now())` : null,
          updatedAt: sql`now()`,
        })
        .where(eq(titles.id, id))
        .returning({ id: titles.id });
      if (!row) throw missing("title");
      return this.getTitle(id);
    });
  }

  deleteTitle(auth: AuthContext, id: string) {
    return this.change(auth, `title.delete id=${id}`, async () => {
      const deleted = await this.db
        .delete(titles)
        .where(eq(titles.id, id))
        .returning({ id: titles.id });
      if (!deleted.length) throw missing("title");
    });
  }

  // ---------- Seasons and episodes ----------

  createSeason(auth: AuthContext, titleId: string, input: SeasonInput) {
    return this.change(auth, "season.create", async () => {
      const [title] = await this.db
        .select({ kind: titles.kind })
        .from(titles)
        .where(eq(titles.id, titleId));
      if (!title) throw missing("title");
      if (title.kind !== "series") throw invalid("Only series have seasons.");
      const [row] = await this.db
        .insert(seasons)
        .values({ titleId, ...input })
        .returning(seasonColumns);
      await touch(this.db, titleId);
      return row!;
    });
  }

  updateSeason(auth: AuthContext, id: string, input: SeasonUpdate) {
    return this.change(auth, "season.update", async () => {
      const [row] = await this.db
        .update(seasons)
        .set(input)
        .where(eq(seasons.id, id))
        .returning(seasonColumns);
      if (!row) throw missing("season");
      await touch(this.db, row.titleId);
      return row;
    });
  }

  deleteSeason(auth: AuthContext, id: string) {
    return this.change(auth, `season.delete id=${id}`, async () => {
      const [row] = await this.db
        .delete(seasons)
        .where(eq(seasons.id, id))
        .returning({ titleId: seasons.titleId });
      if (!row) throw missing("season");
      await touch(this.db, row.titleId);
    });
  }

  createEpisode(auth: AuthContext, seasonId: string, input: EpisodeInput) {
    return this.change(auth, "episode.create", async () => {
      const [season] = await this.db
        .select({ titleId: seasons.titleId })
        .from(seasons)
        .where(eq(seasons.id, seasonId));
      if (!season) throw missing("season");
      const [row] = await this.db
        .insert(episodes)
        .values({ seasonId, ...input })
        .returning(episodeColumns);
      await touch(this.db, season.titleId);
      return row!;
    });
  }

  updateEpisode(auth: AuthContext, id: string, input: EpisodeUpdate) {
    return this.change(auth, "episode.update", async () => {
      const [row] = await this.db
        .update(episodes)
        .set(input)
        .where(eq(episodes.id, id))
        .returning(episodeColumns);
      if (!row) throw missing("episode");
      return row;
    });
  }

  deleteEpisode(auth: AuthContext, id: string) {
    return this.change(auth, `episode.delete id=${id}`, async () => {
      const deleted = await this.db
        .delete(episodes)
        .where(eq(episodes.id, id))
        .returning({ id: episodes.id });
      if (!deleted.length) throw missing("episode");
    });
  }

  // ---------- Genres ----------

  listGenres() {
    return this.db.select(genreColumns).from(genres).orderBy(asc(genres.name));
  }

  createGenre(auth: AuthContext, input: GenreInput) {
    return this.change(auth, "genre.create", async () => {
      const [row] = await this.db.insert(genres).values(input).returning(genreColumns);
      return row!;
    });
  }

  updateGenre(auth: AuthContext, id: string, input: GenreUpdate) {
    return this.change(auth, "genre.update", async () => {
      const [row] = await this.db
        .update(genres)
        .set(input)
        .where(eq(genres.id, id))
        .returning(genreColumns);
      if (!row) throw missing("genre");
      return row;
    });
  }

  deleteGenre(auth: AuthContext, id: string) {
    return this.change(auth, `genre.delete id=${id}`, async () => {
      const deleted = await this.db
        .delete(genres)
        .where(eq(genres.id, id))
        .returning({ id: genres.id });
      if (!deleted.length) throw missing("genre");
    });
  }

  // ---------- Home rails ----------

  async listRails() {
    const [railRows, items] = await Promise.all([
      this.db
        .select({
          id: rails.id,
          name: rails.name,
          position: rails.position,
          published: rails.published,
        })
        .from(rails)
        .orderBy(asc(rails.position), asc(rails.createdAt)),
      this.db
        .select({ railId: railItems.railId, titleId: railItems.titleId })
        .from(railItems)
        .orderBy(asc(railItems.position)),
    ]);
    return railRows.map((r) => ({
      ...r,
      titleIds: items.filter((i) => i.railId === r.id).map((i) => i.titleId),
    }));
  }

  private async getRail(id: string) {
    const rail = (await this.listRails()).find((r) => r.id === id);
    if (!rail) throw missing("row");
    return rail;
  }

  createRail(auth: AuthContext, input: RailInput) {
    const { titleIds, ...values } = input;
    return this.change(auth, "rail.create", async () => {
      const id = await this.db.transaction(async (tx) => {
        const [row] = await tx.insert(rails).values(values).returning({ id: rails.id });
        await setRailTitles(tx, row!.id, titleIds);
        return row!.id;
      });
      return this.getRail(id);
    });
  }

  updateRail(auth: AuthContext, id: string, input: RailUpdate) {
    const { titleIds, ...values } = input;
    return this.change(auth, "rail.update", async () => {
      await this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(rails)
          .set({ ...values, updatedAt: sql`now()` })
          .where(eq(rails.id, id))
          .returning({ id: rails.id });
        if (!row) throw missing("row");
        if (titleIds) await setRailTitles(tx, id, titleIds);
      });
      return this.getRail(id);
    });
  }

  deleteRail(auth: AuthContext, id: string) {
    return this.change(auth, `rail.delete id=${id}`, async () => {
      const deleted = await this.db
        .delete(rails)
        .where(eq(rails.id, id))
        .returning({ id: rails.id });
      if (!deleted.length) throw missing("row");
    });
  }
}

async function setGenres(tx: Tx, titleId: string, genreIds: string[]) {
  await tx.delete(titleGenres).where(eq(titleGenres.titleId, titleId));
  const unique = [...new Set(genreIds)];
  if (unique.length) {
    await tx.insert(titleGenres).values(unique.map((genreId) => ({ titleId, genreId })));
  }
}

async function setRailTitles(tx: Tx, railId: string, titleIds: string[]) {
  await tx.delete(railItems).where(eq(railItems.railId, railId));
  if (titleIds.length) {
    await tx
      .insert(railItems)
      .values(titleIds.map((titleId, position) => ({ railId, titleId, position })));
  }
}

/** Seasons and episodes change what a title shows: bump its updatedAt. */
async function touch(db: Database, titleId: string) {
  await db
    .update(titles)
    .set({ updatedAt: sql`now()` })
    .where(eq(titles.id, titleId));
}
