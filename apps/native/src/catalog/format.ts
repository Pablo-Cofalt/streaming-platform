import type { TitleDetail } from "@streaming/api-client";
import { type AgeRating, ageRatingLabels } from "@streaming/domain";

/** "1 h 33 min", "45 min". */
export function runtime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** "1 temporada", "3 temporadas". */
export function seasonCount(n: number): string {
  return `${n} ${n === 1 ? "temporada" : "temporadas"}`;
}

/** Line under a title: "1927 · +13 · 2 h 33 min" or "1936 · ATP · 1 temporada". */
export function titleFacts(
  title: Pick<TitleDetail, "year" | "rating" | "kind"> & {
    runtimeMinutes?: number | null;
    seasons?: unknown[];
  },
): string {
  const parts: string[] = [];
  if (title.year) parts.push(String(title.year));
  parts.push(ageRatingLabels[title.rating as AgeRating]);
  if (title.kind === "series") {
    if (title.seasons?.length) parts.push(seasonCount(title.seasons.length));
    else parts.push("Serie");
  } else if (title.runtimeMinutes) {
    parts.push(runtime(title.runtimeMinutes));
  }
  return parts.join(" · ");
}

/** "Temporada 1", or its own name when it has one. */
export function seasonLabel(season: { number: number; name: string | null }): string {
  return season.name?.trim() || `Temporada ${season.number}`;
}

/** Columns that fit in a width, at least two. */
export function columnsFor(width: number, itemWidth: number, gap: number): number {
  return Math.max(2, Math.floor((width + gap) / (itemWidth + gap)));
}

/** Stable placeholder color index for artwork that hasn't loaded yet. */
export function placeholderIndex(id: string, count: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash) % count;
}
