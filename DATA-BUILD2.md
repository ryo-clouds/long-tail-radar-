# Long Tail Radar — Data Analyst Build 2: P2 re-validation design + cohort methodology

> **Date:** 12 Dec 2026, ~09:19 WIB (Day 3 / Build 2, design pass — no live calls, no code edited)
> **Inputs:** DECISIONS.md D13 (P2 approved), D14 (megafilter params), D16 (Day-3 contract:
> h1 persistence, 168–192h / 696–720h cohorts, `reserve_in_usd_min=1000`,
> `sort=pool_created_at_desc`, ≤3 pages/cohort, rows with n<5 hidden), DATA-BUILD1.md §2.4 P2 / §4.
> **Versions measured:** OLD m5 formula first (09:19 WIB, before Backend's parallel P2
> change landed): `app/functions/lib/survivalScore.ts` sha256 `88ccb276…c2e1a`,
> `app/src/lib/survivalScore.ts` sha256 `0ea25695…ab8`, both mtime 9 Dec 16:20 UTC.
> Backend's P2 implementation then landed mid-pass (mtime 12 Dec 09:20 WIB; new sha256
> `f0927a79…394` server / `59f7a955…fe` frontend), so every fixture was **re-run against
> the actual new code in both files** — all numbers below match both the hand arithmetic
> and the landed implementation (§1.5). No code was edited by the Data Analyst.
> **Method:** scratch scripts in `/tmp` importing `computeSurvivalScore` READ-ONLY via tsx.
> "New h1" numbers were first emulated on the old code by deleting sub-hour windows
> (m5/m15/m30), then verified directly on the new code. **All numbers below are worked
> examples, not live data.** Live re-validation is §3's checklist.

## 1. P2 worked examples — old m5 vs new h1 persistence

### 1.1 Canonical established pool (SOL-USDC-like, reproduces the observed mis-score)

Inputs (chosen to match DATA-BUILD1 P2: SOL-USDC, reserve $314M, old score 59 Fading,
h24 volume ~$129k, m5 volume $0; FDV ≈ reserve and age >7d per the task spec):

| Input | Value |
|---|---|
| reserve_in_usd | $314,000,000 |
| fdv_usd | $314,000,000 (ratio 1.0×) |
| pool age | 30 days (≥7d) |
| volume m5 / m15 / m30 | $0 / $900 / $2,400 (quiet last 5 minutes) |
| volume h1 / h6 / h24 | $5,400 / $32,400 / $129,600 — steady $5,400/h, h1 rate = h24 rate |
| txns h24 | 24 (≈1/hour, avg $5,400/txn — reproduces the observed txn component) |

Hand arithmetic (weights 30/20/20/15/15, floor $1,000, ≥65 Alive):

- liquidityDepth = round(20 · min(1, log10(314,000,000/100)/3)) = round(20 · min(1, 6.497/3)) = **20/20**
- fdvLiquidity: ratio 1.0 ≤ 5 → **15/15**
- poolAge: ≥7d → **15/15**
- txnActivity = round(20 · log10(1+24)/3) = round(9.32) = **9/20**
- volumePersistence OLD: m5 rate $0/h vs h24 rate $5,400/h → ratio 0 → **0/30**
- volumePersistence NEW: h1 rate $5,400/h vs h24 rate $5,400/h → ratio 1.0 → **30/30**

| | vol /30 | txn /20 | liq /20 | fdv /15 | age /15 | Total | Verdict |
|---|---|---|---|---|---|---|---|
| **OLD (m5)** | 0 | 9 | 20 | 15 | 15 | **59** | **Fading** |
| **NEW (h1)** | 30 | 9 | 20 | 15 | 15 | **89** | **Alive** |

Script output matches the hand arithmetic exactly, including reasons:
OLD top reason *"volume rate m5 $0/h vs h24 $5,400/h — collapsing"*;
NEW top reason *"volume rate h1 $5,400/h vs h24 $5,400/h — holding"*.
Delta **+30 points, verdict flips Fading → Alive**. The old 59 also exactly reproduces
the live SOL-USDC score from DATA-BUILD1, so this example is calibrated, not invented.

Why the old formula mislabels here: liq+fdv+age already give 50, so the pool needs
vol+txn ≥ 15 to reach Alive. With m5 = $0 the entire burden falls on txn, which needs
≥ ~149 txns/24h (txn component 15) to compensate — a deep CLMM pool trading $129.6k/day
in 24 large trades cannot. Sensitivity (same pool, vol 0): 24 txns → 59 Fading;
100 txns → 63 Fading; 149 txns → 65 Alive; 1,000 txns → 70 Alive. I.e. under m5, an
established pool's verdict is decided by whether a trade happened in the last 5 minutes
or by raw txn count — neither is "is volume persisting".

