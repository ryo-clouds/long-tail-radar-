// Frontend contract mapping — the proxy emits the FRONTEND's flat shapes
// (app/src/lib/types.ts), not a server envelope. The frontend client
// (app/src/lib/api.ts) does `getJson<RadarListResponse>(...)` and reads the
// fields directly, so the proxy must return exactly these shapes:
//   lists:       { entries, asOf, cache, tier, sample? }
//   token:       TokenDetail (flat RadarEntry + ohlcv/ohlcvGated/holders/safety)
//   search:      RadarEntry[]
//   leaderboard: { rows, window, asOf, sample?, sevenDayGated, thirtyDayGated }
//   sol:         { usd, change24hPct, asOf }
// The X-Radar-Cache / X-Radar-Data-As-Of headers still carry the cache state.

import type { LeaderboardResponse, OhlcvBar, RadarEntry, SolPrice, TokenDetail } from "../../src/lib/types";
import type { LeaderboardData, OhlcvBar as ServerBar, PoolSummary, TokenDetail as ServerTokenDetail } from "./types";

export type Tier = "demo" | "pro" | "none";

/** "demo" | "pro" when a key is configured, "none" when keyless. */
export function tierFor(hasKey: boolean, env: "demo" | "pro"): Tier {
  return hasKey ? env : "none";
}

/** One pool row → the frontend's flat RadarEntry. Server score is canonical in live mode. */
export function toRadarEntry(p: PoolSummary): RadarEntry {
  return {
    poolAddress: p.poolAddress,
    mint: p.baseMint,
    name: p.name,
    symbol: p.symbol,
    dex: p.dex,
    poolCreatedAt: p.poolCreatedAt,
    priceUsd: p.priceUsd,
    fdvUsd: p.fdvUsd,
    marketCapUsd: p.marketCapUsd,
    reserveInUsd: p.reserveInUsd,
    volumeUsd: p.volumeUsd,
    txns: p.txnWindows,
    priceChangePct: p.priceChangePct,
    score: p.survival.score,
    verdict: p.survival.verdict,
    reasons: p.survival.reasons,
    scoreLite: p.survival.mode === "lite",
  };
}

export interface ListMeta {
  asOf: string;
  cache: "HIT" | "STALE" | "MISS";
  tier: Tier;
  sample?: boolean;
}

/** Lists are ranked by Survival Score descending (coordinator decision D11):
 * the API contract claims score order, so the proxy sorts — the UI sort in
 * RadarTable is belt-and-braces only. Ties keep upstream order (stable sort). */
export function toListResponse(pools: PoolSummary[], meta: ListMeta) {
  return {
    entries: pools.map(toRadarEntry).sort((a, b) => b.score - a.score),
    asOf: meta.asOf,
    cache: meta.cache,
    tier: meta.tier,
    ...(meta.sample ? { sample: true } : {}),
  };
}

/** Internal leaderboard → the frontend's flat LeaderboardResponse (D16:
 * 7d/30d megafilter rows; gated flips false ONLY when rows are non-empty). */
export function toLeaderboardResponse(data: LeaderboardData, asOf: string, sample = false): LeaderboardResponse {
  const mapRows = (rows: LeaderboardData["rows"]) =>
    rows.map((r) => ({
      dex: r.dex,
      alive: r.alive,
      fading: r.fading,
      dead: r.dead,
      total: r.pools,
      survivalPct: r.survivalRatePct,
    }));
  const sevenDayRows = mapRows(data.sevenDayRows ?? []);
  const thirtyDayRows = mapRows(data.thirtyDayRows ?? []);
  return {
    rows: mapRows(data.rows),
    // UI copy: the 48h cohort the new_pools feed supports.
    window: "48h cohort (new_pools feed)",
    asOf,
    ...(sample ? { sample: true } : {}),
    sevenDayRows,
    thirtyDayRows,
    sevenDayPools: data.sevenDayPools ?? 0,
    thirtyDayPools: data.thirtyDayPools ?? 0,
    sevenDayNote: data.sevenDayNote ?? "7d cohort needs an Analyst key + megafilter",
    thirtyDayNote: data.thirtyDayNote ?? "30d cohort needs an Analyst key + megafilter",
    sevenDayGated: sevenDayRows.length === 0,
    thirtyDayGated: thirtyDayRows.length === 0,
  };
}

/** Raw /simple/price body → the frontend's flat SolPrice. Null when unparseable. */
export function toSolPrice(body: unknown, asOf: string): SolPrice | null {
  if (typeof body !== "object" || body === null) return null;
  const sol = (body as Record<string, unknown>).solana as Record<string, unknown> | undefined;
  if (!sol || typeof sol.usd !== "number") return null;
  return {
    usd: sol.usd,
    change24hPct: typeof sol.usd_24h_change === "number" ? sol.usd_24h_change : null,
    asOf,
  };
}

/** Server OHLCV bars (unix seconds) → frontend bars (unix milliseconds). */
export function toOhlcvBars(bars: ServerBar[]): OhlcvBar[] {
  return bars.map((b) => ({ ...b, timestamp: b.timestamp * 1000 }));
}

/** Server token detail + chart → the frontend's flat TokenDetail. */
export function toTokenDetail(
  detail: ServerTokenDetail,
  ohlcv: ServerBar[] | null,
  ohlcvGated: boolean,
  sample = false,
): TokenDetail {
  const top = detail.topPools[0];
  const entry: RadarEntry = top
    ? toRadarEntry(top)
    : {
        poolAddress: detail.poolAddress ?? "",
        mint: detail.mint,
        name: detail.name ?? detail.mint,
        symbol: (detail.symbol ?? detail.name ?? detail.mint).toUpperCase(),
        dex: detail.dex ?? "unknown",
        poolCreatedAt: detail.poolCreatedAt ?? "",
        priceUsd: detail.priceUsd,
        fdvUsd: detail.fdvUsd,
        marketCapUsd: detail.marketCapUsd,
        reserveInUsd: detail.reserveInUsd,
        volumeUsd: detail.volumeUsd,
        txns: {},
        priceChangePct: detail.priceChangePct,
        score: detail.survival?.score ?? 0,
        verdict: detail.survival?.verdict ?? "Too thin to judge",
        reasons: detail.survival?.reasons ?? ["Not enough data reported to score survival"],
        scoreLite: detail.survival?.mode !== "full",
      };
  return {
    ...entry,
    // Prefer the aggregate's own fields when the top pool lacks them.
    name: detail.name ? (top ? top.name : `${detail.name} / SOL`) : entry.name,
    // Token symbols are shown uppercase in the UI (list derives "LIANG"
    // from the pool name; the contract endpoint reports "liang").
    symbol: detail.symbol ? detail.symbol.toUpperCase() : entry.symbol,
    priceUsd: detail.priceUsd ?? entry.priceUsd,
    fdvUsd: detail.fdvUsd ?? entry.fdvUsd,
    marketCapUsd: detail.marketCapUsd ?? entry.marketCapUsd,
    reserveInUsd: detail.reserveInUsd ?? entry.reserveInUsd,
    ohlcv: ohlcv ? toOhlcvBars(ohlcv) : null,
    ohlcvGated,
    // Sample flag: set only by the no-key branch (labelled sample data).
    ...(sample ? { sample: true } : {}),
    // Holders / safety (D16): from live token /info only; null on
    // failure/no-key. When present, the route has already recomputed the
    // top pool's survival in full mode, so score/verdict/reasons/scoreLite
    // above (via toRadarEntry) reflect it. Never invented.
    holders: detail.holders ?? null,
    safety: detail.safety ?? null,
  };
}
