// GET /api/radar/leaderboard — Launchpad Survival Leaderboard (SPEC M4).
//
// HONEST WINDOWS (D9/D14/D16):
//   - 48h rows always: computed from the live `new_pools` feed.
//   - 7d/30d rows ONLY from megafilter cohorts (pools created 168–192h /
//     696–720h ago), and only with an Analyst (pro) key. No-key/Demo or a
//     megafilter failure → gated true + honest note, 48h rows only. A 7d/30d
//     number is NEVER derived from 48h data.
//   - Cohort sampling (Data Analyst, D14): sort=pool_created_at_desc (not
//     trending — survivorship bias), reserve_in_usd_min=1000, NO
//     checks=good_gt_score (binding filter on 30d cohorts), up to 3 pages
//     per cohort (20/page), dedupe by pool address, hide DEX rows with
//     total < 5 (minimum-n: a rate from n=3 is not a finding).
// Whole computed response cached 1h. Response: flat LeaderboardResponse.

import { fetchUpstream, getCoingeckoConfig, mapPoolList, ttlFor, type CoingeckoConfig } from "../../lib/coingecko";
import { toLeaderboardResponse } from "../../lib/contract";
import { cacheKeyFor, proxyFetch, type CacheEntry } from "../../lib/proxyCore";
import { cacheStore, errorBody, inflight, jsonResponse, type RadarContext, type RadarHandler } from "../../lib/radar";
import type { LeaderboardData, LeaderboardRow, PoolSummary } from "../../lib/types";

const LEADERBOARD_CACHE_KEY = "leaderboard:v2";
const MEGAFILTER_MAX_PAGES = 3;
const MEGAFILTER_PAGE_SIZE = 20;
const COHORT_MIN_DEX_TOTAL = 5;

export type Cohort = "7d" | "30d";

const COHORT_HOURS: Record<Cohort, { min: number; max: number }> = {
  "7d": { min: 168, max: 192 },
  "30d": { min: 696, max: 720 },
};

/** Megafilter cohort URL (D14/D16). Deliberately NO `checks` param. */
export function megafilterUrl(baseUrl: string, cohort: Cohort, page: number): string {
  const { min, max } = COHORT_HOURS[cohort];
  return (
    `${baseUrl}/onchain/pools/megafilter?networks=solana&sort=pool_created_at_desc` +
    `&reserve_in_usd_min=1000&include=base_token,quote_token,dex&page=${page}` +
    `&pool_created_hour_min=${min}&pool_created_hour_max=${max}`
  );
}

function rowsByDex(pools: PoolSummary[], minTotal: number): LeaderboardRow[] {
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
  return [...byDex.entries()]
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
    .filter((r) => r.pools >= minTotal)
    .sort((a, b) => b.survivalRatePct - a.survivalRatePct || b.pools - a.pools);
}

/** Cohort rows per DEX: hide total < 5 (D14 minimum-n), survivalPct desc. */
export function computeCohortRows(pools: PoolSummary[]): LeaderboardRow[] {
  return rowsByDex(pools, COHORT_MIN_DEX_TOTAL);
}

export function computeLeaderboard(pools: ReturnType<typeof mapPoolList>, now: Date): LeaderboardData {
  const windowEnd = now.toISOString();
  const windowStart = new Date(now.getTime() - 48 * 3_600_000).toISOString();
  return {
    rows: rowsByDex(pools, 1),
    window: "past 48h (new_pools feed window — 7d/30d needs an Analyst key + megafilter)",
    windowStart,
    windowEnd,
    computedAt: windowEnd,
    poolsConsidered: pools.length,
    sevenDayRows: [],
    thirtyDayRows: [],
    sevenDayPools: 0,
    thirtyDayPools: 0,
    sevenDayNote: "7d cohort needs an Analyst key + megafilter",
    thirtyDayNote: "30d cohort needs an Analyst key + megafilter",
  };
}

interface CohortResult {
  rows: LeaderboardRow[];
  pools: number;
  note: string;
}

/**
 * Sample one megafilter cohort: up to 3 pages, stop early on a short page
 * (<20 pools) or non-200. Partial data is used when ≥1 page succeeded;
 * zero pages → gated (empty rows + failure note). Dedupes by poolAddress.
 */
async function fetchCohort(cohort: Cohort, cfg: CoingeckoConfig, context: RadarContext): Promise<CohortResult> {
  const label = cohort === "7d" ? "7d" : "30d";
  const { min, max } = COHORT_HOURS[cohort];
  const byAddress = new Map<string, PoolSummary>();
  let pagesOk = 0;
  for (let page = 1; page <= MEGAFILTER_MAX_PAGES; page++) {
    const url = megafilterUrl(cfg.baseUrl, cohort, page);
    const res = await proxyFetch(url, cacheKeyFor(url), {
      cache: cacheStore(),
      inflight,
      fetchUpstream: (u) => fetchUpstream(u, cfg),
      ttlSeconds: ttlFor("leaderboard", cfg),
      onBackground: (p) => context.waitUntil(p),
    });
    if (res.status !== 200) break;
    let pools: PoolSummary[];
    try {
      pools = mapPoolList(res.body);
    } catch {
      break;
    }
    pagesOk += 1;
    for (const p of pools) if (!byAddress.has(p.poolAddress)) byAddress.set(p.poolAddress, p);
    if (pools.length < MEGAFILTER_PAGE_SIZE) break;
  }
  if (pagesOk === 0) {
    return { rows: [], pools: 0, note: `${label} cohort unavailable — megafilter request failed; showing 48h cohort only` };
  }
  const sampled = [...byAddress.values()];
  const rows = computeCohortRows(sampled);
  const note =
    rows.length > 0
      ? `${label} cohort: pools created ${min}–${max}h ago (megafilter, reserve ≥ $1,000, n=${sampled.length} sampled; DEX rows with n<5 hidden)`
      : `${label} cohort: ${sampled.length} pools sampled (created ${min}–${max}h ago) but no DEX reached n≥5 — rate hidden`;
  return { rows, pools: sampled.length, note };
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

  // Megafilter cohorts: Analyst (pro) key only (D8/D14). Anything else keeps
  // the honest 48h-only behaviour with gated 7d/30d.
  if (cfg.hasKey && cfg.env === "pro") {
    const seven = await fetchCohort("7d", cfg, context);
    const thirty = await fetchCohort("30d", cfg, context);
    data.sevenDayRows = seven.rows;
    data.sevenDayPools = seven.pools;
    data.sevenDayNote = seven.note;
    data.thirtyDayRows = thirty.rows;
    data.thirtyDayPools = thirty.pools;
    data.thirtyDayNote = thirty.note;
  } else {
    const note = cfg.hasKey
      ? "cohort needs an Analyst (pro) key + megafilter — Demo key cannot sample it; showing 48h cohort only"
      : "cohort needs an Analyst key + megafilter — no key configured; showing 48h cohort only";
    data.sevenDayNote = `7d ${note}`;
    data.thirtyDayNote = `30d ${note}`;
  }

  const asOf = new Date().toISOString();
  await store.put(LEADERBOARD_CACHE_KEY, { body: data, asOf, storedAt: Date.now(), ttlSeconds: ttlFor("leaderboard", cfg) });
  return jsonResponse(toLeaderboardResponse(data, asOf), 200, "MISS", asOf);
};
