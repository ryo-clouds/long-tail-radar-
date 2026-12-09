import { describe, expect, it } from "vitest";
import { computeLeaderboard } from "../functions/api/radar/leaderboard";
import { getMockPools } from "../functions/lib/mockData";

describe("computeLeaderboard", () => {
  it("labels the window as 48h — never 7d/30d from 48h of data", () => {
    const data = computeLeaderboard(getMockPools(), new Date("2026-12-09T15:20:00Z"));
    expect(data.window).toMatch(/^past 48h/);
    // The window label must never present a 7d/30d survival rate computed
    // from 48h of data — it says so explicitly instead.
    expect(data.window).toMatch(/7d\/30d needs an Analyst key/);
    expect(data.poolsConsidered).toBe(2);
    expect(data.windowEnd).toBe("2026-12-09T15:20:00.000Z");
  });

  it("groups by DEX and counts verdicts honestly", () => {
    const data = computeLeaderboard(getMockPools(), new Date("2026-12-09T15:20:00Z"));
    const dexes = data.rows.map((r) => r.dex);
    expect(dexes).toContain("pump-fun");
    expect(dexes).toContain("pumpswap");
    const pumpFun = data.rows.find((r) => r.dex === "pump-fun")!;
    expect(pumpFun.pools).toBe(1);
    expect(pumpFun.tooThin).toBe(1); // CHAROC is below the liquidity floor
    expect(pumpFun.survivalRatePct).toBe(0);
    const pumpswap = data.rows.find((r) => r.dex === "pumpswap")!;
    expect(pumpswap.alive).toBe(1); // LIANG is Alive
    expect(pumpswap.survivalRatePct).toBe(100);
  });
});
