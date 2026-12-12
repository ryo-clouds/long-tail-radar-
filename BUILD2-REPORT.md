# Long Tail Radar — Build 2 Report (Day 3, Sat 12 Dec 2026)

Coordinator + 6 web3 specialist roles. Scope: DECISIONS D13 P2, D14 token `/info`
+ megafilter 7d/30d leaderboard, D15 search sample flag. Contract recorded first
as D16; results as D17. **Nothing submitted to Superteam Earn.**

## What each role did

- **Project Manager** — `PM-BUILD2.md`: 4-item scope + close-out, testable
  acceptance criteria, 8 risks, pre-agreed cut order, schedule to 16 Dec 06:59 WIB.
- **System Analyst** — `SA-BUILD2.md`: exact D16 contract diff, `/info` shape,
  cohort params, failure/fallback matrix, cache TTLs; flagged F1–F10 ambiguities
  (resolved in D17: full-mode OR trigger, n<5 scoped to 7d/30d, `*Pools` =
  sampled-before-hiding, cache key `leaderboard:v2`).
- **Data Analyst** — `DATA-BUILD2.md`: P2 worked examples (below), cohort
  methodology + bias labels, post-deploy capture list.
- **Backend Programmer** — TDD (red 13 fail → green): P2 in both survivalScore
  files; token `/info` wiring (1h cache, lite fallback); megafilter leaderboard
  (pro-only, ≤3 pages/cohort, dedupe, n<5 hidden); `X-Radar-Sample` header.
  `tests/backend-build2.test.ts` (15 tests).
- **Frontend Programmer** — D16 types, LeaderboardView 7d/30d cohort sections
  (rows only when present, honest gated copy), TokenDetail holders & safety card,
  `api.searchWithMeta` reading `X-Radar-Sample`. `tests/frontend-build2.test.ts`
  (12 tests). Coordinator integration: TokenSearch sample banner, stale-copy fixes
  (RadarTable, tierCopy), README window/formula update, one unused-import lint fix.
- **QA** — `QA-BUILD2-PLAN.md` matrix + `tests/qa-build2.test.ts` (10 tests);
  QA file went 6 fail/4 pass pre-P2 → 10/10 after, zero test edits (tests bite).

## P2 re-validation (Data Analyst, script-verified both formula versions)

- SOL-USDC-like established pool (reserve $314M, m5 $0, h1 rate = h24 rate):
  OLD **59 Fading** ("m5 $0/h — collapsing", reproduces DATA-BUILD1 mis-score)
  → NEW **89 Alive** (persistence 30, "h1 — holding"). Flicker 59↔89 on one
  5-min trade under m5; stable 89 under h1.
- Decay preserved: h1 at 5% of h24 rate → 61 Fading, still "collapsing" (cites h1).
- Live spot-check: LIANG token reason now cites `volume rate h1 … vs h24 …`.

## Token /info wiring

Keyed token route fetches `/onchain/networks/solana/tokens/{mint}/info`
(`proxyFetch`, `ttlFor("tokenInfo")` = 1h). Maps `gt_score`, `holders.count`,
`holders.distribution_percentage.top_10` (string→number), `mint_authority`,
`freeze_authority` into D16 `holders`/`safety`; survival recomputed full-mode
from top-pool inputs. Any failure → null/null, lite mode, detail still 200.
Key never reaches frontend; no `VITE_COINGECKO_*`.

**Live (12 Dec ~09:53 WIB):** LIANG — score 73 Alive, `scoreLite:false`,
holders `{count: 1386, top10SharePct: 29.6382}`, safety `{gtScore: 68.94,
mintAuthority: "no", freezeAuthority: "no"}`, OHLCV 10 bars, no sample flag.

## Megafilter 7d/30d leaderboard

