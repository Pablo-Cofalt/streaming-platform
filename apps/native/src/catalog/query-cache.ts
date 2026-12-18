/**
 * In-memory cache for catalog answers: a screen shown again paints at once from
 * memory, and data older than the TTL is fetched again in the background. The API
 * caches for one minute too, so a shorter TTL would only add requests.
 */
export class QueryCache {
  private readonly entries = new Map<string, { data: unknown; at: number }>();
  private readonly inFlight = new Map<string, Promise<unknown>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Cached data, fresh or not; undefined when never fetched. */
  peek<T>(key: string): T | undefined {
    return this.entries.get(key)?.data as T | undefined;
  }

  isFresh(key: string): boolean {
    const entry = this.entries.get(key);
    return !!entry && this.now() - entry.at < this.ttlMs;
  }

  /** Fetches once per key at a time: two screens asking together share the request. */
  fetch<T>(key: string, load: () => Promise<T>): Promise<T> {
    const pending = this.inFlight.get(key);
    if (pending) return pending as Promise<T>;
    const request = load()
      .then((data) => {
        this.entries.delete(key);
        this.entries.set(key, { data, at: this.now() });
        // Oldest first in a Map: drop from the front to stay within budget on low-RAM TVs.
        while (this.entries.size > this.maxEntries) {
          const oldest = this.entries.keys().next().value;
          if (oldest === undefined) break;
          this.entries.delete(oldest);
        }
        return data;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, request);
    return request;
  }

  clear() {
    this.entries.clear();
  }
}