### 1.2 Variants — P2 fixes noise, does not whitewash decay

Same pool, only h1/m5 varied (script-verified):

| Case | Change | OLD total | NEW vol | NEW total | Reading |
|---|---|---|---|---|---|
| A canonical | m5 $0, h1 $5,400 (100% of h24 rate) | 59 Fading | 30 | **89 Alive** | quiet 5 min, healthy hour → fixed |
| B softening | m5 $0, h1 $2,700 (50%) | 59 Fading | 15 | **74 Alive** | real halving still scores mid persistence |
| C genuine collapse | m5 $0, h1 $270 (5%) | 59 Fading | 2 | **61 Fading** | decay signal preserved — stays Fading, reason still "collapsing" (now citing h1) |
| D1 flicker | m5 $45 (rate $540/h = 10%), h1 steady | 62 Fading | 30 | 89 Alive | one small trade moves OLD by +3 |
| D2 flicker | m5 $450 (rate $5,400/h = 100%), h1 steady | 89 Alive | 30 | 89 Alive | one normal trade moves OLD by +30 |
| E dead-quiet | all windows $0, 0 txns | 50 Fading | 0 | 50 Fading | unchanged (see P3 note below) |

Key readings:

- **Flicker amplitude:** under m5 this one pool swings **59 ↔ 89 (30 points,
  Fading ↔ Alive)** depending on a single 5-minute trade (A vs D2). Under h1 it is
  89 in both. That swing is the P2 defect in one line.
- **Decay still detected:** case C (h1 at 5% of the h24 rate) stays Fading at 61 with
  vol 2/30. h1 removes single-sample noise; it does not inflate genuinely dying pools.
  The crossover is smooth: NEW total = 59 + round(30 · h1-rate/h24-rate), so the pool
  crosses to Alive when the h1 rate reaches ~20% of the h24 rate (vol ≥ 6).
- **Case E / P3 reminder:** a $314M pool with $0 volume and 0 txns still scores
  50 Fading (liq 20 + fdv 15 + age 15) under both formulas. That is the deferred P3
  "Dead nearly unreachable" observation (D13) — out of scope for P2, but §3 asks the
  coordinator to capture Dead counts so P3 can be revisited on cohort data.

### 1.3 Residual noise under h1 (honest limit of the fix)

h1 is 12× wider than m5, not noise-free. If trades arrive as a Poisson process,
P(window contains zero trades) = e^(−λ), λ = txns/hour × window hours:

| Txn rate | P(m5 empty) | P(h1 empty) |
|---|---|---|
| 6/day (0.25/h) | 98% | 78% |
| 24/day (1/h, canonical) | 92% | 37% |
| 240/day (10/h) | 43% | 0.005% |

So P2 fully fixes pools trading ≳10/hour, and improves but does not eliminate
zero-persistence for ultra-quiet pools (≲1 trade/hour), where even h1 is often $0
while h6 is healthy. Do not relitigate D16 now — instead measure it: §3 captures the
share of scored pools with vol = 0 but h6 volume > 0. If that share stays high in the
30d cohort, the follow-up candidate is h6-as-recent or an h1/h6 blend, decided on data.

### 1.4 Fallback edge cases D16 must pin down (for Backend/QA tests)

D16: "recent window = h1 (fallback: shortest window ≥h1; if none besides sub-hour
windows, neutral 15)". The landed implementation resolves the one ambiguity the
right way (verified by running it, both files):

1. **Only h24 present** (or only sub-hour + h24): h24 is ≥h1 but it is also the
   longest window — using it as "recent" would give ratio 1.0 → vol 30 for free.
   Landed code requires recent strictly shorter than longest, else **neutral 15**
   with an explanatory reason. Verified: m5+h24 → vol 15, total 74 Alive;
   only-h24 → vol 15, total 74. Correct: sub-hour data alone is what P2 distrusts,
   and h24-vs-itself carries no decay information.
2. **h1 missing, h6 present:** recent = h6 vs h24 — verified by emulation:
   h6 $32,400 / h24 $129,600 → vol 30, total 89, reason cites h6. Correct behaviour.
3. **Age <1h:** neutral 15 under both formulas (windows overlap) — verified:
   30-min-old canonical pool → vol 15, total 64 Fading, unchanged by P2. Fresh-pool
   scores (DATA-BUILD1 §2.1 cluster 45–61) should therefore NOT move post-deploy;
   if they do, something else changed.
