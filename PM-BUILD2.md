# Long Tail Radar — PM Plan: Day 3 / Build 2

> Project Manager plan, 12 Dec 2026. Sources: `DECISIONS.md` (incl. D13–D16),
> `TIMELINE.md`, `BUILD1-REPORT.md`. This plan does not change any decision.
> Any contract change beyond D16 needs a new coordinator decision first (D7).
>
> **DO NOT submit to Superteam Earn in Build 2.** Submission is 16 Dec only,
> after parent verification of the full package (see §5).

## 1. Where we start (Build 1 baseline — protect this)

- Build 1 is **live with real data** at https://long-tail-radar.pages.dev
  (trending, SOL price, search verified; env vars set in the dashboard for
  Production + Preview). M1–M6 done; M4 done for the honest 48h cohort;
  M7 (submission hygiene) in progress.
- Verified baseline at Build 1 close-out: **60/60 tests**, `typecheck:functions`
  clean, build clean, lint 0 errors (1 pre-existing warning), keyed E2E live
  with no `sample` flags, no-key fallback serves labelled samples, 429 → STALE
  / 503 + `Retry-After` handled, security gates clean (no key material in
  code, bundle, fixtures, or git).
- Build 2 is an **upgrade on a shippable product**, not a rescue. Every item
  below must be revertible to the Build 1 behaviour without touching the
  others. If an item cannot land cleanly, the Build 1 behaviour ships.

## 2. Scope checklist (Build 2 = exactly these four items)

Day 3 was pulled forward from 13 Dec to **Sat 12 Dec** for buffer;
Sun 13 Dec is overflow only (TIMELINE.md). Nothing outside this list enters
Build 2 — P3/P4 stay deferred (D13), S3 stays blocked, Could-items stay out.

- [ ] **B2-1 · P2 — Survival Score recent window m5 → h1** (D13 approved,
  mechanics in D16). Owner: Data Analyst (implementation + re-validation) +
  Backend (proxy-side change). Both formula files change together (D1).
- [ ] **B2-2 · Token `/info` wiring — full-mode score inputs** (D14, contract
  in D16). Owner: Backend (route + cache) + Frontend (rendering).
- [ ] **B2-3 · Megafilter 7d/30d Launchpad Leaderboard** (D8/D9/D14, contract
  in D16). Owner: Backend (megafilter route + pagination) + Data Analyst
  (cohort / minimum-n) + Frontend (rows, labels, gated states).
- [ ] **B2-4 · D15 — search no-key sample flag** (`X-Radar-Sample` header +
  FE surfacing, D16). Owner: Backend (header) + Frontend (surface it).
- [ ] **B2-5 · Build 2 close-out** — full verification re-run (§4), Wrangler
  deploy, live verification. Owner: Coordinator + QA. **No submission.**

Explicitly out of scope: P3 (Dead-threshold retune) and P4 (FDV/liq cap) —
deferred until 7d/30d cohort evidence exists (D13); any score weight /
threshold / floor change (D1: 30/20/20/15/15, $1,000 floor, ≥65 / 35–64 /
<35); any contract change beyond D16; README/video/screenshots (15 Dec
packaging, §5).

## 3. Acceptance criteria per item

### B2-1 · P2 — h1 as the recent window

Problem being fixed (D13): a quiet 5 minutes zeroes the 30-pt persistence
component — 12/20 pools in the 30d cohort scored persistence 0, including
established high-liquidity pools labelled "collapsing" on $0 m5 volume.

- [ ] Volume-persistence recent window is **h1**; fallback is the shortest
  available window ≥ h1; if only sub-hour windows exist, persistence is the
  neutral **15** (D16 mechanics, exactly).
- [ ] Identical change in `app/functions/lib/survivalScore.ts` **and**
  `app/src/lib/survivalScore.ts` — mock and live still agree (D1). Weights,
  $1,000 floor, thresholds, and the P1 `liquidityDepth` clamp (D12) unchanged.
