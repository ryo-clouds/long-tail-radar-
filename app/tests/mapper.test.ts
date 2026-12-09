import { describe, expect, it } from "vitest";
import { getMockPools } from "../functions/lib/mockData";
import { toListResponse, toRadarEntry } from "../functions/lib/contract";

// The proxy must emit the FRONTEND's flat RadarEntry shape (app/src/lib/types.ts):
// flat score/verdict/reasons/scoreLite, `mint` (not baseMint), `symbol`,
// and `txns` as buys/sells objects — not the server's internal envelope.
describe("toRadarEntry (frontend contract)", () => {
  it("maps the recorded LIANG pool to the flat RadarEntry shape", () => {
    const liang = getMockPools().find((p) => p.name === "LIANG / SOL")!;
    const e = toRadarEntry(liang);
    expect(e.poolAddress).toBe("J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi");
    expect(e.mint).toBe("h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump");
    expect(e.symbol).toBe("LIANG");
    expect(e.dex).toBe("pumpswap");
    expect(e.score).toBeGreaterThanOrEqual(65);
    expect(e.verdict).toBe("Alive");
    expect(e.scoreLite).toBe(true); // no holder data on Demo tier
    expect(e.reasons).toHaveLength(2);
    expect(e.txns.h24?.buys).toBe(7983);
    expect(e.txns.h24?.sells).toBe(7750);
    expect(e.txns.h24?.uniqueTraders).toBe(3501);
    expect(e.volumeUsd.h24).toBe(746917.932722944);
    expect(e.reserveInUsd).toBe(35443.0188);
    expect(e.marketCapUsd).toBe(206187.65502035);
  });

  it("maps the recorded CHAROC pool as Too thin to judge (reserve below the $1,000 floor)", () => {
    const charoc = getMockPools().find((p) => p.name === "CHAROC / SOL")!;
    const e = toRadarEntry(charoc);
    expect(e.mint).toBe("HaeMFDKU2DNkaSQBoyKq2gG5KqYAm54k5R5Sn3rfpump");
    expect(e.symbol).toBe("CHAROC");
    expect(e.verdict).toBe("Too thin to judge");
    expect(e.score).toBeLessThanOrEqual(50);
    expect(e.marketCapUsd).toBeNull(); // null on brand-new pools — never $0
    expect(e.txns.m5?.buys).toBe(2);
  });
});

describe("toListResponse (score-desc order — coordinator decision D11)", () => {
  it("returns entries sorted by Survival Score descending, regardless of input order", () => {
    const pools = getMockPools();
    const charoc = pools.find((p) => p.name === "CHAROC / SOL")!;
    const liang = pools.find((p) => p.name === "LIANG / SOL")!;
    // Feed CHAROC (low score) first: the response must still lead with LIANG.
    const res = toListResponse([charoc, liang], {
      asOf: "2026-12-10T00:00:00.000Z",
      cache: "MISS",
      tier: "demo",
    });
    expect(res.entries).toHaveLength(2);
    expect(res.entries[0]!.symbol).toBe("LIANG");
    expect(res.entries[1]!.symbol).toBe("CHAROC");
    expect(res.entries[0]!.score).toBeGreaterThan(res.entries[1]!.score);
  });
});