4. **h1 rate > h24 rate** (spike): ratio capped at 1 → vol 30, reason "holding" —
   verified. A spike and steady state are indistinguishable; acceptable (persistence
   asks "not collapsing", txn/liq carry the rest).
5. **Reason strings** must cite the window actually used (h1/h6), never m5 for a
   pool ≥1h old — this is the cheapest post-deploy grep check (§3).

### 1.5 P2 acceptance criteria (re-validation pass/fail)

Verified in this pass against the landed code (both files, read-only imports):

- ✅ Canonical fixture (§1.1) scores **89 Alive, vol 30/30, reason cites h1** in BOTH
  `functions/lib/survivalScore.ts` and `src/lib/survivalScore.ts` (D1 parity).
- ✅ Collapse fixture (§1.2 C) scores **61 Fading, vol 2/30** in both files;
  softening B = 74, flicker D1/D2 = 89/89, dead-quiet E = 50 (server; FE spot-checked A/C/edge).
- ✅ Edge fixtures §1.4.1–1.4.4 behave as specified (h6 fallback 89, m5+h24 neutral
  74, young pool 64, spike capped 89). QA should still confirm these exist as
  committed tests, not just this scratch run.
- ⏳ Live (post-deploy, §3): no scored pool aged ≥1h shows an m5 persistence reason;
  share of persistence-0 among established pools drops vs the DATA-BUILD1 baseline
  (12/20 in the 30d cohort) — exact target set from §3's captured numbers, not promised here.

## 2. Cohort methodology — 7d (168–192h) / 30d (696–720h) megafilter leaderboard

Design per D14/D16: `networks=solana&sort=pool_created_at_desc&reserve_in_usd_min=1000&
include=base_token,quote_token,dex`, NO `checks=good_gt_score`, ≤3 pages/cohort.

### 2.1 Why 24-hour age slices (168–192h, 696–720h), not "≥7d / ≥30d"

- **Age-homogeneous cohorts.** 168–192h = pools that turned exactly 7 days old within
  the last 24h; 696–720h = pools that turned 30 days old within the last 24h. Every
  pool in a cohort has had the same time to live or die, so "Alive share at day 7"
  means the same thing for every row. A cumulative `pool_created_hour_min=168` (no max)
  mixes 7-day pools with 2-year pools — older pools are selected survivors, so the
  rate would inflate with window width and could not be compared across refreshes.
- **Rolling, self-refreshing.** Each day a new 24h slice crosses the milestone, so the
  leaderboard is a fresh cohort daily with no snapshot storage (the D8/D9 unlock).
  Consequence to label: today's 7d cohort is a *different set of pools* than
  yesterday's — day-to-day movement is cohort turnover, not the same pools improving.
- **Width trade-off.** 24h is the widest slice that keeps age spread ≤1 day (≤14% of
  age at day 7, ≤3% at day 30). Narrower (e.g. 6h) would starve n; wider (72h) would
  triple n but blur the milestone. 24h + 3 pages (≤60 pools) is the balance D16 chose.
- **Boundary semantics unverified:** whether `pool_created_hour_min/max` bounds are
  inclusive is not documented in our probes (DATA-BUILD1 §4.2 confirmed window
  semantics, not inclusivity). §3 captures sampled `pool_created_at` min/max so the
  actual age range is verified, not assumed. Cache age (1h TTL) also shifts effective
  age by up to 1h — negligible vs a 24h window, but `asOf` must be shown.

### 2.2 `reserve_in_usd_min=1000` — the bias that must be disclosed

This filter is necessary (it is the score's own liquidity floor, and dropping
`checks=good_gt_score` per D14 leaves it as the only quality gate — with checks, the
30d cohort returned 0 pools vs 20 reserve-only, DATA-BUILD1 §4.2). But it conditions
the sample on survival:

- **Denominator is not "all pools launched 7/30 days ago".** Pools that drained below
  $1,000 reserve, were rugged to ~$0, or report null reserve (e.g. manifest
  order-book pools, DATA-BUILD1 P6) are excluded before scoring. The reported rate is
  **P(Alive | still listed with ≥$1,000 reserve at day 7/30)** — an upper bound on
  true launch survival, biased upward, more so at 30d than 7d (more time to drain).
- **"Too thin" ≈ 0 by construction** in cohort rows (every sampled pool is ≥ floor).
  A non-zero tooThin count in a cohort row is therefore a filter/mapping bug signal,
  not a finding (§3 QA check). The 48h rows keep their real tooThin counts — the two
  windows are not directly comparable on that column, and the UI must not imply they are.
