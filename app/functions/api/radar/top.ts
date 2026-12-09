// GET /api/radar/top?page=N — top Solana pools by volume.
// Key-gated upstream (401 verified keyless, API-RESEARCH.md §1.5), so:
//   - no key  → labelled SAMPLE: the recorded pools sorted by h24 volume
//   - key set → live GET /onchain/networks/solana/pools?sort=h24_volume_usd_desc
//     (there is NO /top_pools path — it 404s even with a key, verified
//     9 Dec 2026; the sorted /pools list is the real top-pools endpoint).
// Response: the frontend's flat RadarListResponse { entries, asOf, cache, tier, sample? }.

import { fetchUpstream, getCoingeckoConfig, mapPoolList, ttlFor } from "../../lib/coingecko";
import { tierFor, toListResponse } from "../../lib/contract";
import { getMockPools } from "../../lib/mockData";
import { cacheKeyFor, proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import { parsePage } from "../../lib/validate";

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const page = parsePage(new URL(context.request.url).searchParams.get("page"));

  if (!cfg.hasKey) {
    const asOf = new Date().toISOString();
    const pools = [...getMockPools()].sort((a, b) => (b.volumeUsd.h24 ?? 0) - (a.volumeUsd.h24 ?? 0));
    return jsonResponse(
      toListResponse(pools, { asOf, cache: "MISS", tier: "none", sample: true }),
      200,
      "MISS",
      asOf,
    );
  }

  const upstreamUrl = `${cfg.baseUrl}/onchain/networks/solana/pools?sort=h24_volume_usd_desc&page=${page}&include=base_token,quote_token,dex`;
  const res = await proxyFetch(upstreamUrl, cacheKeyFor(upstreamUrl), {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("list", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status === 401) {
    return jsonResponse(errorBody("UPSTREAM_AUTH", "CoinGecko rejected the API key"), 502, res.cache, res.asOf);
  }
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
