import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./errors.js";
import { createMiraClient, type TokenStore } from "./index.js";

const device = { name: "TV", type: "tv", platform: "androidtv" } as const;
const account = { id: "a", email: "ana@mira.test", createdAt: "2026-01-01T00:00:00.000Z" };

/** In-memory stand-in for the API's auth rules: rotating refresh tokens, 15-minute access. */
function fakeApi() {
  const s = {
    n: 0,
    refreshToken: "",
    valid: new Set<string>(),
    refreshCalls: 0,
    offline: false,
    seen: [] as { path: string; auth: string | null; body: string }[],
  };
  const tokens = () => {
    s.n += 1;
    s.refreshToken = `refresh-${s.n}`;
    s.valid.add(`access-${s.n}`);
    return {
      accessToken: `access-${s.n}`,
      accessTokenExpiresIn: 900,
      refreshToken: s.refreshToken,
    };
  };
  const json = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", ...headers },
    });

  const fetch = vi.fn(async (req: Request) => {
    if (s.offline) throw new TypeError("Network request failed");
    const path = new URL(req.url).pathname.replace(/^\/v1/, "");
    const body = req.body ? await req.text() : "";
    const auth = req.headers.get("authorization");
    s.seen.push({ path, auth, body });
    const authed = auth?.startsWith("Bearer ") && s.valid.has(auth.slice(7));
    const unauthenticated = () => json(401, { code: "UNAUTHENTICATED", message: "x" });

    switch (`${req.method} ${path}`) {
      case "POST /auth/login": {
        const { password } = JSON.parse(body);
        if (password === "slow down")
          return json(429, { code: "TOO_MANY_REQUESTS" }, { "retry-after": "120" });
        if (password !== "right") return json(401, { code: "INVALID_CREDENTIALS", message: "x" });
        return json(200, { account, profiles: [], tokens: tokens() });
      }
      case "POST /auth/refresh": {
        s.refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 5));
        if (JSON.parse(body).refreshToken !== s.refreshToken) return unauthenticated();
        return json(200, tokens());
      }
      case "GET /profiles":
        return authed ? json(200, []) : unauthenticated();
      case "POST /profiles":
        return authed ? json(201, { ...JSON.parse(body), id: "p" }) : unauthenticated();
      case "POST /auth/logout":
        return authed ? new Response(null, { status: 204 }) : unauthenticated();
      default:
        return json(404, { code: "NOT_FOUND" });
    }
  });
  return { s, fetch };
}

function memoryStore(initial: string | null = null): TokenStore & { value: string | null } {
  return {
    value: initial,
    async get() {
      return this.value;
    },
    async set(t) {
      this.value = t;
    },
    async clear() {
      this.value = null;
    },
  };
}

function setup(opts: { baseUrl?: string; token?: string | null } = {}) {
  const server = fakeApi();
  const store = memoryStore(opts.token ?? null);
  let time = 0;
  const onSessionEnded = vi.fn();
  const mira = createMiraClient({
    baseUrl: opts.baseUrl ?? "https://api.mira.test",
    tokenStore: store,
    fetch: server.fetch as unknown as typeof fetch,
    now: () => time,
    onSessionEnded,
  });
  const advance = (seconds: number) => (time += seconds * 1000);
  const login = () => mira.auth.login({ email: "ana@mira.test", password: "right", device });
  return { mira, server, store, advance, onSessionEnded, login };
}

describe("signing in", () => {
  it("keeps the refresh token in the store and sends the access token", async () => {
    const { mira, server, store, login } = setup();
    expect(await login()).toEqual({ account, profiles: [] });
    expect(store.value).toBe("refresh-1");
    expect(mira.auth.isSignedIn()).toBe(true);

    await mira.call(mira.api.GET("/profiles"));
    expect(server.s.seen.at(-1)).toMatchObject({ path: "/profiles", auth: "Bearer access-1" });
  });

  it("never sends a token to public endpoints", async () => {
    const { server, login } = setup();
    await login();
    expect(server.s.seen[0]).toMatchObject({ path: "/auth/login", auth: null });
  });

  it("works with an API under a path prefix", async () => {
    const { mira, server, login } = setup({ baseUrl: "https://mira.test/v1/" });
    await login();
    await mira.call(mira.api.GET("/profiles"));
    expect(server.s.refreshCalls).toBe(0);
  });
});

