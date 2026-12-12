# QA Plan — Long Tail Radar Day 3 / Build 2 (QA specialist)

> **Date:** 12 Dec 2026, ~09:20 WIB. **Scope:** test matrix for Build 2 —
> P2 score fix (D13/D16), token `/info` full mode (D14/D16), megafilter
> 7d/30d leaderboard (D8/D9/D14/D16), D15 search sample header (D16),
> regression, and live verification on https://long-tail-radar.pages.dev.
> **Binding spec:** `DECISIONS.md` D13–D16. Baseline: `QA-BUILD1.md`
> (59/59 at Build-1 QA close; 60/60 after D11).
> **State at plan time:** Backend + Frontend Build 2 in flight in parallel.
> P2/D16 had **not** landed in the tree when QA first checked (~09:19 WIB:
> both `survivalScore.ts` files still picked the shortest window incl. m5;
> `contract.ts` still hard-coded gated true + `holders/safety: null`).
> Implementation then landed **during** QA's run (P2 both files ~09:20:36–
> 09:20:43 WIB; `contract.ts` 09:20:58) — see §0 snapshot. QA wrote spec
> tests only — **no implementation files edited by QA.**
> **No keys:** QA never reads/prints/stores key material; keyed checks run
> against servers/deploys the key holder started, or stub upstreams with a
> dummy key. Nothing submitted to Superteam Earn.

## 0. How to run this plan

Order: (1) static gates → (2) unit/route matrix below (stub upstream,
recording URLs) → (3) no-key server → (4) keyed dev server (key holder
starts it) → (5) live checklist §7 after redeploy. Every FAIL gets: exact
request/fixture, expected vs actual, and whether it blocks the 14 Dec gate.
Re-run the **whole** suite after any fix — Build 1 changed under QA
mid-session; a green subset is not evidence.

Static gates (in `app/`): `npm test`, `npm run typecheck:functions`,
`npm run build`, `npm run lint` — all exit 0; record exact counts + time
(WIB) each run, since parallel work moves the numbers.

**Independent QA tests already written:** `app/tests/qa-build2.test.ts`
(10 tests, public exports only — `computeSurvivalScore` server + frontend,
`toLeaderboardResponse`). Timeline 12 Dec WIB: **09:20** vs pre-Build-2
tree **6 failed / 4 passed** (the 6 = exactly the P2 cases, persistence
received 0 where spec says 30/15/2 — tests bite; passes = h1=$0→0,
young-pool neutral, 2 leaderboard invariants). P2 then landed in both
files, and **09:21:27 re-run: 10/10 passed, zero test edits** — including
the Q1 neutral-15 interpretation (§8), which the implementation matches.
Full `npm test` at **09:21:06–09:21:23 WIB: 91 passed / 5 failed (96
tests, 14 files), exit 1** — all 5 failures in Backend's own in-flight
`tests/backend-build2.test.ts` (e.g. `/info` holders still null); QA's
file and all Build-1 files passed. Counts will move as Build 2 lands;
re-run before quoting.

## 1. P2 — volume persistence recent window = h1 (D13/D16)

Rule: recent window = **h1**; fallback = shortest window **≥ h1**; if none
besides sub-hour windows → neutral **15**. Identical in
`functions/lib/survivalScore.ts` and `src/lib/survivalScore.ts` (D1).
Every case below asserts server ≡ frontend (components, score, verdict).

| ID | Case (healthy established pool unless noted) | Expected |
|---|---|---|
| P2-1 | m5=$0, h1 healthy (h1 rate ≥ h24 rate), h6/h24 present — the SOL-USDC/LTC mis-score shape | persistence **30**, verdict Alive, no "collapsing" reason |
| P2-2 | m5 huge spike, h1 collapsed (h1 rate = 5% of h24 rate) | persistence **2** — m5 ignored in both directions |
| P2-3 | h1=$0 (and h6=$0), h24 big | persistence **0** — P2 must not mask real death |
| P2-4 | h1 missing; m5/m30=$0, h6 rate = h24 rate | fallback h6 → persistence **30** |
| P2-5 | h1+h6 missing; only m5/m15/m30 | neutral **15** (never 0, never 30) |
| P2-6 | only h24 + sub-hour windows (m5/m30=$0) | neutral **15** — h24 cannot be its own recent window *(QA interpretation, see §8-Q1)* |
| P2-7 | young pool 30 min old, m5=$0, h1/h24 present | neutral **15** (windows overlap) |
| P2-8 | pool 2h old, m5=$0, h1 rate = h24 rate | persistence **30** |
| P2-9 | h1 present, h24 missing, h6 present (longest = h6) | ratio vs h6 rate, capped 30 |
| P2-10 | all windows $0 / no windows | 0 with "$0" reason / neutral 15 with "cannot be judged" — unchanged from Build 1, re-assert |
| P2-11 | reason string names the windows actually compared (h1/h6 vs longest) with checkable $/h numbers | reason matches /h1\|h6/, never blames m5 |
| P2-12 | re-validation (Data Analyst, D13): re-score the Build-1 30d cohort sample | SOL-USDC/LTC-class pools no longer 59 Fading/"collapsing" on m5=$0; report score deltas, no threshold retune (P3/P4 stay deferred) |