- [ ] Regression tests cover: m5 = $0 with active h1 (persistence > 0, no
  "collapsing" reason); all windows $0 (persistence still 0 — genuinely dead
  pools are not rescued); h1 missing with a longer window present (fallback);
  only sub-hour windows present (neutral 15); below-floor pool still caps at
  50 / "Too thin to judge".
- [ ] Re-validation on live data (Data Analyst): established pools of the
  SOL-USDC / LTC type no longer score Fading solely from a quiet m5; score
  distribution re-run and recorded; no thin-liquidity pool newly scores Alive
  because of the change. Reasons still each name a checkable number, and the
  reason text matches the window actually used (no stale "5-minute" copy).
- [ ] Board still sorts descending by Survival Score, server-side (D2/D11).

### B2-2 · Token `/info` — full-mode inputs

Contract (D16): `TokenDetail.holders` becomes
`{ count: number|null, top10SharePct: number|null } | null`; `safety` becomes
`{ gtScore: number|null, mintAuthority: string|null, freezeAuthority: string|null } | null`.

- [ ] Fields are populated **only** from a live token `/info` response
  (`gt_score`, holder count, top-10 share, mint/freeze authority — verified
  present in D14). No fabricated or default-filled values.
- [ ] `/info` failure, timeout, or no-key mode → `holders: null`,
  `safety: null`, token detail still returns 200 in lite mode. `/info` is
  **never fatal** to the detail route, and OHLCV behaviour is unchanged.
- [ ] `/info` is cached **1h** via `ttlFor("tokenInfo")` (D16); a repeat token
  view inside the TTL does not re-call upstream.
- [ ] When `gtScore` / top-10 share are present, the Survival Score recomputes
  in full mode and `scoreLite: false`; otherwise lite mode exactly as Build 1.
  The verdict shown, the score shown, and the reasons shown always come from
  the same computation (no lite score with full-mode reasons or vice versa).
- [ ] Frontend renders holder count / top-10 share / gtScore / authorities
  when present and hides (not zero-fills, not "needs a key" copy when keyed)
  each field when null. Authority presence is shown as a fact, not as a
  standalone "safe/unsafe" claim.
- [ ] Tests with a real `/info` fixture (shape recorded, no key material):
  full-mode mapping, partial-null payload, upstream failure → nulls + 200,
  no-key → nulls. Key stays server-side only; no `VITE_COINGECKO_*` variable.

### B2-3 · Megafilter 7d/30d leaderboard

Contract (D16): `LeaderboardResponse` adds optional `sevenDayRows` /
`thirtyDayRows` (`LeaderboardRow[]`), `sevenDayPools` / `thirtyDayPools`
(cohort n sampled), `sevenDayNote` / `thirtyDayNote` (honest labelling).

- [ ] Cohorts are exactly: **7d = pools created 168–192h ago**,
  **30d = pools created 696–720h ago**, via megafilter with
  `networks=solana&sort=pool_created_at_desc&reserve_in_usd_min=1000&include=base_token,quote_token,dex`,
  **no `checks=good_gt_score`** (binding filter on 30d cohorts, D14), and
  **no trending sort** (survivorship bias, D14). Paginate **up to 3 pages per
  cohort** (~6 upstream calls per refresh; 20 pools/page is not a cohort, D8).
- [ ] Rows with total **n < 5 are hidden server-side** (D14 minimum-n). Cohort
  n sampled is reported (`sevenDayPools` / `thirtyDayPools`) and shown in the
  UI next to any rate; no rate is presented without its n.
- [ ] `sevenDayGated` / `thirtyDayGated` flip to `false` **only** when the
  corresponding rows array is non-empty. No-key, Demo-tier, megafilter
  failure, or an empty cohort → gated stays `true`, 48h rows only, UI shows
  the honest gated/empty state (not an error page, not stale 7d/30d numbers).
- [ ] **Hard rule (D9/D14/D16): never present a 7d/30d number computed from
  48h data.** The 48h cohort keeps its existing honest label; 7d/30d labels
  state the actual creation window sampled.
