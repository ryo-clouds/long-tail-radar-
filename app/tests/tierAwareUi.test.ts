/// <reference types="vite/client" />
// (Needed: this file imports src/lib/api, which reads import.meta.env;
// the functions typecheck project has no vite client types otherwise.)
import { describe, expect, it } from "vitest";
import { api } from "../src/lib/api";
import {
  MEGAFILTER_GATED_DETAIL,
  TOKEN_ERROR_NOTE,
  compareEmptyNote,
  leaderboardSubtitle,
  tooThinCount,
} from "../src/lib/tierCopy";
import { MOCK_ENTRIES } from "../src/lib/mockData";

// Tier-aware UI copy: "sample" / "needs a key" wording may appear ONLY
// when the proxy actually reports it (sample flag / ohlcvGated). Live data
// (tier demo/pro, no sample flag) must never carry that copy.

describe("tier-aware UI copy", () => {
  it("compare empty state mentions sample mode only when the feed is a sample", () => {
    expect(compareEmptyNote(true)).toContain("sample mode");
    expect(compareEmptyNote(false)).toBeNull();
    expect(compareEmptyNote(undefined)).toBeNull();
  });

  it("leaderboard subtitle claims live data only when the feed is live", () => {
    expect(leaderboardSubtitle(false)).toContain("live CoinGecko pool data");
    expect(leaderboardSubtitle(undefined)).toContain("live CoinGecko pool data");
    expect(leaderboardSubtitle(true)).not.toContain("live");
    expect(leaderboardSubtitle(true)).toContain("sample");
  });

  it("token error copy never claims the detail endpoint needs a key", () => {
    expect(TOKEN_ERROR_NOTE.toLowerCase()).not.toContain("api key");
    expect(TOKEN_ERROR_NOTE.toLowerCase()).not.toContain("key-gated");
    expect(TOKEN_ERROR_NOTE.toLowerCase()).not.toContain("needs the");
  });

  it("mock token detail reports OHLCV gated (keyless fallback) — the only place the gated state may appear", async () => {
    const liang = MOCK_ENTRIES.find((e) => e.symbol === "LIANG")!;
    const d = await api.token(liang.mint);
    expect(d.ohlcv).toBeNull();
    expect(d.ohlcvGated).toBe(true);
  });

  it("mock search filters by symbol/name/mint with a 2-char minimum (S2)", async () => {
    expect((await api.search("liang")).map((e) => e.symbol)).toContain("LIANG");
    expect((await api.search("charoc")).map((e) => e.symbol)).toContain("CHAROC");
    expect(await api.search("x")).toEqual([]);
    expect(await api.search("")).toEqual([]);
  });
});

describe("leaderboard honesty", () => {
  it("counts the unjudged remainder so the row sums to n", () => {
    // Live 48h cohort: most pools are below the $1k floor ("Too thin to
    // judge") and the proxy only tallies Alive/Fading/Dead — the rest
    // must be shown, not silently dropped.
    expect(tooThinCount({ total: 14, alive: 0, fading: 3, dead: 0 })).toBe(11);
    expect(tooThinCount({ total: 1, alive: 1, fading: 0, dead: 0 })).toBe(0);
    expect(tooThinCount({ total: 0, alive: 0, fading: 0, dead: 0 })).toBe(0);
  });

  it("7d/30d gated copy never claims the free tier — the key is wired, megafilter is not", () => {
    expect(MEGAFILTER_GATED_DETAIL.toLowerCase()).not.toContain("free tier");
    expect(MEGAFILTER_GATED_DETAIL.toLowerCase()).not.toContain("currently on");
    expect(MEGAFILTER_GATED_DETAIL).toContain("megafilter");
  });
});
