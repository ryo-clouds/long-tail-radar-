import { describe, expect, it } from "vitest";
import { computeSurvivalScore, LIQUIDITY_FLOOR_USD } from "../functions/lib/survivalScore";
import type { SurvivalScoreInput } from "../functions/lib/types";

// Fixtures use the REAL recorded CoinGecko payloads from API-RESEARCH.md
// §1.3 (CHAROC, new_pools) and §1.4 (LIANG, trending_pools), 9 Dec 2026.
const NOW = "2026-12-09T15:20:00Z";

const charoc: SurvivalScoreInput = {
  poolAddress: "6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF",
  name: "CHAROC / SOL",
  reserveInUsd: 458.559704184897,
  fdvUsd: 1280.5478788,
  marketCapUsd: null,
  poolCreatedAt: "2026-12-09T15:17:07Z",
  volumeUsd: { m5: 12.1828904822, h24: 12.1828904822 },
  transactions: { m5: 3, h24: 3 },
  uniqueTradersH24: 3,
  now: NOW,
};

const liang: SurvivalScoreInput = {
  poolAddress: "J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi",
  name: "LIANG / SOL",
  reserveInUsd: 35443.0188,
  fdvUsd: 206187.653471735,
  marketCapUsd: 206187.65502035,
  poolCreatedAt: "2026-12-03T01:07:50Z",
  volumeUsd: { h24: 746917.932722944 },
  transactions: { h24: 15733 },
  uniqueTradersH24: 3501,
  now: NOW,
};

function aliveToken(): SurvivalScoreInput {
  return {
    poolAddress: "Alive11111111111111111111111111111111111111",
    reserveInUsd: 500_000,
    fdvUsd: 2_000_000,
    marketCapUsd: 2_000_000,
    poolCreatedAt: "2026-12-04T15:20:00Z", // 5 days old
    volumeUsd: { m5: 50_000, h1: 400_000, h6: 2_000_000, h24: 5_000_000 },
    transactions: { m5: 800, h1: 5_000, h6: 12_000, h24: 20_000 },
    uniqueTradersH24: 8_000,
    now: NOW,
  };
}

function deadToken(): SurvivalScoreInput {
  return {
    poolAddress: "Dead111111111111111111111111111111111111111",
    reserveInUsd: 2_000,
    fdvUsd: 1_000_000,
    marketCapUsd: 1_000_000,
    poolCreatedAt: "2026-11-19T15:20:00Z", // 20 days old
    volumeUsd: { m5: 10, h1: 100, h6: 500, h24: 800_000 },
    transactions: { m5: 0, h1: 1, h6: 2, h24: 2 },
    uniqueTradersH24: 2,
    now: NOW,
  };
}

describe("computeSurvivalScore", () => {
  it("is a pure function: same input gives the same output", () => {
    expect(computeSurvivalScore(liang)).toEqual(computeSurvivalScore(liang));
  });

  it("scores the real LIANG pool as Alive (deep liquidity, heavy sustained volume)", () => {
    const r = computeSurvivalScore(liang);
    expect(r.verdict).toBe("Alive");
    expect(r.score).toBeGreaterThanOrEqual(65);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(Number.isInteger(r.score)).toBe(true);
  });

  it("marks the real CHAROC pool 'Too thin to judge' (reserve below the floor)", () => {
    expect(LIQUIDITY_FLOOR_USD).toBe(1000);
    const r = computeSurvivalScore(charoc);
    expect(r.belowLiquidityFloor).toBe(true);
    expect(r.verdict).toBe("Too thin to judge");
    expect(r.score).toBeLessThanOrEqual(50);
  });

  it("never lets a below-floor token score above 50, no matter how hot its volume is", () => {
    const hotThin = { ...aliveToken(), reserveInUsd: 500, fdvUsd: 2_000 };
    const r = computeSurvivalScore(hotThin);
    expect(r.score).toBeLessThanOrEqual(50);
    expect(r.verdict).toBe("Too thin to judge");
  });

  it("scores a healthy multi-window token as Alive", () => {
    const r = computeSurvivalScore(aliveToken());
    expect(r.verdict).toBe("Alive");
    expect(r.score).toBeGreaterThanOrEqual(65);
  });

  it("scores a collapsed-volume token as Dead", () => {
    const r = computeSurvivalScore(deadToken());
    expect(r.verdict).toBe("Dead");
    expect(r.score).toBeLessThan(35);
  });

  it("scores a middling token as Fading", () => {
    const fading = {
      ...aliveToken(),
      reserveInUsd: 20_000,
      volumeUsd: { m5: 100, h1: 2_000, h6: 50_000, h24: 400_000 },
      transactions: { m5: 2, h1: 40, h6: 300, h24: 800 },
    };
    const r = computeSurvivalScore(fading);
    expect(r.verdict).toBe("Fading");
    expect(r.score).toBeGreaterThanOrEqual(35);
    expect(r.score).toBeLessThan(65);
  });

  it("returns exactly 2 reasons, each naming a checkable number", () => {
    const r = computeSurvivalScore(liang);
    expect(r.reasons).toHaveLength(2);
    for (const reason of r.reasons) {
      expect(reason).toMatch(/\d/); // names a number
    }
  });

  it("runs in lite mode without holder/GT data, and labels itself as our calculation", () => {
    const r = computeSurvivalScore(liang);
    expect(r.mode).toBe("lite");
    expect(r.label).toMatch(/our calculation from CoinGecko data, not a CoinGecko rating/);
  });

  it("switches to full mode and penalises extreme holder concentration when holder data is present", () => {
    const base = computeSurvivalScore({ ...aliveToken(), gtScore: 80, top10HolderSharePct: 20 });
    const concentrated = computeSurvivalScore({ ...aliveToken(), gtScore: 80, top10HolderSharePct: 85 });
    expect(base.mode).toBe("full");
    expect(concentrated.score).toBeLessThan(base.score);
  });

  it("treats missing reserve/volume as too thin, never as a healthy zero-data score", () => {
    const r = computeSurvivalScore({
      poolAddress: "Empty1111111111111111111111111111111111111",
      reserveInUsd: null,
      fdvUsd: null,
      poolCreatedAt: null,
      volumeUsd: {},
      transactions: {},
      now: NOW,
    });
    expect(r.verdict).toBe("Too thin to judge");
    expect(r.score).toBeLessThanOrEqual(50);
  });

  it("component sub-scores add up to the total (before the floor cap)", () => {
    const r = computeSurvivalScore(aliveToken());
    const sum =
      r.components.volumePersistence +
      r.components.txnActivity +
      r.components.liquidityDepth +
      r.components.fdvLiquidity +
      r.components.poolAge;
    expect(r.score).toBeLessThanOrEqual(sum);
    expect(sum).toBeLessThanOrEqual(100);
  });
});