- **Required UI label (verbatim-grade):** *"Pools created 7 days ago that still hold
  ≥ $1,000 reserve today — pools that already drained below $1,000 are not counted,
  so this overstates true survival."* Same for 30d. The `sevenDayNote`/`thirtyDayNote`
  fields (D16) are the carrier; the note must travel with the number, not live in a footer.

### 2.3 `sort=pool_created_at_desc` + 3 pages — what the sample actually is

- **Why not `h6_trending`:** trending sort returns pools hot in the last 6h — sampling
  on current activity to measure survival is textbook survivorship bias (D14).
  `pool_created_at_desc` is activity-blind: order depends only on creation time.
- **Truncation caveat:** 3 pages × 20 = **≤60 pools/cohort**, taken from the *youngest*
  end of the 24h window (descending creation time). If the true 24h cohort exceeds 60
  reserve-eligible pools, the sample is the most-recent ~60, i.e. ages cluster near
  168h (7d) / 696h (30d), not uniform across the window. That is a mild age bias
  (youngest = least time to die = slightly optimistic) and a hard cap on n. Mitigation
  is disclosure, not more pages: report `sevenDayPools`/`thirtyDayPools` (n sampled)
  and the sampled creation-time range; if page 3 returns a full 20, the note should
  say "sample capped at 60 most recent pools in the window".
- **Pagination hygiene:** dedupe by pool address across pages (feeds shift between
  calls — DATA-BUILD1 saw p1/p2 overlap in new_pools); stop early on a short page
  (<20 = cohort exhausted, sample is a census of the eligible window, which is better
  than a cap). ~6 calls/refresh at 1h cache is trivial on Analyst (D14).
- **Pool-level, not token-level:** one token can contribute several pools (different
  DEXes/pairs), and a graduated token's pumpswap pool has its own `pool_created_at`
  (age resets at graduation). Rows are therefore "pools created on this DEX 7/30 days
  ago", not "tokens launched on this launchpad". UI copy must say pools/DEX, not
  tokens/launchpad, unless a token-level dedupe is explicitly added later.

### 2.4 Minimum n = 5 per DEX row — rationale

Wilson 95% intervals for a survival rate (script-computed):

| Row | Rate | 95% CI | Width |
|---|---|---|---|
| 1/1 | 100% | 21–100% | 79pp |
| 0/1 | 0% | 0–79% | 79pp |
| 3/5 | 60% | 23–88% | 65pp |
| 0/5 or 5/5 | 0% / 100% | 0–43% / 57–100% | 43pp |
| 6/20 | 30% | 15–52% | 37pp |
| 18/60 | 30% | 20–43% | 23pp |

- n=1 rows are noise dressed as rankings (DATA-BUILD1: pumpswap "100%" was one pool).
  n=5 is still wide (±~30pp) — it is a *floor for showing a row at all*, not a claim
  of precision. Every row must display its n next to the rate, at any n.
- D16 hides n<5 rows server-side. **Disclosure requirement:** hidden rows must not
  silently vanish — the note should state how many pools/DEXes were hidden
  (e.g. "3 DEXes with <5 pools hidden, 7 pools"), otherwise visible rows won't sum
  to `sevenDayPools` and the table looks broken or cherry-picked. Coordinator checks
  the sum in §3; if the contract can't carry the hidden count, `sevenDayNote` text must.
- Even at the 60-pool cap, per-DEX rows will mostly be n=5–20 (the 30d reserve-only
  page in DATA-BUILD1 already spanned 9 DEXes in 20 pools). Expect few rows per
  cohort; a cohort showing 2–4 DEX rows is normal, not a bug. Do not lower min-n to
  fill the table.

### 2.5 Survivorship / interpretation caveats the UI must label

1. Conditional on ≥$1,000 reserve today (§2.2 label, verbatim-grade).
2. Conditional on still being indexed/listed by CoinGecko at sampling time — delisted
   pools are invisible to megafilter; another upward bias, unquantifiable from the API.
3. Snapshot score, not a tracked history: "Alive at day 7" means the score computed
   *today* from today's windows. A pool that died and was revived (liquidity re-added)
   counts Alive; one that was healthy for 6 days and drained yesterday counts Fading/Dead
   or drops out via the reserve filter. No launch-time baseline is claimed.
4. Rolling cohort: each refresh is a new set of pools (§2.1); not a time series of the
   same pools. Show the cohort creation-date range (e.g. "created 5–6 Dec") so this is visible.
