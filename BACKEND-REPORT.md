# Backend Report — Long Tail Radar (Backend Programmer, 10 Dec 2026)

**Status: built and verified. Nothing submitted. No API key registered, claimed, or created.**

## 1. What is built (canonical project: `app/`)

Structural finding: the Frontend had already established `app/` on Day 0 as the deployable
project and reserved `app/functions/` for the proxy. The root scaffold (built per
ARCHITECTURE.md §3.2) duplicated it, so the Backend canonicalized on `app/` — the proxy
now lives in `app/functions/`, the redundant root scaffold was removed, and `long-tail/`
root holds only docs + `design/`. Exactly one deployable project remains.

**Stack (decisions recorded in `ARCHITECTURE.md`):** Vite + React 19 + TypeScript SPA on
Cloudflare Pages; cache store = **Cloudflare Cache API (primary)** with in-memory fallback
for dev/tests only; detail TTL **30s pro / 60s demo** (all TTLs double with no key).

**Files (all under `~/workspace/bounty-hunters/long-tail/app/`):**
- Proxy routes: `functions/api/radar/trending.ts`, `new.ts`, `top.ts`, `token.ts`,
  `search.ts`, `ohlcv.ts`, `leaderboard.ts`, `sol.ts` (+ `sol-price.ts` alias)
- Lib: `functions/lib/proxyCore.ts` (cache/SWR/single-flight/503+Retry-After),
  `coingecko.ts` (upstream client, loose Zod, mapper), `contract.ts` (frontend-shape
  mapping), `cacheStore.ts`, `mockData.ts`, `survivalScore.ts`, `validate.ts`, `radar.ts`
- Tests: `tests/survivalScore.test.ts`, `tests/proxyCore.test.ts`, `tests/mapper.test.ts`,
  `tests/leaderboard.test.ts`
- Docs: `app/README.md` (new Backend section), `ARCHITECTURE.md` (decisions 4–7),
  `README.md` (root pointer)

**Proxy behaviour (ARCHITECTURE.md §3.3, in order):** mint validation (base58 32–44 chars
→ 400 before touching CoinGecko), cache key from path + sorted params (never the key),
Cache API lookup with SWR (stale served + background revalidate), single-flight dedup,
upstream fetch with key header + 8s timeout, loose Zod validation, TTL store,
`X-Radar-Cache: HIT|STALE|MISS` + `X-Radar-Data-As-Of` on every response. On 429/5xx:
stale if present, else 503 + Retry-After, never retried in a loop.

**Survival Score** (`functions/lib/survivalScore.ts`, TDD — tests written first, red, then
green): pure function, weights **volume persistence 30 / txn activity 20 / liquidity
depth 20 / FDV-liquidity sanity 15 / pool age 15**; GT Score / top-10 holder share adjust
only when present (lite mode otherwise); floor **$1,000** — below it verdict is "Too thin
to judge" and score caps at 50; ≥65 Alive, 35–64 Fading, <35 Dead; top 2 reasons each
name a checkable number; labelled "our calculation from CoinGecko data, not a CoinGecko
rating" + not financial advice. Liquidity retention is approximated from volume-window
decay — no launch-time liquidity number is ever fabricated.

**Mock adapter:** seeded with the exact recorded payloads (CHAROC §1.3, LIANG §1.4).
Token/OHLCV/search serve labelled sample data until a key is wired in; lists + SOL price
are live keyless.

**Leaderboard (M4):** 48h survival by DEX, cached 1h, window labelled honestly
(`48h cohort (new_pools feed)`, `sevenDayGated`/`thirtyDayGated: true`). No 7d/30d number
is ever computed from 48h of data; megafilter can swap in behind the same shape when an
Analyst key lands. Monthly guard skipped (stretch, per cut order).

## 2. The `/api/*` contract as implemented (flat shapes)

| Route | Response |
|---|---|
| `GET /api/radar/trending?page=N` | `{ entries: RadarEntry[], asOf, cache, tier: 'demo'\|'pro'\|'none', sample? }` — live keyless |
| `GET /api/radar/new?page=N` | Same flat shape — live keyless |
| `GET /api/radar/top?page=N` | Same flat shape — live with key; labelled sample without |
| `GET /api/radar/token?mint=...` | Flat `TokenDetail` (RadarEntry + `ohlcv`/`ohlcvGated`/`holders: null`/`safety: null`) — live token+OHLCV with key; sample detail with `ohlcv: null, ohlcvGated: true` without; bad mint → 400 |
| `GET /api/radar/search?q=...` | Flat `RadarEntry[]` — live with key; sample filter without; `q` < 2 chars → 400 |
| `GET /api/radar/ohlcv?pool=...&timeframe=day\|hour\|minute&aggregate=1&limit=100` | `{ bars (ms timestamps), asOf, cache, sample? }` — live with key; sample bars without |
| `GET /api/radar/leaderboard` | Flat `{ rows: [{ dex, alive, fading, dead, total, survivalPct }], window, asOf, sevenDayGated, thirtyDayGated }` |
| `GET /api/radar/sol` (alias `/api/radar/sol-price`) | Flat `{ usd, change24hPct, asOf }` — live keyless |

`RadarEntry` = `{ poolAddress, mint, name, symbol, dex, poolCreatedAt, priceUsd, fdvUsd,
marketCapUsd, reserveInUsd, volumeUsd, txns: {buys,sells,buyers,sellers,uniqueTraders},
priceChangePct, score, verdict, reasons, scoreLite }`. Contract change vs first draft: the
proxy was adapted from a `{ data, meta }` envelope to flat shapes to match the FE client
(mapping in `contract.ts`). No contract change is pending.

