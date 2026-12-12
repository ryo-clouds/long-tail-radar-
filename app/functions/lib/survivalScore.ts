// Survival Score — Long Tail Radar's own calculation from CoinGecko data.
// NOT a CoinGecko rating. NOT financial advice. Verdicts describe observed
// survival data only (SPEC §6: no price predictions, no buy/avoid labels).
//
// PURE function: no network, no clock except the `now` override (tests).
// Weights are defined here (the Data Analyst set inputs, not weights) and
// published in the README. TDD: see tests/survivalScore.test.ts.
//
// ── Weights (total 100) ───────────────────────────────────────────────
// 1. Volume persistence ......... 30 — does volume survive across windows?
//    Per-hour rate of the h1 window (P2, D13: NOT m5 — a quiet 5 minutes
//    must not zero an established pool; fallback shortest window >= h1,
//    neutral 15 when no such window can be compared) vs the LONGEST one.
//    Collapsing short-window volume = dying. One window only, or a pool
//    younger than 1h (windows overlap, decay is meaningless) → neutral 15.
// 2. Txn activity ............... 20 — log-scaled h24 txn count.
//    0 txns → 0; ~1,000 txns → 20. Falls back to the largest window present.
// 3. Liquidity depth ............ 20 — log-scaled reserve_in_usd.
//    CoinGecko has no `liquidity_usd`; reserve_in_usd is the proxy.
// 4. FDV / liquidity sanity ..... 15 — fdv_usd / reserve_in_usd.
//    ≤5 → 15; 5–20 → 15→8; 20–100 → 8→2; >100 → 0. Absurd FDV on thin
//    liquidity is the classic long-tail death shape.
// 5. Pool age ................... 15 — older + still listed = proven.
//    <1h → 5 (unproven); 1–24h → 9; 1–7d → 13; ≥7d → 15.
// ── Adjustments (only when the input exists — never invented) ─────────
// - GT Score (token info): <40 → −5; ≥70 → +3.
// - Top-10 holder share (Analyst+ only): >50% → −8; >80% → −15.
// ── Rules ─────────────────────────────────────────────────────────────
// - LIQUIDITY_FLOOR_USD = $1,000. Below the floor (or unknown reserve) the
//   verdict is "Too thin to judge" and the score is capped at 50, no matter
//   how hot the volume is. Thin-liquidity hype is what the Radar must not
//   amplify.
// - Liquidity retention vs launch is APPROXIMATED from volume-window decay
//   (ARCHITECTURE.md §4.4 option i). We NEVER fabricate a launch-time
//   liquidity number.
// - Verdicts: ≥65 Alive; 35–64 Fading; <35 Dead; below floor → Too thin.
// - Reasons: the 2 components furthest from their midpoint, each naming a
//   checkable number.

import type { SurvivalScoreInput, SurvivalScoreResult, Verdict, VolumeWindow } from "./types";

export const LIQUIDITY_FLOOR_USD = 1000;

export const SURVIVAL_LABEL =
  "Survival Score — our calculation from CoinGecko data, not a CoinGecko rating. Not financial advice.";

const WINDOW_HOURS: Record<VolumeWindow, number> = {
  m5: 5 / 60,
  m15: 15 / 60,
  m30: 30 / 60,
  h1: 1,
  h6: 6,
  h24: 24,
};

function num(v: number | null | undefined): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function fmtUsd(v: number): string {
  return `$${Math.round(v).toLocaleString("en-US")}`;
}

