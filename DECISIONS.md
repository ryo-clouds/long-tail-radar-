# Long Tail Radar — Coordinator Decisions

> Recorded by the build coordinator, 9 Dec 2026 ~22:50 WIB (Day 0). These are binding
> for the build team unless the coordinator/parent revises them.

## D1. Survival Score formula — SERVER formula is canonical (decided 9 Dec 22:50 WIB)

The Backend asked for a coordinator call before the demo video. Decision:

- **Canonical weights (server, `app/functions/lib/survivalScore.ts`):**
  volume persistence 30 / txn activity 20 / liquidity depth 20 / FDV-liquidity sanity 15 /
  pool age 15. Floor **$1,000** — below it the verdict is "Too thin to judge" and the score
  caps at 50. Thresholds: ≥65 Alive, 35–64 Fading, <35 Dead. Top 2 reasons each name a
  checkable number.
- **Rationale:** the server formula implements SPEC §4 / ARCHITECTURE §4.4 faithfully —
  volume persistence across windows is the spec's core input, and the $1,000 floor is the
  documented liquidity floor. It is also the formula that runs on live data, i.e. the one
  judges will see.
- **Action:** the Frontend mock adapter (`app/src/lib/survivalScore.ts`) must adopt the
  SAME weights, floor, and thresholds (one-file change), so mock and live agree.
  Before the fix, mock and live disagreed: LIANG 86 Alive (mock) vs 88 Alive (live);
  CHAROC "Dead 16" (mock) vs "Too thin to judge" (live). After the fix they must match.
- **Owner:** integration step (Day 1). Do not change the server formula without a new
  coordinator decision.

## D2. Radar board sort — descending by Survival Score (bug, fix Day 1)

- The board claims "Ranked by Survival Score, not volume", but the Day-0 screenshot listed
  CHAROC (16 DEAD) as #1 and LIANG (86 ALIVE) as #2. The board must sort **descending by
  Survival Score** in every tab. Fix in the integration step; QA to verify with the
  2-pool mock (LIANG first) and with live data.

## D3. Canonical project structure — `app/` is the single deployable project

- Resolved by the Backend on Day 0: the redundant root scaffold was removed. Root
  (`~/workspace/bounty-hunters/long-tail/`) holds only docs (`SPEC.md`, `ARCHITECTURE.md`,
  `API-RESEARCH.md`, `FRONTEND-REPORT.md`, `README.md`, `DECISIONS.md`) + `design/`.
  `app/` is the Vite project (UI + `functions/` proxy + `wrangler.toml`). Do not re-create a
  second scaffold at the root.

## D4. Stack decisions (recorded by the Backend in ARCHITECTURE.md, confirmed here)

- Vite + React 19 + TypeScript SPA on Cloudflare Pages.
- Cache store: Cloudflare Cache API (primary), in-memory fallback for dev/tests only.
- Detail TTL: 30s pro / 60s demo; all TTLs double with no key.

## D5. API key — still none; Demo key is the minimum for a live demo

- No key has been registered, claimed, or created by the team. Token detail, OHLCV,
  search, and top pools are labelled sample/ohlcvGated until a key is wired in
  (env-var-only, no code change).
- Keyless CoinGecko from this sandbox IP is flaky (200, then 401 when the shared-IP
  anonymous quota exhausts, then recovers). The deployed demo must have at least a Demo
  key. Do not judge keyless stability from this sandbox.
- Fajar's Analyst-key claim closes 12 Dec 2026 23:59 UTC. The coordinator has asked the
  parent to have Fajar claim it on 10 Dec.

## D6. Analyst key wiring — env-var-only, no code change (decided 10 Dec 2026, ~23:15 WIB)

- **Status update to D5:** Fajar's Analyst key claim has landed — the key is now
  available in the Secure Vault (`custom.coingecko` connector, verified working: the
  connector's Pro-host helper returned HTTP 200 on the key-gated token-detail endpoint
  for Wrapped SOL on 9 Dec 2026, and on megafilter on 10 Dec — see D8). **The key value
  itself is never printed, pasted, or committed anywhere; only the vault/connector
  carries it.**
