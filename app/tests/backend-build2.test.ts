import { afterEach, describe, expect, it, vi } from "vitest";
import { computeSurvivalScore as serverScore } from "../functions/lib/survivalScore";
import { computeSurvivalScore as feScore } from "../src/lib/survivalScore";
import { mapTokenInfo, onRequest as tokenRoute } from "../functions/api/radar/token";
import { computeCohortRows, computeLeaderboard, megafilterUrl, onRequest as leaderboardRoute } from "../functions/api/radar/leaderboard";
import { onRequest as searchRoute } from "../functions/api/radar/search";
import { toLeaderboardResponse } from "../functions/lib/contract";
import type { PoolSummary } from "../functions/lib/types";

// Build 2 (Day 3): D13 P2, D14/D16 token /info + megafilter cohorts, D15 header.
const NOW = "2026-12-12T02:00:00Z";
const NOW_MS = new Date(NOW).getTime();

function established(volumeUsd: Record<string, number>) {
  return {
    poolAddress: "Established1111111111111111111111111111111",
    reserveInUsd: 314_000_000,
    fdvUsd: 900_000_000,
    poolCreatedAt: "2026-11-12T02:00:00Z", // 30 days old
    volumeUsd,
    transactions: { h24: 50_000 },
    uniqueTradersH24: 9_000,
    now: NOW,
  };
}

describe("P2 volume persistence uses h1, not m5 (D13/D16)", () => {
  it("established pool with m5=$0 but healthy h1 is NOT collapsing/0 — server and FE parity", () => {
    const input = established({ m5: 0, h1: 1_000_000, h6: 6_000_000, h24: 24_000_000 });
    const server = serverScore(input);
    const fe = feScore(input, NOW_MS);
    expect(server.components.volumePersistence).toBe(30);
    expect(server.reasons.join(" ")).not.toMatch(/collapsing/);
    expect(fe.components).toEqual(server.components);
    expect(fe.score).toBe(server.score);
    expect(fe.verdict).toBe(server.verdict);
  });

  it("reason string names h1 as the recent window", () => {
    // h1 rate well below h24 rate → persistence reason is a top-2 reason.
    const r = serverScore(established({ m5: 999_999, h1: 10_000, h24: 24_000_000 }));
    expect(r.components.volumePersistence).toBe(0);
    expect(r.reasons.join(" ")).toMatch(/volume rate h1 /);
    expect(r.reasons.join(" ")).not.toMatch(/volume rate m5 /);
  });

  it("falls back to the shortest window >= h1 (h6) when h1 is missing", () => {
    const input = established({ m5: 0, h6: 6_000_000, h24: 24_000_000 });
    const server = serverScore(input);
    expect(server.components.volumePersistence).toBe(30); // h6 rate == h24 rate
    expect(feScore(input, NOW_MS).components).toEqual(server.components);
  });

  it("neutral 15 when only sub-hour + one longer window (no h1, nothing to compare)", () => {
    const input = established({ m5: 0, h24: 24_000_000 });
    const server = serverScore(input);
    expect(server.components.volumePersistence).toBe(15);
    const fe = feScore(input, NOW_MS);
    expect(fe.components.volumePersistence).toBe(15);
    expect(fe.score).toBe(server.score);
  });

  it("neutral 15 when only sub-hour windows exist (h1 unavailable)", () => {
    // The internal reason mentions h1 unavailable; at exactly the midpoint
    // (15/30) it never wins a top-2 reason slot, so assert the component.
    const r = serverScore(established({ m5: 100, m15: 300, m30: 600 }));
    expect(r.components.volumePersistence).toBe(15);
    const fe = feScore(established({ m5: 100, m15: 300, m30: 600 }), NOW_MS);
    expect(fe.components.volumePersistence).toBe(15);
    expect(fe.score).toBe(r.score);
  });
});

describe("mapTokenInfo (D14/D16, shape verified BACKEND-BUILD1 §2)", () => {
  it("maps gt_score, holders.count, top_10 string→number, authorities", () => {
    const info = mapTokenInfo({
      data: {
        attributes: {
          gt_score: 71.43,
          mint_authority: "no",
          freeze_authority: "no",
          holders: {
            count: 1678,
            distribution_percentage: { top_10: "28.6068", "11_20": "10.2838", rest: "49.5765" },
          },
        },
      },
    });
    expect(info).toEqual({
      holders: { count: 1678, top10SharePct: 28.6068 },
      safety: { gtScore: 71.43, mintAuthority: "no", freezeAuthority: "no" },
    });
  });

  it("missing fields become null, never invented; malformed body → null", () => {
    expect(mapTokenInfo({ data: { attributes: {} } })).toEqual({
      holders: { count: null, top10SharePct: null },
      safety: { gtScore: null, mintAuthority: null, freezeAuthority: null },
    });
    expect(mapTokenInfo(null)).toBeNull();
    expect(mapTokenInfo({})).toBeNull();
    expect(mapTokenInfo("nope")).toBeNull();
  });
});

