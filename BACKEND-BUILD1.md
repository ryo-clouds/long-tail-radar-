# Backend — Build 1 Report (Backend Programmer, 9 Dec 2026, 23:08–23:14 WIB)

**Scope:** key probe, live verification of the key-gated endpoints, TDD mapper
fixes against real payloads, megafilter check, tests/build, stale-label
cleanup. No submission. No GitHub push (coordinator pushes the final
snapshot). No key value appears anywhere in this report, in code, in
fixtures, or in logs — the Analyst key was used only via the vault surrogate
(`hsurr:`, mode-600 temp file, deleted after the probe) and the connector
helper.

## 1. KEY PROBE — SURROGATE WORKS THROUGH NODE FETCH ✅

**Method:** `dynamic_credential_entry("custom.coingecko")` → surrogate written
to `/tmp/cg-surrogate` (mode 600, length 38, value never printed) → dev-server
started with `NODE_USE_ENV_PROXY=1 COINGECKO_API_KEY=$(cat /tmp/cg-surrogate)
COINGECKO_API_ENV=pro PORT=8790 npm run dev:node` → curl probes. One retry was
never needed; every keyed call below returned on the first attempt.

**Result: the vault surrogate works as `COINGECKO_API_KEY` in the local
dev-server.** Sentinel swaps the surrogate for the real Analyst key on the
outbound request to `pro-api.coingecko.com`, and the proxy's `x-cg-pro-api-key`
header carries it. Evidence (all through the dev-server, 9 Dec 23:09 WIB):

| Probe | Result |
|---|---|
| `GET /api/radar/token?mint=So111…11112` (Wrapped SOL) | **200**, `X-Radar-Cache: MISS`, live: symbol SOL, price $62.57, fdv $871.8M, mcap $867.0M, reserve $1.99B, `ohlcvGated: false`, 2 real day-bars, score 59 Fading, **no `sample` flag**, dex raydium-clmm, top pool `4attA51Kz…` |
| `GET /api/radar/search?q=sol` | **200**, 20 live entries, first SOL-USDC / USDC, score 66 |
| `GET /api/radar/ohlcv?pool=C5aHhrxD…` (STENKS pool, 1 min old) | **200**, 1 real bar (pool is 1 minute old — 1 day-bar is correct), close = live price $0.000002344, volume $702.51, **no `sample` flag** |
| `GET /api/radar/token?mint=GdRSzEWH…` (STENKS, brand-new) | **200**, symbol STENKS, price $0.000002344, fdv $4,688.57, **mcap null**, reserve $1,642.88, `ohlcvGated: false`, 1 bar, score 53 Fading, dex pump-fun, **no `sample` flag** |
| `GET /api/radar/top?page=1` | **404 first** (see §3 bug), then **200** after the fix: 20 live entries, `tier: "pro"`, no `sample` flag |

**Deployment implication:** the deployed demo only needs `COINGECKO_API_KEY` +
`COINGECKO_API_ENV=pro` set in the Cloudflare Pages dashboard (env-var-only,
no code change) to serve fully live data. The surrogate itself must NOT be
committed or pasted into the dashboard — Fajar/the coordinator supplies the
real key value through the normal secret path.

## 2. LIVE ENDPOINT VERIFICATION (via connector helper, Pro host)

Real token used: **STENKS** (`GdRSzEWHWygA2eMSFKZN1ToFG1k6p2onvutx5cYbpump`),
pool `C5aHhrxDAHZ5JLcQvJPo5riQTox9iAezHrcsXUivAUuQ`, pump-fun, created
2026-12-09T16:08:33Z — first item of the live `new_pools` feed at probe time.
Cross-check token: **LIANG** (`h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump`),
pool `J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi`, created 3 Dec 2026.

