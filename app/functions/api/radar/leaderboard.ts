// GET /api/radar/leaderboard — Launchpad Survival Leaderboard (SPEC M4).
//
// HONEST WINDOW: the numbers cover the past 48h only — that is all the
// `new_pools` feed returns. A 7d/30d survival rate CANNOT be derived from
// 48h of data, so v1 never presents one (sevenDayGated + thirtyDayGated are
// true in the response). When an Analyst key lands, the megafilter path
// (pool_created_hour_min/max windows for older cohorts) can swap in behind
// the same response shape. Computed server-side from live new_pools,
// cached 1h, labelled with its computation time. Never fabricated.
// Response: the frontend's flat LeaderboardResponse.

import { fetchUpstream, getCoingeckoConfig, mapPoolList, ttlFor } from "../../lib/coingecko";
import { toLeaderboardResponse } from "../../lib/contract";
import { cacheKeyFor, proxyFetch, type CacheEntry } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarHandler } from "../../lib/radar";
import type { LeaderboardData } from "../../lib/types";

const LEADERBOARD_CACHE_KEY = "leaderboard:v1";

export function computeLeaderboard(pools: ReturnType<typeof mapPoolList>, now: Date): LeaderboardData {
  const windowEnd = now.toISOString();
  const windowStart = new Date(now.getTime() - 48 * 3_600_000).toISOString();
  const byDex = new Map<string, { scores: number[]; alive: number; fading: number; dead: number; tooThin: number }>();
  for (const p of pools) {
    const row = byDex.get(p.dex) ?? { scores: [], alive: 0, fading: 0, dead: 0, tooThin: 0 };
    row.scores.push(p.survival.score);
    if (p.survival.verdict === "Alive") row.alive += 1;
    else if (p.survival.verdict === "Fading") row.fading += 1;
    else if (p.survival.verdict === "Dead") row.dead += 1;
    else row.tooThin += 1;
    byDex.set(p.dex, row);
  }
  const rows = [...byDex.entries()]
    .map(([dex, r]) => {
      const sorted = [...r.scores].sort((a, b) => a - b);
      const median = sorted.length === 0 ? 0 : sorted[Math.floor(sorted.length / 2)] ?? 0;
      const total = r.scores.length;
      return {
        dex,
        pools: total,
        alive: r.alive,
        fading: r.fading,
        dead: r.dead,
        tooThin: r.tooThin,
        survivalRatePct: total === 0 ? 0 : Math.round((r.alive / total) * 100),
        medianScore: median,
      };
    })
    .sort((a, b) => b.survivalRatePct - a.survivalRatePct || b.pools - a.pools);
  return {
    rows,
    window: "past 48h (new_pools feed window — 7d/30d needs an Analyst key + megafilter)",
    windowStart,
    windowEnd,
    computedAt: windowEnd,
    poolsConsidered: pools.length,
  };
}

export const onRequest: RadarHandler = async (context) => {
  const cfg = getCoingeckoConfig(context.env);
  const store = cacheStore();
  const now = Date.now();
  const cached: CacheEntry | null = await store.get(LEADERBOARD_CACHE_KEY);
  if (cached && now - cached.storedAt < cached.ttlSeconds * 1000) {
    const data = cached.body as LeaderboardData;
    return jsonResponse(toLeaderboardResponse(data, cached.asOf), 200, "HIT", cached.asOf);
  }

  const upstreamUrl = `${cfg.baseUrl}/onchain/networks/solana/new_pools?page=1&include=base_token,quote_token,dex`;
  const res = await proxyFetch(upstreamUrl, cacheKeyFor(upstreamUrl), {
    cache: store,
    inflight,
    fetchUpstream: (url) => fetchUpstream(url, cfg),
    ttlSeconds: ttlFor("list", cfg),
    onBackground: (p) => context.waitUntil(p),
  });
  if (res.status !== 200) {
    if (cached) {
      const data = cached.body as LeaderboardData;
      return jsonResponse(toLeaderboardResponse(data, cached.asOf), 200, "STALE", cached.asOf);
    }
    return jsonResponse(errorBody("UPSTREAM_UNAVAILABLE", "CoinGecko is rate-limiting us right now"), res.status, res.cache, res.asOf, res.retryAfter);
  }
  let pools;
  try {
    pools = mapPoolList(res.body);
  } catch {
    return jsonResponse(errorBody("UPSTREAM_INVALID", "CoinGecko returned an unexpected response shape"), 502, res.cache, res.asOf);
  }
  const data = computeLeaderboard(pools, new Date());
  const asOf = new Date().toISOString();
  await store.put(LEADERBOARD_CACHE_KEY, { body: data, asOf, storedAt: Date.now(), ttlSeconds: ttlFor("leaderboard", cfg) });
  return jsonResponse(toLeaderboardResponse(data, asOf), 200, "MISS", asOf);
};
