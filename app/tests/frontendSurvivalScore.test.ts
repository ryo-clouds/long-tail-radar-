import { describe, expect, it } from "vitest";
import { computeSurvivalScore as feScore, scoreEntry, LIQUIDITY_FLOOR_USD } from "../src/lib/survivalScore";
import { computeSurvivalScore as serverScore } from "../functions/lib/survivalScore";
import { MOCK_ENTRIES, MOCK_AS_OF } from "../src/lib/mockData";
import type { SurvivalScoreInput } from "../functions/lib/types";

// Parity tests for DECISIONS.md D1: the frontend mock adapter
// (src/lib/survivalScore.ts) must be a faithful port of the canonical
// server formula (functions/lib/survivalScore.ts) — same weights, floor,
// and thresholds — so mock and live agree on the recorded fixtures.
//
// NOTE on the number 88: the Backend report's live-trending LIANG 88 was a
// different upstream snapshot (15:46, richer volume windows), NOT the
// recorded fixture. On the recorded fixture both sides score LIANG 80
// Alive (components 15/20/17/15/13) — and the Backend report's live token
// detail also scored LIANG 80. 80 is the reproducible parity number; 88 is
// not reproducible from any recorded payload, so it is NOT asserted here.
const NOW_MS = new Date(MOCK_AS_OF).getTime();

const liang = MOCK_ENTRIES.find((e) => e.symbol === "LIANG")!;
const charoc = MOCK_ENTRIES.find((e) => e.symbol === "CHAROC")!;

function serverInput(symbol: "LIANG" | "CHAROC"): SurvivalScoreInput {
  const e = symbol === "LIANG" ? liang : charoc;
  // FE VolumeWindows allow null; the server input takes numbers only.
  const volumeUsd: Partial<Record<"m5" | "m15" | "m30" | "h1" | "h6" | "h24", number>> = {};
  for (const [w, v] of Object.entries(e.volumeUsd)) {
    if (typeof v === "number") volumeUsd[w as keyof typeof volumeUsd] = v;
  }
  return {
    poolAddress: e.poolAddress,
    name: e.name,
    reserveInUsd: e.reserveInUsd,
    fdvUsd: e.fdvUsd,
    marketCapUsd: e.marketCapUsd,
    poolCreatedAt: e.poolCreatedAt,
    volumeUsd,
    transactions: Object.fromEntries(
      (["m5", "h1", "h6", "h24"] as const)
        .filter((w) => e.txns[w])
        .map((w) => [w, e.txns[w]!.buys + e.txns[w]!.sells]),
    ),
    uniqueTradersH24: e.txns.h24?.uniqueTraders ?? null,
    now: MOCK_AS_OF,
  };
}

describe("frontend Survival Score parity (D1)", () => {
  it("scores mock LIANG 80 Alive — identical to the server on the same fixture", () => {
    const r = scoreEntry(liang, NOW_MS);
    expect(r.score).toBe(80);
    expect(r.verdict).toBe("Alive");
    expect(r.components).toEqual({
      volumePersistence: 15, // only h24 volume reported → neutral
      txnActivity: 20,
      liquidityDepth: 17,
      fdvLiquidity: 15,
      poolAge: 13, // 6.6 days old
    });
    expect(r.lite).toBe(true);
    const server = serverScore(serverInput("LIANG"));
    expect(server.score).toBe(r.score);
    expect(server.verdict).toBe(r.verdict);
    expect(server.components).toEqual(r.components);
  });

  it("scores mock CHAROC 'Too thin to judge' — identical to the server", () => {
    expect(LIQUIDITY_FLOOR_USD).toBe(1000);
    const r = scoreEntry(charoc, NOW_MS);
    expect(r.belowLiquidityFloor).toBe(true);
    expect(r.verdict).toBe("Too thin to judge");
    expect(r.score).toBe(43);
    expect(r.score).toBeLessThanOrEqual(50);
    const server = serverScore(serverInput("CHAROC"));
    expect(server.score).toBe(r.score);
    expect(server.verdict).toBe(r.verdict);
    expect(server.components).toEqual(r.components);
  });

  it("uses the $1,000 floor, not the old $100 threshold", () => {
    // Reserve $500 with otherwise healthy numbers: verdict must be
    // "Too thin to judge" (old formula only went too-thin below $100).
    const r = feScore(
      {
        reserveInUsd: 500,
        fdvUsd: 2000,
        poolCreatedAt: "2026-12-04T15:20:00Z",
        volumeUsd: { m5: 50_000, h1: 400_000, h6: 2_000_000, h24: 5_000_000 },
        transactions: { m5: 800, h1: 5_000, h6: 12_000, h24: 20_000 },
        uniqueTradersH24: 8_000,
      },
      NOW_MS,
    );
    expect(r.belowLiquidityFloor).toBe(true);
    expect(r.verdict).toBe("Too thin to judge");
    expect(r.score).toBeLessThanOrEqual(50);
  });

  it("ranks the mock board LIANG first: score descending, not recency", () => {
    const sorted = [...MOCK_ENTRIES].sort((a, b) => b.score - a.score);
    expect(sorted[0]!.symbol).toBe("LIANG");
    expect(sorted[1]!.symbol).toBe("CHAROC");
    expect(sorted[0]!.score).toBeGreaterThan(sorted[1]!.score);
  });
});