| Endpoint (Pro host, Analyst key) | Status | Shape note |
|---|---|---|
| `onchain/networks/solana/tokens/{mint}?include=top_pools` (STENKS + LIANG) | 200 | `{data: {attributes, relationships: {top_pools}}, included: [pool…]}`. Attributes: `address, coingecko_coin_id, decimals, fdv_usd, image_url, launchpad_details, market_cap_usd, name, normalized_total_supply, price_usd, symbol, total_reserve_in_usd, total_supply, volume_usd: {h24}`. **No `reserve_in_usd`, no `gt_score`** in this payload. `volume_usd` is h24-only. `included` holds the top pools (LIANG: 3). `launchpad_details`: `{graduation_percentage, completed, completed_at, migrated_destination_pool_address}`. |
| `onchain/networks/solana/pools/{pool}/ohlcv/day?aggregate=1&limit=100` (LIANG pool) | 200 | `{data: {attributes: {ohlcv_list: [[ts, o, h, l, c, v], …]}, id, type}, meta: {base: {name, symbol, coingecko_coin_id, address}, quote: {...}}}`. 7 day-bars. **Rows arrive NEWEST-FIRST** (first ts 1796774400, last 1796256000). |
| `onchain/search/pools?query=sol&network=solana&page=1&include=base_token,quote_token,dex` | 200 | `{data: [pool…], included: [...]}` — the same JSON:API pool shape as the list feeds. 20 items, first SOL-USDC / USDC, reserve $998.3M. |
| `onchain/networks/solana/pools?sort=h24_volume_usd_desc&page=1&include=…` | 200 | 20 pools, first (homoglyph) USDT/USDT, h24 vol $951.6M. Same pool shape. |
| `onchain/networks/solana/top_pools` | **404** | `{"error_code":404,"error_message":"Not found"}` — even with the key. There is NO `top_pools` path; the keyless 401 in research masked the 404. Fixed in the route (see §3). |
| `onchain/networks/solana/tokens/{mint}/info` (LIANG, extra probe) | 200 | **GT Score + holders live here, not in token detail.** `gt_score: 71.43`, `gt_score_details`, `mint_authority: "no"`, `freeze_authority: "no"`, `is_honeypot`, `holders: {count: 1678, distribution_percentage: {top_10: "28.6068", "11_20": "10.2838", "21_40": "11.5329", rest: "49.5765"}, last_updated}`, `categories`, socials, `developer_holding_percentage`. → The Survival Score "full" mode inputs (GT score + top-10 holder share) ARE available via this endpoint. The token route does NOT call it today (out of scope for Build 1); coordinator/Data Analyst call whether to wire one extra call into the token route. |

## 3. MAPPING FIXES (TDD: failing test with the real fixture first, then fix)

New test file `app/tests/liveMapper.test.ts` (6 tests) + fixtures in
`app/tests/fixtures/` (raw JSON, no keys anywhere — verified by grep):
`token-detail-live.json` (STENKS), `token-detail-live-liang.json` (LIANG),
`ohlcv-live.json` (LIANG day), `search-live.json`, `top-pools-live.json`,
`megafilter-live.json`. Red run before the fixes: 2 failed / 4 passed, exactly
the two predicted failures.

### Fix 1 — `top.ts`: wrong upstream path (404 even with a key)
- **Before:** `GET /onchain/networks/solana/top_pools?page=…`
- **After:** `GET /onchain/networks/solana/pools?sort=h24_volume_usd_desc&page=…&include=base_token,quote_token,dex`
- **Verified end-to-end** through the restarted dev-server: 200, 20 live
  entries, `tier: "pro"`, no `sample` flag. `mapPoolList` needed no change —
  the sorted `/pools` response is the same pool shape (test passes).

### Fix 2 — `mapTokenDetail` (`token.ts`): token reserve is `total_reserve_in_usd`
- **Before:** read `attrs.reserve_in_usd` — that field does not exist in the
  token payload, so reserve always fell back to the top pool's reserve.
  LIANG showed $30,367.44 (top pool) instead of the token-level $21,470.24.
- **After:** `pick(toNum(attrs.total_reserve_in_usd), top?.reserveInUsd ?? null)`.
  STENKS still falls back correctly (its `total_reserve_in_usd` is null →
  top-pool $1,642.88).
- **Verified end-to-end:** live LIANG token now returns reserve
  $21,470.24, mcap $146,288.22 (live, moved since the fixture), 7 bars.
- Also recorded in the mapper's doc comment: `volume_usd` in token attrs is
  h24-only (multi-window volume still comes from the top pool — already
  correct), and `gt_score` is absent here (lives in `/info` — see §2).

### Fix 3 — `mapOhlcv` (`ohlcv.ts`): live bars arrive newest-first
- **Before:** returned rows in upstream order (newest first).
- **After:** `out.sort((a, b) => a.timestamp - b.timestamp)` — ascending
  (oldest first), matching the sample bars and the order the frontend
  sparkline plots left-to-right. Without this the live sparkline would render
  time-reversed and its up/down colour would invert.
- **Verified end-to-end:** live LIANG token returns 7 bars, first ts
  1796256000000 → last 1796774400000 (ms), ascending.

### No bug found
- `mapPoolList` maps the search, megafilter, and sorted-`/pools` payloads
  unchanged (3 tests green on the first run).

## 4. MEGAFILTER — ACCESSIBLE WITH THE KEY ✅

`GET /onchain/pools/megafilter?networks=solana&include=base_token,quote_token,dex&sort=h6_trending&reserve_in_usd_min=1000&checks=good_gt_score`
(no `no_honeypot` passed, per the Solana rule) → **HTTP 200**, 20 items.
Shape note for the Data Analyst: same JSON:API pool shape as the list feeds
(`data[]` pool items + `included` tokens/dex), so `mapPoolList` handles it
unchanged (test green). First item: CLAUDIA / SOL, reserve $575,512.31, h24
vol $1,372,038.10. Fixture saved as `app/tests/fixtures/megafilter-live.json`.
The leaderboard route does not call megafilter yet — that is a Day-3/Data
Analyst decision, not a Build 1 change.

