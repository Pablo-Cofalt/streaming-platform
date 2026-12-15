import { ageRatings, catalogLimits, SLUG_PATTERN, titleKinds } from "@streaming/domain";
import { z } from "zod";

const L = catalogLimits;

// ---------- Input ----------

const slug = z
  .string()
  .max(140)
  .regex(SLUG_PATTERN, "Use lowercase letters, digits and dashes (e.g. metropolis-1927).");

/** Images are shown by every app, so only HTTPS links are accepted (no http:, data: or javascript:). */
const imageUrl = z
  .url({ protocol: /^https$/, message: "Use an https:// link." })
  .max(L.imageUrl.max)
  .nullable();

const text = (max: number) => z.string().trim().max(max);
const runtime = z.number().int().min(1).max(1000).nullable();

// Each entity has its fields without defaults (used as-is, all optional, for PATCH, so an
// edit never resets fields it doesn't mention) and a create schema that fills in defaults.

const titleFields = z.object({
  kind: z.enum(titleKinds),
  slug,
  name: text(L.titleName.max).min(1, "Enter a name."),
  synopsis: text(L.synopsis.max),
  year: z.number().int().min(1880).max(2100).nullable(),
  rating: z.enum(ageRatings),
  runtimeMinutes: runtime,
  posterUrl: imageUrl,
  backdropUrl: imageUrl,
  genreIds: z.array(z.uuid()).max(10),
});
export const titleInput = titleFields.extend({
  synopsis: titleFields.shape.synopsis.default(""),
  year: titleFields.shape.year.default(null),
  runtimeMinutes: runtime.default(null),
  posterUrl: imageUrl.default(null),
  backdropUrl: imageUrl.default(null),
  genreIds: titleFields.shape.genreIds.default([]),
});
export const titleUpdate = titleFields.omit({ kind: true }).partial();

const seasonFields = z.object({
  number: z.number().int().min(0).max(999),
  name: text(L.titleName.max).nullable(),
});
export const seasonInput = seasonFields.extend({ name: seasonFields.shape.name.default(null) });
export const seasonUpdate = seasonFields.partial();

const episodeFields = z.object({
  number: z.number().int().min(0).max(9999),
  name: text(L.titleName.max).min(1, "Enter a name."),
  synopsis: text(L.synopsis.max),
  runtimeMinutes: runtime,
  stillUrl: imageUrl,
});
export const episodeInput = episodeFields.extend({
  synopsis: episodeFields.shape.synopsis.default(""),
  runtimeMinutes: runtime.default(null),
  stillUrl: imageUrl.default(null),
});
export const episodeUpdate = episodeFields.partial();

export const genreInput = z.object({
  slug: slug.max(60),
  name: text(L.genreName.max).min(1, "Enter a name."),
});
export const genreUpdate = genreInput.partial();

const railFields = z.object({
  name: text(L.railName.max).min(1, "Enter a name."),
  position: z.number().int().min(0).max(10_000),
  published: z.boolean(),
  /** Titles in display order. Replaces the current list when given. */
  titleIds: z
    .array(z.uuid())
    .max(L.railItems)
    .refine((ids) => new Set(ids).size === ids.length, "A title can appear only once."),
});
export const railInput = railFields.extend({
  published: railFields.shape.published.default(false),
  titleIds: railFields.shape.titleIds.default([]),
});
export const railUpdate = railFields.partial();

// Query strings arrive as text.
const pageParams = {
  limit: z.coerce.number().int().min(1).max(L.page.max).default(L.page.default),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
};

/** Viewers pick a profile; its kids setting decides which ratings are shown. */
export const profileQuery = z.object({ profileId: z.uuid() });

export const titleListQuery = profileQuery.extend({
  genre: slug.max(60).optional(),
  kind: z.enum(titleKinds).optional(),
  ...pageParams,
});

export const searchQuery = profileQuery.extend({
  q: z.string().trim().min(L.searchQuery.min).max(L.searchQuery.max),
  ...pageParams,
});

export const adminTitleListQuery = z.object({
  q: z.string().trim().max(L.titleName.max).optional(),
  ...pageParams,
});

export type TitleInput = z.infer<typeof titleInput>;
export type TitleUpdate = z.infer<typeof titleUpdate>;
export type SeasonInput = z.infer<typeof seasonInput>;
export type SeasonUpdate = z.infer<typeof seasonUpdate>;
export type EpisodeInput = z.infer<typeof episodeInput>;
export type EpisodeUpdate = z.infer<typeof episodeUpdate>;
export type GenreInput = z.infer<typeof genreInput>;
export type GenreUpdate = z.infer<typeof genreUpdate>;
export type RailInput = z.infer<typeof railInput>;
export type RailUpdate = z.infer<typeof railUpdate>;
export type TitleListQuery = z.infer<typeof titleListQuery>;
export type SearchQuery = z.infer<typeof searchQuery>;
export type AdminTitleListQuery = z.infer<typeof adminTitleListQuery>;

// ---------- Output ----------

const isoDate = z.iso.datetime();

export const genreResponse = z.object({ id: z.uuid(), slug: z.string(), name: z.string() });

/** What a poster in a row needs: small on purpose, rows load dozens of them. */
export const titleCard = z.object({
  id: z.uuid(),
  kind: z.enum(titleKinds),
  slug: z.string(),
  name: z.string(),
  year: z.number().int().nullable(),
  rating: z.enum(ageRatings),
  posterUrl: z.string().nullable(),
  backdropUrl: z.string().nullable(),
});

export const episodeResponse = z.object({
  id: z.uuid(),
  number: z.number().int(),
  name: z.string(),
  synopsis: z.string(),
  runtimeMinutes: z.number().int().nullable(),
  stillUrl: z.string().nullable(),
});

export const seasonResponse = z.object({
  id: z.uuid(),
  number: z.number().int(),
  name: z.string().nullable(),
  episodes: z.array(episodeResponse),
});

export const titleDetail = titleCard.extend({
  synopsis: z.string(),
  runtimeMinutes: z.number().int().nullable(),
  genres: z.array(genreResponse),
  /** Series only, in order; empty for movies. */
  seasons: z.array(seasonResponse),
});

export const adminTitleDetail = titleDetail.extend({
  publishedAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

export const adminTitleListItem = titleCard.extend({ publishedAt: isoDate.nullable() });

export const titlePage = z.object({
  items: z.array(titleCard),
  /** Offset of the next page, or null on the last one. */
  nextOffset: z.number().int().nullable(),
});

export const adminTitlePage = z.object({
  items: z.array(adminTitleListItem),
  nextOffset: z.number().int().nullable(),
});

export const homeResponse = z.object({
  rails: z.array(z.object({ id: z.uuid(), name: z.string(), titles: z.array(titleCard) })),
});

export const railResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  position: z.number().int(),
  published: z.boolean(),
  titleIds: z.array(z.uuid()),
});

export const seasonAdminResponse = z.object({
  id: z.uuid(),
  titleId: z.uuid(),
  number: z.number().int(),
  name: z.string().nullable(),
});

export const episodeAdminResponse = episodeResponse.extend({ seasonId: z.uuid() });
