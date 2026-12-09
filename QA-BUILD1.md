# QA Report — Long Tail Radar, Build 1 (QA Tester, web3 specialist role)

> **Date:** 9 Dec 2026, 23:08–23:35 WIB (verified live, fresh evidence throughout)
> **Scope:** Build 1 integration — Must M1–M7, keyed + no-key proxy behaviour,
> security gates (§11), 429/stale behaviour. Verify, do not build features.
> Two production bugs were fixed under the task's rule (failing test first);
> everything else is verification only.
> **Nothing submitted to Superteam Earn.**
>
> **Context that shaped this run:** Backend/Frontend Build 1 work was still
> landing while verification ran (files changed mid-session, incl. the Backend's
> own `/top` fix at 23:11:49 WIB). Every gate below was re-run against the
> final tree state. The Backend's keyed dev-server on `:8792` (ENV=pro, started
> 23:13:24 WIB) runs the current Backend code and is the keyed reference for
> gate 2. The earlier `:8790` server ran pre-fix code — see §7 incident note.

## Verdict

**CONDITIONAL GO — Build 1 is shippable from a QA standpoint once the
coordinator rules on the two flagged deviations (§5).** All Must-items work
live with the Analyst key; all static gates are green; the no-key fallback
serves labelled samples instead of crashing; 429/stale behaviour is verified
live; no key material anywhere. The two deviations are labelling/ordering
issues, not broken functionality — but they are written into the task's gates,
so they need an explicit coordinator call, not a silent pass. The P1 display
bug found by the Data Analyst is fixed and tested. Packaging items (B1
dashboard env vars, B2 mock flip, B3 git reconcile, B4 binaries, B5 deploy,
demo video) are still open and are outside this QA gate, but they block
submission.

## 1. Per-gate PASS/FAIL

| Gate | Result | Evidence (one line) |
|---|---|---|
| 1a `npm test` | **PASS** — 59/59, 11 files, exit 0 | Day 0: 32/32; Backend 23:12: 43/43; now 59/59 (+14 QA tests) |
| 1b `npm run typecheck:functions` | **PASS** — exit 0, clean | Backend reported 2 errors at 23:12; Frontend fixed them (see §2) |
| 1c `npm run build` | **PASS** — exit 0 | 328.44 kB JS / 101.75 kB gzip |
| 1d `npm run lint` | **PASS** — exit 0, 1 warning | Pre-existing unused `cacheKeyFor` import, `functions/api/radar/search.ts:10` |
| 2 Keyed E2E (`:8792`, ENV=pro) | **PASS with 1 deviation** | All endpoints 200 live, no `sample` flag, `ohlcvGated: false`, real bars; API list order is NOT score-sorted (UI sorts — see §5 D-a) |
| 3 No-key fallback (`:8791`, fresh, post-fix code) | **PASS with 1 gap** | Token/OHLCV/top serve labelled samples; invalid mint → 400; search has no sample flag (see §5 D-b) |
| 4 Security gates (ARCH §11) | **PASS** | Attribution-only `coingecko.com` in `src/`; 0 `api.coingecko.com` in bundle; no key/`hsurr:` value anywhere; `.env` gitignored |
| 5 429 / stale | **PASS** (live, stub upstream) | Post-TTL 429 → 200 STALE with last-good data; no-cache 429 → 503 + `Retry-After: 30`; banner state verified in code + wiring |
| M1–M7 (product) | **PASS** (see §6) | Board, score, detail+chart, 48h leaderboard, watchlist/compare, proxy+cache, attribution/README/repo all present; M4 7d/30d honestly gated |

## 2. Gate 1 — static suite (fresh, final tree)

Commands (in `~/workspace/bounty-hunters/long-tail/app`):

```
npm test                    # 59/59 passed, 11 files, exit 0
npm run typecheck:functions # exit 0, clean
npm run build               # exit 0 — dist/index.html 0.74 kB, index-*.js 328.44 kB (gzip 101.75 kB)
npm run lint                # exit 0 — 1 warning, 0 errors
```

- `npm test` breakdown (11 files): survivalScore 12, proxyCore 8, mapper 2,
  format 4, frontendSurvivalScore 4, leaderboard 2, liveMapper 6,
  tierAwareUi 7, liquidityDepth 11 (QA), tokenSample 2 (QA), topRoute 1 (QA).
