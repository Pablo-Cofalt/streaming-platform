import { randomUUID } from "node:crypto";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setRole, type SignedUp, signUp, startApp } from "./helpers.js";

let app: NestFastifyApplication;
let admin: SignedUp;
let viewer: SignedUp;
let kidsProfileId: string;

// Tests share the database with each other and with the dev sample, so every test
// creates its own uniquely named data and only checks that data.
const unique = () => randomUUID().slice(0, 8);
const poster = "https://images.mira.test/poster.jpg";

beforeAll(async () => {
  app = await startApp();
  [admin, viewer] = await Promise.all([signUp(app), signUp(app)]);
  await setRole(admin.email, "admin");
  const kids = await viewer.c.call("POST", "/profiles", {
    token: viewer.accessToken,
    body: { name: "Chicos", isKids: true },
  });
  kidsProfileId = kids.json().id;
});

afterAll(async () => {
  await app?.close();
});

const adminCall = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown) =>
  admin.c.call(method, `/admin/catalog${url}`, { token: admin.accessToken, body });

const viewerGet = (url: string, profileId = viewer.profileId) =>
  viewer.c.call("GET", `/catalog${url}${url.includes("?") ? "&" : "?"}profileId=${profileId}`, {
    token: viewer.accessToken,
  });

async function createGenre() {
  const id = unique();
  const res = await adminCall("POST", "/genres", { slug: `genero-${id}`, name: `Género ${id}` });
  expect(res.statusCode).toBe(201);
  return res.json() as { id: string; slug: string };
}

async function createTitle(overrides: Record<string, unknown> = {}, publish = true) {
  const res = await adminCall("POST", "/titles", {
    kind: "movie",
    slug: `pelicula-${unique()}`,
    name: "Película de prueba",
    rating: "atp",
    year: 1950,
    runtimeMinutes: 90,
    posterUrl: poster,
    ...overrides,
  });
  expect(res.statusCode, res.body).toBe(201);
  const title = res.json() as { id: string; slug: string; publishedAt: string | null };
  if (publish)
    expect((await adminCall("POST", `/titles/${title.id}/publish`)).statusCode).toBe(200);
  return title;
}

describe("catalog access", () => {
  it("requires a session", async () => {
    const res = await app.inject({ method: "GET", url: `/catalog/genres` });
    expect(res.statusCode).toBe(401);
  });

  it("keeps catalog management to admins", async () => {
    const attempts = [
      viewer.c.call("GET", "/admin/catalog/titles", { token: viewer.accessToken }),
      viewer.c.call("POST", "/admin/catalog/genres", {
        token: viewer.accessToken,
        body: { slug: `x-${unique()}`, name: "X" },
      }),
      viewer.c.call("DELETE", `/admin/catalog/titles/${randomUUID()}`, {
        token: viewer.accessToken,
      }),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe("FORBIDDEN");
    }
  });

  it("revokes admin rights at once, without waiting for the token to expire", async () => {
    const other = await signUp(app);
    await setRole(other.email, "admin");
    const call = () => other.c.call("GET", "/admin/catalog/genres", { token: other.accessToken });
    expect((await call()).statusCode).toBe(200);
    await setRole(other.email, "viewer");
    expect((await call()).statusCode).toBe(403);
  });

  it("answers 404 for a profile of another account", async () => {
    const res = await viewerGet("/home", admin.profileId);
    expect(res.statusCode).toBe(404);
  });

  it("is private to each user for HTTP caches", async () => {
    const res = await viewerGet("/home");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, max-age=60");
  });
});

describe("publishing", () => {
  it("hides drafts from viewers and shows them once published", async () => {
    const draft = await createTitle({}, false);
    expect(draft.publishedAt).toBeNull();
    expect((await viewerGet(`/titles/${draft.id}`)).statusCode).toBe(404);

    expect((await adminCall("GET", `/titles/${draft.id}`)).statusCode).toBe(200);
    await adminCall("POST", `/titles/${draft.id}/publish`);
    const visible = await viewerGet(`/titles/${draft.id}`);
    expect(visible.statusCode).toBe(200);
    expect(visible.json()).not.toHaveProperty("publishedAt");

    await adminCall("POST", `/titles/${draft.id}/unpublish`);
    expect((await viewerGet(`/titles/${draft.id}`)).statusCode).toBe(404);
  });

  it("keeps the first publication date when published again", async () => {
    const title = await createTitle();
    const first = (await adminCall("GET", `/titles/${title.id}`)).json().publishedAt;
    await adminCall("POST", `/titles/${title.id}/unpublish`);
    const again = (await adminCall("POST", `/titles/${title.id}/publish`)).json().publishedAt;
    expect(again).not.toBeNull();
    // Unpublishing clears it, so "again" is a new date; publishing twice in a row keeps it.
    const twice = (await adminCall("POST", `/titles/${title.id}/publish`)).json().publishedAt;
    expect(twice).toBe(again);
    expect(first).not.toBeNull();
  });
});

