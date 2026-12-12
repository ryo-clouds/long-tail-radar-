# Long Tail Radar

> **One-line pitch:** Long Tail Radar tells you which new Solana tokens are surviving — and which launchpads keep killing them.

**Competition:** "Long Tail: a CoinGecko API Hackathon on Solana" (Superteam Earn), track **Analytics, Data & Media**. Deadline 15 Dec 2026, 23:59 UTC (16 Dec 2026, 06:59 WIB).

## Demo

- Live demo: https://long-tail-radar.pages.dev
- Repository: https://github.com/ryo-clouds/long-tail-radar-
- Demo video (≤3 min): public YouTube/Loom/X URL pending upload. A 69.4-second
  captioned draft is prepared at `../demo/long-tail-radar-demo.mp4`; it is a
  labelled slideshow draft, not a live screen recording.
- Track: Analytics, Data & Media — Long Tail: a CoinGecko API Hackathon on Solana

## Screenshots / GIF

Fresh Build 2 captures are still required before submission. The existing
9 Dec screenshots predate the live 7d/30d leaderboard rows and token
holders/safety card, so they must not be presented as final Build 2 evidence.
Required final set: radar board, leaderboard 7d/30d, token detail
holders/safety, and compare/watchlist at 1440px, plus 768px and 390px checks.
See `../DEMO-ASSETS.md` for the draft GIF/video inventory and exact gaps.
Binary files still need GitHub web upload; the text snapshot route cannot carry
PNG/GIF/MP4 assets.

## What it does

- **Radar board** (`/`) — new Solana pools ranked by Survival Score, not volume; filters for min reserve, DEX, verdict.
- **Survival Score + verdict** — transparent 0–100 score (Alive / Fading / Dead) with the checkable numbers behind it. Our calculation, not a CoinGecko rating.
- **Token detail** (`/token/:mint`) — price, FDV/market cap, reserve (liquidity proxy), multi-window volume/txns, price sparkline.
- **Launchpad Survival Leaderboard** (`/leaderboard`) — survival rate by DEX/launchpad over an honestly-labelled 48h cohort, plus 7-day and 30-day cohorts sampled via Analyst megafilter when present (rows with n<5 hidden; gated honestly otherwise).
- **Compare** (`/compare`) — 2–3 tokens side by side on the same survival metrics.
- **Watchlist** (`/watchlist`) — localStorage only, max 20 mints, no account.

## How CoinGecko API is used

All data comes from the CoinGecko API (`/onchain` namespace, network `solana`), fetched **server-side through our `/api/*` proxy** — the key never reaches the browser, and the frontend never calls `*.coingecko.com` directly.