function volumePersistence(input: SurvivalScoreInput, ageHours: number | null): { score: number; reason: string } {
  const entries = (Object.entries(input.volumeUsd) as [VolumeWindow, number][])
    .map(([w, v]) => ({ w, v: num(v), hours: WINDOW_HOURS[w] }))
    .filter((e) => e.v != null && e.v >= 0) as { w: VolumeWindow; v: number; hours: number }[];
  if (entries.length < 2 || (ageHours != null && ageHours < 1)) {
    const only = entries[0];
    return {
      score: 15,
      reason:
        only != null
          ? `only ${only.w} volume reported (${fmtUsd(only.v)}) — too little window data to judge persistence`
          : "no volume windows reported — persistence cannot be judged",
    };
  }
  const sorted = [...entries].sort((a, b) => a.hours - b.hours);
  const longest = sorted[sorted.length - 1];
  // P2 (D13/D16): recent window is h1 — a quiet 5 minutes (m5=$0) must not
  // zero persistence on an established pool. Fallback: shortest window
  // >= h1. If that fallback IS the longest window (only sub-hour windows
  // plus one longer window, or no >=h1 window at all) there is nothing to
  // compare against → neutral 15, never a fabricated collapse/holding.
  const recent = sorted.find((e) => e.hours >= 1);
  if (!recent || recent === longest) {
    const reported = sorted.map((e) => e.w).join(", ");
    return {
      score: 15,
      reason: sorted.some((e) => e.w === "h1")
        ? `h1 volume reported (${fmtUsd(recent?.v ?? 0)}) but no longer window to compare persistence against`
        : `h1 volume unavailable (only ${reported} reported) — too little window data to judge persistence`,
    };
  }
  const recentRate = recent.v / recent.hours;
  const longRate = longest.v / longest.hours;
  if (longRate <= 0) {
    return { score: 0, reason: `${longest.w} volume is $0 while the pool still exists — volume has stopped` };
  }
  const ratio = Math.min(1, recentRate / longRate);
  return {
    score: Math.round(30 * ratio),
    reason: `volume rate ${recent.w} ${fmtUsd(recentRate)}/h vs ${longest.w} ${fmtUsd(longRate)}/h — ${ratio >= 0.99 ? "holding" : ratio >= 0.5 ? "softening" : "collapsing"}`,
  };
}

function txnActivity(input: SurvivalScoreInput): { score: number; reason: string } {
  const h24 = num(input.transactions.h24);
  const fallback = (Object.values(input.transactions) as (number | undefined)[])
    .map(num)
    .filter((v): v is number => v != null);
  const txns = h24 ?? (fallback.length > 0 ? Math.max(...fallback) : null);
  if (txns == null) return { score: 0, reason: "no transaction counts reported" };
  const score = Math.round(20 * Math.min(1, Math.log10(1 + txns) / 3));
  const traders = num(input.uniqueTradersH24);
  return {
    score,
    reason:
      traders != null
        ? `${txns.toLocaleString("en-US")} txns in 24h from ${traders.toLocaleString("en-US")} unique traders`
        : `${txns.toLocaleString("en-US")} txns in 24h`,
  };
}

function liquidityDepth(reserve: number | null): { score: number; reason: string } {
  if (reserve == null) return { score: 0, reason: "liquidity (reserve) not reported" };
  if (reserve <= 0) return { score: 0, reason: "liquidity (reserve) is $0" };
  // QA fix (Build 1, DATA-BUILD1.md P1): Math.log10(reserve / 100) is
  // negative for reserve < $100 (e.g. $6 → −8) and nothing clamped it.
  // Components are 0..their max per the contract — clamp at 0.
  const score = Math.max(0, Math.round(20 * Math.min(1, Math.log10(reserve / 100) / 3)));
  return { score, reason: `liquidity (reserve) ${fmtUsd(reserve)}` };
}

function fdvLiquidity(fdv: number | null, reserve: number | null): { score: number; reason: string } {
  if (fdv == null || reserve == null || reserve <= 0) {
    return { score: 7, reason: "FDV/liquidity ratio cannot be computed — FDV or reserve missing" };
  }
  const ratio = fdv / reserve;
  let score: number;
  if (ratio <= 5) score = 15;
  else if (ratio <= 20) score = Math.round(15 - (7 * (ratio - 5)) / 15);
  else if (ratio <= 100) score = Math.round(8 - (6 * (ratio - 20)) / 80);
  else score = 0;
  return { score, reason: `FDV ${fmtUsd(fdv)} is ${ratio.toFixed(1)}× liquidity ${fmtUsd(reserve)}` };
}

