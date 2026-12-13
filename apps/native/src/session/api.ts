import { createMiraClient } from "@streaming/api-client";
import { tokenStore } from "./storage";

const baseUrl = process.env.EXPO_PUBLIC_API_URL;
if (!baseUrl) {
  throw new Error("EXPO_PUBLIC_API_URL is not set. Copy apps/native/.env.example to .env.");
}
// Release builds talk to the API only over HTTPS: tokens must never travel in clear text.
// EXPO_PUBLIC_LOCAL_HTTP is for testing on a device against this computer (see README).
if (!__DEV__ && !baseUrl.startsWith("https://") && process.env.EXPO_PUBLIC_LOCAL_HTTP !== "1") {
  throw new Error("EXPO_PUBLIC_API_URL must use https:// in release builds.");
}

let onSessionEnded: () => void = () => {};

/** One client for the whole app; the session provider subscribes to session ends. */
export const mira = createMiraClient({
  baseUrl,
  tokenStore,
  onSessionEnded: () => onSessionEnded(),
});

export function setSessionEndedHandler(handler: () => void) {
  onSessionEnded = handler;
}