- [ ] Duplicate pools across paginated pages are de-duplicated before
  aggregation; leaderboard math re-verified against an independent aggregation
  (as in Build 1) on the sampled cohort.
- [ ] Leaderboard response stays within the existing cache behaviour (1h,
  D9) so judging traffic does not hammer megafilter; 429 upstream degrades to
  STALE/gated, never to a 500.
- [ ] Tests: cohort window params, pagination + dedupe, n<5 row hiding,
  gated-flag flip rules (incl. empty-rows case), megafilter failure → 48h
  only. Live check: both cohorts return real pools created inside their
  windows (spot-check `pool_created_at` against the window).

### B2-4 · D15 — search sample header

- [ ] No-key sample search sets **`X-Radar-Sample: true`**; the flat
  `RadarEntry[]` body shape is unchanged (D15/D16 — header, not envelope).
- [ ] Keyed live search does **not** set the header and shows no sample label.
- [ ] Frontend surfaces the sample state when the header is present (same
  labelling language as the other sample surfaces), and only then.
- [ ] Tests cover header present (no-key) and absent (keyed).

### B2-5 · Close-out gate (all items)

- [ ] `npm test` fully green with the new tests included (baseline 60/60 —
  count must grow, never shrink to pass); `typecheck:functions` clean;
  `npm run build` clean; lint 0 errors, no new warnings.
- [ ] Keyed E2E on current code: trending/top/new score-sorted desc, token
  detail (full mode where `/info` lands), OHLCV real bars, search live,
  leaderboard 48h + 7d/30d per B2-3. No-key fallback re-verified end to end
  (labelled samples incl. search header, gated 7d/30d, lite score).
- [ ] Security gates re-run: no key material or vault surrogate, and no
  `VITE_COINGECKO_*` in code/bundle/fixtures/git; upstream host references in
  `src/` attribution-only.
- [ ] Deploy via **Wrangler only** (Git deploys are broken — SHA-256 repo;
  never dashboard "Retry deployment", TIMELINE.md), built with
  `VITE_USE_MOCK=false`. Post-deploy live verification of the demo URL:
  board, a token detail, search, leaderboard all return live data.
- [ ] Build 2 report written (what shipped, what was cut per §6, fresh
  verification evidence). **Nothing submitted to Superteam Earn.**

## 4. Risks

| # | Risk | Impact / mitigation |
|---|---|---|
| R1 | **Narrow cohort windows return few/no pools** (24h creation window, $1,000 reserve floor, min-n hiding). 30d especially may yield rows all hidden by n<5. | Ship gated/honest-empty for that cohort (B2-3 criteria already allow it). Do **not** widen windows, drop the reserve floor, or lower min-n ad hoc to force a number — that needs a new decision and would break the honest-labelling rule. |
| R2 | **P2 inflates scores** — h1 persistence makes Fading/Dead rarer still (P3 already notes Dead is nearly unreachable). | Re-validation distribution is an acceptance gate (B2-1). If Alive share jumps implausibly, stop and escalate to coordinator; do not compensate by retuning thresholds (P3 deferred, D13). |
| R3 | **Full-mode score shifts verdicts** vs lite mode when `/info` lands (gtScore/top-10 inputs), confusing comparison with board scores computed lite. | Score, verdict, reasons from one computation; `scoreLite` flag truthful (B2-2). QA spot-checks a token whose verdict flips between modes and confirms the UI explains itself via reasons. |
| R4 | **Upstream rate pressure** — megafilter pagination + `/info` add calls; Build 1 already saw STALE banners under concurrent verification on the shared key. | 1h caches on `/info` and leaderboard; stagger verification runs (one agent hammering live at a time); 429 must degrade to STALE/gated, verified in tests. Keep live probing minimal before packaging/demo recording. |
| R5 | **Contract drift** between proxy and FE on the D16 extensions (optional fields, null vs absent). | D16 is the single contract source; FE treats every new field as optional/nullable; typecheck both sides; any deviation needs a new decision (D7), not a quiet fix on one side. |
| R6 | **Deploy path fragility** — Cloudflare cannot clone the SHA-256 repo; a dashboard retry re-runs the broken clone. Mock build default (`VITE_USE_MOCK=true`) would ship 2 mock pools. | Wrangler-only deploys; explicit `VITE_USE_MOCK=false` build; post-deploy live verification is a close-out gate, not optional (B2-5). |
| R7 | **Schedule compression** — Build 2 pulled forward to 12 Dec, QA freeze 14 Dec, packaging 15 Dec, hard submit deadline 16 Dec 06:59 WIB; binary assets (15 files) still not on GitHub. | 13 Dec is protected overflow; freeze discipline (§5) — anything not accepted by 14 Dec does not enter packaging; binary-asset upload is a named 15 Dec packaging task, not an afterthought. Cut order in §6 is pre-agreed so a slip is a decision already made, not a debate. |
| R8 | **Dev-server / process accidents** (Build 1: `pkill -f` killed sibling servers). | Kill by exact PID only; announce which ports each role owns before starting servers. |

