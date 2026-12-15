import { describe, expect, it, vi } from "vitest";
import { TtlCache } from "./cache.js";

function setup(ttlMs = 1000, max = 3) {
  let now = 0;
  const cache = new TtlCache(ttlMs, max, () => now);
  return { cache, tick: (ms: number) => (now += ms) };
}

describe("TtlCache", () => {
  it("serves a value until it expires", async () => {
    const { cache, tick } = setup();
    const load = vi.fn(async () => "home");
    expect(await cache.get("home", load)).toBe("home");
    tick(999);
    await cache.get("home", load);
    expect(load).toHaveBeenCalledTimes(1);
    tick(1);
    await cache.get("home", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one load between concurrent misses", async () => {
    const { cache } = setup();
    const load = vi.fn(async () => 1);
    await Promise.all([cache.get("k", load), cache.get("k", load), cache.get("k", load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("doesn't keep failures", async () => {
    const { cache } = setup();
    await expect(cache.get("k", () => Promise.reject(new Error("db down")))).rejects.toThrow();
    expect(await cache.get("k", async () => "ok")).toBe("ok");
  });

  it("forgets everything on clear, including loads still running", async () => {
    const { cache } = setup();
    let finish!: (v: string) => void;
    const slow = cache.get("k", () => new Promise<string>((r) => (finish = r)));
    cache.clear();
    finish("stale");
    await slow;
    expect(await cache.get("k", async () => "fresh")).toBe("fresh");
  });

  it("evicts the least recently used entry beyond the limit", async () => {
    const { cache } = setup(1000, 2);
    await cache.get("a", async () => "a");
    await cache.get("b", async () => "b");
    await cache.get("a", async () => "a"); // a is now the most recent
    await cache.get("c", async () => "c");
    expect(cache.size).toBe(2);
    const reloadB = vi.fn(async () => "b");
    await cache.get("b", reloadB);
    expect(reloadB).toHaveBeenCalledTimes(1);
  });
});