function fakePool(dex: string, verdict: string, i: number): PoolSummary {
  return {
    poolAddress: `${dex}-${i}`,
    dex,
    survival: { score: verdict === "Alive" ? 80 : verdict === "Fading" ? 50 : 20, verdict },
  } as unknown as PoolSummary;
}

describe("leaderboard megafilter cohorts (D14/D16)", () => {
  it("megafilter URL: sort/reserve/windows present, NO checks param", () => {
    const u7 = megafilterUrl("https://pro-api.coingecko.com/api/v3", "7d", 2);
    expect(u7).toContain("/onchain/pools/megafilter?");
    expect(u7).toContain("networks=solana");
    expect(u7).toContain("sort=pool_created_at_desc");
    expect(u7).toContain("reserve_in_usd_min=1000");
    expect(u7).toContain("include=base_token,quote_token,dex");
    expect(u7).toContain("page=2");
    expect(u7).toContain("pool_created_hour_min=168");
    expect(u7).toContain("pool_created_hour_max=192");
    expect(u7).not.toContain("checks");
    const u30 = megafilterUrl("https://pro-api.coingecko.com/api/v3", "30d", 1);
    expect(u30).toContain("pool_created_hour_min=696");
    expect(u30).toContain("pool_created_hour_max=720");
    expect(u30).not.toContain("checks");
  });

  it("cohort rows hide DEXes with total < 5 and sort by survivalPct desc", () => {
    const pools = [
      ...Array.from({ length: 6 }, (_, i) => fakePool("raydium", i < 3 ? "Alive" : "Fading", i)),
      ...Array.from({ length: 4 }, (_, i) => fakePool("pumpswap", "Alive", i)), // n=4 → hidden
      ...Array.from({ length: 5 }, (_, i) => fakePool("orca", "Alive", i)),
    ];
    const rows = computeCohortRows(pools);
    expect(rows.map((r) => r.dex)).toEqual(["orca", "raydium"]);
    expect(rows[0]).toMatchObject({ pools: 5, alive: 5, survivalRatePct: 100 });
    expect(rows[1]).toMatchObject({ pools: 6, alive: 3, survivalRatePct: 50 });
  });

  it("contract: gated flips false ONLY when rows non-empty; notes/pools pass through", () => {
    const base = computeLeaderboard([], new Date(NOW));
    const empty = toLeaderboardResponse(
      { ...base, sevenDayRows: [], thirtyDayRows: [], sevenDayPools: 12, thirtyDayPools: 0, sevenDayNote: "n<5 per DEX", thirtyDayNote: "megafilter unavailable" },
      NOW,
    ) as unknown as Record<string, unknown>;
    expect(empty.sevenDayGated).toBe(true);
    expect(empty.thirtyDayGated).toBe(true);
    expect(empty.sevenDayPools).toBe(12);
    expect(empty.sevenDayNote).toBe("n<5 per DEX");

    const rows = computeCohortRows(Array.from({ length: 5 }, (_, i) => fakePool("orca", "Alive", i)));
    const full = toLeaderboardResponse(
      { ...base, sevenDayRows: rows, thirtyDayRows: rows, sevenDayPools: 60, thirtyDayPools: 55, sevenDayNote: "7d cohort", thirtyDayNote: "30d cohort" },
      NOW,
    ) as unknown as { sevenDayGated: boolean; thirtyDayGated: boolean; sevenDayRows: { dex: string; total: number; survivalPct: number }[] };
    expect(full.sevenDayGated).toBe(false);
    expect(full.thirtyDayGated).toBe(false);
    expect(full.sevenDayRows[0]).toMatchObject({ dex: "orca", total: 5, survivalPct: 100 });
  });

  it("48h-only data stays gated with an honest note", () => {
    const out = toLeaderboardResponse(computeLeaderboard([], new Date(NOW)), NOW) as unknown as Record<string, unknown>;
    expect(out.sevenDayGated).toBe(true);
    expect(out.thirtyDayGated).toBe(true);
    expect(String(out.sevenDayNote)).toMatch(/Analyst|megafilter/);
  });
});