5. Sample cap + youngest-first truncation when page 3 is full (§2.3), with n shown.
6. Rows with n<5 hidden, with hidden count disclosed (§2.4); n on every visible row.
7. Pool-level DEX attribution, graduation resets pool age (§2.3).
8. 48h vs 7d/30d rows are different instruments (birth-quality snapshot vs milestone
   cohort, DATA-BUILD1 §3): never present them as one survival curve. Hard rule
   unchanged (D9/D16): never a 7d/30d number computed from 48h data; gated flags flip
   false only when the cohort rows are actually present.

## 3. Live numbers the coordinator must capture post-deploy

Capture once after the Build-2 deploy (and save raw JSON + screenshot with timestamps
in WIB). No key values anywhere — status/flags only.

**A. Leaderboard cohorts (the D14/D16 deliverable)**
1. `GET /api/radar/leaderboard` full raw JSON + `asOf`/cache headers + HTTP status.
2. `sevenDayGated` / `thirtyDayGated` (must be false ONLY if the matching rows array
   is non-empty; true + 48h-only rows is the correct failure mode, not an error to hide).
3. `sevenDayPools` / `thirtyDayPools` (n sampled per cohort; ≤60 by design) and
   per-row: dex, n, alive/fading/dead/tooThin, survivalRatePct, medianScore.
4. Arithmetic checks: alive+fading+dead+tooThin = n per row; Σ visible row n +
   hidden-pool count = cohort n; every visible row n ≥ 5; cohort tooThin = 0
   (else §2.2 bug signal); rate = alive/n.
5. Sampled `pool_created_at` min/max per cohort (from note/log/raw megafilter capture
   if the API doesn't expose it — if it doesn't, flag as a contract gap): ages at
   fetch must lie in [168,192]h / [696,720]h (+≤1h cache allowance); note whether
   page 3 was full (cap hit → youngest-truncation label required, §2.3).
6. `sevenDayNote` / `thirtyDayNote` verbatim — check against §2.2/§2.5 labels.
7. Upstream behaviour: megafilter pages fetched per cohort, per-page counts,
   duplicates deduped, any 429/5xx, response latency. (Pagination beyond page 1 was
   never verified live — DATA-BUILD1 §6; this capture closes that.)

**B. P2 score change (the D13 deliverable)**
8. One established deep-liquidity pool spot-check (SOL-USDC-like if present in
   top/trending): score, all 5 components, top-2 reasons — persistence reason must
   cite h1 (or h6 fallback), never m5; compare vs its pre-deploy score if captured.
9. Verdict distribution + persistence-0 share across new/trending/top lists
   (n, Alive/Fading/Dead/Too-thin counts; count of vol=0 with h6 volume >0 — the
   §1.3 residual-noise metric). Baseline: DATA-BUILD1 (trending 16/4/0/0;
   30d cohort persistence-0 12/20). Fresh-pool cluster should be unmoved (§1.4.3).
10. Dead count anywhere (P3 evidence for the deferred decision, D13).

**C. D16 contract extensions**
11. Token detail for one known mint: `holders {count, top10SharePct}`,
    `safety {gtScore, mintAuthority, freezeAuthority}`, `scoreLite` false when
    /info present; and one failure/no-key path showing nulls + lite mode (never fatal).
12. Search in no-key/sample mode: `X-Radar-Sample: true` header present and surfaced
    in UI; keyed search has no sample header.
13. Mock-vs-live parity spot-check: same fixture pool scored by frontend adapter and
    server — identical score/components (D1), now including the h1 rule.

**Pass bar:** A2–A4 arithmetic clean, A5 ages in-window, B8 h1 cited, B9 persistence-0
share down vs baseline with fresh-pool cluster unmoved, C11–C13 as specified. Anything
else is reported as measured, not rounded into a pass.

## 4. Open items / not verified in this pass

- Backend's P2 implementation landed mid-pass and matches D16's mechanics exactly
  (§header hashes, §1.5 verified). If it changes again before deploy, re-run §1 fixtures.
- QA to confirm the §1.4 edge cases exist as committed tests in both score files' suites.
- No live megafilter pagination, cohort, or /info call was made in this pass
  (design only, per task); §3 is the live capture list. Analyst-key cohort sizes at
  3 pages are predicted (≤60), not yet observed.
- P3 (Dead unreachable) and P4 (FDV/liq >100× Alive) remain deferred per D13;
  §3 items A3/B10 gather the cohort evidence D13 asked for.