Pro-only. Cohorts: pools created 168–192h (7d) / 696–720h (30d) ago,
`sort=pool_created_at_desc`, `reserve_in_usd_min=1000`, **no**
`checks=good_gt_score`, ≤3 pages/cohort, dedupe by pool, DEX rows with n<5
hidden, gated flags false only when rows present. No-key/Demo/failure → 48h
rows + gated true + honest note. Never a 7d/30d number from 48h data.

**Live:** 7d n=60 sampled → pump-fun 1 alive / 57 fading / 58 total = **2%**
(2 pools in hidden n<5 rows); 30d n=60 → pumpswap 1/21 = **5%**, pump-fun
0/36 = **0%** (3 hidden). `sevenDayGated:false`, `thirtyDayGated:false`,
notes state window + reserve filter + n. Caveat (labelled): rate is survival
among pools still ≥$1k reserve at that age — upward-biased vs all launches;
the near-zero Alive share is the honest long-tail finding, not a bug.
48h cohort unchanged (20 pools, pump-fun 0/13 alive).

## D15

Done, no scope creep: no-key search sets `X-Radar-Sample: true`; FE
`searchWithMeta` surfaces it; TokenSearch shows "Sample results" banner.
Live keyed search (`q=bonk`, 20 entries) correctly has **no** sample header.

## Verification evidence (coordinator, fresh runs)

- `npm test`: **97/97 passed, 14 files** (baseline 60/60; +37 Build-2 tests).
- `npm run typecheck:functions`: exit 0. `VITE_USE_MOCK=false npm run build`
  (`tsc -b && vite build`): clean, 87 modules. `npm run lint`: 0 warnings/errors.
- Bundle grep: no `VITE_COINGECKO`, no key header name in `dist/`/`src/`.

## GitHub snapshot

Pushed via GitHub connector `push-files` to `ryo-clouds/long-tail-radar-`
(branch `main`), 100 text files (manifest
`~/workspace/bounty-hunters/long-tail-snapshot-paths.txt`, extended with Build
1/2 docs, TokenSearch/tierCopy, new tests + JSON fixtures; binary screenshots/
design assets excluded until finalization). Commit
`0edddc438fb638fd3d233dec222820cfa757cb91d269e1570e2b39ba100d03e6`
(read back via connector ref response). This report + D17 pushed in a follow-up
snapshot.

## Deploy + live verification

Wrangler only (SHA-256 repo cannot be cloned by Cloudflare):
`VITE_USE_MOCK=false npm run build`, then `wrangler pages deploy dist
--project-name long-tail-radar --branch main` with the stored Cloudflare token
via the custom.cloudflare surrogate (never printed). Deployment:
https://9216fe07.long-tail-radar.pages.dev → production
https://long-tail-radar.pages.dev.

Live checks (~09:53 WIB, all 200): trending 20 entries, tier `pro`, no sample,
score-desc verified; leaderboard as above; search `bonk` 20 live entries, no
`X-Radar-Sample`; token LIANG full-mode as above; home 200.

## Remaining risks / next steps

- **12 Dec packaging pulled forward:** QA final PASS for app/API (97/97,
  typecheck/build/lint clean, live endpoints 200/no sample); submission package,
  draft GIF/video, and repo/security audit prepared. Screenshot evidence is the
  blocker: all existing shots are 9 Dec pre-Build2 and no 768px shot exists, so
  fresh 1440/768/390 captures of leaderboard/token sections are still required.
- **Before submit:** public video URL, fresh screenshots/GIF in README/form,
  binary assets uploaded to GitHub via web/fresh clone (28 existing binaries;
  connector snapshot is UTF-8-only), parent verification.
- **Wed 16 Dec 06:59 WIB:** Superteam Earn submission deadline — **not**
  submitted; needs Master Ryo/parent verification first.
- Cohort rates will move as windows roll; 7d/30d Alive share near zero is
  expected for long-tail launches under the ≥$1k-reserve sample.
- P3/P4 remain deferred (D13) — Dead still near-unreachable; revisit only with
  cohort evidence, not during freeze.