describe("staying signed in", () => {
  it("renews shortly before the access token expires", async () => {
    const { mira, server, store, advance, login } = setup();
    await login();
    advance(900 - 30); // inside the 60-second margin
    await mira.call(mira.api.GET("/profiles"));
    expect(server.s.refreshCalls).toBe(1);
    expect(store.value).toBe("refresh-2");
    expect(server.s.seen.at(-1)?.auth).toBe("Bearer access-2");
  });

  it("renews only once for many simultaneous requests", async () => {
    const { mira, server, advance, login } = setup();
    await login();
    advance(1000);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => mira.call(mira.api.GET("/profiles"))),
    );
    expect(results).toHaveLength(5);
    expect(server.s.refreshCalls).toBe(1);
  });

  it("renews and retries once when the server rejects the access token, keeping the body", async () => {
    const { mira, server, login } = setup();
    await login();
    server.s.valid.clear(); // e.g. the API rotated its signing key
    const profile = await mira.call(mira.api.POST("/profiles", { body: { name: "Tomi" } }));
    expect(profile).toMatchObject({ name: "Tomi" });
    expect(server.s.refreshCalls).toBe(1);
  });

  it("resumes a saved session on launch", async () => {
    const { mira, server } = setup({ token: "refresh-0" });
    server.s.refreshToken = "refresh-0";
    expect(await mira.auth.restore()).toBe(true);
    expect(mira.auth.isSignedIn()).toBe(true);
  });

  it("doesn't wait for the slow secure store, yet never reads or clears it mid-write", async () => {
    const { mira, server, store } = setup({ token: "refresh-0" });
    server.s.refreshToken = "refresh-0";
    let finishWrite = () => {};
    const write = store.set.bind(store);
    store.set = (t) =>
      new Promise((resolve) => {
        finishWrite = () => void write(t).then(resolve);
      });

    expect(await mira.auth.restore()).toBe(true);
    expect(store.value).toBe("refresh-0"); // still writing
    expect(await mira.call(mira.api.GET("/profiles"))).toEqual([]);

    // A renewal now must use the new token, so it waits for the write.
    const renewal = mira.auth.restore();
    await new Promise((r) => setTimeout(r, 10));
    expect(server.s.refreshCalls).toBe(1);
    finishWrite();
    expect(await renewal).toBe(true);
    expect(server.s.refreshCalls).toBe(2);

    // Signing out while a write is pending leaves nothing behind.
    const pendingLogout = mira.auth.logout();
    await new Promise((r) => setTimeout(r, 10));
    expect(store.value).toBe("refresh-1"); // the renewal's write hasn't finished
    finishWrite();
    await pendingLogout;
    expect(store.value).toBeNull();
  });

  it("asks to sign in on launch when nothing is saved, without calling the API", async () => {
    const { mira, server } = setup();
    expect(await mira.auth.restore()).toBe(false);
    expect(server.fetch).not.toHaveBeenCalled();
  });
});

describe("when the session ends", () => {
  it("clears the tokens and tells the app once", async () => {
    const { mira, server, store, advance, onSessionEnded, login } = setup();
    await login();
    server.s.refreshToken = "revoked-elsewhere";
    advance(1000);
    const error = await mira.call(mira.api.GET("/profiles")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    expect((error as ApiError).message).toBe("Tu sesión terminó. Volvé a iniciar sesión.");
    expect(store.value).toBeNull();
    expect(onSessionEnded).toHaveBeenCalledTimes(1);
    expect(mira.auth.isSignedIn()).toBe(false);
  });

  it("signs out locally even when offline", async () => {
    const { mira, server, store, login } = setup();
    await login();
    server.s.offline = true;
    await mira.auth.logout();
    expect(store.value).toBeNull();
    expect(mira.auth.isSignedIn()).toBe(false);
  });
});

describe("errors", () => {
  it("come with a message ready for the user", async () => {
    const { mira } = setup();
    const error = await mira.auth
      .login({ email: "ana@mira.test", password: "wrong", device })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({
      code: "INVALID_CREDENTIALS",
      message: "El email o la contraseña no son correctos.",
    });
  });

  it("say how long to wait when rate limited", async () => {
    const { mira } = setup();
    const error = await mira.auth
      .login({ email: "ana@mira.test", password: "slow down", device })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "TOO_MANY_REQUESTS", retryAfterSeconds: 120 });
    expect((error as ApiError).message).toContain("2 minutos");
  });

  it("report no connection and keep the session for later", async () => {
    const { mira, server, store, advance, onSessionEnded, login } = setup();
    await login();
    server.s.offline = true;
    advance(1000);
    const error = await mira.call(mira.api.GET("/profiles")).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "NETWORK", status: 0 });
    expect((error as ApiError).message).toMatch(/No hay conexión/);
    expect(store.value).toBe("refresh-1");
    expect(onSessionEnded).not.toHaveBeenCalled();

    server.s.offline = false;
    await expect(mira.call(mira.api.GET("/profiles"))).resolves.toEqual([]);
  });
});