function poolAge(poolCreatedAt: string | null, now: Date): { score: number; reason: string; ageHours: number | null } {
  if (!poolCreatedAt) return { score: 5, reason: "pool creation time not reported", ageHours: null };
  const created = new Date(poolCreatedAt).getTime();
  if (!Number.isFinite(created)) return { score: 5, reason: "pool creation time not reported", ageHours: null };
  const ageHours = Math.max(0, (now.getTime() - created) / 3_600_000);
  if (ageHours < 1) return { score: 5, reason: `pool is ${Math.max(1, Math.round(ageHours * 60))} minutes old — unproven`, ageHours };
  if (ageHours < 24) return { score: 9, reason: `pool is ${ageHours.toFixed(1)} hours old`, ageHours };
  if (ageHours < 24 * 7) return { score: 13, reason: `pool is ${(ageHours / 24).toFixed(1)} days old and still listed`, ageHours };
  return { score: 15, reason: `pool is ${(ageHours / 24).toFixed(1)} days old and still listed`, ageHours };
}

export function computeSurvivalScore(input: SurvivalScoreInput): SurvivalScoreResult {
  const now = input.now != null ? new Date(input.now) : new Date();
  const reserve = num(input.reserveInUsd);
  const fdv = num(input.fdvUsd);

  const age = poolAge(input.poolCreatedAt, now);
  const vol = volumePersistence(input, age.ageHours);
  const txn = txnActivity(input);
  const liq = liquidityDepth(reserve);
  const fdvLiq = fdvLiquidity(fdv, reserve);

  const components = {
    volumePersistence: vol.score,
    txnActivity: txn.score,
    liquidityDepth: liq.score,
    fdvLiquidity: fdvLiq.score,
    poolAge: age.score,
  };

  let score =
    components.volumePersistence +
    components.txnActivity +
    components.liquidityDepth +
    components.fdvLiquidity +
    components.poolAge;

  // Adjustments — only when the input actually exists.
  const hasHolderData = input.top10HolderSharePct != null || input.gtScore != null;
  if (input.gtScore != null) {
    if (input.gtScore < 40) score -= 5;
    else if (input.gtScore >= 70) score += 3;
  }
  if (input.top10HolderSharePct != null) {
    if (input.top10HolderSharePct > 80) score -= 15;
    else if (input.top10HolderSharePct > 50) score -= 8;
  }

  const belowLiquidityFloor = reserve == null || reserve < LIQUIDITY_FLOOR_USD;
  if (belowLiquidityFloor) score = Math.min(score, 50);
  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: Verdict;
  if (belowLiquidityFloor) verdict = "Too thin to judge";
  else if (score >= 65) verdict = "Alive";
  else if (score >= 35) verdict = "Fading";
  else verdict = "Dead";

  // Top 2 reasons: components furthest from their midpoint, each with a number.
  const maxes = { volumePersistence: 30, txnActivity: 20, liquidityDepth: 20, fdvLiquidity: 15, poolAge: 15 };
  const reasonsByKey: Record<keyof typeof components, string> = {
    volumePersistence: vol.reason,
    txnActivity: txn.reason,
    liquidityDepth: liq.reason,
    fdvLiquidity: fdvLiq.reason,
    poolAge: age.reason,
  };
  const reasons = (Object.keys(components) as (keyof typeof components)[])
    .map((k) => ({ k, dev: Math.abs(components[k] - maxes[k] / 2), text: reasonsByKey[k] }))
    .sort((a, b) => b.dev - a.dev)
    .slice(0, 2)
    .map((r) => r.text);

  return {
    score,
    verdict,
    mode: hasHolderData ? "full" : "lite",
    components,
    reasons,
    belowLiquidityFloor,
    label: SURVIVAL_LABEL,
  };
}
