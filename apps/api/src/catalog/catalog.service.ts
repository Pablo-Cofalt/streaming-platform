import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { type AgeRating, allowedRatings, canSearch, searchWords } from "@streaming/domain";
import { and, asc, desc, eq, exists, inArray, isNotNull, or, sql } from "drizzle-orm";
import { type Database, DB } from "../database/database.module.js";
import { genres, profiles, railItems, rails, titleGenres, titles } from "../database/schema.js";
import { TtlCache } from "./cache.js";
import { cardColumns, genreColumns, loadTitleDetail } from "./catalog.queries.js";
import type { SearchQuery, TitleListQuery } from "./catalog.schemas.js";

export const notFound = () =>
  new NotFoundException({ code: "NOT_FOUND", message: "That title doesn't exist." });

/** Shared by the viewer and admin services: admin changes clear it. */
@Injectable()
export class CatalogCache extends TtlCache {
  constructor() {
    super(60_000, 500);
  }
}

/**
 * What viewers see: published titles within the ratings their profile allows.
 * A draft, or a title above the profile's rating, answers 404 like a missing one.
 */
@Injectable()
export class CatalogService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly cache: CatalogCache,
  ) {}

  /** Ratings for the profile, which must belong to the signed-in account. */
  async ratingsFor(accountId: string, profileId: string): Promise<AgeRating[]> {
    const [profile] = await this.db
      .select({ isKids: profiles.isKids })
      .from(profiles)
      .where(and(eq(profiles.id, profileId), eq(profiles.accountId, accountId)));
    if (!profile) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "That profile doesn't exist." });
    }
    return allowedRatings(profile);
  }

  private visible(ratings: AgeRating[]) {
    return and(isNotNull(titles.publishedAt), inArray(titles.rating, ratings));
  }

  home(ratings: AgeRating[]) {
    return this.cache.get(`home:${ratings.join(",")}`, async () => {
      const rows = await this.db
        .select({ railId: rails.id, railName: rails.name, title: cardColumns })
        .from(rails)
        .innerJoin(railItems, eq(railItems.railId, rails.id))
        .innerJoin(titles, eq(titles.id, railItems.titleId))
        .where(and(eq(rails.published, true), this.visible(ratings)))
        .orderBy(asc(rails.position), asc(rails.createdAt), asc(railItems.position));
      type Card = (typeof rows)[number]["title"];
      const byRail = new Map<string, { id: string; name: string; titles: Card[] }>();
      for (const row of rows) {
        let rail = byRail.get(row.railId);
        if (!rail)
          byRail.set(row.railId, (rail = { id: row.railId, name: row.railName, titles: [] }));
        rail.titles.push(row.title);
      }
      // Rails left empty for this profile (e.g. all +16 for a kids profile) are not sent.
      return { rails: [...byRail.values()] };
    });
  }

  list(query: TitleListQuery, ratings: AgeRating[]) {
    const { genre, kind, limit, offset } = query;
    const key = `list:${ratings.join(",")}:${genre ?? ""}:${kind ?? ""}:${limit}:${offset}`;
    return this.cache.get(key, async () => {
      const rows = await this.db
        .select(cardColumns)
        .from(titles)
        .where(
          and(
            this.visible(ratings),
            kind ? eq(titles.kind, kind) : undefined,
            genre
              ? exists(
                  this.db
                    .select({ one: titleGenres.titleId })
                    .from(titleGenres)
                    .innerJoin(genres, eq(genres.id, titleGenres.genreId))
                    .where(and(eq(titleGenres.titleId, titles.id), eq(genres.slug, genre))),
                )
              : undefined,
          ),
        )
        .orderBy(desc(titles.publishedAt), asc(titles.id))
        // One extra row tells whether there is a next page.
        .limit(limit + 1)
        .offset(offset);
      const more = rows.length > limit;
      return { items: rows.slice(0, limit), nextOffset: more ? offset + limit : null };
    });
  }

  /**
   * Titles matching the words, best first. A title matches when its words do (the last
   * one may be half typed), its name contains the text, or its name is close enough
   * to it to forgive a typo. Search fields are filled by database triggers.
   */
  search(query: SearchQuery, ratings: AgeRating[]) {
    const { limit, offset } = query;
    // Only a-z, 0-9 and spaces get past searchWords: safe inside tsquery and LIKE syntax.
    const words = searchWords(query.q);
    const text = words.join(" ");
    const key = `search:${ratings.join(",")}:${text}:${limit}:${offset}`;
    return this.cache.get(key, async () => {
      // "¡x!" passes validation but leaves one letter, which would match nearly everything.
      if (!canSearch(text)) return { items: [], nextOffset: null };
      const prefixQuery = words.map((w, i) => (i === words.length - 1 ? `${w}:*` : w)).join(" & ");
      const tsQuery = sql`to_tsquery('spanish', ${prefixQuery})`;
      const contains = sql`${titles.searchName} like ${`%${text}%`}`;
      const rank = sql`(
        case when ${titles.searchName} like ${`${text}%`} then 2 else 0 end
        + case when ${contains} then 1 else 0 end
        + ts_rank(${titles.searchVector}, ${tsQuery})
        + word_similarity(${text}, ${titles.searchName}))`;
      const rows = await this.db
        .select(cardColumns)
        .from(titles)
        .where(
          and(
            this.visible(ratings),
            or(
              sql`${titles.searchVector} @@ ${tsQuery}`,
              contains,
              sql`${text} <% ${titles.searchName}`,
            ),
          ),
        )
        .orderBy(desc(rank), desc(titles.publishedAt), asc(titles.id))
        .limit(limit + 1)
        .offset(offset);
      const more = rows.length > limit;
      return { items: rows.slice(0, limit), nextOffset: more ? offset + limit : null };
    });
  }

  async detail(id: string, ratings: AgeRating[]) {
    const title = await this.cache.get(`title:${id}`, () => loadTitleDetail(this.db, id));
    if (!title || !title.publishedAt || !ratings.includes(title.rating)) throw notFound();
    const { publishedAt: _p, createdAt: _c, updatedAt: _u, ...visible } = title;
    return visible;
  }

  genres() {
    return this.cache.get("genres", () =>
      this.db.select(genreColumns).from(genres).orderBy(asc(genres.name)),
    );
  }
}
