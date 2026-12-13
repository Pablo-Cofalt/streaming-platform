import type { TokenStore } from "@streaming/api-client";
import * as SecureStore from "expo-secure-store";

const REFRESH_TOKEN = "mira.refreshToken";
const LAST_PROFILE = "mira.lastProfileId";

// Keychain / Android Keystore. AFTER_FIRST_UNLOCK lets the app renew the session in
// the background; THIS_DEVICE_ONLY keeps the token out of backups and device transfers.
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const tokenStore: TokenStore = {
  get: () => SecureStore.getItemAsync(REFRESH_TOKEN, options),
  set: (token) => SecureStore.setItemAsync(REFRESH_TOKEN, token, options),
  clear: async () => {
    await Promise.all([
      SecureStore.deleteItemAsync(REFRESH_TOKEN, options),
      SecureStore.deleteItemAsync(LAST_PROFILE, options),
    ]);
  },
};

export const lastProfile = {
  get: () => SecureStore.getItemAsync(LAST_PROFILE, options),
  set: (id: string) => SecureStore.setItemAsync(LAST_PROFILE, id, options),
};