- **Approach (already implemented in the proxy, no code change needed):**
  `app/functions/lib/coingecko.ts` `getCoingeckoConfig()` reads
  `COINGECKO_API_KEY` + `COINGECKO_API_ENV` from the runtime env. With
  `COINGECKO_API_ENV=pro` it uses base `https://pro-api.coingecko.com/api/v3` and header
  `x-cg-pro-api-key`; with `demo` (or unset) it uses `https://api.coingecko.com/api/v3`
  and `x-cg-demo-api-key`. Detail TTL switches to 30s on pro (60s on demo); all TTLs
  double with no key. The key is read only inside `functions/` (server-side) — the
  frontend never sees it, and no `VITE_COINGECKO_*` variable may exist.
- **Deployment:** Fajar sets the two env vars himself in the Cloudflare Pages dashboard
  (production + preview) — see the verbatim checklist in ARCHITECTURE.md §6.4. The key
  value comes from his email; nobody on the team handles the raw value.
- **Local dev:** the vault surrogate works as the key in the local dev-server
  — **probe outcome VERIFIED 9 Dec 23:09 WIB (Backend, BACKEND-BUILD1.md §1):**
  the surrogate (fetched via `dynamic_credential_entry`, mode-600 temp file,
  deleted after use) as `COINGECKO_API_KEY` with `COINGECKO_API_ENV=pro` in
  `npm run dev:node` returned live data end to end — token (Wrapped SOL) 200
  with `ohlcvGated: false` and real bars, search 200 with 20 live entries,
  OHLCV 200 with a real bar, no `sample` flag anywhere. Sentinel swaps the
  `hsurr:` surrogate for the real key on approved egress, so Node fetch works
  exactly like the Python helper. The FE's keyed dev server (:8792, restart via
  `/tmp/start-keyed-dev.py`) uses the same mechanism. D6's earlier TBD is
  resolved; no second SA pass is needed on the probe itself.
- **Rationale:** env-var-only wiring was the design from ARCHITECTURE.md §5.5/§6 (ADR-6:
  Analyst is an upgrade, not a dependency). The proxy was built key-agnostic, so
  landing the key is a deploy-time config change, not a code change — zero regression
  risk to the Day-0-verified build.
- **Owner:** Backend (probe + re-verification of gated endpoints once wired); Fajar
  (dashboard env vars).

## D7. Flat API contract — proxy adapted to the frontend's shapes (recorded 10 Dec 2026, ~23:15 WIB)

- The proxy was first drafted with a `{ data, meta }` envelope (ARCHITECTURE.md §3.2
  draft). The Backend adapted it to the **frontend's flat shapes** instead — lists
  `{ entries, asOf, cache, tier, sample? }`, flat `TokenDetail`, flat `RadarEntry[]`
  for search, flat `LeaderboardResponse`, flat `SolPrice` — with the mapping in
  `app/functions/lib/contract.ts`. Routes: `/api/radar/{new,trending,top}`,
  `/api/radar/token?mint=`, `/api/radar/search?q=`, `/api/radar/ohlcv?pool=&timeframe=`,
  `/api/radar/leaderboard`, `/api/radar/sol` (+ `/api/radar/sol-price` alias).
  Headers `X-Radar-Cache` / `X-Radar-Data-As-Of` on every response.
- **Rationale:** the frontend client (`app/src/lib/api.ts`) was already built against
  the flat shapes; changing the proxy (one mapping file) was cheaper and lower-risk
  than changing every frontend consumer. Recorded here because ARCHITECTURE.md noted
  it only as a Day-1 build note, not as a coordinator decision.
- **Status:** no contract change is pending. Any future contract change needs a new
  decision here first.
- **Owner:** Backend (contract.ts); Frontend (api.ts consumer).

## D8. Megafilter verdict — VERIFIED accessible with the Analyst key (10 Dec 2026, ~23:20 WIB)

