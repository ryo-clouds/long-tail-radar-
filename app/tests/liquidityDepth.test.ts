import { describe, expect, it } from "vitest";
import { computeSurvivalScore as computeServer } from "../functions/lib/survivalScore";
import { computeSurvivalScore as computeFrontend } from "../src/lib/survivalScore";
import type { SurvivalScoreInput } from "../functions/lib/types";

// QA regression test (Build 1, 9 Dec 2026; found by the Data Analyst on LIVE
// data, DATA-BUILD1.md P1): `liquidityDepth` goes NEGATIVE for reserve <
// $100 — Math.log10(reserve / 100) is negative there and nothing clamps
// it. Live: MAYHEM G reserve $6 → −8; $UEI $33 → −3; GETPAID $51 → −2.
// The types.ts contract says component sub-scores are each 0..their max,
// so a negative component can surface in the UI breakdown. Verdicts are
// unaffected (the below-floor cap at 50 dominates) — display-only bug.
// Fix: clamp the component at 0, in BOTH files (server is canonical,
// frontend is its faithful port per D1).
function thinPool(reserve: number): SurvivalScoreInput {
  return {
    poolAddress: "Thin11111111111111111111111111111111111111",
    name: "THIN / SOL",
    reserveInUsd: reserve,
    fdvUsd: reserve * 2,
    marketCapUsd: null,
    poolCreatedAt: "2026-12-09T15:17:07Z",
    volumeUsd: { m5: 12, h24: 134 },
    transactions: { m5: 3, h24: 92 },
    uniqueTradersH24: 40,
    now: "2026-12-09T15:20:00Z",
  };
}

describe("liquidityDepth never goes negative (P1)", () => {
  it.each([6, 33, 51, 99, 100])("server: reserve $%s → liquidityDepth in 0..20", (reserve) => {
    const r = computeServer(thinPool(reserve));
    expect(r.components.liquidityDepth).toBeGreaterThanOrEqual(0);
    expect(r.components.liquidityDepth).toBeLessThanOrEqual(20);
  });

  it.each([6, 33, 51, 99, 100])("frontend: reserve $%s → liquidityDepth in 0..20", (reserve) => {
    const input = thinPool(reserve);
    const r = computeFrontend(
      {
        reserveInUsd: input.reserveInUsd,
        fdvUsd: input.fdvUsd,
        poolCreatedAt: input.poolCreatedAt,
        volumeUsd: input.volumeUsd,
        transactions: input.transactions,
        uniqueTradersH24: input.uniqueTradersH24,
      },
      new Date("2026-12-09T15:20:00Z").getTime(),
    );
    expect(r.components.liquidityDepth).toBeGreaterThanOrEqual(0);
    expect(r.components.liquidityDepth).toBeLessThanOrEqual(20);
  });

  it("server and frontend agree on the thin-pool components", () => {
    const input = thinPool(6);
    const s = computeServer(input);
    const f = computeFrontend(
      {
        reserveInUsd: input.reserveInUsd,
        fdvUsd: input.fdvUsd,
        poolCreatedAt: input.poolCreatedAt,
        volumeUsd: input.volumeUsd,
        transactions: input.transactions,
        uniqueTradersH24: input.uniqueTradersH24,
      },
      new Date("2026-12-09T15:20:00Z").getTime(),
    );
    expect(f.components).toEqual(s.components);
    expect(f.score).toBe(s.score);
    expect(f.verdict).toBe(s.verdict);
  });
});
