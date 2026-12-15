/**
 * Age ratings, Argentine scale (INCAA): ATP = suitable for all audiences.
 * Ordered from least to most restricted; other countries can map onto it later (#2, #27).
 */
export const ageRatings = ["atp", "13", "16", "18"] as const;
export type AgeRating = (typeof ageRatings)[number];

export const ageRatingLabels: Record<AgeRating, string> = {
  atp: "ATP",
  "13": "+13",
  "16": "+16",
  "18": "+18",
};

/** Highest rating a kids profile may see. */
export const KIDS_MAX_RATING: AgeRating = "atp";

/** Ratings visible to a profile: kids profiles only see ATP. */
export function allowedRatings(profile: { isKids: boolean }): AgeRating[] {
  return profile.isKids
    ? ageRatings.slice(0, ageRatings.indexOf(KIDS_MAX_RATING) + 1)
    : [...ageRatings];
}

export const titleKinds = ["movie", "series"] as const;
export type TitleKind = (typeof titleKinds)[number];

export const catalogLimits = {
  titleName: { max: 120 },
  synopsis: { max: 2000 },
  genreName: { max: 40 },
  railName: { max: 60 },
  /** Titles in one home row. */
  railItems: 40,
  imageUrl: { max: 500 },
  /** Page size for title listings. */
  page: { default: 24, max: 60 },
} as const;

/** URL-safe identifiers for titles and genres: lowercase letters, digits and dashes. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
