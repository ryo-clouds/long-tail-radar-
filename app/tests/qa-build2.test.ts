// QA Build 2 — independent spec tests for DECISIONS.md D13 (P2) + D16.
// Written 12 Dec 2026 while Backend/Frontend Build 2 is in flight.
// Public exports only: computeSurvivalScore (server + frontend port, D1/D16
// "identical in both survivalScore files") and toLeaderboardResponse
// (functions/lib/contract.ts). No implementation files edited by QA.
//
// P2 (D13/D16): volume-persistence recent window = h1, NOT m5. Fallback:
// shortest window >= h1; if none besides sub-hour windows, neutral 15.
// Motivation: m5 = $0 on a quiet 5 minutes zeroed the 30-pt component for
// established pools (SOL-USDC / LTC scored 59 Fading, "collapsing").
import { describe, expect, it } from "vitest";
import { computeSurvivalScore as serverScore } from "../functions/lib/survivalScore";
import { computeSurvivalScore as frontendScore } from "../src/lib/survivalScore";
import { toLeaderboardResponse } from "../functions/lib/contract";
import type { LeaderboardData, SurvivalScoreInput } from "../functions/lib/types";

const NOW = "2026-12-12T02:20:00Z";
const NOW_MS = Date.parse(NOW);

// Established, healthy pool shape (deep reserve, sane FDV, old, active).
function healthy(volumeUsd: SurvivalScoreInput["volumeUsd"], poolCreatedAt = "2026-11-22T02:20:00Z"): SurvivalScoreInput {
  return {
    poolAddress: "QaBuild2Healthy1111111111111111111111111111",
    reserveInUsd: 500_000,
    fdvUsd: 2_000_000,
    marketCapUsd: 2_000_000,
    poolCreatedAt, // default: 20 days old
    volumeUsd,
    transactions: { h24: 20_000 },
    uniqueTradersH24: 8_000,
    now: NOW,
  };
}

function both(input: SurvivalScoreInput) {
  const server = serverScore(input);
  const frontend = frontendScore(
    {
      reserveInUsd: input.reserveInUsd,
      fdvUsd: input.fdvUsd,
      poolCreatedAt: input.poolCreatedAt,
      volumeUsd: input.volumeUsd,
      transactions: input.transactions,
      uniqueTradersH24: input.uniqueTradersH24,
      gtScore: input.gtScore,
      top10HolderSharePct: input.top10HolderSharePct,
    },
    NOW_MS,
  );
  // D1/D16: the two files must agree exactly.
  expect(frontend.components).toEqual(server.components);
  expect(frontend.score).toBe(server.score);
  expect(frontend.verdict).toBe(server.verdict);
  return server;
}

describe("P2 — volume persistence recent window is h1, not m5 (D13/D16)", () => {
  it("m5 = $0 with a healthy h1 does not zero persistence or label the pool collapsing", () => {
    // h1 rate $400k/h vs h24 rate ~$208k/h -> ratio capped at 1 -> 30/30.
    const r = both(healthy({ m5: 0, h1: 400_000, h6: 2_000_000, h24: 5_000_000 }));
    expect(r.components.volumePersistence).toBe(30);
    expect(r.verdict).toBe("Alive");
    expect(r.reasons.join(" ")).not.toMatch(/collapsing/);
  });

  it("an m5 spike does not rescue a collapsed h1 (m5 ignored in both directions)", () => {
    // h1 rate $10k/h vs h24 rate $200k/h -> ratio 0.05 -> round(30*0.05) = 2.
    const r = both(healthy({ m5: 1_000_000, h1: 10_000, h6: 600_000, h24: 4_800_000 }));
    expect(r.components.volumePersistence).toBe(2);
  });

  it("h1 truly $0 against a big h24 still scores persistence 0 (P2 must not mask death)", () => {
    const r = both(healthy({ m5: 0, h1: 0, h6: 0, h24: 4_800_000 }));
    expect(r.components.volumePersistence).toBe(0);
  });

  it("h1 missing: falls back to the shortest window >= h1 (h6), ignoring sub-hour windows", () => {
    // h6 rate $200k/h vs h24 rate $200k/h -> 30/30, despite m5/m30 = $0.
    const r = both(healthy({ m5: 0, m30: 0, h6: 1_200_000, h24: 4_800_000 }));
    expect(r.components.volumePersistence).toBe(30);
  });

  it("only sub-hour windows reported: neutral 15, never 0 and never 30", () => {
    const r = both(healthy({ m5: 0, m15: 0, m30: 5_000 }));
    expect(r.components.volumePersistence).toBe(15);
  });

  it("only h24 plus sub-hour windows: neutral 15 (h24 cannot be its own recent window)", () => {
    const r = both(healthy({ m5: 0, m30: 0, h24: 4_800_000 }));
    expect(r.components.volumePersistence).toBe(15);
  });

  it("young pool (<1h): neutral 15 — windows overlap, decay is meaningless", () => {
    const r = both(healthy({ m5: 0, h1: 100_000, h24: 100_000 }, "2026-12-12T01:50:00Z")); // 30 min old
    expect(r.components.volumePersistence).toBe(15);
  });

  it("pool just over 1h old uses h1 vs the longest window", () => {
    // 2h old; h1 rate $200k/h vs h24 rate $200k/h -> 30/30 despite m5 = $0.
    const r = both(healthy({ m5: 0, h1: 200_000, h24: 4_800_000 }, "2026-12-12T00:20:00Z"));
    expect(r.components.volumePersistence).toBe(30);
  });
});