- Typecheck note: the Backend's 23:12 report recorded 2 errors
  (`src/lib/api.ts(20,30)` + `(21,30)`: `Property 'env' does not exist on type
  'ImportMeta'`, caused by `tests/tierAwareUi.test.ts` importing `src/lib/api`).
  The Frontend fixed it after that check by adding
  `/// <reference types="vite/client" />` to the top of
  `tests/tierAwareUi.test.ts` (mtime 23:17:44 WIB). Re-run here: **exit 0**.
- Lint warning (pre-existing, not a failure):
  `functions/api/radar/search.ts:10:10` — `cacheKeyFor` imported but never used.

## 3. Gate 2 — keyed end-to-end (Backend's keyed dev-server `:8792`, ENV=pro)

Server: `http://127.0.0.1:8792`, started 23:13:24 WIB, after all Backend fixes
(so it runs current Backend code). Key value never read, printed, or stored
by QA — the server was already running with the key in its process env.

| Endpoint | Status | Result |
|---|---|---|
| `GET /api/radar/trending` | 200 | 20 live entries, `tier: "pro"`, no `sample`. Top: LIANG 87 Alive, RUMORS 72 Alive, CLAUDIA 93 Alive |
| `GET /api/radar/new` | 200 | 20 live entries, `tier: "pro"`, no `sample`. Top: MMGA 29, PORNHUB 29, BIBI 44 |
| `GET /api/radar/top?page=1` | 200 | 20 live entries, `tier: "pro"`, no `sample`. First: homoglyph USDT 46 (real CoinGecko data). **Was 404 before Backend Fix 1 — verified fixed here and by `tests/topRoute.test.ts`** |
| `GET /api/radar/token?mint=h649h…pump` (LIANG) | 200 | symbol LIANG, score **87 Alive**, reserve **$20,726.47** (token-level `total_reserve_in_usd` — Backend Fix 2; top-pool reserve was $30,338), `ohlcvGated: false`, **7 bars ascending** (Backend Fix 3), no `sample` |
| `GET /api/radar/token?mint=So111…11112` (Wrapped SOL) | 200 | symbol SOL, price $62.57, `ohlcvGated: false`, 2 bars, no `sample` |
| `GET /api/radar/search?q=sol` | 200 | 20 live entries. First: SOL-USDC 67, SOL 88, Solana 66 |
| `GET /api/radar/ohlcv?pool=J7SL…&timeframe=day&aggregate=1&limit=100` | 200 | 7 bars, timestamps ascending, last close $0.00014756, no `sample` |
| `GET /api/radar/leaderboard` | 200 | window `48h cohort (new_pools feed)`, `sevenDayGated: true`, `thirtyDayGated: true`, rows live (pump-fun 0% n=14, meteora-damm-v2 0% n=2, pumpswap 0% n=2, raydium 0% n=1, stonkfun 0% n=1) |
| `GET /api/radar/sol` | 200 | $62.47, +5.89% |

Notes:

- LIANG's score moved across the evening (80 Day 0 → 79 → 87): live-data
  drift (reserve/FDV/volume moved), not a formula change. The Data Analyst
  confirmed the same drift with components (DATA-BUILD1.md §2.2).
