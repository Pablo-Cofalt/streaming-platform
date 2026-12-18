import createClient from "openapi-fetch";
import { ApiError } from "./errors.js";
import type { paths } from "./schema.js";
import type { Account, AuthResult, LoginBody, Profile, SignUpBody, Tokens } from "./types.js";

/**
 * Where the refresh token lives between app launches. Use secure storage:
 * Keychain / Android Keystore (expo-secure-store), never AsyncStorage or localStorage.
 * The access token is kept only in memory.
 */
export interface TokenStore {
  get(): Promise<string | null>;
  set(refreshToken: string): Promise<void>;
  clear(): Promise<void>;
}

export interface MiraClientOptions {
  /** API root, e.g. https://api.mira.example. */
  baseUrl: string;
  tokenStore: TokenStore;
  /** The server ended the session (signed out elsewhere, expired, revoked): show sign-in. */
  onSessionEnded?: () => void;
  /** Renew this many seconds before the access token expires. Default 60. */
  refreshMarginSeconds?: number;
  fetch?: typeof fetch;
  now?: () => number;
}

const PUBLIC_PATHS = new Set(["/auth/signup", "/auth/login", "/auth/refresh", "/health"]);

export type MiraClient = ReturnType<typeof createMiraClient>;

/**
 * Typed API client. Signed-in requests get the access token attached; it is renewed
 * before it expires, and once more after a 401, so users never see a sign-in screen
 * while they use the app. Only one renewal runs at a time: two parallel renewals with
 * the same refresh token would look like a stolen token to the API and sign the device out.
 */
export function createMiraClient(options: MiraClientOptions) {
  const baseFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  const now = options.now ?? Date.now;
  const margin = (options.refreshMarginSeconds ?? 60) * 1000;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const basePath = new URL(baseUrl).pathname.replace(/\/+$/, "");
  const store = options.tokenStore;

  let accessToken: string | null = null;
  let renewAt = 0;
  let refreshing: Promise<boolean> | null = null;
  /**
   * The last write of the refresh token. Renewals don't wait for it (the secure store is
   * slow on low-end TVs and it would delay every launch), but the next read, renewal or
   * sign-out does, so the stored token is never stale or brought back after sign-out.
   */
  let saving: Promise<void> = Promise.resolve();
  const settled = () => saving.catch(() => undefined);

  async function send(request: Request): Promise<Response> {
    try {
      return await baseFetch(request);
    } catch {
      throw ApiError.network();
    }
  }

  /** Tokens are usable at once; the returned promise ends when the store has them. */
  function applyTokens(tokens: Tokens): Promise<void> {
    accessToken = tokens.accessToken;
    renewAt = now() + tokens.accessTokenExpiresIn * 1000 - margin;
    saving = settled().then(() => store.set(tokens.refreshToken));
    return saving;
  }

  async function forget(): Promise<void> {
    accessToken = null;
    renewAt = 0;
    await settled();
    await store.clear();
  }

  /** True when signed in after the call. Network problems throw and keep the session. */
  function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        await settled();
        const refreshToken = await store.get();
        if (!refreshToken) return false;
        const response = await send(
          new Request(`${baseUrl}/auth/refresh`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ refreshToken }),
          }),
        );
        if (response.status === 401) {
          await forget();
          options.onSessionEnded?.();
          return false;
        }
        if (!response.ok) throw await ApiError.fromResponse(response);
        // Not awaited: requests can go out while the store writes the new refresh token.
        void applyTokens((await response.json()) as Tokens);
        return true;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  function withToken(request: Request): Request {
    if (accessToken) request.headers.set("authorization", `Bearer ${accessToken}`);
    return request;
  }

  async function authFetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname.slice(basePath.length);
    if (PUBLIC_PATHS.has(path)) return send(request);

    if (!accessToken || now() >= renewAt) await refresh();
    const retry = request.clone();
    const response = await send(withToken(request));
    if (response.status !== 401) return response;
    // The access token was rejected (e.g. server restarted with a new key): renew once.
    return (await refresh()) ? send(withToken(retry)) : response;
  }

  const api = createClient<paths>({ baseUrl, fetch: authFetch });

  /** Returns the data of a call, or throws ApiError. */
  async function call<T>(
    pending: Promise<{ data?: T; error?: unknown; response: Response }>,
  ): Promise<T> {
    const { data, error, response } = await pending;
    if (!response.ok) throw await ApiError.fromResponse(response, error);
    return data as T;
  }

  async function startSession(
    result: AuthResult,
  ): Promise<{ account: Account; profiles: Profile[] }> {
    await applyTokens(result.tokens);
    return { account: result.account, profiles: result.profiles };
  }

  const auth = {
    async signUp(body: SignUpBody) {
      return startSession(await call(api.POST("/auth/signup", { body })));
    },

    async login(body: LoginBody) {
      return startSession(await call(api.POST("/auth/login", { body })));
    },

    /**
     * On app launch: resumes the saved session. False means show sign-in.
     * Throws ApiError NETWORK when offline, keeping the session for later.
     */
    restore(): Promise<boolean> {
      return refresh();
    },

    /** Signs out this device. Local tokens are dropped even if the server can't be reached. */
    async logout(): Promise<void> {
      try {
        if (accessToken) await call(api.POST("/auth/logout"));
      } catch {
        // Best effort: the session expires on the server anyway.
      } finally {
        await forget();
      }
    },

    isSignedIn: () => accessToken !== null,
  };

  return { api, call, auth };
}