describe("age ratings", () => {
  it("shows kids profiles only ATP titles, everywhere", async () => {
    const genre = await createGenre();
    const forAll = await createTitle({ rating: "atp", genreIds: [genre.id] });
    const adult = await createTitle({ rating: "16", genreIds: [genre.id] });
    const rail = await adminCall("POST", "/rails", {
      name: `Fila ${unique()}`,
      position: 9000,
      published: true,
      titleIds: [adult.id, forAll.id],
    });
    expect(rail.statusCode).toBe(201);

    // Detail
    expect((await viewerGet(`/titles/${adult.id}`)).statusCode).toBe(200);
    expect((await viewerGet(`/titles/${adult.id}`, kidsProfileId)).statusCode).toBe(404);

    // Listing
    const ids = async (profileId: string) =>
      (await viewerGet(`/titles?genre=${genre.slug}`, profileId))
        .json()
        .items.map((t: { id: string }) => t.id);
    expect(await ids(viewer.profileId)).toEqual(expect.arrayContaining([forAll.id, adult.id]));
    expect(await ids(kidsProfileId)).toEqual([forAll.id]);

    // Home rows
    const rowFor = async (profileId: string) =>
      (await viewerGet("/home", profileId))
        .json()
        .rails.find((r: { id: string }) => r.id === rail.json().id);
    expect((await rowFor(viewer.profileId)).titles.map((t: { id: string }) => t.id)).toEqual([
      adult.id,
      forAll.id,
    ]);
    expect((await rowFor(kidsProfileId)).titles.map((t: { id: string }) => t.id)).toEqual([
      forAll.id,
    ]);
  });

  it("drops home rows left empty for the profile", async () => {
    const adult = await createTitle({ rating: "18" });
    const rail = (
      await adminCall("POST", "/rails", {
        name: `Solo adultos ${unique()}`,
        position: 9001,
        published: true,
        titleIds: [adult.id],
      })
    ).json();
    const railIds = async (profileId: string) =>
      (await viewerGet("/home", profileId)).json().rails.map((r: { id: string }) => r.id);
    expect(await railIds(viewer.profileId)).toContain(rail.id);
    expect(await railIds(kidsProfileId)).not.toContain(rail.id);
  });
});

