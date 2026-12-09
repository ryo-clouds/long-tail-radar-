// GET /api/radar/sol — SOL price + 24h context for the header.
// Standard endpoint, verified 200 keyless (API-RESEARCH.md §1.6).
// Response: the frontend's flat SolPrice { usd, change24hPct, asOf }.

import { fetchUpstream, getCoingeckoConfig, ttlFor } from "../../lib/coingecko";
import { toSolPrice } from "../../lib/contract";
import { cacheKeyFor, proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const upstreamUrl = `${cfg.baseUrl}/simple/price?ids=solana&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`;
  const res = await proxyFetch(upstreamUrl, cacheKeyFor(upstreamUrl), {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("solPrice", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status !== 200) {
    return jsonResponse(errorBody("UPSTREAM_UNAVAILABLE", "CoinGecko is rate-limiting us right now"), res.status, res.cache, res.asOf, res.retryAfter);
  }
  const sol = toSolPrice(res.body, res.asOf);
  if (!sol) {
    return jsonResponse(errorBody("UPSTREAM_INVALID", "CoinGecko returned an unexpected response shape"), 502, res.cache, res.asOf);
  }
  return jsonResponse(sol, 200, res.cache, res.asOf);
};
