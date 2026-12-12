// GET /api/radar/search?q=... — search pools/tokens on Solana.
// Key-gated upstream (401 verified keyless, API-RESEARCH.md §1.5), so:
//   - no key  → labelled SAMPLE search over the recorded pools (mockData)
//   - key set → live GET /onchain/search/pools?query=...&network=solana
// Response: a flat RadarEntry[] (the frontend's client expects an array).

import { fetchUpstream, getCoingeckoConfig, mapPoolList } from "../../lib/coingecko";
import { toRadarEntry } from "../../lib/contract";
import { searchMockPools } from "../../lib/mockData";
import { proxyFetch } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import { parseSearchQuery } from "../../lib/validate";

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const q = parseSearchQuery(new URL(context.request.url).searchParams.get("q"));
  if (q == null) {
    return jsonResponse(errorBody("INVALID_QUERY", "q must be 2–100 characters"), 400, "MISS", new Date().toISOString());
  }

  if (!cfg.hasKey) {
    const asOf = new Date().toISOString();
    // D15/D16: flat array has no envelope for a sample flag — header carries it.
    return jsonResponse(searchMockPools(q).map(toRadarEntry), 200, "MISS", asOf, undefined, {
      "X-Radar-Sample": "true",
    });
  }

  const upstreamUrl = `${cfg.baseUrl}/onchain/search/pools?query=${encodeURIComponent(q)}&network=solana&page=1&include=base_token,quote_token,dex`;
  // Search is per-query: pass through without caching (ARCH §5.2).
  const res = await proxyFetch(upstreamUrl, `search:${q}`, {
    cache: cacheStore(),
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: 0,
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
  return jsonResponse(pools.map(toRadarEntry), 200, res.cache, res.asOf);
};
