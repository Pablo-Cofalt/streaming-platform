/** Business limits shared by the API (validation) and the apps (instant form feedback). */
export const limits = {
  password: { min: 8, max: 128 },
  email: { max: 254 },
  profileName: { max: 30 },
  deviceName: { max: 60 },
  /** Profiles per account. */
  profiles: 5,
  /** Signed-in devices per account; the least recently used is signed out beyond this. */
  sessions: 10,
} as const;

export const deviceTypes = ["tv", "mobile", "tablet", "web"] as const;
export type DeviceType = (typeof deviceTypes)[number];

export const platforms = ["android", "ios", "androidtv", "tvos", "web", "tizen", "webos"] as const;
export type Platform = (typeof platforms)[number];

/** Avatar ids: lowercase letters, digits and dashes (they name bundled images, never paths). */
export const AVATAR_PATTERN = /^[a-z0-9-]{1,40}$/;