P2-1…P2-8 are automated in `qa-build2.test.ts`. P2-9…P2-11: add to the
implementer's tests or QA follow-up once P2 lands. Watch existing tests
that encode m5 behaviour (`survivalScore.test.ts` fading/dead fixtures,
`frontendSurvivalScore.test.ts`, mapper/mock scores LIANG/CHAROC): scores
may legitimately move — each changed expectation needs a one-line
justification tied to P2, not a blind snapshot update.

## 2. Token `/info` — full mode (D14/D16)

Contract: `TokenDetail.holders = { count, top10SharePct } | null`,
`safety = { gtScore, mintAuthority, freezeAuthority } | null` (each inner
field `number|string|null`). Populated **only** from live `/info`; null on
failure/no-key; never fatal; `scoreLite:false` only when gtScore/top10
actually present; `/info` cached 1h (`ttlFor("tokenInfo")` = 3600s keyed,
7200s no-key — already in `coingecko.ts`, assert it).

Stub-upstream route tests (`onRequest` token, dummy key, recording stub):

| ID | Case | Expected |
|---|---|---|
| INFO-1 | `/info` 200 full payload (gt_score, holders, top-10 %, mint/freeze authority) | 200; `holders`/`safety` populated exactly; `scoreLite:false`; score reflects GT/top-10 adjustments (gt<40 −5, gt≥70 +3, top10>50 −8, >80 −15 — one case each) |
| INFO-2 | `/info` 200 partial (e.g. gt_score only, holders missing) | present fields populated, missing inner fields `null` (not 0, not invented); full mode iff gtScore/top10 present *(§8-Q2)* |
| INFO-3 | `/info` 500 / 429 / timeout / malformed JSON | token still 200 lite: `holders:null, safety:null, scoreLite:true`, score = lite score, no error wall |
| INFO-4 | no key | sample detail unchanged: `sample:true, ohlcvGated:true, holders:null, safety:null, scoreLite:true`; **zero** upstream calls |
| INFO-5 | Demo key (`COINGECKO_API_ENV=demo`) | behaviour per tier: if `/info` gated upstream, degrade exactly as INFO-3; never fabricate |
| INFO-6 | cache: two token calls within 1h | one `/info` upstream call; after TTL expiry, re-fetch; stale-on-429 per Build-1 proxy behaviour |
| INFO-7 | mint validation unchanged (`abc`, 200-char, SQL-ish) | 400 `INVALID_MINT` before any upstream call, incl. `/info` |
| INFO-8 | FE render: full vs lite vs null holders/safety | full shows holder count/top-10/GT + authorities; lite shows honest "lite" labelling; nulls render empty state, no `null`/`NaN`/`undefined` text, no crash |

## 3. Leaderboard — megafilter 7d/30d cohorts (D8/D9/D14/D16)

Contract additions: optional `sevenDayRows`/`thirtyDayRows`
(`LeaderboardRow[]`), `sevenDayPools`/`thirtyDayPools` (cohort n sampled),
`sevenDayNote`/`thirtyDayNote`. Rows with total **n<5 hidden server-side**.
`sevenDayGated`/`thirtyDayGated` flip false **only** when the corresponding
rows array is non-empty. Cohorts: 7d = created **168–192h** ago,
30d = **696–720h** ago. No-key/Demo/megafilter failure → gated true, 48h
rows only. Hard rule: never a 7d/30d number from 48h data.