- **Verdict: megafilter works.** Probed via the `custom.coingecko` connector helper
  (Pro host, Analyst key carried by the vault — key value never seen):
  `GET /onchain/pools/megafilter?networks=solana&sort=h6_trending&reserve_in_usd_min=1000&checks=good_gt_score&page=1`
  → **HTTP 200**, real pool payloads (first item CLAUDIA / SOL, created 2026-10-07 —
  i.e. a pool far outside the 48h `new_pools` window, proving megafilter is not
  limited to the last 48h).
- **Cohort windows work:** `pool_created_hour_min=168&pool_created_hour_max=720`
  (7d–30d old pools, `sort=pool_created_at_desc`) → **HTTP 200, 20 pools, all created
  2026-12-02** — i.e. the 7-day cohort is directly samplable. The 30-day cohort uses
  the same params with `pool_created_hour_min=720` (and a matching max, or none).
- **What this unlocks:** the 7d/30d Launchpad Survival Leaderboard (SPEC M4) is
  feasible once the key is wired into the proxy — see D9. It also unlocks the
  quality-filtered Radar feed (`reserve_in_usd_min` + `checks=good_gt_score`) as the
  Analyst-tier upgrade path for M1.
- **Limits to respect:** megafilter is Analyst+ only — with no key (or a Demo key) the
  endpoint stays gated and the product must keep its Demo-tier fallback (trending +
  new + top pools). One page returns 20 pools, so a leaderboard cohort needs
  **pagination across megafilter pages** (Backend/Data Analyst to implement; not yet
  built). Do not assume one page is a representative cohort.
- **Owner:** Data Analyst (cohort sampling design) + Backend (proxy route).

## D9. Launchpad Leaderboard window (M4) — 48h cohort ships in v1; 7d/30d is a keyed upgrade (decided 10 Dec 2026, ~23:20 WIB)

- **v1 ships the 48h cohort only.** `app/functions/api/radar/leaderboard.ts` computes
  survival-by-DEX from the live `new_pools` feed (48h window), cached 1h, with
  `sevenDayGated` / `thirtyDayGated: true` and the window labelled honestly
  ("past 48h (new_pools feed window — 7d/30d needs an Analyst key + megafilter)").
  This resolves the ARCHITECTURE.md §4.5 design tension for v1: option (c) — scope to
  the cohorts the API can actually return and label the window honestly.
- **7d/30d upgrade path (now verified feasible by D8):** once `COINGECKO_API_ENV=pro`
  is live in the proxy, swap in megafilter cohort queries
  (`pool_created_hour_min/max` windows) behind the **same flat `LeaderboardResponse`
  shape**, with `sevenDayGated`/`thirtyDayGated` flipped to false only when the cohort
  data is actually present. Implementation needs megafilter pagination per cohort
  (20 pools/page) and a Data Analyst call on minimum cohort size before a rate is
  shown (a rate from n=3 pools is not a finding).
- **Hard rule (unchanged):** never present a 7d/30d number computed from 48h of data.
  The README must state the leaderboard window that actually shipped.
- **Owner:** Data Analyst (cohort design + minimum-n call) + Backend (megafilter route).

## D10. Deployment env vars — Fajar sets them in the Cloudflare Pages dashboard (decided 10 Dec 2026, ~23:20 WIB)

- Exactly two variables, set for **both production and preview** environments:
  `COINGECKO_API_KEY` = the Analyst key value (from Fajar's email — he is the only
  person who handles the raw value) and `COINGECKO_API_ENV=pro`.
- The verbatim numbered checklist (dashboard clicks included) lives in
  ARCHITECTURE.md §6.4 — hand it to Fajar as written, do not paraphrase the steps.
- After setting the vars, the Pages project must be **redeployed** (env vars apply on
  the next deployment, not to the running deploy). Verification: the deployed
  `/api/radar/token?mint=<a known mint>` returns live detail (no `sample`/`ohlcvGated`
  flags) and `/api/radar/leaderboard` still returns 200.
