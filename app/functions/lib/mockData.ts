// Mock adapter — SEEDED WITH THE REAL RECORDED PAYLOADS from API-RESEARCH.md
// §1.3 (CHAROC, new_pools) and §1.4 (LIANG, trending_pools), verified live
// 9 Dec 2026 with no key. No fabricated numbers: every mock value comes from
// those payloads, or is a labelled derivation of them (OHLCV bars).
//
// Everything this module returns is labelled `source: "sample"` by the
// routes that use it. Key-gated endpoints (token detail, OHLCV, search)
// CANNOT return live data keyless — they return these samples instead of a
// 401 wall, so the UI can be built and demoed against real shapes. When
// COINGECKO_API_KEY is set (Analyst key in the vault, verified working
// 9 Dec 2026), the proxy serves live data and these samples are only the
// no-key fallback — they are still needed for a keyless deploy.

import { mapPool } from "./coingecko";
import type { OhlcvBar, PoolSummary, TokenDetail } from "./types";

/** Exact first item of GET /onchain/networks/solana/new_pools?page=1 (9 Dec 2026). */
export const RAW_NEW_POOL_CHAROC = {
  id: "solana_6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF",
  type: "pool",
  attributes: {
    address: "6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF",
    name: "CHAROC / SOL",
    pool_created_at: "2026-12-09T15:17:07Z",
    base_token_price_usd: "0.00000065736087927712023146408008794819854674540495335244947375800671",
    quote_token_price_usd: "62.576734121592829438499791907856593367675714871",
    fdv_usd: "1280.5478788",
    market_cap_usd: null,
    price_change_percentage: { m5: "-63.843", m15: "-63.843", m30: "-63.843", h1: "-63.843", h6: "-63.843", h24: "-63.843" },
    transactions: {
      m5: { buys: 2, sells: 1, buyers: 2, sellers: 1, unique_traders: 3 },
      h24: { buys: 2, sells: 1, buyers: 2, sellers: 1, unique_traders: 3 },
    },
    volume_usd: { m5: "12.1828904822", h24: "12.1828904822" },
    reserve_in_usd: "458.559704184897",
  },
  relationships: {
    base_token: { data: { id: "solana_HaeMFDKU2DNkaSQBoyKq2gG5KqYAm54k5R5Sn3rfpump", type: "token" } },
    quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112", type: "token" } },
    dex: { data: { id: "pump-fun", type: "dex" } },
  },
};

/** Exact first item of GET /onchain/networks/solana/trending_pools?page=1 (9 Dec 2026). */
export const RAW_TRENDING_POOL_LIANG = {
  id: "solana_J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi",
  type: "pool",
  attributes: {
    address: "J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi",
    name: "LIANG / SOL",
    pool_created_at: "2026-12-03T01:07:50Z",
    base_token_price_usd: "0.000209585421680523296356909774368153958235088815638367202926238918",
    base_token_price_native_currency: "0.00000338729998550442",
    quote_token_price_usd: "62.631611067179269777491026627686761497205352454",
    fdv_usd: "206187.653471735",
    market_cap_usd: "206187.65502035",
    price_change_percentage: { m5: "1.147", m15: "-1.602", m30: "-11.106", h1: "-2.788", h6: "4.6", h24: "-47.799" },
    transactions: { h24: { buys: 7983, sells: 7750, buyers: 2401, sellers: 2702, unique_traders: 3501 } },
    volume_usd: { h24: "746917.932722944" },
    reserve_in_usd: "35443.0188",
  },
  relationships: {
    base_token: { data: { id: "solana_h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump", type: "token" } },
    quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112", type: "token" } },
    dex: { data: { id: "pumpswap", type: "dex" } },
  },
};

/** All recorded sample pools, mapped through the SAME mapper as live data. */
export function getMockPools(): PoolSummary[] {
  const out: PoolSummary[] = [];
  for (const raw of [RAW_NEW_POOL_CHAROC, RAW_TRENDING_POOL_LIANG]) {
    const mapped = mapPool(raw);
    if (mapped) out.push(mapped);
  }
  return out;
}

export function findMockPoolByMint(mint: string): PoolSummary | null {
  return getMockPools().find((p) => p.baseMint === mint) ?? null;
}