| ID | Case | Expected |
|---|---|---|
| LB-1 | cohort row n=4 vs n=5 (per DEX, per cohort) | n=4 row absent; n=5 row present; boundary exact |
| LB-2 | all cohort rows n<5 (rows array empty after hiding) | gated stays **true** for that cohort; note explains; 48h rows unaffected |
| LB-3 | 7d rows present, 30d megafilter fails (500/429) | `sevenDayGated:false` + rows; `thirtyDayGated:true`, no thirtyDayRows (or empty); response still 200 |
| LB-4 | both cohorts succeed | both gated false; rows sorted sanely; `alive+fading+dead ≤ total` per row (tooThin in denominator — state it in note); `survivalPct = round(alive/total*100)` |
| LB-5 | no key / Demo key | gated true/true, 48h rows only, **no megafilter call attempted** (stub records zero) or gated-failure path proven |
| LB-6 | megafilter params (recording stub, assert every cohort request URL) | `networks=solana`, `sort=pool_created_at_desc`, `reserve_in_usd_min=1000`, `include=base_token,quote_token,dex`, `pool_created_hour_min/max` = 168/192 and 696/720, **no `checks=good_gt_score`**, no `h6_trending` |
| LB-7 | pagination: 3 pages × 20; page 2 empty; page returns <20; duplicate pool across pages | stops at ≤3 pages/cohort (≤6 calls/refresh); early-stop on empty/short page; duplicates not double-counted in n *(§8-Q3)* |
| LB-8 | `sevenDayPools`/`thirtyDayPools` semantics | equals cohort n sampled (state pre- or post-n<5-hiding in the note; QA checks it matches stub pool count) *(§8-Q3)* |
| LB-9 | notes labelling | `sevenDayNote`/`thirtyDayNote` name the real window (e.g. "pools created 7–8 days ago"), sample size, and reserve floor; 48h `window` label unchanged |
| LB-10 | cache | leaderboard cached 1h; second call HIT, no new megafilter calls; stale served on upstream 429 (Build-1 behaviour) |
| LB-11 | FE render | 48h/7d/30d sections distinct; gated cohort shows honest gated state (not 0%); n shown per row; no 7d/30d claim anywhere when gated |
| LB-12 | contract invariant (automated, `qa-build2.test.ts`) | gated false ⇒ rows non-empty; any cohort row total ≥5; window labelled 48h |

Positive-flip cases (LB-3/LB-4) need the Build-2 route/cohort input, so
they are stub-upstream route tests to run when Backend lands — QA's
contract test pins the invariant side only, deliberately not guessing the
new mapper signature.

## 4. D15 — search sample header (D16)

| ID | Case | Expected |
|---|---|---|
| SRCH-1 | no-key `GET /api/radar/search?q=liang` | 200 flat `RadarEntry[]` (contract unchanged) **+ header `X-Radar-Sample: true`** |
| SRCH-2 | keyed live search | 200 live entries, header **absent** (not `false`) |
| SRCH-3 | invalid query (`q=x`, >100 chars) | 400 `INVALID_QUERY`, no sample header needed |
| SRCH-4 | FE search view, no-key | sample state surfaced in UI from the header; live search shows no sample banner |
| SRCH-5 | search order | relevance order preserved — NOT re-sorted by score (D11 exception) |

## 5. Regression (Build 1 must not break)

| ID | Check | Expected |
|---|---|---|
| REG-1 | D11 sort: trending/new/top lists | entries score-desc server-side (stable ties); UI board same order; search exempt (SRCH-5) |
| REG-2 | D1/D12 floor: reserve <$1,000 / null / $6–$99 | "Too thin to judge", score ≤50, `liquidityDepth` ≥0 (never −8/−3/−2) |
| REG-3 | sample flags: no-key token/top/ohlcv/lists | `sample:true` where Build 1 put it; keyed responses have **no** `sample` flag; `ohlcvGated` honest |
| REG-4 | verdict thresholds ≥65/35–64/<35; components 0..max, sum ≤100; 2 reasons with numbers | unchanged (P3/P4 deferred — no silent retune) |
| REG-5 | 429/stale: post-TTL 429 → STALE 200; no-cache 429 → 503 + `Retry-After` | Build-1 §7 behaviour, incl. new `/info`/megafilter calls degrading, not error-walling |
| REG-6 | security greps (QA-BUILD1 §6) | no API host/key/`hsurr:` value in `src/`/bundle/repo; no `VITE_COINGECKO_*`; `.env` gitignored |
| REG-7 | full suite + typecheck + build + lint | exit 0; any changed score expectation justified by P2 in the commit/report |
| REG-8 | mock/live agreement (D1) | mock LIANG/CHAROC scores = server formula on same inputs, post-P2 |

