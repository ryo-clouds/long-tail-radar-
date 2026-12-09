// GET /api/radar/ohlcv?pool=...&timeframe=day|hour|minute&aggregate=1&limit=100
// Pool OHLCV candles for the token chart.
// Key-gated upstream (401 verified keyless, API-RESEARCH.md §1.5), so:
//   - no key  → labelled SAMPLE bars derived from the recorded pool price
//   - key set → live GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}
// Response: { bars (timestamps in ms), asOf, cache, sample? }.

import { fetchUpstream, getCoingeckoConfig, ttlFor } from "../../lib/coingecko";
import { toOhlcvBars } from "../../lib/contract";
import { getMockOhlcv } from "../../lib/mockData";
import { cacheKeyFor, proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import { isBase58Mint } from "../../lib/validate";
import type { OhlcvBar as ServerBar } from "../../lib/types";

type Timeframe = "day" | "hour" | "minute";

function parseTimeframe(v: string | null): Timeframe {
  return v === "hour" || v === "minute" ? v : "day";
}

function parseBounded(v: string | null, def: number, min: number, max: number): number {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

/** Map the live OHLCV payload. GeckoTerminal returns ohlcv_list rows:
 * [timestamp, open, high, low, close, volume]. Defensive: accepts both the
 * nested attributes shape and a bare array. Timestamps are unix seconds.
 * VERIFIED live 9 Dec 2026: rows arrive NEWEST-FIRST; the mapper normalises
 * to ascending (oldest first) — the same order as the sample bars and the
 * order the frontend sparkline plots left-to-right. */
export function mapOhlcv(body: unknown): ServerBar[] | null {
  let rows: unknown = null;
  if (typeof body === "object" && body !== null) {
    const root = body as Record<string, unknown>;
    const data = root.data as Record<string, unknown> | undefined;
    const attrs = data?.attributes as Record<string, unknown> | undefined;
    rows = attrs?.ohlcv_list ?? root.ohlcv_list ?? null;
  }
  if (Array.isArray(body)) rows = body;
  if (!Array.isArray(rows)) return null;
  const out: ServerBar[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 6) continue;
    const [timestamp, open, high, low, close, volumeUsd] = r.map(Number);
    if (![timestamp, open, high, low, close, volumeUsd].every(Number.isFinite)) continue;
    out.push({ timestamp, open, high, low, close, volumeUsd });
  }
  out.sort((a, b) => a.timestamp - b.timestamp);
  return out;
}

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const params = new URL(context.request.url).searchParams;
  const pool = params.get("pool");
  if (!isBase58Mint(pool)) {
    return jsonResponse(errorBody("INVALID_POOL", "pool must be a base58 Solana address (32–44 chars)"), 400, "MISS", new Date().toISOString());
  }
  const timeframe = parseTimeframe(params.get("timeframe"));
  const aggregate = parseBounded(params.get("aggregate"), 1, 1, 1000);
  const limit = parseBounded(params.get("limit"), 100, 1, 1000);

  if (!cfg.hasKey) {
    const bars = getMockOhlcv(pool, timeframe, limit);
    if (!bars) {
      return jsonResponse(
        errorBody("NOT_FOUND", "No sample candles for this pool — live OHLCV needs an API key", { sample: true }),
        404,
        "MISS",
        new Date().toISOString(),
      );
    }
    const asOf = new Date().toISOString();
    return jsonResponse({ bars: toOhlcvBars(bars), asOf, cache: "MISS", sample: true }, 200, "MISS", asOf);
  }

  const upstreamUrl = `${cfg.baseUrl}/onchain/networks/solana/pools/${pool}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}`;
  const res = await proxyFetch(upstreamUrl, cacheKeyFor(upstreamUrl), {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("ohlcv", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status === 401) {
    return jsonResponse(errorBody("UPSTREAM_AUTH", "CoinGecko rejected the API key"), 502, res.cache, res.asOf);
  }
  if (res.status === 404) {
    return jsonResponse(errorBody("NOT_FOUND", "Pool not found"), 404, res.cache, res.asOf);
  }
  if (res.status !== 200) {
    return jsonResponse(errorBody("UPSTREAM_UNAVAILABLE", "CoinGecko is rate-limiting us right now"), res.status, res.cache, res.asOf, res.retryAfter);
  }
  const bars = mapOhlcv(res.body);
  if (!bars) {
    return jsonResponse(errorBody("UPSTREAM_INVALID", "CoinGecko returned an unexpected response shape"), 502, res.cache, res.asOf);
  }
  return jsonResponse({ bars: toOhlcvBars(bars), asOf: res.asOf, cache: res.cache }, 200, res.cache, res.asOf);
};
