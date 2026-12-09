// GET /api/radar/new?page=N — new Solana pools, past 48h (live, keyless).
// Verified 200 with no key (API-RESEARCH.md §1.3). This is the long-tail feed.
// Response: the frontend's flat RadarListResponse { entries, asOf, cache, tier, sample? }.

import { fetchUpstream, getCoingeckoConfig, mapPoolList, ttlFor } from "../../lib/coingecko";
import { tierFor, toListResponse } from "../../lib/contract";
import { cacheKeyFor, proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import { parsePage } from "../../lib/validate";

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const page = parsePage(new URL(context.request.url).searchParams.get("page"));
  const upstreamUrl = `${cfg.baseUrl}/onchain/networks/solana/new_pools?page=${page}&include=base_token,quote_token,dex`;
  const res = await proxyFetch(upstreamUrl, cacheKeyFor(upstreamUrl), {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("list", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status !== 200) {
    return jsonResponse(errorBody("UPSTREAM_UNAVAILABLE", "CoinGecko is rate-limiting us right now"), res.status, res.cache, res.asOf, res.retryAfter);
  }
  let pools;
  try {
    pools = mapPoolList(res.body);
  } catch {
    return jsonResponse(errorBody("UPSTREAM_INVALID", "CoinGecko returned an unexpected response shape"), 502, res.cache, res.asOf);
  }
  return jsonResponse(
    toListResponse(pools, { asOf: res.asOf, cache: res.cache, tier: tierFor(cfg.hasKey, cfg.env) }),
    200,
    res.cache,
    res.asOf,
  );
};