describe("leaderboard route megafilter sampling (pro key, stubbed upstream)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("paginates ≤3 pages, dedupes, stops on short page; cohort failure stays gated", async () => {
    const pool = (addr: string) => ({
      id: `solana_${addr}`,
      type: "pool",
      attributes: {
        address: addr,
        name: "T / SOL",
        pool_created_at: "2026-12-05T00:00:00Z",
        base_token_price_usd: "1",
        fdv_usd: "2000000",
        market_cap_usd: "2000000",
        reserve_in_usd: "500000",
        volume_usd: { h1: "400000", h24: "5000000" },
        transactions: { h24: { buys: 5000, sells: 5000, unique_traders: 4000 } },
        price_change_percentage: { h24: "1" },
      },
      relationships: {
        base_token: { data: { id: "solana_11111111111111111111111111111111111111111111" } },
        quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
        dex: { data: { id: "raydium" } },
      },
    });
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      if (url.includes("new_pools")) return new Response(JSON.stringify({ data: [] }), { status: 200 });
      if (url.includes("megafilter") && url.includes("pool_created_hour_min=168")) {
        if (url.includes("page=1"))
          return new Response(JSON.stringify({ data: Array.from({ length: 20 }, (_, i) => pool(`Mega7dPool${i}`)) }), { status: 200 });
        // page 2: short page (stop) with one duplicate of page 1
        return new Response(JSON.stringify({ data: [pool("Mega7dPool0"), pool("Mega7dPool20"), pool("Mega7dPool21")] }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 500 }); // 30d cohort fails
    });
    const res = await leaderboardRoute({
      request: new Request("http://127.0.0.1/api/radar/leaderboard"),
      env: { COINGECKO_API_KEY: "test-key-not-real", COINGECKO_API_ENV: "pro" },
      waitUntil: () => undefined,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.sevenDayGated).toBe(false);
    expect(body.sevenDayPools).toBe(22); // 20 + 2 new, 1 deduped
    expect(body.thirtyDayGated).toBe(true);
    expect(body.thirtyDayPools).toBe(0);
    expect(String(body.thirtyDayNote)).toMatch(/megafilter request failed/);
    const mega = calls.filter((u) => u.includes("megafilter"));
    expect(mega).toHaveLength(3); // 7d p1+p2 (short page stops), 30d p1 (failure stops)
    expect(mega.every((u) => !u.includes("checks"))).toBe(true);
  });
});

describe("search sample header (D15)", () => {
  it("no-key search sets X-Radar-Sample: true", async () => {
    const res = await searchRoute({
      request: new Request("http://127.0.0.1/api/radar/search?q=liang"),
      env: {},
      waitUntil: () => undefined,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Radar-Sample")).toBe("true");
  });
});

describe("token /info wiring (keyed path, stubbed upstream)", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubUpstream(mint: string, pool: string, infoStatus: number) {
    const tokenBody = {
      data: {
        attributes: { name: "Test Token", symbol: "test", price_usd: "1", fdv_usd: "2000000", market_cap_usd: "2000000", total_reserve_in_usd: "500000", volume_usd: { h24: "5000000" } },
        relationships: { top_pools: { data: [{ id: `solana_${pool}` }] } },
      },
      included: [
        {
          id: `solana_${pool}`,
          type: "pool",
          attributes: {
            address: pool,
            name: "TEST / SOL",
            pool_created_at: "2026-12-01T00:00:00Z",
            base_token_price_usd: "1",
            fdv_usd: "2000000",
            market_cap_usd: "2000000",
            reserve_in_usd: "500000",
            volume_usd: { m5: "0", h1: "400000", h6: "2000000", h24: "5000000" },
            transactions: { h24: { buys: 10000, sells: 10000, unique_traders: 8000 } },
            price_change_percentage: { h24: "1" },
          },
          relationships: {
            base_token: { data: { id: `solana_${mint}` } },
            quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
            dex: { data: { id: "raydium" } },
          },
        },
      ],
    };
    const infoBody = {
      data: {
        attributes: {
          gt_score: 71.43,
          mint_authority: "no",
          freeze_authority: "no",
          holders: { count: 1678, distribution_percentage: { top_10: "28.6068" } },
        },
      },
    };
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("/info")) return new Response(JSON.stringify(infoBody), { status: infoStatus });
      if (url.includes("/ohlcv/")) return new Response(JSON.stringify({}), { status: 404 });
      return new Response(JSON.stringify(tokenBody), { status: 200 });
    });
  }

  it("info success → holders/safety populated, full-mode score (scoreLite false)", async () => {
    const mint = "11111111111111111111111111111111111111111111";
    stubUpstream(mint, "PoolInfoOk111111111111111111111111111111111", 200);
    const res = await tokenRoute({
      request: new Request(`http://127.0.0.1/api/radar/token?mint=${mint}`),
      env: { COINGECKO_API_KEY: "test-key-not-real", COINGECKO_API_ENV: "pro" },
      waitUntil: () => undefined,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.holders).toEqual({ count: 1678, top10SharePct: 28.6068 });
    expect(body.safety).toEqual({ gtScore: 71.43, mintAuthority: "no", freezeAuthority: "no" });
    expect(body.scoreLite).toBe(false);
    expect(typeof body.score).toBe("number");
  });

  it("info failure → holders/safety null, lite mode, detail still 200", async () => {
    const mint = "22222222222222222222222222222222222222222222";
    stubUpstream(mint, "PoolInfoFail1111111111111111111111111111111", 500);
    const res = await tokenRoute({
      request: new Request(`http://127.0.0.1/api/radar/token?mint=${mint}`),
      env: { COINGECKO_API_KEY: "test-key-not-real", COINGECKO_API_ENV: "pro" },
      waitUntil: () => undefined,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.holders).toBeNull();
    expect(body.safety).toBeNull();
    expect(body.scoreLite).toBe(true);
  });
});