## 5. STALE-LABEL CLEANUP

- `functions/lib/mockData.ts`: header + `SAMPLE_NOTE` + `getMockOhlcv`
  comment reworded — "until a key is wired in" / "not wired in yet" →
  "when COINGECKO_API_KEY is set … without a key, these samples are served
  instead". **Fallback code and its labels are untouched.**
- Route headers (`token.ts`, `ohlcv.ts`, `search.ts`, `top.ts`) already
  described the no-key branch accurately; only `top.ts`'s upstream URL
  comment was stale (fixed with Fix 1) and `token.ts`'s `[VERIFY]` comment was
  replaced with the verified shape.
- **No-key fallback re-verified** (dev-server on port 8791, no key): token
  LIANG → 200 sample detail, `ohlcv: null, ohlcvGated: true`, score 80 Alive;
  top → 200, 2 entries, `tier: "none"`, `sample: true`; search `liang` → 200,
  1 sample entry. The deployed demo without a key still serves labelled
  samples, never crashes.

## 6. TEST / TYPECHECK / BUILD (fresh evidence, 9 Dec 23:12 WIB)

- `npm test`: **43/43 passed, 8 files** (was 32/32 Day 0; +6 new
  `liveMapper` tests, +5 FE `tierAwareUi` tests landed in the tree since).
- `npm run typecheck:functions`: **2 errors — PRE-EXISTING, not from this
  build.** `src/lib/api.ts(20,30)` + `(21,30)`: `Property 'env' does not
  exist on type 'ImportMeta'`. Cause: the FE's untracked
  `tests/tierAwareUi.test.ts` imports `../src/lib/api`, pulling
  `import.meta.env` into the functions tsconfig (`"types": ["node"]`, no
  vite/client types). Proven: with that one test file temporarily moved
  aside, typecheck exits **0 clean** (my files in place). Fix belongs to
  FE/coordinator (add `src/vite-env.d.ts` with `/// <reference
  types="vite/client" />`, or scope the functions tsconfig) — I did not touch
  `app/src/**` per my scope.
- `npm run build`: **clean, exit 0** (`dist/` built, 87 modules, 475ms).

## 7. WHAT IS STILL MOCKED (updates BACKEND-REPORT.md §4)

- **With `COINGECKO_API_KEY` set (pro): nothing is mocked.** Token detail,
  OHLCV, search, and top pools all serve live data (verified above); lists +
  SOL price were already live. The only still-gated Analyst+ surfaces are
  the ones never wired: token `info` (GT score / holders / authorities) and
  megafilter in the leaderboard route — both verified accessible, awaiting a
  coordinator/Data Analyst call to wire in.
- **Without a key:** token detail, OHLCV, search, and top pools serve the
  labelled 9-Dec-2026 sample payloads (`sample: true` / `ohlcvGated: true`),
  exactly as before. Lists + SOL price stay live keyless (flaky from this
  sandbox IP, per the Day-0 note).
- `holders` / `safety` on TokenDetail remain `null` by design — no invented
  data; the `/info` endpoint now proves where the real values live.

## 8. FILES CHANGED (this build)

- `app/functions/api/radar/top.ts` — upstream path fix (Fix 1).
- `app/functions/api/radar/token.ts` — `total_reserve_in_usd` fix + verified-shape comment (Fix 2).
- `app/functions/api/radar/ohlcv.ts` — ascending sort + comment (Fix 3).
- `app/functions/lib/mockData.ts` — stale "until a key is wired" wording only.
- `app/tests/liveMapper.test.ts` — new, 6 tests.
- `app/tests/fixtures/*.json` — new, 6 raw live payloads (no keys).
- `BACKEND-BUILD1.md` (this file) — new.
- `BACKEND-REPORT.md` §4 — updated (see below).

## 9. OPEN ITEMS FOR THE COORDINATOR

1. **Wire token `info` into the token route?** One extra upstream call per
   token-detail miss would unlock GT score + top-10 holder share → Survival
   Score "full" mode, and real `holders`/`safety` fields (mint/freeze
   authority, `is_honeypot`, holder count). Needs a coordinator/Data Analyst
   call (call budget: token detail becomes 3 upstream calls incl. OHLCV).
2. **Megafilter in the leaderboard route?** Verified working; the route
   currently aggregates `new_pools` only. Day-3 decision.
3. **Typecheck:** 2 pre-existing errors from the FE's `tierAwareUi.test.ts`
   importing `src/lib/api` — needs a `vite-env.d.ts` or tsconfig scoping fix
   (FE lane, not backend).
4. **Key handling for deploy:** the Analyst key must be set as
   `COINGECKO_API_KEY` + `COINGECKO_API_ENV=pro` in the Cloudflare Pages
   dashboard. The vault surrogate must never be pasted there or committed.