## 3. Verification (fresh evidence, 9 Dec 15:35–15:48 WIB)

- `npm test`: **28/28 passed** (5 files: Survival Score 12, proxy single-flight/Retry-After
  8, mapper 2, leaderboard 2, FE format 4). `npm run typecheck:functions`: clean.
  `npm run build`: succeeds.
- **Live curl (flat contract, 15:46):** trending 200 MISS → 20 live entries, LIANG score
  **88 Alive** (lite), txns h24 `{buys: 7969, sells: 7551, uniqueTraders: 3436}`; second
  call **HIT**; new 200, first pool `jew / SOL` Fading; leaderboard 200, live rows —
  pumpswap 100% (n=1), pump-fun 0% alive (n=18, 15 fading), raydium-launchlab 0%; sol 200,
  **$62.76, +6.75%**; search `liang` → flat array, LIANG 80; token LIANG → flat
  TokenDetail, symbol `LIANG`, score **80 Alive**, `ohlcv: null, ohlcvGated: true`; ohlcv
  sample → 5 bars, ms timestamps, last close = recorded price; top → sample, LIANG 80 /
  CHAROC 43; invalid mint/query → 400.
- **Hygiene:** `grep` — no `x-cg-*` values and no `VITE_COINGECKO_*` anywhere;
  `coingecko.com` appears in `src/` only as attribution links (Attribution.tsx, App.tsx
  footer). `.env`/`.env.local` gitignored; `.env.example` names only.
- **Sandbox caveats (not production bugs):** (a) `wrangler pages dev` (workerd) cannot reach
  the internet here — the sandbox egress proxy breaks its TLS (`WRONG_VERSION_NUMBER`).
  Local API verification used `npm run dev:node` (same handlers, in-memory cache fallback);
  deployed Cloudflare is unaffected. (b) Keyless CoinGecko from this sandbox IP is flaky:
  list calls 200 at 15:35 and 15:46, but 401 ("Requests without API key are not allowed")
  at 15:43–15:45 and again at 15:48 — the origin 401s keyless calls when the shared-IP
  anonymous quota is exhausted, then recovers. A `scripts/stub-coingecko.ts` fake upstream
  exists for offline contract checks
  (`COINGECKO_BASE_URL=http://127.0.0.1:8899/api/v3 npm run dev:node`). (c) Upstream fetch
  sends an honest product `User-Agent`.

## 4. Still mocked pending a key — UPDATED 9 Dec 2026 23:14 WIB (Build 1)

**With a key set, nothing is mocked anymore.** Fajar's Analyst key is in the
Secure Vault (custom.coingecko) and verified working: the vault surrogate
works as `COINGECKO_API_KEY` in the local dev-server (Build 1 probe — token,
search, OHLCV, top all 200 live, no `sample` flag, `ohlcvGated: false`). Set
`COINGECKO_API_KEY` + `COINGECKO_API_ENV=pro` in the Pages dashboard and the
demo serves fully live data. Wiring is env-var-only; no code change.

Three mapper bugs found and fixed against real payloads in Build 1 (details +
fixtures in `BACKEND-BUILD1.md`, tests in `app/tests/liveMapper.test.ts`):
(1) `top.ts` called `/top_pools`, which 404s even with a key — now
`/pools?sort=h24_volume_usd_desc`; (2) `mapTokenDetail` read
`reserve_in_usd`, which the token payload does not carry — now
`total_reserve_in_usd` with top-pool fallback; (3) `mapOhlcv` returned live
bars newest-first — now sorted ascending like the sample bars. Real payload
shapes are recorded in `BACKEND-BUILD1.md` §2 (no longer `[VERIFY]`).

**Without a key** (the deployed demo may still run this way), token detail,
OHLCV, search, and top pools still serve the labelled 9-Dec-2026 sample
payloads (`sample: true` / `ohlcvGated: true`) — fallback code and labels
kept intact, re-verified in Build 1.

Still unwired (verified accessible, awaiting a coordinator call): token
`/info` (GT score, holders, mint/freeze authority — the Survival Score "full"
mode inputs) and megafilter in the leaderboard route (200 verified with
`checks=good_gt_score`, no `no_honeypot`).

## 5. Blockers / decisions needed from the coordinator

1. **Survival Score formula pick (needs coordinator call before the demo video):** the
   server formula (volume-persistence 30 / txn 20 / liquidity 20 / FDV 15 / age 15; "Too
   thin" below the $1,000 floor) is canonical for live data, but the FE mock adapter
   scores with its own weights (reserve 30 / volume 25 / activity 25 / age+sanity 20;
   "Too thin" only below $100). Same inputs, different numbers: live LIANG **88 Alive**
   vs mock LIANG **86 Alive**; CHAROC **"Too thin to judge"** live vs **"Dead 16"** mock.
   Unifying is a one-file change on either side; the Backend did not overwrite the FE's
   formula (not its lane). → **Decided by coordinator in DECISIONS.md D1: server formula
   is canonical; FE mock adapter adopts it.**
2. **API key:** none exists. Fajar's Analyst-key claim closes **12 Dec 23:59 UTC**; a free
   Demo key is the fallback that unblocks the same gated endpoints. Nothing registered
   or claimed by the Backend.
3. **Keyless flakiness:** list endpoints work keyless but the sandbox IP's anonymous quota
   exhausts intermittently (401s) — the deployed demo must have at least a Demo key; do
   not judge keyless stability from this sandbox.
4. No submission was made.
