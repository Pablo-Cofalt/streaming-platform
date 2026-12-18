import type { Rail } from "@streaming/api-client";
import { beforeEach, describe, expect, it } from "vitest";
import { columnsFor, placeholderIndex, runtime, seasonLabel, titleFacts } from "./format";
import { pickHero, resetHeroForTests } from "./hero";
import { QueryCache } from "./query-cache";

const card = (id: string) => ({
  id,
  kind: "movie" as const,
  slug: id,
  name: id,
  year: 1950,
  rating: "atp" as const,
  posterUrl: null,
  backdropUrl: null,
});
const rails = (...ids: string[][]): Rail[] =>
  ids.map((titles, i) => ({ id: `r${i}`, name: `Fila ${i}`, titles: titles.map(card) }));

describe("format", () => {
  it("writes runtimes the way people say them", () => {
    expect(runtime(45)).toBe("45 min");
    expect(runtime(60)).toBe("1 h");
    expect(runtime(153)).toBe("2 h 33 min");
  });

  it("joins the facts under a title", () => {
    expect(titleFacts({ kind: "movie", year: 1927, rating: "13", runtimeMinutes: 153 })).toBe(
      "1927 · +13 · 2 h 33 min",
    );
    expect(titleFacts({ kind: "series", year: 1936, rating: "atp", seasons: [{}] })).toBe(
      "1936 · ATP · 1 temporada",
    );
    expect(titleFacts({ kind: "series", year: null, rating: "18", seasons: [] })).toBe(
      "+18 · Serie",
    );
  });

  it("names seasons", () => {
    expect(seasonLabel({ number: 2, name: null })).toBe("Temporada 2");
    expect(seasonLabel({ number: 1, name: "Capítulos" })).toBe("Capítulos");
  });

  it("fits columns in the width, never fewer than two", () => {
    expect(columnsFor(300, 112, 12)).toBe(2);
    expect(columnsFor(400, 112, 12)).toBe(3);
    expect(columnsFor(100, 112, 12)).toBe(2);
  });

  it("gives each title the same placeholder every time", () => {
    const a = placeholderIndex("abc", 8);
    expect(placeholderIndex("abc", 8)).toBe(a);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(8);
  });
});

describe("pickHero", () => {
  beforeEach(resetHeroForTests);

  it("picks among all titles, each once", () => {
    expect(pickHero("p", rails(["a", "b"], ["b", "c"]), () => 0.99)?.id).toBe("c");
  });

  it("keeps the same pick for the profile while the app runs", () => {
    expect(pickHero("p", rails(["a", "b"]), () => 0)?.id).toBe("a");
    expect(pickHero("p", rails(["a", "b"]), () => 0.99)?.id).toBe("a");
    expect(pickHero("other", rails(["a", "b"]), () => 0.99)?.id).toBe("b");
  });

  it("picks again when the title is gone, and handles an empty home", () => {
    pickHero("p", rails(["a"]), () => 0);
    expect(pickHero("p", rails(["b"]), () => 0)?.id).toBe("b");
    expect(pickHero("p", rails([]), () => 0)).toBeNull();
  });
});

describe("QueryCache", () => {
  it("shares a request in flight and serves it from memory after", async () => {
    let now = 0;
    const cache = new QueryCache(1000, 10, () => now);
    let calls = 0;
    const load = async () => ++calls;
    const [a, b] = await Promise.all([cache.fetch("k", load), cache.fetch("k", load)]);
    expect([a, b, calls]).toEqual([1, 1, 1]);
    expect(cache.peek("k")).toBe(1);
    expect(cache.isFresh("k")).toBe(true);
    now = 1000;
    expect(cache.isFresh("k")).toBe(false);
    expect(cache.peek("k")).toBe(1);
  });

  it("keeps errors out of the cache", async () => {
    const cache = new QueryCache(1000, 10);
    await expect(cache.fetch("k", () => Promise.reject(new Error("x")))).rejects.toThrow();
    expect(cache.peek("k")).toBeUndefined();
    expect(await cache.fetch("k", async () => 2)).toBe(2);
  });

  it("drops the oldest entries past the limit", async () => {
    const cache = new QueryCache(1000, 2);
    for (const k of ["a", "b", "c"]) await cache.fetch(k, async () => k);
    expect(cache.peek("a")).toBeUndefined();
    expect(cache.peek("c")).toBe("c");
  });
});