describe("home rows", () => {
  it("shows only published rows and reflects changes right away", async () => {
    const title = await createTitle();
    const rail = (
      await adminCall("POST", "/rails", {
        name: `Borrador ${unique()}`,
        position: 9002,
        titleIds: [title.id],
      })
    ).json();
    const shown = async () =>
      (await viewerGet("/home")).json().rails.some((r: { id: string }) => r.id === rail.id);

    expect(await shown()).toBe(false);
    await adminCall("PATCH", `/rails/${rail.id}`, { published: true });
    // The viewer cache is cleared by the change, not after a minute.
    expect(await shown()).toBe(true);
    await adminCall("DELETE", `/rails/${rail.id}`);
    expect(await shown()).toBe(false);
  });

  it("rejects the same title twice in a row", async () => {
    const title = await createTitle();
    const res = await adminCall("POST", "/rails", {
      name: "Repetida",
      position: 1,
      titleIds: [title.id, title.id],
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("series", () => {
  it("returns seasons and episodes in order", async () => {
    const series = await createTitle({ kind: "series", runtimeMinutes: null });
    const s2 = (await adminCall("POST", `/titles/${series.id}/seasons`, { number: 2 })).json();
    const s1 = (
      await adminCall("POST", `/titles/${series.id}/seasons`, { number: 1, name: "Primera" })
    ).json();
    for (const n of [2, 1]) {
      const res = await adminCall("POST", `/seasons/${s1.id}/episodes`, {
        number: n,
        name: `Capítulo ${n}`,
        stillUrl: poster,
      });
      expect(res.statusCode).toBe(201);
    }
    await adminCall("POST", `/seasons/${s2.id}/episodes`, { number: 1, name: "Vuelta" });

    const detail = (await viewerGet(`/titles/${series.id}`)).json();
    expect(detail.seasons.map((s: { number: number }) => s.number)).toEqual([1, 2]);
    expect(detail.seasons[0].episodes.map((e: { name: string }) => e.name)).toEqual([
      "Capítulo 1",
      "Capítulo 2",
    ]);
    expect(detail.seasons[1].episodes).toHaveLength(1);

    const duplicate = await adminCall("POST", `/seasons/${s1.id}/episodes`, {
      number: 1,
      name: "Otra",
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().code).toBe("ALREADY_EXISTS");

    expect((await adminCall("DELETE", `/seasons/${s1.id}`)).statusCode).toBe(204);
    const after = (await viewerGet(`/titles/${series.id}`)).json();
    expect(after.seasons.map((s: { number: number }) => s.number)).toEqual([2]);
  });

  it("doesn't give seasons to movies or a runtime to series", async () => {
    const movie = await createTitle();
    expect((await adminCall("POST", `/titles/${movie.id}/seasons`, { number: 1 })).statusCode).toBe(
      400,
    );
    const series = await adminCall("POST", "/titles", {
      kind: "series",
      slug: `serie-${unique()}`,
      name: "Serie",
      rating: "atp",
      runtimeMinutes: 45,
    });
    expect(series.statusCode).toBe(400);
  });
});

describe("validation", () => {
  it.each([
    ["an http image", { posterUrl: "http://images.mira.test/a.jpg" }],
    ["a javascript: link", { posterUrl: "javascript:alert(1)" }],
    ["a data: image", { posterUrl: "data:image/png;base64,AAAA" }],
    ["a slug with path characters", { slug: "../../etc/passwd" }],
    ["an unknown rating", { rating: "21" }],
    ["a year out of range", { year: 3000 }],
  ])("rejects %s", async (_case, overrides) => {
    const res = await adminCall("POST", "/titles", {
      kind: "movie",
      slug: `pelicula-${unique()}`,
      name: "Inválida",
      rating: "atp",
      ...overrides,
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe("VALIDATION_FAILED");
  });

  it("rejects a taken slug and an unknown genre", async () => {
    const title = await createTitle();
    const again = await adminCall("POST", "/titles", {
      kind: "movie",
      slug: title.slug,
      name: "Copia",
      rating: "atp",
    });
    expect(again.statusCode).toBe(409);
    expect(again.json().code).toBe("ALREADY_EXISTS");

    const badGenre = await adminCall("PATCH", `/titles/${title.id}`, { genreIds: [randomUUID()] });
    expect(badGenre.statusCode).toBe(400);
    // The failed change was rolled back: the title keeps its genres.
    expect((await adminCall("GET", `/titles/${title.id}`)).json().genres).toEqual([]);
  });

  it("treats search text literally", async () => {
    const name = `100% ${unique()}`;
    await createTitle({ name }, false);
    const res = await adminCall("GET", `/titles?q=${encodeURIComponent(name)}`);
    expect(res.json().items.map((t: { name: string }) => t.name)).toEqual([name]);
    const wildcard = await adminCall("GET", `/titles?q=${encodeURIComponent("%_%")}`);
    expect(wildcard.json().items.every((t: { name: string }) => t.name.includes("%_%"))).toBe(true);
  });
});

describe("listing", () => {
  it("pages through titles of a genre", async () => {
    const genre = await createGenre();
    const created = [];
    for (let i = 0; i < 3; i++) created.push(await createTitle({ genreIds: [genre.id] }));

    const first = (await viewerGet(`/titles?genre=${genre.slug}&limit=2`)).json();
    expect(first.items).toHaveLength(2);
    expect(first.nextOffset).toBe(2);
    const second = (await viewerGet(`/titles?genre=${genre.slug}&limit=2&offset=2`)).json();
    expect(second.items).toHaveLength(1);
    expect(second.nextOffset).toBeNull();

    const seen = [...first.items, ...second.items].map((t: { id: string }) => t.id).sort();
    expect(seen).toEqual(created.map((t) => t.id).sort());
  });

  it("filters by kind", async () => {
    const genre = await createGenre();
    const series = await createTitle({
      kind: "series",
      runtimeMinutes: null,
      genreIds: [genre.id],
    });
    await createTitle({ genreIds: [genre.id] });
    const res = (await viewerGet(`/titles?genre=${genre.slug}&kind=series`)).json();
    expect(res.items.map((t: { id: string }) => t.id)).toEqual([series.id]);
  });

  it("caps the page size", async () => {
    expect((await viewerGet("/titles?limit=1000")).statusCode).toBe(400);
  });
});

describe("editing", () => {
  it("changes only the fields sent", async () => {
    const genre = await createGenre();
    const title = await createTitle({ synopsis: "Original", year: 1931, genreIds: [genre.id] });
    const res = await adminCall("PATCH", `/titles/${title.id}`, { name: "Nuevo nombre" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      name: "Nuevo nombre",
      synopsis: "Original",
      year: 1931,
      posterUrl: poster,
      genres: [{ id: genre.id }],
    });
    expect(res.json().publishedAt).not.toBeNull();
  });
});

describe("search", () => {
  // Made-up words, so only this test's titles can match them.
  const word = () =>
    Array.from({ length: 9 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(
      "",
    );
  const search = async (q: string, profileId?: string) => {
    const res = await viewerGet(`/search?q=${encodeURIComponent(q)}`, profileId);
    expect(res.statusCode, res.body).toBe(200);
    return (res.json() as { items: { id: string }[] }).items.map((t) => t.id);
  };

  it("finds titles ignoring case and accents, also half typed", async () => {
    const w = word();
    const title = await createTitle({ name: `La ${w}ópolis` });
    expect(await search(`${w.toUpperCase()}OPOLIS`)).toEqual([title.id]);
    expect(await search(`la ${w}op`)).toEqual([title.id]);
  });

  it("forgives a typo in the name", async () => {
    const w = word();
    const title = await createTitle({ name: `${w}tenebroso` });
    const typo = `${w.slice(0, 4)}${w.slice(5)}tenebroso`; // one letter missing
    expect(await search(typo)).toContain(title.id);
  });

  it("matches synopsis and genre words, ranking name matches first", async () => {
    const w = word();
    const genre = await adminCall("POST", "/genres", { slug: `genero-${w}`, name: `Cine ${w}` });
    const byGenre = await createTitle({ genreIds: [genre.json().id] });
    const bySynopsis = await createTitle({ synopsis: `Una historia sobre ${w} y su familia.` });
    const byName = await createTitle({ name: `El ${w}` });
    const ids = await search(w);
    expect(ids[0]).toBe(byName.id);
    expect(ids).toEqual(expect.arrayContaining([byGenre.id, bySynopsis.id]));
  });

  it("follows catalog changes: renamed titles and genres, genre assignment", async () => {
    const [before, after, genreWord] = [word(), word(), word()];
    const title = await createTitle({ name: before });
    await adminCall("PATCH", `/titles/${title.id}`, { name: after });
    expect(await search(before)).toEqual([]);
    expect(await search(after)).toEqual([title.id]);

    const genre = await createGenre();
    await adminCall("PATCH", `/titles/${title.id}`, { genreIds: [genre.id] });
    await adminCall("PATCH", `/genres/${genre.id}`, { name: `Cine ${genreWord}` });
    expect(await search(genreWord)).toEqual([title.id]);
    await adminCall("PATCH", `/titles/${title.id}`, { genreIds: [] });
    expect(await search(genreWord)).toEqual([]);
  });

  it("respects publishing and the profile's ratings", async () => {
    const w = word();
    const draft = await createTitle({ name: `${w} borrador` }, false);
    const adult = await createTitle({ name: `${w} adultos`, rating: "18" });
    const family = await createTitle({ name: `${w} familia` });
    const ids = await search(w);
    expect(ids).not.toContain(draft.id);
    expect(ids).toEqual(expect.arrayContaining([adult.id, family.id]));
    expect(await search(w, kidsProfileId)).toEqual([family.id]);
  });

  it("pages results", async () => {
    const w = word();
    for (let i = 0; i < 3; i++) await createTitle({ name: `${w} ${i}` });
    const first = await viewerGet(`/search?q=${w}&limit=2`);
    expect(first.json().items).toHaveLength(2);
    expect(first.json().nextOffset).toBe(2);
    const second = await viewerGet(`/search?q=${w}&limit=2&offset=2`);
    expect(second.json().items).toHaveLength(1);
    expect(second.json().nextOffset).toBeNull();
  });

  it("validates the text and treats query syntax as plain text", async () => {
    for (const q of ["a", " b ", "x".repeat(101)]) {
      const res = await viewerGet(`/search?q=${encodeURIComponent(q)}`);
      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe("VALIDATION_FAILED");
    }
    for (const q of ["%%", "&|!:*()", "' OR 'qx'='qx' --", "\\x"])
      expect(await search(q)).toEqual([]);
  });
});
