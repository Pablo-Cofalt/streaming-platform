interface HasId {
  id: string;
}

/**
 * Which profile to enter after signing in or launching, or null to show the picker.
 * - One profile: straight in, there is nothing to choose.
 * - TV: the family shares it, so always ask "¿Quién está mirando?".
 * - Phone/tablet: personal, so reuse the last profile chosen here if it still exists.
 */
export function initialProfile<P extends HasId>(
  profiles: readonly P[],
  options: { isTV: boolean; rememberedId: string | null },
): P | null {
  if (profiles.length === 1) return profiles[0]!;
  if (options.isTV) return null;
  return profiles.find((p) => p.id === options.rememberedId) ?? null;
}