- **Owner:** Fajar (dashboard step). Backend verifies after the redeploy.

## D11. API lists sort server-side by Survival Score desc (decided 10 Dec 2026, ~23:25 WIB — coordinator ruling on QA deviation D-a)

- QA found the list endpoints returned upstream order (trending top-3 scores
  87/72/93) while the UI re-sorted per D2 — the board complied, but the API
  contract itself did not claim score order. **Ruled: `toListResponse` in
  `app/functions/lib/contract.ts` now sorts entries by score descending**
  (stable sort, ties keep upstream order). The UI sort in `RadarTable` stays
  as belt-and-braces. Search results are relevance-ordered and are NOT
  re-sorted (search is not a Radar list).
- **Verification:** new test in `app/tests/mapper.test.ts` (CHAROC fed first,
  LIANG must lead) failed before the fix, passes after. Full suite 60/60.
- **Owner:** Coordinator (implemented + tested in Build 1 close-out).

## D12. P1 — `liquidityDepth` clamped at 0 (fixed 10 Dec 2026, ~23:20 WIB — QA)

- Data Analyst found `liquidityDepth` goes negative for reserve < $100
  (log10 unclamped: $6 → −8, $33 → −3, $51 → −2), violating the "each
  0..max" component contract. **Fixed:** clamp at 0 in both
  `app/functions/lib/survivalScore.ts` and `app/src/lib/survivalScore.ts`.
  Tests `app/tests/liquidityDepth.test.ts` (11) reproduced −8/−3/−2 first,
  then passed. Verdicts unaffected (the below-floor cap dominates).
- **Owner:** QA (fix + tests).

## D13. Score-formula proposals P2/P3/P4 — P2 approved for Day 3, P3/P4 deferred (decided 10 Dec 2026, ~23:25 WIB — coordinator ruling on DATA-BUILD1.md)

- **P2 APPROVED (implement + re-validate on Day 3, 13 Dec):** the m5 window
  zeroes the 30-pt persistence component on a quiet 5 minutes — 12/20 pools
  in the 30d cohort scored persistence 0, including SOL-USDC ($314M liq →
  59 Fading) and LTC ($1.09B → 59 Fading), all labelled "collapsing" because
  m5 volume was $0. Use **h1 as the recent window** instead of m5. This is a
  demonstrated mis-score of established pools, not a tuning preference.
- **P3 DEFERRED:** Dead is nearly unreachable (0 Dead in ~79 scored pools;
  a ≥7d pool with a normal FDV ratio floors at 37 → Fading). In a 48h window
  that is arguably honest — pools die over days, not minutes. Revisit after
  the 7d/30d cohorts land (D9/D14) with real dead-pool evidence; do not
  retune the thresholds on 48h data alone.
- **P4 DEFERRED:** FDV/liq >100× does not block Alive (KNOTS 675× → 71 Alive,
  NVDAx 3,678× → 73 Alive). Needs more evidence; manifest (non-AMM) pools
  with null reserve already fall to "Too thin". Revisit with Day-3 data.
- **Owner:** Data Analyst (P2 implementation + re-validation) + Backend
  (proxy-side formula change, same weights in both files per D1).

## D14. Token `/info` (full-mode score inputs) + megafilter leaderboard — deferred to Day 3 (decided 10 Dec 2026, ~23:25 WIB)

- **Token `/info`:** Backend verified the endpoint returns `gt_score`,
  holder count, top-10 share, and mint/freeze authority — the Survival Score
  "full" mode inputs exist. Wiring it into the token route needs one extra
  upstream call per token detail (cache 1h, per ARCHITECTURE.md §5.2) plus
  tests. Deferred to Day 3 (13 Dec Should-day); the score runs correctly in
  lite mode until then.
