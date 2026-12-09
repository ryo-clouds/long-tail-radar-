// Mapper tests against REAL CoinGecko payloads, recorded live 9 Dec 2026
// 23:08–23:10 WIB via the Analyst (Pro) key through the connector helper
// (fixtures in ./fixtures/). These replace the defensive/[VERIFY] guesses in
// mapTokenDetail and mapOhlcv with assertions on the true shapes:
//   - token detail: data.attributes carries total_reserve_in_usd (NOT
//     reserve_in_usd), volume_usd is h24-only, gt_score is ABSENT (it lives
//     in the /tokens/{address}/info endpoint, not here).
//   - OHLCV: data.attributes.ohlcv_list rows are [ts, o, h, l, c, v] in
//     NEWEST-FIRST order; the frontend sparkline plots in array order, so
//     the mapper must normalise to ascending (oldest first), like the
//     sample bars.
//   - top pools: GET /onchain/networks/solana/top_pools 404s even with a
//     key — the real endpoint is /onchain/networks/solana/pools with
//     sort=h24_volume_usd_desc.
//   - search + megafilter return the same JSON:API pool shape as the list
//     feeds, so mapPoolList must handle them unchanged.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mapPoolList } from "../functions/lib/coingecko";
import { mapTokenDetail } from "../functions/api/radar/token";
import { mapOhlcv } from "../functions/api/radar/ohlcv";

function loadFixture(name: string): unknown {
  // Vitest rewrites import.meta.url, so resolve from the project root instead.
  return JSON.parse(readFileSync(join(process.cwd(), "tests", "fixtures", name), "utf-8"));
}

describe("mapTokenDetail against the real payload", () => {
  it("LIANG: token-level fields come from data.attributes, reserve is total_reserve_in_usd", () => {
    const body = loadFixture("token-detail-live-liang.json");
    const d = mapTokenDetail(body, "h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump")!;
    expect(d).not.toBeNull();
    expect(d.name).toBe("Justice for Liang Jie Cai");
    expect(d.symbol).toBe("LIANG");
    expect(d.priceUsd).toBeCloseTo(0.0001579208504, 12);
    expect(d.fdvUsd).toBeCloseTo(151520.16, 2);
    expect(d.marketCapUsd).toBeCloseTo(151520.16, 2);
    // total_reserve_in_usd (21470.24) is the token-level reserve; the top
    // pool's reserve (30367.44) is NOT the token reserve.
    expect(d.reserveInUsd).toBeCloseTo(21470.24158960861, 2);
    expect(d.coinGeckoId).toBe("justice-for-liang-jie-cai");
    expect(d.topPools).toHaveLength(3);
    expect(d.poolAddress).toBe("J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi");
    expect(d.dex).toBe("pumpswap");
    // Multi-window volume comes from the top pool (token attrs only carry h24).
    expect(d.volumeUsd.h24).toBeCloseTo(662748.731536574, 2);
    expect(d.survival).not.toBeNull();
  });

  it("STENKS (brand-new): null market cap stays null, reserve falls back to the top pool", () => {
    const body = loadFixture("token-detail-live.json");
    const d = mapTokenDetail(body, "GdRSzEWHWygA2eMSFKZN1ToFG1k6p2onvutx5cYbpump")!;
    expect(d).not.toBeNull();
    expect(d.name).toBe("STENKS");
    expect(d.symbol).toBe("STENKS");
    expect(d.marketCapUsd).toBeNull(); // null on brand-new tokens — never $0
    expect(d.fdvUsd).toBeCloseTo(4688.56568, 2);
    // total_reserve_in_usd is null here, so the top pool's reserve is the fallback.
    expect(d.reserveInUsd).toBeCloseTo(1642.8841, 2);
    expect(d.coinGeckoId).toBeNull();
    expect(d.topPools).toHaveLength(1);
    expect(d.dex).toBe("pump-fun");
  });
});

describe("mapOhlcv against the real payload", () => {
  it("LIANG day bars: 7 bars, normalised to ascending (oldest first)", () => {
    const body = loadFixture("ohlcv-live.json");
    const bars = mapOhlcv(body)!;
    expect(bars).toHaveLength(7);
    // Live payload arrives newest-first; the contract is oldest-first
    // (matches the sample bars and the sparkline's left-to-right order).
    expect(bars[0]!.timestamp).toBe(1796256000);
    expect(bars[6]!.timestamp).toBe(1796774400);
    for (let i = 1; i < bars.length; i++) {
      expect(bars[i]!.timestamp).toBeGreaterThan(bars[i - 1]!.timestamp);
    }
    expect(bars[0]!.close).toBeCloseTo(4.08245742763101e-6, 12);
    expect(bars[6]!.close).toBeCloseTo(0.00015600941000781565, 12);
    expect(bars[6]!.volumeUsd).toBeCloseTo(393261.47258553526, 2);
  });
});

describe("mapPoolList against the real list payloads", () => {
  it("top pools (pools?sort=h24_volume_usd_desc): 20 pools, volume-sorted", () => {
    const pools = mapPoolList(loadFixture("top-pools-live.json"));
    expect(pools).toHaveLength(20);
    expect(pools[0]!.volumeUsd.h24).toBeCloseTo(951630060.335375, 2);
    for (const p of pools) {
      expect(p.poolAddress.length).toBeGreaterThan(30);
      expect(p.survival.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("search (onchain/search/pools?q=sol): same pool shape, 20 pools", () => {
    const pools = mapPoolList(loadFixture("search-live.json"));
    expect(pools).toHaveLength(20);
    expect(pools[0]!.name).toBe("SOL-USDC / USDC");
    expect(pools[0]!.reserveInUsd).toBeCloseTo(998274078.7403, 2);
  });

  it("megafilter (onchain/pools/megafilter): same pool shape, 20 pools", () => {
    const pools = mapPoolList(loadFixture("megafilter-live.json"));
    expect(pools).toHaveLength(20);
    expect(pools[0]!.name).toBe("CLAUDIA / SOL");
    expect(pools[0]!.reserveInUsd).toBeCloseTo(575512.306, 2);
    expect(pools[0]!.volumeUsd.h24).toBeCloseTo(1372038.09775107, 2);
  });
});