// D16 leaderboard gating, via the public contract mapper. The positive flip
// (rows present -> gated false) needs the Build-2 cohort input/route and is
// covered as a stub-upstream route test in QA-BUILD2-PLAN.md §3; here QA pins
// the invariant that must hold for every response this mapper emits today:
// gated flips false ONLY when the corresponding rows array is non-empty,
// cohort rows with total n<5 never appear, and the 48h window label never
// presents a 7d/30d number.
describe("D16 — leaderboard contract gating invariant", () => {
  const data48h: LeaderboardData = {
    rows: [
      { dex: "pumpswap", pools: 14, alive: 3, fading: 8, dead: 1, tooThin: 2, survivalRatePct: 21, medianScore: 44 },
      { dex: "raydium", pools: 1, alive: 0, fading: 0, dead: 0, tooThin: 1, survivalRatePct: 0, medianScore: 29 },
    ],
    window: "past 48h (new_pools feed window — 7d/30d needs an Analyst key + megafilter)",
    windowStart: "2026-12-10T02:20:00.000Z",
    windowEnd: NOW,
    computedAt: NOW,
    poolsConsidered: 15,
  };

  it("48h-only data: sevenDayGated/thirtyDayGated stay true and no cohort rows are invented", () => {
    const res = toLeaderboardResponse(data48h, NOW) as unknown as Record<string, unknown>;
    const seven = res.sevenDayRows as { total: number }[] | undefined;
    const thirty = res.thirtyDayRows as { total: number }[] | undefined;
    // Gated may flip false ONLY with non-empty rows (D16).
    if (!seven || seven.length === 0) expect(res.sevenDayGated).toBe(true);
    if (!thirty || thirty.length === 0) expect(res.thirtyDayGated).toBe(true);
    // Any cohort row that does appear must clear the n>=5 minimum (D14/D16).
    for (const row of [...(seven ?? []), ...(thirty ?? [])]) {
      expect(row.total).toBeGreaterThanOrEqual(5);
    }
    // Hard rule (D9/D16): the shipped window is labelled 48h, never 7d/30d.
    expect(res.window as string).toMatch(/48h/);
    expect(res.window as string).not.toMatch(/^(7d|30d|7-day|30-day)/i);
    // 48h rows pass through with total/survivalPct mapped (flat contract, D7).
    const rows = res.rows as { dex: string; total: number; survivalPct: number }[];
    expect(rows[0]).toMatchObject({ dex: "pumpswap", total: 14, survivalPct: 21 });
  });

  it("sample leaderboard is labelled sample and still gated", () => {
    const res = toLeaderboardResponse(data48h, NOW, true) as unknown as Record<string, unknown>;
    expect(res.sample).toBe(true);
    expect(res.sevenDayGated).toBe(true);
    expect(res.thirtyDayGated).toBe(true);
  });
});