- **Megafilter leaderboard (7d/30d):** feasible per D8/DATA-BUILD1.md. Day-3
  implementation params (Data Analyst): drop `checks=good_gt_score` (it is
  the binding filter on 30d cohorts), sort by `pool_created_at_desc` (not
  h6_trending — trending sort is survivorship bias), paginate ~3 pages per
  cohort (~6 calls/refresh, trivial on Analyst). Minimum cohort size: do not
  show a rate for n<5 — hide or caveat the row. The leaderboard contract
  needs a 7d/30d rows field first (the FE notes the current fallback is a
  stub). Hard rule unchanged: never present a 7d/30d number from 48h data.
- **Owner:** Backend (routes) + Data Analyst (cohort design + minimum-n).

## D15. Search (no key) has no `sample` flag — known limitation (decided 10 Dec 2026, ~23:25 WIB — coordinator ruling on QA deviation D-b)

- The search route returns a flat `RadarEntry[]` (no envelope to carry a
  flag), so in no-key mode its mock results are unlabeled. The deployed demo
  runs keyed (D10), where search is live — this affects only the keyless
  fallback, so it is recorded as a known limitation, not fixed in Build 1.
  If the fallback ever becomes user-facing, add an `X-Radar-Sample` header.
- **Owner:** Coordinator (recorded); Backend (if ever fixed).

## D16. Day 3 contract extension — /info fields + 7d/30d rows + search sample header (12 Dec 2026, coordinator, per D7)

- **TokenDetail:** `holders` becomes `{ count: number|null, top10SharePct: number|null } | null`
  and `safety` becomes `{ gtScore: number|null, mintAuthority: string|null,
  freezeAuthority: string|null } | null` (flat-shape extension, fields already reserved).
  Populated only from live token `/info`; null on failure/no-key (lite mode, never fatal).
  When gtScore/top10 present, Survival Score recomputes in full mode (`scoreLite:false`).
  `/info` cached 1h (`ttlFor("tokenInfo")`).
- **LeaderboardResponse:** adds optional `sevenDayRows` / `thirtyDayRows`
  (`LeaderboardRow[]`), `sevenDayPools` / `thirtyDayPools` (cohort n sampled), and
  `sevenDayNote` / `thirtyDayNote` (honest labelling). Rows with total n<5 are hidden
  server-side (D14 minimum-n). `sevenDayGated`/`thirtyDayGated` flip false ONLY when
  the corresponding rows array is non-empty. Cohorts: 7d = pools created 168–192h ago,
  30d = 696–720h ago, megafilter `networks=solana&sort=pool_created_at_desc&
  reserve_in_usd_min=1000&include=base_token,quote_token,dex`, NO `checks=good_gt_score`,
  paginate up to 3 pages/cohort. No-key/Demo/megafilter failure → gated true, 48h rows only.
  Hard rule unchanged: never a 7d/30d number from 48h data.
- **Search D15:** no-key sample search sets `X-Radar-Sample: true` header; FE surfaces it.
- **P2 mechanics:** volume persistence recent window = h1 (fallback: shortest window
  ≥h1; if none besides sub-hour windows, neutral 15). Identical in both survivalScore files.

## D17. Day 3 / Build 2 results (12 Dec 2026, coordinator)

- All D16 items shipped and verified live at https://long-tail-radar.pages.dev
  (Wrangler deploy https://9216fe07.long-tail-radar.pages.dev): P2 h1 persistence
  (both formula files), token `/info` full mode (LIANG live: holders 1,386,
  top-10 29.64%, GT Score 68.94, mint/freeze authority "no", `scoreLite:false`),
  megafilter leaderboard (7d: n=60 sampled, pump-fun 1/58 Alive = 2%; 30d: n=60,
  pumpswap 1/21 = 5%, pump-fun 0/36; both gated flags false with rows present),
  D15 `X-Radar-Sample` header + FE surfacing. Tests 97/97, typecheck/build/lint clean.
  GitHub snapshot pushed (100 text files). Detail: BUILD2-REPORT.md.
- SA flags resolved: full-mode trigger stays OR (gtScore OR top10, existing formula);
  n<5 hiding scoped to 7d/30d rows only; `*Pools` = sampled before hiding;
  leaderboard cache key bumped to `leaderboard:v2`.