/**
 * Mock token detail, derived from the recorded pool payload + the verified
 * /coins/solana/contract/{mint} response for LIANG (API-RESEARCH.md §4.5:
 * id "justice-for-liang-jie-cai", symbol "liang", name "Justice for Liang
 * Jie Cai", categories Charity / Solana Ecosystem / Pump.fun Ecosystem).
 * Returns null for mints outside the recorded samples.
 */
export function getMockTokenDetail(mint: string): TokenDetail | null {
  const pool = findMockPoolByMint(mint);
  if (!pool) return null;
  const isLiang = mint === "h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump";
  return {
    mint,
    name: isLiang ? "Justice for Liang Jie Cai" : pool.name.split(" / ")[0],
    symbol: isLiang ? "liang" : pool.name.split(" / ")[0].toLowerCase(),
    priceUsd: pool.priceUsd,
    fdvUsd: pool.fdvUsd,
    marketCapUsd: pool.marketCapUsd,
    reserveInUsd: pool.reserveInUsd,
    volumeUsd: pool.volumeUsd,
    transactions: pool.transactions,
    uniqueTradersH24: pool.uniqueTradersH24,
    priceChangePct: pool.priceChangePct,
    dex: pool.dex,
    poolAddress: pool.poolAddress,
    poolCreatedAt: pool.poolCreatedAt,
    gtScore: null, // GT Score lives in token /info (live only) — never invented in samples.
    holders: null,
    safety: null,
    topPools: [pool],
    survival: pool.survival,
    coinGeckoId: isLiang ? "justice-for-liang-jie-cai" : null,
    categories: isLiang ? ["Charity", "Solana Ecosystem", "Pump.fun Ecosystem"] : [],
  };
}

/** Deterministic PRNG (mulberry32) so sample bars are stable across calls. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h;
}

/**
 * Sample OHLCV bars for a mock pool. Derived from the pool's recorded price
 * with a deterministic walk — labelled sample data, NOT real candles.
 * Real OHLCV is key-gated (401 verified keyless) and replaces this when
 * COINGECKO_API_KEY is set.
 */
export function getMockOhlcv(poolAddress: string, timeframe: "day" | "hour" | "minute", limit: number): OhlcvBar[] | null {
  const pool = getMockPools().find((p) => p.poolAddress === poolAddress);
  if (!pool || pool.priceUsd == null) return null;
  const stepSeconds = timeframe === "day" ? 86400 : timeframe === "hour" ? 3600 : 60;
  const rand = seededRandom(hashSeed(poolAddress + timeframe));
  const bars: OhlcvBar[] = [];
  const nowSec = Math.floor(Date.now() / 1000);
  const startSec = nowSec - limit * stepSeconds;
  let price = pool.priceUsd * (1 + (rand() - 0.5) * 0.4); // walk up to the recorded price
  const h24Vol = pool.volumeUsd.h24 ?? 0;
  for (let i = 0; i < limit; i++) {
    const open = price;
    const drift = (rand() - 0.48) * 0.06;
    const close = Math.max(open * (1 + drift), pool.priceUsd * 0.000001);
    const high = Math.max(open, close) * (1 + rand() * 0.02);
    const low = Math.min(open, close) * (1 - rand() * 0.02);
    bars.push({
      timestamp: startSec + i * stepSeconds,
      open,
      high,
      low,
      close,
      volumeUsd: (h24Vol / limit) * (0.5 + rand()),
    });
    price = close;
  }
  // Anchor the last close near the recorded price so the chart meets the list.
  if (bars.length > 0) bars[bars.length - 1]!.close = pool.priceUsd;
  return bars;
}

/** Mock search: substring filter over the recorded sample pools. Labelled sample. */
export function searchMockPools(query: string): PoolSummary[] {
  const q = query.toLowerCase();
  return getMockPools().filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.baseMint.toLowerCase().includes(q) ||
      p.poolAddress.toLowerCase().includes(q) ||
      p.dex.toLowerCase().includes(q),
  );
}

export const SAMPLE_NOTE =
  "Sample data from recorded CoinGecko payloads (9 Dec 2026) — live detail/OHLCV/search need COINGECKO_API_KEY set; without a key, these samples are served instead.";
