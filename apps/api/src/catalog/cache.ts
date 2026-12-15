/**
 * Small in-process cache for catalog reads: every viewer sees the same catalog, so a
 * handful of entries serve almost all requests. Entries expire after `ttlMs` and the
 * whole cache is cleared on every admin change. Concurrent misses share one load.
 *
 * With several API instances (#11) another instance can serve data up to `ttlMs` old
 * after a change; move to Redis or pub/sub invalidation then if that matters.
 */
export class TtlCache {
  private readonly entries = new Map<string, { expires: number; value: Promise<unknown> }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  get<T>(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expires > this.now()) {
      // Refresh recency so the oldest-used entry is evicted first.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value as Promise<T>;
    }
    const value = load();
    this.entries.set(key, { expires: this.now() + this.ttlMs, value });
    // Failures are not cached. (A load still running at clear() is simply forgotten.)
    value.catch(() => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
    });
    while (this.entries.size > this.maxEntries) {
      this.entries.delete(this.entries.keys().next().value!);
    }
    return value;
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}
