// GET /api/radar/token?mint=... — token detail aggregate.
// Key-gated upstream (401 verified keyless, API-RESEARCH.md §1.5), so:
//   - no key  → labelled SAMPLE detail from the recorded payloads, with
//               ohlcv: null + ohlcvGated: true (the chart needs a key)
//   - key set → live token detail + live OHLCV (day, 100 bars) in one
//               response; an OHLCV failure degrades to gated, never fatal.
// Response: the frontend's flat TokenDetail (RadarEntry + ohlcv/ohlcvGated/holders/safety).
// Input is validated (base58 32–44 chars) before anything touches CoinGecko.

import { fetchUpstream, getCoingeckoConfig, mapPool, ttlFor } from "../../lib/coingecko";
import { mapOhlcv } from "./ohlcv";
import { toTokenDetail } from "../../lib/contract";
import { getMockTokenDetail } from "../../lib/mockData";
import { cacheKeyFor, proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import { isBase58Mint } from "../../lib/validate";
import type { PoolSummary, TokenDetail as ServerTokenDetail } from "../../lib/types";

function toNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Map the live token payload. Shape VERIFIED live 9 Dec 2026 (Analyst key):
 * `{ data: { attributes: { name, symbol, price_usd, fdv_usd,
 * market_cap_usd, total_reserve_in_usd, volume_usd: { h24 }, decimals,
 * total_supply, normalized_total_supply, image_url, coingecko_coin_id,
 * launchpad_details }, relationships: { top_pools } }, included: [pool…] }`.
 * Notes: the reserve field is `total_reserve_in_usd` (NOT `reserve_in_usd`);
 * `volume_usd` here is h24-only, so multi-window volume still comes from
 * the top pool; `gt_score` is NOT in this payload — it lives in
 * /tokens/{address}/info. Every field still falls back to null or to the
 * top pool's value. Never invents a number.
 */
export function mapTokenDetail(body: unknown, mint: string): ServerTokenDetail | null {
  if (typeof body !== "object" || body === null) return null;
  const root = body as Record<string, unknown>;
  const data = (root.data ?? {}) as Record<string, unknown>;
  const attrs = (data.attributes ?? {}) as Record<string, unknown>;
  const included = Array.isArray(root.included) ? root.included : [];
  const topPools: PoolSummary[] = [];
  for (const item of included) {
    const p = mapPool(item);
    if (p) topPools.push(p);
  }
  const top = topPools[0];
  const pick = <T,>(...vals: (T | null | undefined)[]): T | null => {
    for (const v of vals) if (v != null) return v;
    return null;
  };
  return {
    mint,
    name: typeof attrs.name === "string" ? attrs.name : (top?.name.split(" / ")[0] ?? null),
    symbol: typeof attrs.symbol === "string" ? attrs.symbol : null,
    priceUsd: pick(toNum(attrs.price_usd), top?.priceUsd ?? null),
    fdvUsd: pick(toNum(attrs.fdv_usd), top?.fdvUsd ?? null),
    marketCapUsd: pick(toNum(attrs.market_cap_usd), top?.marketCapUsd ?? null),
    reserveInUsd: pick(toNum(attrs.total_reserve_in_usd), top?.reserveInUsd ?? null),
    volumeUsd: top?.volumeUsd ?? {},
    transactions: top?.transactions ?? {},
    uniqueTradersH24: top?.uniqueTradersH24 ?? null,
    priceChangePct: top?.priceChangePct ?? {},
    dex: top?.dex ?? null,
    poolAddress: top?.poolAddress ?? null,
    poolCreatedAt: top?.poolCreatedAt ?? null,
    gtScore: toNum(attrs.gt_score),
    topPools,
    survival: top?.survival ?? null,
    coinGeckoId: typeof attrs.coingecko_coin_id === "string" ? attrs.coingecko_coin_id : null,
    categories: [],
  };
}

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const mint = new URL(context.request.url).searchParams.get("mint");
  if (!isBase58Mint(mint)) {
    return jsonResponse(errorBody("INVALID_MINT", "mint must be a base58 Solana address (32–44 chars)"), 400, "MISS", new Date().toISOString());
  }

  // No key → labelled sample detail; the chart stays gated (ohlcv: null).
  if (!cfg.hasKey) {
    const detail = getMockTokenDetail(mint);
    if (!detail) {
      return jsonResponse(
        errorBody("NOT_FOUND", "No sample data for this mint — live token detail needs an API key", { sample: true }),
        404,
        "MISS",
        new Date().toISOString(),
      );
    }
    const asOf = new Date().toISOString();
    return jsonResponse(toTokenDetail(detail, null, true, true), 200, "MISS", asOf);
  }

  const tokenUrl = `${cfg.baseUrl}/onchain/networks/solana/tokens/${mint}?include=top_pools`;
  const res = await proxyFetch(tokenUrl, cacheKeyFor(tokenUrl), {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("detail", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status === 401) {
    return jsonResponse(errorBody("UPSTREAM_AUTH", "CoinGecko rejected the API key"), 502, res.cache, res.asOf);
  }
  if (res.status === 404) {
    return jsonResponse(errorBody("NOT_FOUND", "Token not found"), 404, res.cache, res.asOf);
  }
  if (res.status !== 200) {
    return jsonResponse(errorBody("UPSTREAM_UNAVAILABLE", "CoinGecko is rate-limiting us right now"), res.status, res.cache, res.asOf, res.retryAfter);
  }
  const detail = mapTokenDetail(res.body, mint);
  if (!detail) {
    return jsonResponse(errorBody("UPSTREAM_INVALID", "CoinGecko returned an unexpected response shape"), 502, res.cache, res.asOf);
  }

  // Chart: second upstream call, cached separately (5 min). Failure degrades to gated.
  let bars = null;
  let ohlcvGated = false;
  if (detail.poolAddress) {
    const ohlcvUrl = `${cfg.baseUrl}/onchain/networks/solana/pools/${detail.poolAddress}/ohlcv/day?aggregate=1&limit=100`;
    const ohlcvRes = await proxyFetch(ohlcvUrl, cacheKeyFor(ohlcvUrl), {
      cache: cacheStore(),
      inflight,
      fetchUpstream: (url) => fetchUpstream(url, cfg),
      ttlSeconds: ttlFor("ohlcv", cfg),
      onBackground: (p) => context.waitUntil(p),
    });
    if (ohlcvRes.status === 200) {
      bars = mapOhlcv(ohlcvRes.body);
      ohlcvGated = bars == null;
    } else {
      ohlcvGated = true;
    }
  } else {
    ohlcvGated = true;
  }

  return jsonResponse(toTokenDetail(detail, bars, ohlcvGated), 200, res.cache, res.asOf);
};