## 5. Remaining schedule

| When (WIB) | Milestone | Gate |
|---|---|---|
| **Sat 12 Dec** | Day 3 / Build 2: B2-1 → B2-4, then B2-5 close-out + Wrangler deploy + live verification. | §3 acceptance criteria per item; §4 close-out gate. |
| **Sun 13 Dec** | Buffer / Build 2 overflow only. No new scope. | Anything still open at end of 13 Dec is cut per §6 or explicitly carried as a known limitation. |
| **Mon 14 Dec** | **QA + feature freeze.** Full QA pass on Build 2. | **No new features after 14 Dec — bug fixes and reverts only.** A Build 2 item that fails QA here is reverted to Build 1 behaviour, not patched with new scope. |
| **Tue 15 Dec** | **Packaging + demo video.** README updated to state the leaderboard window(s) that actually shipped (D9 hard rule) and full/lite score behaviour; 2–4 screenshots/GIFs; demo video ≤ 3 min; upload the 15 binary assets to GitHub; package reviewed before submission. | Parent verifies the full package. **Do NOT submit until that verification is done.** |
| **Wed 16 Dec** | **Submit** to Superteam Earn. Internal deadline **05:00 WIB**; hard deadline **06:59 WIB** (15 Dec 23:59 UTC). Results 22 Dec. | Submit only the parent-verified package, against the live demo URL verified in B2-5 / packaging. |

## 6. Cut order if blocked

Pre-agreed, first-to-cut first. Principle: cut the highest-uncertainty
upgrade before touching anything already live; never ship a half-true number
to save a feature; the Build 1 product is the floor.

1. **30d cohort** (B2-3, partial) — if the 696–720h window yields no
   presentable rows or megafilter misbehaves for it, ship 7d + 48h with 30d
   honestly gated. (Most likely cut: R1.)
2. **Whole megafilter leaderboard** (B2-3) — if pagination/cohort sampling
   cannot be verified live, ship the Build 1 48h leaderboard with 7d/30d
   gated and labelled. M4 remains done-for-48h; nothing false is claimed.
3. **`/info` full-mode recompute** (B2-2, partial) — if full-mode scoring
   cannot be validated, ship `holders`/`safety` display with lite score, or
   if the endpoint itself is unstable, ship the D16 fields as `null` (lite
   mode, exactly Build 1 behaviour). Never ship an unvalidated score.
4. **D15 FE surfacing** (B2-4, partial) — keep the `X-Radar-Sample` header if
   done; the FE label can slip, reverting to the documented D15 known
   limitation (keyed demo unaffected).
5. **P2** (B2-1) — cut last; it fixes a demonstrated mis-score of established
   pools in the core M2 formula. If P2 fails re-validation, revert **both**
   formula files together (never ship mock/live divergence, D1) and record
   the failed validation for the coordinator — do not substitute a P3/P4
   retune.

Whatever is cut is recorded in the Build 2 report and reflected honestly in
the 15 Dec README (shipped windows, lite vs full mode, known limitations).
No cut item re-enters after the 14 Dec freeze.
