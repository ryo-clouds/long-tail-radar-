import { describe, expect, it, vi } from "vitest";
import { MemoryCacheStore, proxyFetch } from "../functions/lib/proxyCore";
import { isBase58Mint } from "../functions/lib/validate";
import type { CacheStore, ProxyResponse, UpstreamResult } from "../functions/lib/proxyCore";

function upstreamOk(body: unknown): UpstreamResult {
  return { status: 200, body };
}

function inflight() {
  return new Map<string, Promise<ProxyResponse>>();
}

describe("isBase58Mint", () => {
  it("accepts real Solana mint/pool addresses", () => {
    expect(isBase58Mint("So11111111111111111111111111111111111111112")).toBe(true);
    expect(isBase58Mint("h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump")).toBe(true);
    expect(isBase58Mint("J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi")).toBe(true);
  });
  it("rejects short, SQL-ish, overlong and non-base58 input", () => {
    expect(isBase58Mint("abc")).toBe(false);
    expect(isBase58Mint("' OR 1=1 --")).toBe(false);
    expect(isBase58Mint("x".repeat(200))).toBe(false);
    expect(isBase58Mint("0OIl")).toBe(false); // 0, O, I, l are not base58
    expect(isBase58Mint("")).toBe(false);
  });
});

describe("proxyFetch — cache + single-flight + Retry-After", () => {
  it("fetches upstream on a miss, stores it, and serves a HIT on the second call", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    const fetchUpstream = vi.fn(async () => upstreamOk({ hello: "world" }));
    const first = await proxyFetch("https://example.com/a", "a", { cache, inflight: inflight(), fetchUpstream, ttlSeconds: 60 });
    expect(first.status).toBe(200);
    expect(first.cache).toBe("MISS");
    const second = await proxyFetch("https://example.com/a", "a", { cache, inflight: inflight(), fetchUpstream, ttlSeconds: 60 });
    expect(second.cache).toBe("HIT");
    expect(fetchUpstream).toHaveBeenCalledTimes(1);
  });

  it("collapses concurrent identical requests into one upstream call (single-flight)", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    let calls = 0;
    const fetchUpstream = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 50));
      return upstreamOk({ n: calls });
    };
    const shared = inflight();
    const [a, b, c] = await Promise.all([
      proxyFetch("https://example.com/b", "b", { cache, inflight: shared, fetchUpstream, ttlSeconds: 60 }),
      proxyFetch("https://example.com/b", "b", { cache, inflight: shared, fetchUpstream, ttlSeconds: 60 }),
      proxyFetch("https://example.com/b", "b", { cache, inflight: shared, fetchUpstream, ttlSeconds: 60 }),
    ]);
    expect(calls).toBe(1);
    expect(a.body).toEqual(b.body);
    expect(b.body).toEqual(c.body);
  });

  it("serves stale data on upstream 429 when a stale entry exists", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    await cache.put("c", { body: { old: true }, asOf: new Date().toISOString(), storedAt: Date.now() - 120_000, ttlSeconds: 60 });
    const fetchUpstream = vi.fn(async (): Promise<UpstreamResult> => ({ status: 429, body: { error: "rate limited" }, retryAfter: 60 }));
    const res = await proxyFetch("https://example.com/c", "c", { cache, inflight: inflight(), fetchUpstream, ttlSeconds: 60 });
    expect(res.status).toBe(200);
    expect(res.cache).toBe("STALE");
    expect(res.body).toEqual({ old: true });
  });

  it("returns 503 + Retry-After on upstream 429 with no cache to fall back on", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    const fetchUpstream = vi.fn(async (): Promise<UpstreamResult> => ({ status: 429, body: { error: "rate limited" }, retryAfter: 60 }));
    const res = await proxyFetch("https://example.com/d", "d", { cache, inflight: inflight(), fetchUpstream, ttlSeconds: 60 });
    expect(res.status).toBe(503);
    expect(res.retryAfter).toBe(60);
    expect(fetchUpstream).toHaveBeenCalledTimes(1); // never retried in a tight loop
  });

  it("returns 503 + Retry-After 60 by default on upstream 5xx with no cache", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    const fetchUpstream = vi.fn(async (): Promise<UpstreamResult> => ({ status: 502, body: {} }));
    const res = await proxyFetch("https://example.com/e", "e", { cache, inflight: inflight(), fetchUpstream, ttlSeconds: 60 });
    expect(res.status).toBe(503);
    expect(res.retryAfter).toBe(60);
  });

  it("does not store error responses, so the next call retries upstream", async () => {
    const cache: CacheStore = new MemoryCacheStore();
    const fetchUpstream = vi
      .fn()
      .mockResolvedValueOnce({ status: 500, body: {} } satisfies UpstreamResult)
      .mockResolvedValueOnce(upstreamOk({ fresh: true }));
    const opts = { cache, inflight: inflight(), ttlSeconds: 60 };
    const first = await proxyFetch("https://example.com/f", "f", { ...opts, fetchUpstream, inflight: inflight() });
    expect(first.status).toBe(503);
    const second = await proxyFetch("https://example.com/f", "f", { ...opts, fetchUpstream, inflight: inflight() });
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ fresh: true });
    expect(fetchUpstream).toHaveBeenCalledTimes(2);
  });
});