| Feature | Endpoint (via proxy) |
|---|---|
| Radar lists | `GET /onchain/networks/solana/new_pools`, `trending_pools`, `pools` |
| Token / pool detail | `GET /onchain/networks/solana/tokens/{address}`, `pools/{address}` |
| Chart | `GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |
| Watchlist / compare refresh | `GET /onchain/simple/networks/solana/token_price/{addresses}` (batched) |
| Leaderboard | Same pool endpoints, aggregated by DEX; megafilter (Analyst+) when available |
| SOL price | `GET /simple/price?ids=solana` |

Attribution: "On-chain data powered by GeckoTerminal" on on-chain views, "Data provided by CoinGecko" on market/price views, plus the literal "Powered by CoinGecko" string in the footer. Logos are local files (`public/logos/`).

## How Solana is used

Read-only on-chain data via the CoinGecko API, network `solana` on every call. Tokens are identified by Solana mint address; pools are Solana DEX pools (Raydium, Pump.fun, Meteora, Orca…). No custom program, no RPC, no transactions, no wallet signing in v1.

## Survival Score — our calculation

`src/lib/survivalScore.ts` (pure function, unit-tested) — a faithful port of the
canonical server formula in `functions/lib/survivalScore.ts` (DECISIONS.md D1),
so the mock adapter and live data score identically. "Lite" mode on Demo tier
(no holder data exists in the API payloads):

- **Volume persistence (30 pts):** per-hour rate of the h1 volume window vs the
  longest reported window — collapsing recent volume = dying (h1, not m5: a quiet
  5 minutes must not zero an established pool, DECISIONS.md D13). No window ≥h1
  besides the longest, or a pool younger than 1h → neutral 15.
- **Txn activity (20 pts):** log-scaled h24 txn count (0 → 0, ~1,000 → 20).
- **Liquidity depth (20 pts):** log-scaled `reserve_in_usd` (the liquidity proxy).
- **FDV / liquidity sanity (15 pts):** ≤5× → 15; 5–20× → 15→8; 20–100× → 8→2; >100× → 0.
- **Pool age (15 pts):** <1h → 5; 1–24h → 9; 1–7d → 13; ≥7d → 15.

Verdicts: ≥65 Alive · 35–64 Fading · <35 Dead · reserve null or < $1,000 →
"Too thin to judge" (score caps at 50). Every reason names a checkable number.
Not a CoinGecko rating, not financial advice, never a "Buy / Avoid" label.
Recorded fixtures score identically on both sides: LIANG 80 Alive, CHAROC 43
"Too thin to judge" (see `tests/frontendSurvivalScore.test.ts`).

**Honesty rules enforced by the UI:** `reserve_in_usd` is labelled as the liquidity proxy (the API has no `liquidity_usd` field); `market_cap_usd` null on new pools falls back to `fdv_usd` and says so ("FDV, mcap not yet reported"); holder count, top-10 share, GT Score and mint/freeze authority are shown on the token page only when the CoinGecko token `/info` payload reports them (null/lite otherwise — never invented); RWA data is not labelled "on Solana" (it is not Solana-scoped).

## Setup (local)

- Prerequisites: Node 22+, npm.
- `cp .env.example .env` → fill `COINGECKO_API_KEY` (Demo key is enough for dev) → `npm install` → `npm run dev`
- `npm test`, `npm run build`
- Until the proxy is up, the app runs on the mock adapter (`VITE_USE_MOCK=true`, default) seeded with the real recorded payloads from `API-RESEARCH.md` §1.3/§1.4 — the UI shows a "Sample data" banner while mocking. Set `VITE_USE_MOCK=false` once `/api/*` serves live data.

## Backend — the `/api/radar/*` proxy (built 10 Dec 2026)

The proxy lives in `functions/` (Cloudflare Pages Functions). The browser never calls CoinGecko; the key stays server-side.

| Route | Behaviour |
|---|---|
| `GET /api/radar/trending?page=N` | Live `trending_pools` (works keyless). Flat `{ entries, asOf, cache, tier, sample? }`. |
| `GET /api/radar/new?page=N` | Live `new_pools` (works keyless, past 48h). Same flat shape. |
| `GET /api/radar/top?page=N` | Live `top_pools` with a key; labelled sample (recorded pools by h24 volume) without. |
| `GET /api/radar/token?mint=...` | Flat `TokenDetail`. Live token + OHLCV + token `/info` (holders/safety, full-mode score, cached 1h) with a key; `/info` failure degrades to lite mode, never fatal. Labelled sample detail with `ohlcv: null, ohlcvGated: true` without a key. Invalid mint → 400. |
| `GET /api/radar/search?q=...` | Flat `RadarEntry[]`. Live with a key; sample filter without, flagged `X-Radar-Sample: true`. `q` < 2 chars → 400. |
| `GET /api/radar/ohlcv?pool=...&timeframe=day\|hour\|minute&aggregate=1&limit=100` | `{ bars (ms timestamps), asOf, cache, sample? }`. Live with a key; labelled sample bars without. |
| `GET /api/radar/leaderboard` | Flat `LeaderboardResponse`, cached 1h: 48h cohort by DEX, plus `sevenDayRows`/`thirtyDayRows` from megafilter cohorts (pools created 168–192h / 696–720h ago, reserve ≥$1k, ≤3 pages, rows n<5 hidden) when an Analyst (pro) key is wired. `sevenDayGated`/`thirtyDayGated` are false only when cohort rows are present; a 7d/30d rate is never derived from 48h data. |
| `GET /api/radar/sol` (alias `/api/radar/sol-price`) | Flat `{ usd, change24hPct, asOf }`. Live, keyless. |

Every response carries `X-Radar-Cache: HIT|STALE|MISS` and `X-Radar-Data-As-Of`. On upstream 429/5xx with no cache: `503 + Retry-After`; with stale cache: stale data + `STALE`. Single-flight dedup + stale-while-revalidate. TTLs: lists 60s (120s with no key), detail 60s demo / 30s pro, OHLCV 5 min, leaderboard 1h, SOL price 60s. Monthly guard is a stretch — not built; TTL discipline + shared cache is the budget control.

**Survival Score (server, canonical for live data)** — `functions/lib/survivalScore.ts`, pure function, unit-tested (`tests/survivalScore.test.ts`, TDD): volume persistence 30 / txn activity 20 / liquidity depth 20 / FDV-liquidity sanity 15 / pool age 15; GT Score and top-10 holder share adjust only when present (lite mode otherwise); liquidity floor $1,000 — below it the verdict is "Too thin to judge" and the score caps at 50. Verdicts ≥65 Alive, 35–64 Fading, <35 Dead, with 2 reasons naming checkable numbers. Labelled "our calculation from CoinGecko data, not a CoinGecko rating", not financial advice. **Unified 9 Dec (DECISIONS.md D1):** the frontend mock adapter (`src/lib/survivalScore.ts`) is now a faithful port of this formula — same weights, floor, and thresholds. Recorded fixtures agree on both sides: LIANG 80 Alive, CHAROC 43 "Too thin to judge". (The Backend report's live-trending LIANG 88 was a different upstream snapshot at 15:46 with richer volume windows, not the recorded fixture — see `tests/frontendSurvivalScore.test.ts`.)

**Local dev servers:** `npm run dev` is the Cloudflare Pages path (`vite` for the SPA; deploy serves Functions). In this sandbox, workerd's outbound fetch is blocked by the egress proxy (OpenSSL `WRONG_VERSION_NUMBER`), so API verification uses `npm run dev:node` (`scripts/dev-server.ts`: serves `dist/` + the real route handlers in Node, in-memory cache fallback). If CoinGecko's keyless quota is exhausted for the sandbox IP (observed 9 Dec: keyless list calls 401 at the origin for ~10 min, then recovered), `scripts/stub-coingecko.ts` serves the recorded payloads as a fake upstream: `COINGECKO_BASE_URL=http://127.0.0.1:8899/api/v3 npm run dev:node`. The deployed Cloudflare runtime is unaffected by either sandbox quirk.

**Wiring a key in:** set `COINGECKO_API_KEY` + `COINGECKO_API_ENV=demo|pro` in `.env` (local) or the Cloudflare Pages dashboard (deployed). No code change. Then re-verify the gated endpoints return 200s and record the real OHLCV/detail payload shapes (currently defensive-mapped, `[VERIFY]`).

**Tests:** `npm test` (97 tests: Survival Score, proxy single-flight/Retry-After, mapper to the frontend contract, leaderboard window honesty, FE format tests) and `npm run typecheck:functions` (`tsconfig.functions.json` — functions + tests + scripts; the SPA build does not cover `functions/`).

## Environment variables

See `.env.example` (names only, no values). The key lives in `functions/` (server-side) and in the Cloudflare Pages dashboard — never in `src/`, never with a `VITE_` prefix.

## Known limitations

- Demo tier: 30–100 calls/min, 10k/month; lists cached 60s, detail 60s.
- Token/pool detail, OHLCV, search and watchlist refresh are key-gated (401 without a key) — they show honest gated empty states until a key is wired in.
- Leaderboard 7d/30d cohorts need the Analyst key + megafilter and are sampled among pools still holding ≥$1k reserve at that age (upward-biased vs all launches — labelled in the UI); without them only the 48h cohort shows.
- No wallet, no trading, no accounts.
