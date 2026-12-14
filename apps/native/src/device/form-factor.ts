import type { DeviceType, Platform as ApiPlatform } from "@streaming/domain";
import { limits } from "@streaming/domain";

export type FormFactor = "tv" | "tablet" | "mobile";

/** TV by platform, tablet when the short side has room for a two-pane layout. */
export function formFactor(isTV: boolean, width: number, height: number): FormFactor {
  if (isTV) return "tv";
  return Math.min(width, height) >= 600 ? "tablet" : "mobile";
}

export interface DeviceFacts {
  os: string;
  isTV: boolean;
  formFactor: FormFactor;
  /** User-visible device name, if the OS gives one ("Living room TV", "Pixel 8"). */
  deviceName?: string | null;
  modelName?: string | null;
}

/** How this device appears in the account's device list. */
export function deviceInfo(facts: DeviceFacts): {
  name: string;
  type: DeviceType;
  platform: ApiPlatform;
} {
  const fallback = facts.isTV ? "TV" : facts.formFactor === "tablet" ? "Tablet" : "Celular";
  const name = (facts.deviceName || facts.modelName || fallback)
    .trim()
    .slice(0, limits.deviceName.max);
  const platform: ApiPlatform =
    facts.os === "ios"
      ? facts.isTV
        ? "tvos"
        : "ios"
      : facts.os === "android"
        ? facts.isTV
          ? "androidtv"
          : "android"
        : "web";
  return { name: name || fallback, type: facts.formFactor, platform };
}
