/// <reference types="vite/client" />
// (Needed: this file imports src/lib/api via the components, which
// reads import.meta.env; same pattern as tierAwareUi.test.ts.)
import { describe, expect, it } from "vitest";
import {
  api,
  authorityLabel,
  cohortGatedDetail,
  cohortSectionState,
  holderSafetyStats,
  sortedCohortRows,
} from "../src/lib/api";
import { MOCK_ENTRIES } from "../src/lib/mockData";
import type { LeaderboardRow } from "../src/lib/types";

// Build 2 / D16 frontend: 7d/30d cohort sections, holders/safety,
// search sample header. Honesty rules under test: cohort rows render
// only when actually returned (48h data is never relabelled), gated
// stays gated, unreported holder/safety fields are never invented.

const row = (dex: string, survivalPct: number, total = 10): LeaderboardRow => ({
  dex,
  alive: Math.round((survivalPct / 100) * total),
  fading: 0,
  dead: 0,
  total,
  survivalPct,
});

describe("cohort section visibility (D16)", () => {
  it("renders rows only when cohort rows are actually present", () => {
    expect(cohortSectionState([row("pumpswap", 40)], false)).toBe("rows");
    // Even if a stale gated flag disagrees, real rows win.
    expect(cohortSectionState([row("pumpswap", 40)], true)).toBe("rows");
  });

  it("keeps honest gated state when no rows and gated (no key/Demo/failure)", () => {
    expect(cohortSectionState(undefined, true)).toBe("gated");
    expect(cohortSectionState([], true)).toBe("gated");
  });

  it("ungated-but-empty is an empty state, not a placeholder", () => {
    expect(cohortSectionState(undefined, false)).toBe("empty");
    expect(cohortSectionState([], false)).toBe("empty");
  });

  it("gated copy never derives a cohort rate from the 48h window", () => {
    for (const label of ["7-day", "30-day"]) {
      const detail = cohortGatedDetail(label);
      expect(detail).toContain(label);
      expect(detail).toContain("48h cohort above is a separate");
      expect(detail.toLowerCase()).not.toContain("free tier");
    }
  });

  it("cohort rows sort by survival rate desc without mutating input", () => {
    const rows = [row("a", 10), row("b", 80), row("c", 50)];
    expect(sortedCohortRows(rows).map((r) => r.dex)).toEqual(["b", "c", "a"]);
    expect(rows.map((r) => r.dex)).toEqual(["a", "b", "c"]);
  });
});

describe("holders & safety display (D16)", () => {
  it("both null (lite/no-key) → no stats grid, honest not-reported copy path", () => {
    expect(holderSafetyStats({ holders: null, safety: null })).toBeNull();
  });

  it("full /info data shows count, top-10 share, GT Score, authorities", () => {
    const stats = holderSafetyStats({
      holders: { count: 12345, top10SharePct: 38.26 },
      safety: { gtScore: 82, mintAuthority: "no", freezeAuthority: "no" },
    })!;
    expect(stats).toContainEqual(["Holder count", "12,345"]);
    expect(stats).toContainEqual(["Top-10 holder share", "38.3%"]);
    expect(stats).toContainEqual(["GT Score", "82"]);
    expect(stats).toContainEqual(["Mint authority", "none (reported as “no”)"]);
    expect(stats).toContainEqual(["Freeze authority", "none (reported as “no”)"]);
  });

  it("partial data reads 'not reported' per missing field, never invented", () => {
    const stats = holderSafetyStats({
      holders: { count: null, top10SharePct: null },
      safety: null,
    })!;
    expect(stats.every(([, v]) => v === "not reported")).toBe(true);
  });

  it("authority values are shown honestly: verbatim address, yes, null", () => {
    expect(authorityLabel("SomeAuthorityAddress111")).toBe("SomeAuthorityAddress111");
    expect(authorityLabel("yes")).toBe("present (reported as “yes”)");
    expect(authorityLabel("No")).toBe("none (reported as “no”)");
    expect(authorityLabel(null)).toBe("not reported");
    expect(authorityLabel("")).toBe("not reported");
  });
});

describe("search sample state (D16/D15)", () => {
  it("mock searchWithMeta reports sample:true; api.search stays RadarEntry[]", async () => {
    const meta = await api.searchWithMeta("liang");
    expect(meta.sample).toBe(true);
    expect(meta.entries.map((e) => e.symbol)).toContain("LIANG");
    // Back-compat: existing consumers still get a plain array.
    expect((await api.search("liang")).map((e) => e.symbol)).toContain("LIANG");
    expect(await api.searchWithMeta("x")).toEqual({ entries: [], sample: true });
  });
});

describe("mock fallbacks typecheck-shape (D16)", () => {
  it("mock token detail has holders/safety null (lite, never invented)", async () => {
    const liang = MOCK_ENTRIES.find((e) => e.symbol === "LIANG")!;
    const d = await api.token(liang.mint);
    expect(d.holders).toBeNull();
    expect(d.safety).toBeNull();
  });

  it("mock leaderboard is 48h-only with 7d/30d gated and no cohort rows", async () => {
    const lb = await api.leaderboard();
    expect(lb.window).toContain("48h");
    expect(lb.sevenDayGated).toBe(true);
    expect(lb.thirtyDayGated).toBe(true);
    expect(lb.sevenDayRows).toBeUndefined();
    expect(lb.thirtyDayRows).toBeUndefined();
  });
});