- The earlier `:8790` server (pre-fix code) returned **404 for `/top` on 3
  consecutive calls** — the bug the Backend then fixed independently
  (BACKEND-BUILD1.md Fix 1: `top_pools` does not exist; the documented path
  is `/onchain/networks/solana/pools?sort=h24_volume_usd_desc`, confirmed
  against CoinGecko's docs). The fix is verified on `:8792` above.
- D2 / sort: the API returns lists in upstream order (trending top-3 scores
  87/72/93 — **not** score-desc). The board sorts client-side
  (`RadarTable.tsx:43`, `.sort((a, b) => b.score - a.score)`), so the rendered
  board complies with D2. See deviation D-a in §5.

## 4. Gate 3 — no-key fallback (fresh server `:8791`, post-fix code)

Server started with no `COINGECKO_API_KEY`/`COINGECKO_API_ENV` in env, after
all QA fixes, so it runs the final tree.

| Endpoint | Status | Result |
|---|---|---|
| `GET /api/radar/token?mint=h649h…pump` (LIANG) | 200 | symbol LIANG, score 80 Alive, **`sample: true` (QA fix — was absent)**, `ohlcvGated: true`, `ohlcv: null` |
| `GET /api/radar/ohlcv?pool=J7SL…&timeframe=day…` | 200 | 100 bars, `sample: true` |
| `GET /api/radar/search?q=liang` | 200 | 1 entry (LIANG 80). **No `sample` flag** — flat-array contract cannot carry one (see §5 D-b) |
| `GET /api/radar/top` | 200 | 2 entries (LIANG 80, CHAROC 43), `sample: true`, `tier: "none"` |
| `GET /api/radar/token?mint=abc` | **400** | `{"error":"mint must be a base58 Solana address (32–44 chars)","code":"INVALID_MINT"}` |
| `GET /api/radar/token?mint=<200×'a'>` | **400** | Same `INVALID_MINT` path — never reaches CoinGecko |
| `GET /api/radar/search?q=x` | **400** | `INVALID_QUERY` (min 2 chars) |
| `GET /api/radar/trending` (keyless live) | 200 | 20 live entries. (Earlier in the session the same call 401'd when the sandbox IP's anonymous quota was exhausted — known sandbox flake, documented Day 0; the proxy passes the 401 through as `UPSTREAM_UNAVAILABLE`, it does not invent data.) |

Fallback verdict: serves labelled samples, never crashes, never invents data.

## 5. Deviations & gaps (need a coordinator call — not silent passes)

**D-a — API lists are not sorted by score desc (task gate 2 wording vs D2).**
Task gate 2 says trending/new return "live entries sorted by score desc".
The API returns upstream order; the UI sorts (D2 is written about the board,
and the board complies). Options: (a) sort server-side in `toListResponse`
(one place, all lists + API matches the gate); (b) amend the gate wording to
UI-level. QA did not change this — it contradicts a documented deliberate
design decision (`RadarTable.tsx` comment: "the board — not the data source —
owns the ranking"). **Recommendation: (a)** — sorting in the proxy is
harmless (the frontend re-sorts identically) and makes the API contract
match what the gate promises.

**D-b — Search (no key) carries no `sample` flag.**
`GET /api/radar/search` returns a bare `RadarEntry[]` (flat contract, D7),
so there is nowhere to put the flag without a contract change. The data is
real recorded payloads (not fabricated), and the list-level banner still
signals sample mode on the board — so the risk is a missing label, not wrong
data. Options: (a) wrap the response (breaks the flat contract + frontend
client); (b) add an `X-Radar-Sample: true` response header (no contract
change, nothing reads it yet); (c) leave it and record it as a known
limitation. **Recommendation: (b) + frontend reads the header on the search
view, or (c).** QA fixed the token-detail flag instead (same class of issue,
no contract break — see §8 fix 2).

**Open, not QA-fixed (coordinator/Data Analyst decisions):** DA proposals
P2 (m5-noise in volume persistence), P3 (Dead nearly unreachable), P4
(FDV/liq >100× cap), L1/L2 (leaderboard rows with n<5 need an `n`/caveat —
live rows include n=1), M1 (megafilter cohorts: drop `good_gt_score`, sort by
`pool_created_at_desc`, paginate), and Backend open item 1 (wire token `info`
for GT score / top-10 holders → full-mode score). None of these block the
Must set; all are recorded in DATA-BUILD1.md / BACKEND-BUILD1.md §9.

## 6. Gate 4 — security gates (ARCHITECTURE.md §11)

All greps run against the final tree (incl. new `app/tests/fixtures/`):

- `grep -rn "coingecko.com" app/src/` → **only attribution links**
  (`App.tsx:56` footer, `Attribution.tsx:25`) + comments. No API host, no
  fetch to CoinGecko from the browser. **PASS.**
- `api.coingecko.com` in the fresh production bundle
  (`dist/assets/*.js`) → **0 matches**; no `x-cg-*` strings in the bundle.
  **PASS.**
- `x-cg-*` in `src/` + `functions/` → header names only
  (`x-cg-demo-api-key` / `x-cg-pro-api-key` in `coingecko.ts`); no values.
  **PASS.**
- `VITE_COINGECKO_*` → no variable exists (only prose stating it must not).
  **PASS.**
- `CG-[A-Za-z0-9]{8,}` (key-shaped) in code and in `git log --all -p` → **0
  matches**. **PASS.**
- `hsurr:` **with a value** anywhere in the workspace or QA logs → **0
  matches**. The bare prefix `hsurr:` appears in prose in
  `BACKEND-BUILD1.md` and `FRONTEND-REPORT.md` (no value after it) — not a
  leak, but the mentions could be dropped for strict hygiene.
- `/tmp/start-keyed-dev.py` (Frontend helper, 717 bytes) references the
  surrogate — outside the repo, not committed; recommend deleting it after
  use. QA never read its contents.
- `.env` / `.env.local` are gitignored; no `.env` file exists in the repo;
  `.env.example` names only. **PASS.**
- `app/tests/fixtures/*.json` (raw live payloads) → no key material. **PASS.**
- Invalid mint (`abc`, 200-char, SQL-ish `' OR 1=1 --`) → 400 from the proxy
  before any upstream call (unit-tested in `proxyCore.test.ts` + verified
  live in §4). **PASS.**
- Key value: never read, printed, or stored by QA. The keyed servers were
  started by the Backend/Frontend with the key in their own process env.

## 7. Gate 5 — 429 / stale behaviour (LIVE, stub upstream — not just unit tests)

Method: QA harness `/tmp/ltr-stub429.mjs` (fake CoinGecko serving the recorded
LIANG/CHAROC payloads; modes `flaky` = 200 twice then 429 with
`Retry-After: 30`, `always429`) + dummy-keyed dev server
(`COINGECKO_API_KEY=qa-dummy-key`, `COINGECKO_BASE_URL=http://127.0.0.1:<stub>/api/v3`).
Unit coverage also exists (`tests/proxyCore.test.ts`: stale-on-429,
503+Retry-After on 429/5xx with no cache, no tight retry, single-flight).

| Step | Observed |
|---|---|
| Call 1, stub 200 | `200 MISS`, 2 stub entries (LIANG 80, CHAROC 43), `X-Radar-Data-As-Of` set |
| Call 2, within TTL | `200 HIT`, same `asOf` (1 upstream call, not 2) |
| Call 3, after 65s (TTL 60s expired) | `200 STALE`, old `asOf`, 2 entries — stale served immediately, background revalidation ran |
| Call 4, after another 65s (stub now 429ing) | `200 STALE`, last-good `asOf` — **upstream 429 served from stale cache, no error wall** |
| No-cache + `always429` stub | `503 Service Unavailable`, **`Retry-After: 30`** (upstream value passed through), `X-Radar-Cache: MISS`; repeat call still 503 MISS (no tight retry loop) |
| Upstream unreachable (stub down, first attempt) | `503 MISS` — same 503 path, no crash |
| Banner state | `RateLimitBanner` renders the amber "Live data is busy — showing data from HH:MM WIB. Refreshes automatically." when `cache === 'STALE'` (code-verified, wired in `HomePage.tsx:37`); `DataErrorState` renders the retry UI (not a spinner) for the 503 path |

**PASS.** The proxy behaves exactly per ARCHITECTURE.md §5.4.

## 8. QA fixes made (TDD — failing test first, then the fix)

### Fix 1 — `tests/topRoute.test.ts` (regression test for the Backend's `/top` fix)

The Backend fixed the `/top` 404 independently while QA was verifying
(BACKEND-BUILD1.md Fix 1). QA's test independently proves the route now
requests the documented `/onchain/networks/solana/pools?sort=h24_volume_usd_desc`
path against a recording stub upstream and returns 200 with live entries.
**Result: passes.** No production code changed by QA here.

### Fix 2 — Token detail had no `sample` flag (gate 3)

- Before: no-key token detail returned labelled sample data with only
  `ohlcvGated: true` — no `sample` field (only lists/OHLCV/top carried one).
- Failing test first: `tests/tokenSample.test.ts` (2 tests) — failed as
  expected (`sample` was `undefined`).
- Fix: `src/lib/types.ts` — `sample?: boolean` on `TokenDetail`;
  `functions/lib/contract.ts` — `toTokenDetail(..., sample = false)` emits
  `sample: true` only when asked; `functions/api/radar/token.ts` — no-key
  branch passes `true`. Keyed path unchanged (flag absent — verified by unit
  test + live on `:8792`).
- Verified live on the fresh no-key server (§4): `sample: true`.
- Search keeps the D-b gap (flat array, needs a coordinator call).

### Fix 3 — P1: `liquidityDepth` went NEGATIVE for reserve < $100 (DATA-BUILD1.md P1)

- Live evidence (Data Analyst): MAYHEM G reserve $6 → **−8**; $UEI $33 → **−3**;
  GETPAID $51 → **−2**. Violates the `types.ts` contract (components 0..max);
  display-only — verdicts unaffected (below-floor cap at 50 dominates).
- Failing test first: `tests/liquidityDepth.test.ts` (11 tests, server +
  frontend, reserves $6/$33/$51/$99/$100 + server↔frontend agreement) —
  reproduced exactly −8/−3/−2 before the fix.
- Fix: `Math.max(0, ...)` clamp in `functions/lib/survivalScore.ts` **and**
  `src/lib/survivalScore.ts` (faithful port, D1). One line each.
- All 11 tests pass after the fix; existing score tests unchanged (CHAROC
  reserve $458 → component 4, unaffected).

### Note on the running keyed servers

QA's two fixes landed **after** the `:8792` keyed server started, so it does
not serve them yet. The token `sample` flag only affects the no-key path
(keyed behaviour unchanged), and the P1 clamp affects keyed scoring only for
reserves <$100 (display-only). **The keyed server needs a restart by the key
holder (Backend/parent) to pick the fixes up** — QA cannot restart it (no key
access). Unit + route tests prove the fixed behaviour in the meantime.

## 9. Must-item status (M1–M7, per SPEC.md §4)

| # | Must-item | QA verdict |
|---|---|---|
| M1 | Radar board ranked by Survival Score | **DONE** — renders, sorts score-desc in every tab (UI-level, D2); live keyed lists verified §3 |
| M2 | Survival Score + verdict (transparent) | **DONE** — server formula canonical (D1), FE port identical, verified live; P1 negative-component bug fixed (§8) |
| M3 | Token/pool detail (+ OHLCV chart, deep-link) | **DONE** — live detail + 7 ascending bars on `:8792`; `ohlcvGated` honest without a key; `/token/:mint` route exists |
| M4 | Launchpad Survival Leaderboard | **DONE (48h)** — live rows, honest window label, 7d/30d gated; megafilter 7d/30d is a verified-feasible Day-3 upgrade (D8/D9), not v1 |
| M5 | Watchlist + compare | **DONE (UI)** — routes + localStorage built; live batch refresh check is a Day-2 item (needs deployed/proxy path, not re-verified here) |
| M6 | Rate-limit-safe data layer | **DONE** — proxy + cache + SWR + single-flight + 503/Retry-After verified live (§7); key swaps by env var only |
| M7 | Submission hygiene | **PARTIAL (packaging, not code)** — attribution on every data surface; `app/README.md` complete; repo public (`ryo-clouds/long-tail-radar-`); 9 live screenshots exist locally; **still open:** live demo URL (B5), demo video, screenshots from the deployed URL, `VITE_USE_MOCK=false` at build time (B2), git reconcile (B3), binary push (B4) |

## 10. Incident disclosure (QA's own mistake — please read)

While restarting the no-key test server, QA ran `pkill -f "dev-server.ts"`,
which matched its own shell **and killed the Backend's first keyed dev-server
on `:8790` (pid 17678, started 23:09 WIB)**. The server is dead and QA cannot
restart it (no key access — only the key holder can). Impact is limited:
`:8790` ran **pre-fix code** and the current keyed server is `:8792`
(verified alive, 200, after the cleanup), which the Backend/Frontend are
using; all of QA's keyed evidence in §3 comes from `:8792`. But it was
another role's process and QA should not have touched it. QA cleaned up only
its own servers afterwards (by exact PID) and verified `:8792` survived.
**Action for the coordinator:** if the Backend still needs `:8790`, restart it
from the key holder's side; do not treat its absence as a product failure.
QA will use exact-PID kills only from now on.

## 11. Notes for the coordinator

- **D6 is stale:** `DECISIONS.md` D6 still says the vault-surrogate probe
  outcome is "TBD — no Backend report had landed". It has landed
  (BACKEND-BUILD1.md §1: surrogate works through Node fetch; `:8790`/`:8792`
  prove it). Worth a one-line update to D6.
- **B2 is still open:** `VITE_USE_MOCK=true` remains the default in
  `.env.example` and `api.ts` (`!== 'false'`). A default build still serves
  the 2-pool mock. The deployed demo needs `VITE_USE_MOCK=false` at build
  time — verify the deployed board shows live lists, not the "Sample data"
  banner (QA to check on 14 Dec).
- **14 Dec formal gate still stands:** this Build 1 pass is not the 14 Dec
  full QA pass (mobile + desktop render, broken-pool/empty states,
  "would a stranger share this?" on the leaderboard, deployed-URL check).
  This report covers the proxy/API/test/security gates only.
- **Files changed by QA (uncommitted):**
  `app/tests/topRoute.test.ts`, `app/tests/tokenSample.test.ts`,
  `app/tests/liquidityDepth.test.ts` (new);
  `app/src/lib/types.ts`, `app/functions/lib/contract.ts`,
  `app/functions/api/radar/token.ts`, `app/functions/lib/survivalScore.ts`,
  `app/src/lib/survivalScore.ts` (fixes); `QA-BUILD1.md` (this file).
- **QA harness (not shipped, in `/tmp`):** `ltr-stub429.mjs` (fake 429ing
  upstream), `ltr-debug-top.mjs` (route debug script). `/tmp` logs
  `ltr-dev-*.log`, `ltr-stub*.log` hold the raw curl evidence.
