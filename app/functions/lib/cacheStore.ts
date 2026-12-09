// Cache store selection (ARCHITECTURE.md §5.2, decision recorded 10 Dec 2026):
// PRIMARY store is the Cloudflare Cache API (shared across isolates — every
// visitor reads the same cached copy, which is the whole rate-limit strategy).
// When `caches` is unavailable (local `vite dev`, Vitest, plain Node), the
// in-memory Map fallback is used instead. The fallback is dev/test only;
// production always uses the Cache API.

import { MemoryCacheStore, type CacheEntry, type CacheStore } from "./proxyCore";

// `caches.default` exists in the Workers runtime; the DOM lib's
// CacheStorage type does not declare it, so reach it through a cast.
function defaultCache(): Cache | null {
  try {
    const c = (caches as unknown as { default?: Cache }).default;
    return c ?? null;
  } catch {
    return null;
  }
}

export class CloudflareCacheStore implements CacheStore {
  private requestFor(key: string): Request {
    return new Request(`https://radar-cache.local/v1/${encodeURIComponent(key)}`);
  }

  async get(key: string): Promise<CacheEntry | null> {
    const cache = defaultCache();
    if (!cache) return null;
    const res = await cache.match(this.requestFor(key));
    if (!res) return null;
    try {
      return (await res.json()) as CacheEntry;
    } catch {
      return null;
    }
  }

  async put(key: string, entry: CacheEntry): Promise<void> {
    const cache = defaultCache();
    if (!cache) return;
    await cache.put(
      this.requestFor(key),
      new Response(JSON.stringify(entry), { headers: { "Content-Type": "application/json" } }),
    );
  }
}

let memoryFallback: MemoryCacheStore | null = null;

export function getCacheStore(): CacheStore {
  if (defaultCache()) return new CloudflareCacheStore();
  if (!memoryFallback) memoryFallback = new MemoryCacheStore();
  return memoryFallback;
}
