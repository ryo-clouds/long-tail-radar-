// Proxy core — framework-free so Vitest can exercise it in Node.
// Cloudflare Pages Functions are thin wrappers around proxyFetch() (see
// functions/api/radar/*.ts); the cache store differs by runtime:
//   - production: CloudflareCacheStore (Cache API, shared across isolates)
//   - local dev / tests: MemoryCacheStore (per-process Map)
//
// Behaviour (ARCHITECTURE.md §3.3, in order):
// 1. Cache lookup: fresh → HIT. Stale → STALE immediately + background
//    revalidate. Miss → step 2.
// 2. Single-flight: an identical upstream fetch already in flight is awaited
//    instead of firing a second one (in-memory Map per isolate).
// 3. Upstream fetch (caller supplies fetchUpstream with key header + timeout).
//    200 → store with TTL, return MISS.
// 4. On 429/5xx: serve the stale copy if one exists (STALE); otherwise
//    503 + Retry-After. Never retry in a tight loop — exactly one upstream
//    attempt per cache miss.

export interface UpstreamResult {
  status: number;
  body: unknown;
  /** Seconds, from the upstream Retry-After header when present. */
  retryAfter?: number;
}

export interface CacheEntry {
  body: unknown;
  asOf: string; // ISO timestamp of the stored data
  storedAt: number; // epoch ms
  ttlSeconds: number;
}

export interface CacheStore {
  get(key: string): Promise<CacheEntry | null>;
  put(key: string, entry: CacheEntry): Promise<void>;
}

/** In-memory fallback (local dev + tests). Production uses the Cache API. */
export class MemoryCacheStore implements CacheStore {
  private map = new Map<string, CacheEntry>();

  async get(key: string): Promise<CacheEntry | null> {
    return this.map.get(key) ?? null;
  }

  async put(key: string, entry: CacheEntry): Promise<void> {
    this.map.set(key, entry);
  }
}

export type CacheStatus = "HIT" | "STALE" | "MISS";

export interface ProxyResponse {
  status: number;
  body: unknown;
  cache: CacheStatus;
  asOf: string;
  retryAfter?: number;
}

export interface ProxyFetchOptions {
  cache: CacheStore;
  /** Single-flight map, one per isolate (module-level in Functions). */
  inflight: Map<string, Promise<ProxyResponse>>;
  fetchUpstream: (url: string) => Promise<UpstreamResult>;
  ttlSeconds: number;
  /** Called with the background revalidation promise (ctx.waitUntil in Functions). */
  onBackground?: (p: Promise<void>) => void;
}

function isFresh(entry: CacheEntry, now: number): boolean {
  return now - entry.storedAt < entry.ttlSeconds * 1000;
}

export async function proxyFetch(url: string, cacheKey: string, opts: ProxyFetchOptions): Promise<ProxyResponse> {
  const now = Date.now();
  const entry = await opts.cache.get(cacheKey);

  if (entry && isFresh(entry, now)) {
    return { status: 200, body: entry.body, cache: "HIT", asOf: entry.asOf };
  }

  const doFetch = async (): Promise<ProxyResponse> => {
    const upstream = await opts.fetchUpstream(url);
    const asOf = new Date().toISOString();
    if (upstream.status === 200) {
      await opts.cache.put(cacheKey, { body: upstream.body, asOf, storedAt: Date.now(), ttlSeconds: opts.ttlSeconds });
      return { status: 200, body: upstream.body, cache: "MISS", asOf };
    }
    if (upstream.status === 429 || upstream.status >= 500) {
      const stale = await opts.cache.get(cacheKey);
      if (stale) {
        return { status: 200, body: stale.body, cache: "STALE", asOf: stale.asOf };
      }
      return {
        status: 503,
        body: { error: "CoinGecko is rate-limiting us right now", code: "UPSTREAM_UNAVAILABLE", retryAfter: upstream.retryAfter ?? 60 },
        cache: "MISS",
        asOf,
        retryAfter: upstream.retryAfter ?? 60,
      };
    }
    // 4xx (401/404/400): pass through, never store.
    return { status: upstream.status, body: upstream.body, cache: "MISS", asOf };
  };

  const singleFlight = (): Promise<ProxyResponse> => {
    const existing = opts.inflight.get(cacheKey);
    if (existing) return existing;
    const p = doFetch().finally(() => {
      if (opts.inflight.get(cacheKey) === p) opts.inflight.delete(cacheKey);
    });
    opts.inflight.set(cacheKey, p);
    return p;
  };

  if (entry) {
    // Stale: serve immediately, revalidate in the background.
    const bg = singleFlight().catch(() => undefined);
    opts.onBackground?.(bg.then(() => undefined));
    return { status: 200, body: entry.body, cache: "STALE", asOf: entry.asOf };
  }

  return singleFlight();
}

/** Cache key from upstream path + sorted query params — never the API key. */
export function cacheKeyFor(upstreamUrl: string): string {
  const u = new URL(upstreamUrl);
  const params = new URLSearchParams(u.search);
  const sorted = new URLSearchParams([...params.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const qs = sorted.toString();
  return qs ? `${u.pathname}?${qs}` : u.pathname;
}