## 6. Entry / exit criteria

- **Entry:** Backend+Frontend declare Build 2 landed (P2 both files,
  `/info`, megafilter leaderboard, search header + FE surfacing).
- **Exit (14 Dec gate):** static gates green; `qa-build2.test.ts` 10/10
  unedited; §1–§5 matrix pass or coordinator-ruled deviations (as D11/D15
  were); live checklist §7 pass on the deployed URL; README states the
  leaderboard windows that actually shipped and the P2 window change.

## 7. Live verification checklist — https://long-tail-radar.pages.dev

Run after redeploy with env vars set (D10). Read-only GETs; no key handled
by QA. Record status, `X-Radar-Cache`, `X-Radar-Data-As-Of`, tier/sample
flags, and score order for each. Cache may serve STALE — note asOf age
before calling anything wrong; re-check after TTL if a flag looks stale.

- [ ] `GET /api/radar/trending` → 200, live entries, `tier:"pro"`, **no
      `sample`**, scores strictly non-increasing (D11), reasons name h1/h6
      windows not m5 collapse on established pools (P2 spot-check: find a
      deep-reserve pool, confirm persistence not zeroed by a quiet m5).
- [ ] `GET /api/radar/new` and `/api/radar/top` → 200, live, no `sample`,
      score-desc; below-floor pools labelled "Too thin to judge", score ≤50.
- [ ] `GET /api/radar/token?mint=h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump`
      (LIANG, Build-1 reference mint) → 200, no `sample`,
      `ohlcvGated:false`, bars ascending; **`/info`:** `holders`/`safety`
      populated objects (or honest nulls + `scoreLite:true` if `/info`
      failed — flag which), `scoreLite:false` iff gtScore/top10 present.
- [ ] Token page in browser (desktop + mobile width): holders/safety/full-
      vs-lite labelling renders, chart present, no `null`/`NaN` text.
- [ ] `GET /api/radar/search?q=sol` → 200 live entries, **no
      `X-Radar-Sample` header** (`curl -sI`), relevance order.
- [ ] `GET /api/radar/leaderboard` → 200; 48h rows + honest window label;
      invariant: `sevenDayGated:false` ⇒ `sevenDayRows` non-empty (same
      30d); every cohort row `total ≥ 5`; `sevenDayPools`/`thirtyDayPools`
      plausible vs rows; notes name real windows. If gated true on the
      keyed deploy, that is a finding (megafilter failing?) — report, don't
      assume.
- [ ] Leaderboard page: 48h/7d/30d sections, n per row, gated state honest.
- [ ] Board page: ranked by score desc in every tab, no "Sample data"
      banner (proves `VITE_USE_MOCK=false` build, QA-BUILD1 B2), attribution
      present, data-age shown.
- [ ] `GET /api/radar/sol` → 200 sane SOL price (sanity that proxy+key live).
- [ ] Invalid mint/search still 400 on live; no 5xx on any checklist call.

## 8. Open questions for coordinator (spec ambiguities QA found)

- **Q1 (P2-6):** only h24 + sub-hour windows — D16 fallback ("shortest
  ≥h1") literally selects h24 as both recent and longest (ratio 1 → 30).
  QA tests neutral 15 (one eligible window = too little data, matching the
  pre-P2 "<2 windows → neutral" rule). Coordinator/DA to confirm; if 30 is
  intended, amend D16 and QA updates the one test.
- **Q2 (INFO-2):** full mode trigger when `/info` returns holders count but
  neither gtScore nor top10 — D16 says "when gtScore/top10 present", so
  `scoreLite` stays true while `holders` is populated. Confirm FE copy
  handles populated-holders + lite badge.
- **Q3 (LB-7/LB-8):** dedupe across megafilter pages, and whether
  `sevenDayPools` counts sampled pools before or after n<5 row-hiding.
  Either is defensible; the note must say which, QA asserts consistency.
- **Q4:** does n<5 hiding also apply to 48h rows (Build-1 live rows had
  n=1)? D16 places it in the cohort paragraph; QA assumes cohort rows only
  and 48h rows keep showing n. Confirm — if 48h rows hide too, LB-11/FE
  empty-state needs a case.
