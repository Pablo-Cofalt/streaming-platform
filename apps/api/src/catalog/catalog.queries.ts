import { asc, eq, inArray } from "drizzle-orm";
import type { Database } from "../database/database.module.js";
import { episodes, genres, seasons, titleGenres, titles } from "../database/schema.js";

/** Columns of a poster in a row (titleCard in catalog.schemas.ts). */
export const cardColumns = {
  id: titles.id,
  kind: titles.kind,
  slug: titles.slug,
  name: titles.name,
  year: titles.year,
  rating: titles.rating,
  posterUrl: titles.posterUrl,
  backdropUrl: titles.backdropUrl,
};

export const genreColumns = { id: genres.id, slug: genres.slug, name: genres.name };

/** A title with genres, seasons and episodes, published or not. Null if it doesn't exist. */
export async function loadTitleDetail(db: Database, id: string) {
  const [title] = await db
    .select({
      ...cardColumns,
      synopsis: titles.synopsis,
      runtimeMinutes: titles.runtimeMinutes,
      publishedAt: titles.publishedAt,
      createdAt: titles.createdAt,
      updatedAt: titles.updatedAt,
    })
    .from(titles)
    .where(eq(titles.id, id));
  if (!title) return null;

  const [titleGenreRows, seasonRows] = await Promise.all([
    db
      .select(genreColumns)
      .from(titleGenres)
      .innerJoin(genres, eq(genres.id, titleGenres.genreId))
      .where(eq(titleGenres.titleId, id))
      .orderBy(asc(genres.name)),
    db
      .select({ id: seasons.id, number: seasons.number, name: seasons.name })
      .from(seasons)
      .where(eq(seasons.titleId, id))
      .orderBy(asc(seasons.number)),
  ]);

  const episodeRows = seasonRows.length
    ? await db
        .select({
          id: episodes.id,
          seasonId: episodes.seasonId,
          number: episodes.number,
          name: episodes.name,
          synopsis: episodes.synopsis,
          runtimeMinutes: episodes.runtimeMinutes,
          stillUrl: episodes.stillUrl,
        })
        .from(episodes)
        .where(
          inArray(
            episodes.seasonId,
            seasonRows.map((s) => s.id),
          ),
        )
        .orderBy(asc(episodes.number))
    : [];

  return {
    ...title,
    genres: titleGenreRows,
    seasons: seasonRows.map((s) => ({
      ...s,
      episodes: episodeRows
        .filter((e) => e.seasonId === s.id)
        .map(({ seasonId: _seasonId, ...e }) => e),
    })),
  };
}
