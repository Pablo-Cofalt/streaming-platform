import type { Rail, TitleCard } from "@streaming/api-client";

/**
 * The featured title for the home hero: a random one among the titles in the rows,
 * picked once per profile and app launch, so it doesn't change while browsing.
 */
const picked = new Map<string, string>();

export function pickHero(
  profileId: string,
  rails: Rail[],
  random: () => number = Math.random,
): TitleCard | null {
  const titles = new Map<string, TitleCard>();
  for (const rail of rails) for (const title of rail.titles) titles.set(title.id, title);
  if (!titles.size) return null;

  const previous = picked.get(profileId);
  if (previous && titles.has(previous)) return titles.get(previous) ?? null;

  const all = [...titles.values()];
  const choice = all[Math.min(all.length - 1, Math.floor(random() * all.length))] ?? null;
  if (choice) picked.set(profileId, choice.id);
  return choice;
}

/** Tests only. */
export function resetHeroForTests() {
  picked.clear();
}
