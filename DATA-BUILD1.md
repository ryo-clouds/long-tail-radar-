# Long Tail Radar — Data Analyst Build 1 Report

> **Date:** 9 Dec 2026, ~23:08–23:12 WIB (fetches) · scored 23:09–23:12 WIB
> **Analyst:** Data Analyst (web3 specialist role), Build 1
> **Method:** live CoinGecko calls via the connector helper (`custom.coingecko`, Fajar's Analyst key, Pro host). All calls 200, fast (1–6s), no retries, no 429.
> **Scoring:** the REAL production code — scratch script `/tmp/lt-score.ts` (not committed) imports `mapPoolList` + `computeLeaderboard` from `app/functions/lib/` via tsx. No production code was modified.
> **Formula under test:** server canonical (D1) — vol persistence 30 / txn 20 / liquidity 20 / FDV-sanity 15 / age 15, floor $1,000, ≥65 Alive, 35–64 Fading, <35 Dead, below floor → "Too thin to judge" (cap 50).

## 1. Live data fetched

| Feed | Call | Result |
|---|---|---|
| `new_pools` p1 | Pro host, keyed | 200, 20 pools |
| `new_pools` p2 | Pro host, keyed | 200, 20 pools (overlaps p1 — feed shifts as new pools arrive; 35 unique across p1+p2) |
| `trending_pools` p1 | Pro host, keyed | 200, 20 pools |
| `megafilter` base (see §4) | Pro host, keyed | 200, 20 pools |
| `megafilter` 7d cohort (168–192h) | Pro host, keyed | 200, 1 pool |
| `megafilter` 30d cohort (696–720h) | Pro host, keyed | 200, 0 pools with full filters; 20 with reserve-only; 3 with checks-only |

Raw payloads saved in `/tmp` (`new_pools_p1.json`, `new_pools_p2.json`, `trending_p1.json`, `megafilter*.json`, `mf30_*.json`) — ephemeral, not committed.

## 2. Survival Score validation — live data

### 2.1 Distribution (deduped, n=55: new_pools 35 unique + trending 20)

| Verdict | Count | Share |
|---|---|---|
| Alive | 17 | 31% |
| Fading | 32 | 58% |
| Dead | **0** | 0% |
| Too thin to judge | 6 | 11% |

Sensible shape — not all Alive, not all Dead. Split by feed is informative:

- **New pools (n=35 unique, all 1–2 min old):** Alive 1, Fading 28, Too thin 6. Scores cluster **45–61** — every fresh pump.fun pool lands Fading. This is the formula's neutral priors doing their job (vol persistence neutral 15 for age <1h + FDV 15 + age 5 = 35 baseline; txn + liquidity decide 45–61), not a bug — but it means **the formula cannot separate a 2-minute-old future winner from a 2-minute-old corpse**. The one Alive exception proves separation is possible when the data exists: **TopP (pumpswap, 2 min old, liq $77,955, 190 txns) → 69 Alive**.
- **Trending (n=20, 10h–307d old):** Alive 16, Fading 4, Dead 0. Older, established pools score Alive as expected.
- **No "all 0" bias:** brand-new pools do NOT score 0 (lowest fresh-pool score observed: 43 Too thin, 45 Fading).
- **No thin-liquidity hype scoring high:** MAYHEM G ($6 liq, 92 txns, $134 vol) → 40 Too thin; $UEI ($33 liq, 84 txns) → 45 Too thin; GETPAID ($51 liq, 77 txns) → 46 Too thin. The floor + cap work.

### 2.2 LIANG spot-check — PASS (with drift explained)

- **LIANG (pumpswap, pool `J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi`): 79 Alive** (Day 0: 80 Alive). Still Alive, same verdict.
- Drift is real live-data movement, not a formula change: reserve $35,443 → $30,338; FDV $206k → $152k; h24 volume $747k → $662k; txns 15,733 → 14,638. Components: vol 14 / txn 20 / liq 17 / fdv 15 / age 13.
- Reasons named checkable numbers: "14,638 txns in 24h from 3,290 unique traders" + "FDV $152,050 is 5.0× liquidity $30,338". ✓

### 2.3 Tokens scored (full list, deduped n=55)

**New pools (35 unique):** STENKS 53 Fading · GETPAID 46 Too thin · BINCHK 45 Fading · COMET 48 Fading · cap 46 Fading · DOG 57 Fading · Tit 43 Too thin · 401K 60 Fading / 55 Fading (two pools, same symbol) · DOLPHIN 50 Fading · wind 48/50 Fading · LMAO 49 Fading / 47 Too thin · BIBI 59 Fading · song 50/53 Fading · TopP **69 Alive** · FATCHY 54 Fading · MAYHEM G 40 Too thin · TopG 46 Fading (×2 pools) · FHC 61 Fading · uinhim 47 Fading · ORB 51 Fading · Skynet 57 Fading · MFP 52 Fading · EVIL 48 Fading · NEEB 54 Fading · titsbuttass 50 Fading · QSC 49 Fading · $CAT 50 Too thin · $UEI 45 Too thin · bob 53 Fading · GrenCAT 53 Fading.

**Trending (20):** LIANG 79 Alive · RUMORS 88 Alive · CLAUDIA 86 Alive · QI 73 Alive · LDR 74 Alive · LAURA 71 Alive · P=NIS 94 Alive · mihao 69 Alive · FUNNY 95 Alive · Poppy 64 Fading · CATE 79 Alive · STONK 61 Fading · ALM 74 Alive · SI 61 Fading · SPCX 90 Alive · USELESS 67 Alive · Punch 83 Alive · GOLD 62 Fading · VINE 83 Alive · Bonk 73 Alive.

### 2.4 Findings — one real bug + three formula observations (PROPOSALS ONLY, no edits made)

**P1 — BUG: `liquidityDepth` goes NEGATIVE for reserve < $100 (both server + frontend).**
`Math.round(20 * Math.min(1, Math.log10(reserve / 100) / 3))` with no lower clamp. Observed live: MAYHEM G reserve $6 → **−8**; $UEI $33 → **−3**; GETPAID $51 → **−2**. This violates the types.ts contract ("component sub-scores (each 0..its max)") and can surface a negative number in the UI component breakdown. Verdicts are unaffected (below-floor cap at 50 dominates), so impact is display-only — but it is a genuine bug, present in both `app/functions/lib/survivalScore.ts` and `app/src/lib/survivalScore.ts` (identical code). **Proposal: clamp at 0 — `Math.max(0, Math.round(...))` — in both files.** One line each; coordinator decision.

**P2 — OBSERVATION: the m5 window zeroes the 30-pt persistence component on quiet 5 minutes (noisy recent window).**
The formula compares the SHORTEST available window (always m5 in list payloads) against h24. A single quiet 5 minutes → ratio ~0 → 0/30. In the megafilter 30d cohort (n=20), **12/20 pools got volumePersistence 0**, including three deep-liquidity CLMM pools that are plainly not dying: **SOL-USDC ($314M liq → 59 Fading), LTC ($1.09B liq → 59 Fading), USOR ($33.8M liq → 60 Fading)** — all labelled "collapsing" because m5 volume was $0 while h24 volume was ~$129k. A quiet 5 minutes is normal for a CLMM pool; the label is wrong there and scores will flicker Alive↔Fading on 5-minute noise. Same shape in trending: Poppy (10,632 txns/24h) 64 Fading and STONK ($1M liq) 61 Fading purely on m5 ≈ $0. **Proposal: use h1 (not m5) as the "recent" window for the persistence ratio, or average the m5+m15+h1 rates — coordinator decision.** This keeps the decay signal while removing single-sample noise.

**P3 — OBSERVATION: the Dead verdict is nearly unreachable (0 Dead in ~79 scored pools).**
Arithmetic floor for a ≥7d pool with a normal FDV ratio: vol 0 + txn 0 + liq ~7 + fdv 15 + age 15 = **37 → Fading**. Age (+15) and FDV-sanity (+15) are near-free points for any old, normally-priced pool, so a listed corpse with $0 volume and 0 txns still lands Fading. Dead currently requires an absurd FDV ratio AND zero activity AND reserve just above the floor. For a product whose pitch is "which tokens are already dead", shipping with a Dead verdict nobody ever sees is a credibility gap. **Proposal (pick one, coordinator decision): (a) make age points conditional on activity — old + $0 h24 volume → age 0, not 15; (b) $0 h24 volume AND 0 txns → Dead regardless of other components; (c) raise the Dead threshold to <40.** I recommend (a)+(b): a pool with no volume and no trades in 24h is dead by any plain reading.

**P4 — OBSERVATION (weaker): FDV/liquidity 0 does not block Alive.**
KNOTS (FDV 675× liq) → 71 Alive; NBIS (229×) → 66 Alive; NVDAx (3,678×) → 73 Alive. A token with FDV $79M on $21k liquidity can still be Alive on txn/volume strength. **Consideration only, not a firm proposal:** cap the verdict at Fading when FDV/liq > 100×. High txn activity arguably justifies Alive; leave to the coordinator.

**P5 — NOTE (not a bug): FDV/liquidity is a structural freebie on fresh pump.fun pools.**
Bonding-curve pools have FDV/reserve ≈ 1.0–3.6× by construction → always 15/15. The component carries no signal on fresh pools; the score's discrimination there comes only from txn + liquidity. No change proposed — just don't cite FDV-sanity as evidence on fresh pools.

**P6 — NOTE: non-AMM DEXes have null reserve → always "Too thin to judge".**
Manifest (limit-order-book) pools report `reserve_in_usd: null` — NVDAx ×3 pools in the 30d cohort all scored 22 Too thin despite FDV $71M. Structurally correct per the floor rule, but leaderboard rows for `manifest` will read 100% tooThin. UI copy caveat, not a formula issue.

**Tests:** existing suite green — `vitest run tests/survivalScore.test.ts tests/leaderboard.test.ts tests/frontendSurvivalScore.test.ts` → **18/18 passed**. Frontend `src/lib/survivalScore.ts` confirmed identical logic to server (same weights, floor, thresholds, same P1 bug).

## 3. Launchpad Leaderboard validation (48h)

Ran the **real `computeLeaderboard`** (same function the `/api/radar/leaderboard` route uses) on live new_pools p1+p2 (n=40), plus an independent raw aggregation cross-check. **Math matches exactly.**

| DEX | n | Alive | Fading | Dead | Too thin | Survival | Median score |
|---|---|---|---|---|---|---|---|
| pumpswap | 1 | 1 | 0 | 0 | 0 | **100%** | 69 |
| pump-fun | 36 | 0 | 29 | 0 | 7 | **0%** | 50 |
| meteora-dbc | 1 | 0 | 1 | 0 | 0 | 0% | 48 |
| bags-fm | 1 | 0 | 1 | 0 | 0 | 0% | 57 |
| meteora-damm-v2 | 1 | 0 | 1 | 0 | 0 | 0% | 53 |

Raw cross-check: pump-fun 0/36 = 0% · pumpswap 1/1 = 100% · meteora-dbc 0/1 · bags-fm 0/1 · meteora-damm-v2 0/1. ✓ Identical to `computeLeaderboard` output. Window label is honest ("past 48h … 7d/30d needs an Analyst key + megafilter"). ✓

**Small-sample caveats (UI copy must carry these):**
- **4 of 5 DEX rows are n=1.** pumpswap "100% survival" is one pool (TopP). The three 0% rows are one pool each. **UI rule: show `n` on every row; rows with n<5 must carry a "small sample" caveat (or be hidden/collapsed).** A leaderboard that headlines "pumpswap 100% vs pump.fun 0%" on n=1 vs n=36 is misleading even though the arithmetic is right.
- **pump-fun 0% is largely a formula prior, not a measured survival rate.** A fresh bonding-curve pool cannot reach 65 (age <1h → 5 pts; bonding-curve liquidity ~$1–7k → 7–12 pts; txn ceiling ~14–18) unless liquidity is deep — so 0/36 Alive says "new pump.fun pools are born unproven", not "pump.fun kills 100% of tokens in 48h". The UI must not present the 48h number as a survival rate over time; it is a *birth-quality* snapshot. The honest survival measure is the megafilter 7d/30d cohort (§4).

## 4. Megafilter assessment (Analyst+ only)

### 4.1 Base call — WORKS

`GET /onchain/pools/megafilter?networks=solana&include=base_token,quote_token,dex&sort=h6_trending&reserve_in_usd_min=1000&checks=good_gt_score`
→ **HTTP 200 with the Analyst key, 20 pools.** Payload shape is the standard pool shape (`pool_created_at`, `reserve_in_usd`, `fdv_usd`, volume/txn windows) and **maps cleanly through the production `mapPoolList`** — scored without modification. Mix is old/established pools (oldest: Fartcoin, created 2024-10-18). DEX mix: pumpswap 9, orca 4, raydium 4, meteora 2, raydium-clmm 1. No `gt_score` field in attributes (the `checks` param filters server-side; it does not return the score).

### 4.2 Cohort windows — WORK, with a filter caveat

- **7d cohort** (`pool_created_hour_min=168&pool_created_hour_max=192` + reserve≥$1k + `good_gt_score`): **200, 1 pool** — CLAUDIA (meteora), created 2026-12-01T18:17:27Z ≈ 190h before fetch. ✓ Window semantics confirmed (hours since creation). Scored through the production formula: **83 Alive** (vol 30 / txn 20 / liq 18 / fdv 0 / age 15).
- **30d cohort** (`696–720h` + reserve≥$1k + `good_gt_score`): **200, 0 pools.** Diagnostic calls pin the cause:
  - reserve-only (696–720h): **20 pools** (full page).
  - checks-only (696–720h): **3 pools** (all NVDAx/manifest, null reserve).
  - both: **0 pools** (the 3 GT-passing pools have reserve < $1k / null).
  - → **`checks=good_gt_score` is the binding filter on old cohorts.** Almost no 30-day-old long-tail pool passes the GT-score check. It is a filter for already-established tokens, not for cohort sampling.
- **30d reserve-only cohort scores (n=20, production formula):** Alive 8, Fading 12, Dead 0 — HWAN 97, hSOL 92, wXMR 87, Hope 89, NVDAx (meteora) 73, KNOTS 71, PAYDAY 66, NBIS 66 Alive; FAIR 50, Wolf 51, Sakura 49, OPNW 57, SAT 50, LS 42, RISE 49, Biberty 53, SCOUT 42, SOL-USDC 59, LTC 59, USOR 60 Fading. (The three $100M+ liquidity CLMM pools landing Fading is the P2 m5-noise finding, §2.4.)

### 4.3 Verdict: 7d/30d cohorts ARE feasible — but not with the current filter set

- **Do NOT use `checks=good_gt_score` for cohort sampling** (kills the 30d cohort: 0 results). Use `reserve_in_usd_min=1000` only.
- **Do NOT sort by `h6_trending` for cohort sampling** — it returns only pools hot in the last 6h, i.e. a survivorship/recency-biased sample. Use `sort=pool_created_at_desc` (verified accepted: returns 200; with both filters it returned 0 for the same GT-score reason, not a sort error) or no sort param.
- **Paginate.** Megafilter returns 20/page; one page per cohort is too thin for per-DEX rates (the 30d reserve-only page already spans 9 DEXes). Budget ~3 pages × 2 cohorts = 6 calls per leaderboard refresh — trivial on the Analyst plan (500 RPM / 500k mo), cache 1h as designed.
- **Bottom line:** v1 can ship the honest 48h leaderboard now, and the 7d/30d leaderboard is a real Day-3 upgrade via megafilter with the corrected params — it does **not** require snapshots/KV history. The leaderboard route needs a megafilter path behind the same response shape (already anticipated in `leaderboard.ts` comments).

## 5. Proposals for the coordinator (no code changed)

| # | Proposal | Evidence | Severity |
|---|---|---|---|
| P1 | Clamp `liquidityDepth` at 0 in both score files | Negative components live: −8/−3/−2 | Bug, display-only |
| P2 | Use h1 (not m5) as the recent window for volume persistence | SOL-USDC/LTC/USOR ($100M+ liq) scored Fading on m5=$0; 12/20 in 30d cohort got persistence 0 | Formula behaviour |
| P3 | Make Dead reachable: age points conditional on activity, and/or $0 vol + 0 txns → Dead | 0 Dead in ~79 pools; arithmetic floor 37 for old pools | Formula behaviour |
| P4 | (Consider) cap verdict at Fading when FDV/liq > 100× | KNOTS 675× → 71 Alive; NVDAx 3,678× → 73 Alive | Optional |
| L1 | Leaderboard UI: show `n` per row; caveat/hide rows with n<5 | 4/5 live rows are n=1; pumpswap "100%" is one pool | UI copy |
| L2 | Leaderboard UI: do not present the 48h number as a time-based survival rate | pump-fun 0% is a birth-quality prior, not 48h survival | UI copy |
| M1 | Megafilter cohorts: drop `good_gt_score`, sort by `pool_created_at_desc`, paginate 3 pages per cohort | 30d cohort: 0 items with checks, 20 without; 1 item in 7d window with checks | Build (Day 3) |

## 6. Open / not verified in this pass

- The leaderboard **route handler over HTTP** was not called (no deployed Pages env in this sandbox); verification is at the `computeLeaderboard` function level + independent aggregation. QA should re-verify against the deployed `/api/radar/leaderboard` on Day 2.
- Megafilter pagination beyond page 1 (`page=2,3` params) was not called — assumed standard `page` param per the other list endpoints; backend to confirm when wiring the megafilter path.
- GT Score / top-holder adjustments (full mode) could not be tested — no token-info call was made in this pass and the megafilter payload carries no GT score field. Score ran in lite mode throughout, as designed.
