# Long Tail Radar — Architecture

> **Status:** Design-frozen draft for the builders. Written 9 Dec 2026 by the System Analyst (web3 specialist role).
> **Competition:** "Long Tail: a CoinGecko API Hackathon on Solana" (CoinGecko API + Superteam Earn), track **Analytics, Data & Media** — one project, one track.
> **Deadline:** 15 Dec 2026, 23:59 UTC = **16 Dec 2026, 06:59 WIB**.
> **PM spec:** `SPEC.md` did **not** exist when this was written (workspace was empty). This doc is designed from the product direction in the task brief. Anything marked **SPEC-ASSUMPTION** must be confirmed against `SPEC.md` once the PM lands it — if the spec contradicts this doc, the spec wins on product scope and this doc must be revised.
> **Rule:** Do NOT submit anything. Architecture only — no code was written for this doc.

> **Reconciliation vs SPEC.md v1 (PM, landed 9 Dec 22:17 WIB while this doc was being written):** the PM spec arrived mid-draft, so this doc was reconciled against it rather than written from it. Aligned: read-only Solana via CoinGecko, no program/wallet/trading, server proxy + cache, Demo-tier baseline with Analyst as env-var upgrade, attribution, localStorage watchlist, no fabricated data. This doc adopts the spec's framing wholesale — **"Survival Lens", Survival Score (0–100) with Alive / Fading / Dead verdicts, and the Launchpad Survival Leaderboard (M4)** — see §4.4–§4.5. Three divergences remain for the coordinator/PM to settle: **(1) Stack: SPEC §7 sketches Next.js (App Router) with Vercel-or-Cloudflare "decide 10 Dec, not a decision lock", while §1 here recommends Vite + React SPA on Cloudflare Pages** — the SA's position is that an SPA has less surface for a read-only dashboard and Cloudflare is already proven by the Tavern deploy, but this is a genuine open decision, not a settled one; the build team decides on 10 Dec and this doc must be updated to match. **(2) Cache store: SPEC §7 says in-memory cache; §3/§5 here say Cloudflare Cache API** — equivalent behaviour for one isolate, but Cache API survives across isolates; either is acceptable, pick one on 10 Dec. **(3) Detail TTL: SPEC M6 says 30s for detail, §5.2 here says 60s** — 30s is affordable only on Analyst (500/min); on Demo, 30s detail refresh halves the headroom, so the proxy should use 30s when `ENV=pro` and 60s when `ENV=demo`. Two design tensions from the spec are flagged in §4.4–§4.5 (liquidity-retention history; 7d/30d leaderboard from a 48h `new_pools` feed) — both need a PM/Data Analyst call before Day 3.

> **Decisions settled Day 1 — 10 Dec 2026 (Backend Programmer, recorded here per the build task):**
> 1. **Stack: Vite + React SPA on Cloudflare Pages** (SPEC §7 sketched Next.js as a non-lock; §1 here recommended Vite). Decided Vite: the product is a read-only dashboard with no SSR need, Cloudflare is already proven by the Tavern deploy, and the scaffold is built and verified on it. No concrete reason to switch was found.
> 2. **Cache store: Cloudflare Cache API (primary)**, with an in-memory `Map` fallback for local dev/tests only (`functions/lib/cacheStore.ts`). The Cache API is the shared store every visitor reads; the fallback exists because `caches` is unavailable in plain Node/Vitest. Production always uses the Cache API.
> 3. **Detail TTL: 30s when `COINGECKO_API_ENV=pro`, 60s when `demo`** (`ttlFor()` in `functions/lib/coingecko.ts`). All TTLs double when no key is configured (lists 120s, detail 120s), per §6.3.
> 4. **Canonical project root is `app/`** (10 Dec 2026, during the build): the Frontend Programmer had already established `app/` on Day 0 as the deployable project (full UI, router, screenshots, `wrangler.toml`, `package.json`) and reserved `app/functions/` for the proxy. An earlier root-level backend scaffold in `long-tail/` was removed to leave exactly one deployable project. The proxy lives in `app/functions/`; docs live at `long-tail/` root.
> 5. **API contract is the frontend's flat shapes** (`app/src/lib/types.ts`), not a `{ data, meta }` envelope: lists `{ entries, asOf, cache, tier, sample? }`, token flat `TokenDetail`, search flat `RadarEntry[]`, leaderboard flat `LeaderboardResponse`, sol flat `SolPrice`. Routes: `/api/radar/{new,trending,top}`, `/api/radar/token?mint=`, `/api/radar/search?q=`, `/api/radar/ohlcv?pool=&timeframe=`, `/api/radar/leaderboard`, `/api/radar/sol` (+ `/api/radar/sol-price` alias). Headers `X-Radar-Cache` / `X-Radar-Data-As-Of` on every response, per §3.3 step 7. The mapping lives in `app/functions/lib/contract.ts`.
> 6. **Upstream fetch identifies itself honestly** (`User-Agent: Long-Tail-Radar/0.1 (CoinGecko API Hackathon entry; server-side proxy)`, no explicit `Accept` header). Verified 9 Dec 2026: Node's default `undici` UA got keyless 401s from CoinGecko's edge while the product UA got 200s on the same URL — later the origin 401'd keyless list calls from this sandbox IP entirely for ~10 min (quota exhausted), then recovered. Keyless live verification is therefore flaky in this sandbox; `app/scripts/stub-coingecko.ts` serves the recorded payloads as a fake upstream for offline contract checks.
> 7. **Survival Score formula divergence (needs a Data Analyst / coordinator call):** the server formula (`app/functions/lib/survivalScore.ts`, weights volume-persistence 30 / txns 20 / liquidity 20 / FDV-sanity 15 / age 15, "Too thin" below the $1,000 floor) is canonical for LIVE data, while the frontend's mock adapter scores with its own formula (`app/src/lib/survivalScore.ts`: reserve 30 / volume 25 / activity 25 / age+sanity 20, "Too thin" only below $100). Same inputs, different weights → different numbers (live LIANG 88 Alive vs mock LIANG 86 Alive; CHAROC "Too thin to judge" live vs "Dead 16" mock). One formula must win before the demo video; unifying is a one-file change on either side.

> **Build 1 updates — 10 Dec 2026, ~23:15–23:20 WIB (System Analyst):**
> 1. **Analyst key landed in the Secure Vault** (`custom.coingecko`, verified working).
>    Wiring is env-var-only — the proxy already implements it (`getCoingeckoConfig()` in
>    `app/functions/lib/coingecko.ts`: `COINGECKO_API_ENV=pro` → `pro-api.coingecko.com` +
>    `x-cg-pro-api-key`). **TBD:** the Backend's probe of whether the vault surrogate
>    works as the key in the local dev-server — no Backend report on it had landed when
>    this was written; see DECISIONS.md D6. Do not treat the key as wired until the
>    Backend confirms.
> 2. **Megafilter VERIFIED accessible with the Analyst key** (probed 10 Dec via the
>    connector helper, Pro host): `GET /onchain/pools/megafilter` returns HTTP 200 with
>    real pools, and `pool_created_hour_min/max` cohort windows return the 7d cohort
>    (20 pools, all created 2026-12-02). See §4.5 and DECISIONS.md D8–D9.
> 3. **Leaderboard v1 = 48h cohort** (labelled honestly, 7d/30d gated); the 7d/30d
>    upgrade swaps megafilter cohort queries behind the same flat response shape once
>    the key is live in the proxy — needs megafilter pagination (20 pools/page).
> 4. **Fajar's deployment checklist** (exact env vars + dashboard steps) is §6.4 —
>    hand it to him verbatim. Full decision record: DECISIONS.md D6–D10.

## 0. One-paragraph summary

Long Tail Radar is a **read-only Solana token-discovery dashboard**. All data comes from the CoinGecko API (Onchain/DEX API, powered by GeckoTerminal). The insight — the thing the Analytics track judges — is a transparent **Survival Score** (SPEC's "Survival Lens": liquidity retention, volume persistence across 5m→1h→6h→24h, txn activity, pool age, FDV/liquidity) computed from CoinGecko fields, clearly labelled as our own computation, never as a CoinGecko field. There is **no custom Solana program, no RPC node, no wallet signing, no trading**. Solana is used read-only, exactly as the official Long Tail Builder Kit allows ("onchain data" satisfies the Solana requirement). The app is a Vite + React + TypeScript SPA on **Cloudflare Pages**, with a **thin serverless proxy (Pages Functions)** in front of CoinGecko — the proxy exists for exactly two reasons: the API key must never reach the browser, and the rate-limit budget must be shared and cached server-side instead of multiplied per visitor.

---

## 1. Tech stack (one choice each, justified)

| Layer | Choice | Why (for a 6-day build, split with Gnome Tavern) |
|---|---|---|
| Language | **TypeScript everywhere** (frontend + Functions) | One language, one set of types for API responses; the team is strongest in TS/JS; shared types between proxy and UI catch contract drift at build time. |
| Frontend | **Vite + React 19 + TypeScript** (SPA, no SSR framework) | Fastest scaffold-to-running time; no SSR complexity to debug; the whole product is client-side data display. Next.js would add routing/SSR surface we never use. |
| Data fetching | **TanStack Query v5** | Built-in caching, dedup, stale-while-revalidate, retries, and `isFetching`/`isError` states — this is half the rate-limit strategy for free. Do not hand-roll fetch + `useEffect` caches. |
| Styling | **Tailwind CSS v4** (via `@tailwindcss/vite`) | Fastest way to a clean, non-slop dashboard; utility classes keep the CSS surface near zero. No component library — custom tables/cards only, so the design stays distinctive. |
| Charts | **SVG sparklines hand-rolled (default); `lightweight-charts` as a Day-4 stretch only** | OHLCV candles are a nice-to-have, not the insight. A sparkline from OHLCV closes is ~40 lines and zero risk. Do not let a chart library eat a build day. |
| Backend | **Cloudflare Pages Functions** (serverless, same repo/deploy as the SPA) | One deploy, one repo, zero servers to run. It is the only backend we need: a proxy + shared cache (§3). No Node server, no database, no queue. |
| Validation | **Zod** (response schemas at the proxy boundary) | CoinGecko responses are large and nested; one Zod schema per endpoint at the proxy means a changed upstream field fails loudly in one place instead of silently rendering garbage. Keep schemas loose (`passthrough` unknown fields) — strict schemas break on every upstream addition. |
| Wallet | **None in v1** (see §7) | Read-only product. A wallet adds adapter deps, connection states, and a whole failure class for zero product value in v1. |
| Package manager / tooling | **npm + Vite**, `pnpm` acceptable if the builder prefers it — pick one, do not mix | Keep lockfile single. Node 22 LTS. |
| Testing | **Vitest** (unit: Survival Score, formatters, cache keys) + manual checklist for the UI | QA gates the build; the score formula and the proxy's rate-limit behaviour are the only logic worth unit tests in 6 days. No E2E framework — the demo video is the E2E proof. |

### What was deliberately NOT chosen

- **Next.js / SSR:** nothing here needs server rendering; SSR would add hydration and deployment surface for zero benefit.
- **A separate Node/Express backend or a database (Postgres/Mongo/Supabase):** there is no user data to persist. Watchlists live in `localStorage` (§4.5). A DB would be a second deployment to babysit during the Gnome Tavern final week.
- **Direct browser → CoinGecko calls:** rejected — see §3.1. This is the single most important decision in this doc.
- **Solana web3.js / RPC client in v1:** no on-chain reads are needed; every Solana fact we show comes from CoinGecko. Adding `@solana/web3.js` would be dead weight (see §7).
- **WebSockets / live streaming:** CoinGecko hackathon access has no webhooks, and websocket channels need Basic plan+ [VERIFY — per CoinGecko changelog, OnchainPoolStats websocket "requires Basic plan & above"]. Polling with SWR (§5) is the honest scope.

---

## 2. Decisions (ADR-style, frozen unless the PM overrides)

| # | Decision | Rationale | Revisit trigger |
|---|---|---|---|
| ADR-1 | **Backend is required: a thin proxy, not direct calls** | Key secrecy (leaked keys disqualify per the Builder Kit) + shared rate-limit budget + shared cache. A key in a shipped JS bundle is public. | Never — this is a disqualification guard. |
| ADR-2 | **Deploy on Cloudflare Pages (+ Functions)** | Team already ships on Cloudflare (Tavern frontend is Cloudflare Workers Static Assets, deployed by Fajar 9 Dec); free tier covers this traffic; Pages Functions live in the same repo/deploy as the SPA; no new account or billing. | If Cloudflare env-var setup blocks us, fall back to Vercel (same shape: Vite SPA + serverless functions). Do not run both. |
| ADR-3 | **Solana is read-only via CoinGecko; no program, no wallet in v1** | The kit explicitly lists "onchain data" as a valid way to use Solana; a program would consume the whole 6 days for zero Analytics-track value. | Only if the PM re-scopes to wallet features — then see §7.3. |
| ADR-4 | **Survival Score is computed from cached CoinGecko fields, labelled as ours** | The kit requires: "Any scores, labels or trading decisions you compute are yours, not CoinGecko fields. Say so in the UI." The score is the Analytics-track differentiator. | If the Data Analyst's formula needs a field we don't fetch, add the endpoint — do not silently swap the formula. |
| ADR-5 | **Watchlist is local-only (`localStorage`)** | No accounts, no DB, no auth — the hackathon playbook's "auth is the #1 demo killer" applies. | Post-hackathon only. |
| ADR-6 | **Demo tier is the design baseline; Analyst key is an upgrade, not a dependency** | The Analyst key claim (form closes 12 Dec 23:59 UTC) belongs to Fajar and may land late or not at all. The product must demo and be submittable on the free tier. Features needing Analyst+ degrade visibly, never crash (§5.4). | When the Analyst key exists, flip one env var (§6) — no code change. |

---

## 3. Project structure & data flow

### 3.1 Data flow

```mermaid
flowchart LR
    subgraph Browser
        UI[React SPA<br/>TanStack Query]
        LS[(localStorage<br/>watchlist only)]
    end
    subgraph Cloudflare Pages
        SPA[Static assets]
        FN[Pages Functions<br/>/api/coingecko/* proxy]
        CACHE[(Cache API<br/>shared, SWR)]
    end
    CG[(CoinGecko API<br/>api.coingecko.com<br/>or pro-api.coingecko.com)]
    UI -->|GET /api/radar/trending| FN
    UI -->|GET /api/radar/token/:mint| FN
    UI <--> LS
    FN -->|cache hit| CACHE
    FN -->|cache miss, 1 upstream call<br/>+ x-cg-*-api-key header| CG
    CACHE --> FN
```

**Why the proxy is mandatory (ADR-1), in three sentences:**

1. **Secrecy:** the CoinGecko key lives only in a Cloudflare environment variable, read by the Function. The browser never sees it. The Builder Kit states a leaked key takes an entry out of the running.
2. **Budget sharing:** CoinGecko's limit is per key (Demo 30 calls/min, Analyst 500/min — §5.1). If every visitor's browser called CoinGecko directly, N visitors would burn N× the budget and the demo would 429 itself during judging. Through the proxy, all visitors share one cached copy (§5).
3. **One place to fix upstream drift:** response validation, field mapping, Survival Score inputs, and error mapping all happen in the Function. The UI only ever talks to our own `/api/*` contract.

### 3.2 Directory layout

```
long-tail-radar/
├── .env.example            # variable NAMES only, no real values (§6)
├── .gitignore              # MUST include .env, .env.local, node_modules, dist
├── README.md               # outline in §9; builders fill it in
├── ARCHITECTURE.md         # this file
├── SPEC.md                 # PM-owned (does not exist yet at time of writing)
├── package.json
├── vite.config.ts
├── tsconfig.json
├── wrangler.toml           # Pages project config (compatibility_date, functions dir)
├── functions/
│   └── api/
│       ├── coingecko/
│       │   └── [[path]].ts # generic proxy: validates, caches, forwards (§3.3)
│       └── radar/
│           ├── trending.ts # GET /api/radar/trending  (curated list endpoint)
│           ├── new.ts      # GET /api/radar/new       (curated list endpoint)
│           ├── token.ts    # GET /api/radar/token?mint=... (detail aggregate)
│           └── search.ts   # GET /api/radar/search?q=... (search passthrough)
├── src/
│   ├── main.tsx
│   ├── App.tsx             # routes: / (Radar board), /token/:mint, /compare, /watchlist, /leaderboard
│   ├── lib/
│   │   ├── api.ts          # typed client for OUR /api/* only (never CoinGecko directly)
│   │   ├── format.ts       # USD / pct / compact-number formatting (one helper, used everywhere)
│   │   ├── survivalScore.ts   # Survival Score formula (pure function — unit-tested)
│   │   ├── queryClient.ts  # TanStack Query defaults (staleTime per key, retries)
│   │   └── types.ts        # shared types (TokenSummary, PoolSummary, RadarEntry)
│   ├── hooks/
│   │   ├── useRadarLists.ts
│   │   ├── useTokenDetail.ts
│   │   ├── useCompare.ts
│   │   └── useWatchlist.ts # localStorage-backed
│   ├── components/
│   │   ├── RadarTable.tsx  # the main list (trending / new / top)
│   │   ├── TokenDetail.tsx # price, mcap, volume, liquidity, DEX, chart, safety
│   │   ├── CompareView.tsx
│   │   ├── WatchlistView.tsx
│   │   ├── LeaderboardView.tsx # Launchpad Survival Leaderboard (SPEC M4)
│   │   ├── Sparkline.tsx
│   │   ├── SurvivalBadge.tsx  # Survival Score + "our score" label
│   │   ├── Attribution.tsx # "Data by CoinGecko API" footer/badge (every data view)
│   │   └── RateLimitBanner.tsx # stale-data / degraded-mode notice
│   └── pages/
│       ├── HomePage.tsx
│       ├── TokenPage.tsx
│       └── ComparePage.tsx
├── public/
│   └── favicon.svg
└── tests/
    ├── survivalScore.test.ts
    └── proxyRateLimit.test.ts  # single-flight + Retry-After behaviour
```

**SPEC-ASSUMPTION:** page/route names above follow the draft features in the brief (trending/new, token detail, comparison, watchlist). If `SPEC.md` renames or cuts a feature, delete the corresponding page — do not keep dead routes.

### 3.3 The proxy contract (what the Functions do, in order)

For every request to `/api/radar/*` or `/api/coingecko/*`:

1. **Validate input** — mint addresses must match base58 `[1-9A-HJ-NP-Za-km-z]{32,44}`; reject anything else with 400 before touching CoinGecko. Never forward raw user input into an upstream URL.
2. **Build the cache key** from the upstream path + sorted query params (never include the API key).
3. **Cache lookup (Cache API, SWR):** hit + fresh → return it. Hit + stale → return stale immediately *and* revalidate in the background (`event.waitUntil`). Miss → step 4.
4. **Single-flight:** if an identical upstream fetch is already in flight, await it instead of firing a second one (in-memory `Map<string, Promise>` per isolate).
5. **Upstream fetch** with the key header (§6), a 8s timeout, and `Accept: application/json`. One upstream call per cache miss — no fan-out.
6. **Validate** the upstream JSON against a loose Zod schema; on schema failure, log and return 502 with a generic message (never leak upstream bodies).
7. **Store** in cache with the TTL from §5.2 and return, with headers `X-Radar-Cache: HIT|STALE|MISS` and `X-Radar-Data-As-Of: <ISO timestamp>` so the UI can show data age honestly.
8. **On 429/5xx from CoinGecko:** return the stale cached copy if one exists (with `X-Radar-Cache: STALE`); otherwise return 503 + `Retry-After` and let the UI show its degraded state (§5.4). Never retry in a tight loop.

**The frontend never calls `*.coingecko.com`.** Enforce it in code review: `grep -r "coingecko.com" src/` must return nothing (except the attribution link). The only place the CoinGecko host appears is `functions/` and `.env.example`.

---

## 4. CoinGecko API endpoint map

Base URLs and auth (verified against the official Long Tail Builder Kit, `KIT.md`, and CoinGecko's pricing pages — see Sources):

- **Demo (free):** `https://api.coingecko.com/api/v3`, header `x-cg-demo-api-key`
- **Analyst/Pro (paid / hackathon key):** `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`
- **Network id for every onchain path:** `solana`
- **Wrapped SOL mint:** `So11111111111111111111111111111111111111112`
- **Response shape (onchain endpoints):** JSON:API-style — `data[].attributes.*` (e.g. `attributes.price_usd`, `attributes.reserve_in_usd`, `attributes.h24_volume_usd`, `attributes.market_cap_usd`, `attributes.pool_created_at`). The proxy maps these to our flat `TokenSummary`/`PoolSummary` types; the UI never reads `attributes.*` directly.

### 4.1 Feature → endpoint table

| Feature (Radar) | Endpoint (exact path pattern) | Plan | Key params | Used for |
|---|---|---|---|---|
| Trending Solana tokens/pools | `GET /onchain/networks/solana/trending_pools` | All | `include=base_token,quote_token,dex` | Home "Trending" tab — the default view |
| New Solana pools (past 48h) | `GET /onchain/networks/solana/new_pools` | All | `include=base_token,quote_token,dex`, `page` | Home "Just launched" tab. Note: returns pools from the past 48h only |
| New pools, all networks (fallback) | `GET /onchain/networks/new_pools` | All | — | Only if the Solana-scoped feed is empty; prefer the Solana one |
| Top pools on Solana (by volume) | `GET /onchain/networks/solana/pools?sort=h24_volume_usd_desc` | All | `sort`, `page` | Home "Most traded" tab |
| Top pools by DEX | `GET /onchain/networks/solana/dexes/{dex}/pools` | All | `dex` ∈ e.g. `raydium`, `pump-fun`, `meteora` [VERIFY exact dex slugs at build time via `/onchain/networks/solana/dexes`] | DEX filter on the Radar table |
| List Solana DEXes | `GET /onchain/networks/solana/dexes` | All | — | Populates the DEX filter dropdown |
| List networks (sanity check) | `GET /onchain/networks` | All | — | Build-time check that `solana` is the network id; not a runtime call |
| Pool detail | `GET /onchain/networks/solana/pools/{pool_address}` | All | `include=top_pools` n/a; `include_composition=true` [VERIFY] | Pool side of token detail |
| Multiple pools (batch) | `GET /onchain/networks/solana/pools/multi/{addresses}` | All | comma-separated pool addresses | Compare view: fetch up to N pools in one call |
| Token detail + top pools | `GET /onchain/networks/solana/tokens/{address}` | All | `include=top_pools` | Token page: price, mcap, volume, liquidity, top pool, DEX |
| Token batch (watchlist/compare) | `GET /onchain/networks/solana/tokens/multi/{addresses}` | All | comma-separated mint addresses | Watchlist refresh + compare: ONE call for all watched tokens |
| Token price (cheap refresh) | `GET /onchain/simple/networks/solana/token_price/{addresses}` | All | `include_24hr_vol=true`, `include_24hr_price_change=true`, `include_total_reserve_in_usd=true`, `include_market_cap=true` [VERIFY exact flag names] | Lightweight price ticker for watchlist/compare refresh |
| Token safety/info | `GET /onchain/networks/solana/tokens/{address}/info` | All | — | Token page "Safety" panel: name, logo, GT Score, `mint_authority`, `freeze_authority`, holder count, socials |
| Pool OHLCV (chart) | `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/{timeframe}` | All | `timeframe` ∈ `minute`, `hour`, `day` [VERIFY allowed values: `m5`/`h1`/`h6`/`h24` style vs `day`/`hour`/`minute`]; `aggregate`, `limit`, `before_timestamp` [VERIFY] | Token page chart + sparklines |
| Search pools/tokens | `GET /onchain/search/pools?query={q}&network=solana` | All | `query`, `network=solana`, `include=base_token,quote_token,dex` | Search box (name / symbol / mint address) |
| **Insight: screened Radar feed** | `GET /onchain/pools/megafilter?networks=solana&include=base_token,quote_token,dex&sort=h6_trending&reserve_in_usd_min=1000&checks=good_gt_score` | **Analyst+ only** | `networks`, `sort` ∈ `h6_trending`/`pool_created_at_desc`/…, `reserve_in_usd_min`, `fdv_usd_min/max`, `h24_volume_usd_min`, `pool_created_hour_min/max`, `checks=good_gt_score` | The core "Radar" screen: quality-filtered long-tail feed. **This is the one endpoint that justifies the Analyst key.** |
| Token holders / top holders | `GET /onchain/networks/solana/tokens/{address}/top_holders` | **Analyst+** | — | Survival Score input: holder concentration (top-10 share) |
| Holder history | `GET /onchain/networks/solana/tokens/{address}/holders_chart` | **Analyst+** | — | Token page "holders over time" (stretch) |
| Top traders of a token | `GET /onchain/networks/solana/tokens/{address}/top_traders` | **Analyst+** | — | Token page "smart money" panel (stretch; Beta, tokens created after 1 Sep 2023 only, excludes stables/wrapped) |
| Recent token trades | `GET /onchain/networks/solana/tokens/{address}/trades` | **Paid** | cursor-paged, last 300 trades / 24h [VERIFY] | Token page "recent trades" (stretch; Analyst+ per kit table — treat as paid-gated) |
| Recent pool trades | `GET /onchain/networks/solana/pools/{pool_address}/trades` | **Paid** [VERIFY — kit lists token trades as Paid; pool trades presumed same tier] | — | Alternative to token trades; use one, not both |
| SOL / listed-coin price | `GET /simple/price?ids=solana&vs_currencies=usd` | All | — | Header SOL price + USD context |
| Listed markets | `GET /coins/markets?vs_currency=usd&category=solana-ecosystem` | All | `category`, `order=market_cap_desc`, `per_page` | Cross-check: which Radar tokens are also CEX-listed (insight: "not yet listed anywhere" flag) [VERIFY category slug] |
| Trending (market-wide) | `GET /search/trending` | All | — | Optional "market mood" strip (stretch) |
| News / insights | `GET /news`, `GET /insights` | **Analyst+** | `coin_ids` | Stretch only — "why is this moving" panel. Cut first if time is short. |

### 4.2 Endpoints deliberately NOT used in v1

| Endpoint | Why not |
|---|---|
| `/onchain/wallets/{address}/balances`, `/pnl`, `/wallets/{address}/trades`, `/transfers` | Wallet features — out of scope without a wallet connection (§7). Analyst+ anyway. |
| `/onchain/networks/solana/tokens/{address}/pools` (top pools by token) | Covered by `tokens/{address}?include=top_pools` — one call instead of two. |
| `/coins/{id}/market_chart` | Listed-coin history; onchain OHLCV covers the tokens we care about (most long-tail tokens have no CoinGecko coin id). |
| `/rwas/*` | Tokenized stocks — a different product; do not bolt it on. |
| Websocket channels | Not in hackathon access; polling suffices (§1). |

### 4.3 [VERIFY] list — check against docs.coingecko.com before building

1. Exact `token_price` include-flag names (`include_market_cap` etc.) and whether `include_total_reserve_in_usd` exists on that endpoint.
2. OHLCV `timeframe` enum values and `aggregate`/`limit`/`currency` params.
3. `pools/{address}` — whether `include_composition=true` is a real param.
4. Exact DEX slugs for Solana (`raydium`, `pump-fun`, `meteora`, `orca`, …) — read them live from `/onchain/networks/solana/dexes`, do not hardcode from memory.
5. `coins/markets` category slug for Solana ecosystem.
6. Whether pool-level `trades` is the same paid tier as token-level `trades`.
7. Whether unauthenticated (no-key) calls to Demo endpoints work at all, and at what limit — the no-key mode in §6 depends on this; if no-key returns 401 everywhere, the no-key mode becomes a static demo with bundled sample data instead (see §6.3).
8. Megafilter on Solana: `no_honeypot` is **not** supported on Solana (per the Builder Kit) — use `checks=good_gt_score` + token-info mint/freeze authority + holder distribution. Do not pass `no_honeypot` for Solana.

### 4.4 The Survival Score (insight layer — Data Analyst owns the formula)

**Per SPEC.md v1 §3–§4 (the "Survival Lens"): the product ranks new pools by survival quality, not hype.** The score's inputs below are taken from the spec; the Data Analyst may adjust weights, but the *inputs* and the *labelling rule* are frozen.

- **Inputs (all from CoinGecko fields already fetched — no extra calls):** **liquidity retention** (`reserve_in_usd` now vs pool creation — needs at least two observations; see note below), **volume persistence across windows** (`m5`/`h1`/`h6`/`h24` volume + `h24`/`h6`/`h1`/`m5` txn counts from pool payloads — decay = volume collapsing toward the short window), **transaction activity** (txn counts per window), **pool age** (`pool_created_at`), **FDV-to-liquidity sanity** (`fdv_usd` / `reserve_in_usd`), GT Score (token info), top-10 holder share (Analyst+ only; absent on Demo tier).
- **Output:** 0–100 integer + verdict **`Alive` / `Fading` / `Dead`** (plus `Too thin to judge` when liquidity is below the floor or data is missing) + the top 2 contributing reasons shown in plain words ("volume fell 5m $800k → 24h $50k — collapsing", "liquidity $48k — below the $100k floor"). Every reason must name a checkable number.
- **Rules:** (a) the score is computed in `src/lib/survivalScore.ts` as a pure function — unit-tested, no network; (b) the UI always shows "Survival Score — our calculation from CoinGecko data, not a CoinGecko rating" next to it; (c) on Demo tier (no top-holder data) the score runs in "lite" mode and says so — it never invents the missing input; (d) a token below the liquidity floor can never score above 50, no matter how hot its volume is — thin-liquidity hype is exactly what the Radar must not amplify.
- **What the score is NOT:** not financial advice, not a buy signal, not a price prediction (SPEC §6 non-goals). Verdicts describe observed survival data; the UI says so in plain words. No "Buy / Avoid" decision labels in v1.
- **Design tension the builders must handle (flagged, not solved here):** true "liquidity retention since launch" needs a *history* of observations, but CoinGecko returns the *current* snapshot. Two honest implementations: (i) approximate retention from OHLCV + volume windows within one fetch (decay across time windows as the proxy for retention), or (ii) the proxy records periodic snapshots (KV, hourly) and retention is computed against the earliest snapshot — needs KV + a scheduled fetch, i.e. a Day-4 stretch at best. **Default to (i); never fabricate a launch-time liquidity number.** The Data Analyst decides; the formula published in the README must describe whichever one shipped.

### 4.5 Launchpad Survival Leaderboard (SPEC M4 — the shareable insight)

- **What:** survival rate at 7d and 30d, grouped by launchpad/DEX (pool `dex_id` / launchpad attribution from pool + token payloads).
- **Data:** same pool endpoints as the Radar board (`new_pools`, `pools`, megafilter when the Analyst key exists), aggregated server-side in the proxy. **A static snapshot is acceptable per SPEC** — compute it from one batched fetch, cache it for 1h, and label it with its computation time. The numbers must be real, computed from API data, never fabricated.
- **Design tension:** `new_pools` only returns pools from the past 48h, so a *live* 7d/30d survival rate cannot be derived from that endpoint alone in one call. Honest options: (a) megafilter with `pool_created_hour_min/max` windows (Analyst+ only) to sample older cohorts; (b) snapshot-and-compare over days (needs KV history — not available in a 6-day build unless snapshots start Day 1); (c) scope the v1 leaderboard to the cohorts the API can actually return (e.g. 48h survival by launchpad) and label the window honestly. **Build 1 verdict (10 Dec 2026, verified — DECISIONS.md D8–D9): option (a) is feasible.** Megafilter was probed live with the Analyst key (Pro host, via the `custom.coingecko` connector): `GET /onchain/pools/megafilter?networks=solana&sort=h6_trending&reserve_in_usd_min=1000&checks=good_gt_score` → HTTP 200 with real pools (CLAUDIA, created 2026-10-07 — outside the 48h window), and `pool_created_hour_min=168&pool_created_hour_max=720` → HTTP 200, 20 pools all created 2026-12-02 (the 7d cohort). **So: v1 ships (c) — the 48h cohort, labelled honestly, 7d/30d gated — and the 7d/30d upgrade is (a) behind the same flat `LeaderboardResponse` shape once `COINGECKO_API_ENV=pro` is live in the proxy.** The upgrade needs megafilter pagination (20 pools/page) and a Data Analyst minimum-cohort-size call before a rate is shown. **Never present a 7d/30d number computed from 48h of data.** The PM decides the final window; the README must state it.

---

## 5. Caching & rate-limit strategy

### 5.1 The numbers (verified from CoinGecko's pricing pages, Dec 2026)

| Tier | Rate limit | Monthly call credits | Base URL | Header |
|---|---|---|---|---|
| Demo (free, no hackathon key) | **30 calls/min** | **10,000 / month** | `api.coingecko.com/api/v3` | `x-cg-demo-api-key` |
| Analyst (hackathon key, until 31 Dec 2026) | **500 calls/min** | **500,000 / month** | `pro-api.coingecko.com/api/v3` | `x-cg-pro-api-key` |
| No key (anonymous) | ~5–30/min, IP-based, throttled aggressively [VERIFY — §4.3 item 7] | — | `api.coingecko.com/api/v3` | none |

**Budget math that drives the design (Demo tier):** 30 calls/min = 1 call per 2 seconds, sustained. A single user clicking through 5 screens that each fire 3 uncached calls would eat 15 calls — half a minute's budget — in seconds. With the proxy + TTLs in §5.2, the *server-side* baseline is ~6 list/detail calls per minute no matter how many visitors there are, because every visitor shares the same cached copy. The 10,000/month cap is the real constraint: 10,000 ÷ 30 days ≈ **333 calls/day**. At ~6 calls/min baseline during active hours, the budget lasts only if TTLs are respected and auto-refresh is conservative. This is why §5.2's TTLs are not suggestions.

CoinGecko also edge-caches some onchain endpoints for 30–60s on paid plans (per its changelog, Mar 2025: trending/top/new/megafilter/search refresh at 30s). Polling faster than 30s buys nothing — it just burns credits.

### 5.2 Cache TTLs (proxy Cache API + TanStack Query `staleTime`)

| Data | Proxy TTL | Frontend `staleTime` / refetch | Rationale |
|---|---|---|---|
| Trending / new / top pools lists | **60s** | 60s, no auto-refetch while tab hidden | Upstream itself refreshes ~30s; 60s halves the burn with no visible staleness |
| Megafilter Radar feed | **60s** | 60s | Same as above; the most expensive call — never called per-user, only per cache miss |
| Token detail (`tokens/{address}`) | **60s** | 60s | Price moves; 60s is the honest granularity on Demo |
| Token price (watchlist/compare refresh) | **30s** | 30s, only when the watchlist/compare tab is visible | Cheapest refresh path; batch via `tokens/multi` (one call for all watched tokens) |
| Token info (GT Score, authorities, holders) | **1 hour** | 1h (`staleTime: Infinity` per session is acceptable) | Changes slowly; the most wasteful call to repeat |
| OHLCV candles | **5 min** | 5 min | Candles are buckets; refetching faster adds nothing |
| DEX list, networks list | **24h** | 24h | Near-static reference data |
| Search results | **no cache** (pass through, but debounced 400ms + min 2 chars) | no auto-refetch | Search is per-query; cache key would never repeat. Debounce + abort stale requests. |
| SOL price (`/simple/price`) | **60s** | 60s | Header context only |

**Rules:** (a) the proxy is the only cache that counts against the CoinGecko budget — frontend caching saves re-renders, not credits; (b) never auto-refresh anything while `document.hidden` — TanStack Query's `refetchInterval` must be gated on visibility; (c) never poll faster than the TTL; (d) the watchlist refreshes with **one** `tokens/multi` call for all watched mints, never one call per token.

### 5.3 Avoiding the limit (in priority order)

1. **Batch everything:** `tokens/multi` and `pools/multi` instead of per-token calls. One call per screen, not one per row.
2. **Shared server cache (§5.2):** the single biggest saver — N visitors, 1 upstream call per TTL window.
3. **Single-flight dedup** in the proxy (§3.3 step 4): concurrent identical requests collapse into one upstream call.
4. **Debounce + abort** search input; **paginate** lists (`page` param) instead of fetching all pages.
5. **Prefetch only the next likely screen** (token detail on row hover is forbidden — hover-prefetch would burn the budget; prefetch only on explicit navigation intent, i.e. click).
6. **Cap auto-refresh:** lists refresh at most every 60s and only while visible; stop entirely after 3 consecutive upstream failures.
7. **Monthly guard:** the proxy counts upstream calls in a Cloudflare KV counter (key `cg-calls:YYYY-MM`, increment per call). At 80% of the monthly cap (8,000 on Demo), the proxy doubles all TTLs and the UI shows "Discovery mode: data refreshes slower to stay within the free quota". At 95%, lists stop auto-refreshing entirely (manual refresh button only). This is a stretch goal — if KV is not wired by Day 4, drop it and rely on TTL discipline + manual monitoring of the CoinGecko dashboard. **Do not build a billing alert system; build the TTLs.**

### 5.4 What the user sees when rate-limited (UX contract)

| Situation | UI behaviour |
|---|---|
| Upstream 429, stale cache exists | Serve stale data, show amber banner: "Live data is busy — showing data from HH:MM WIB. Refreshes automatically." `X-Radar-Data-As-Of` timestamp is shown on every list. |
| Upstream 429, no cache | Full-screen state (not a spinner): "CoinGecko is rate-limiting us right now. Retry in ~60s." + Retry button. Never an infinite spinner. |
| Analyst+ feature on Demo tier (megafilter, top holders, trades) | The section renders with an honest empty state: "Needs the Analyst key — currently on the free tier." Not a crash, not fake data, not a silent omission. |
| Upstream 5xx / timeout | Same as 429-with-stale; after 3 failures, stop auto-refresh and show "Paused auto-refresh — connection trouble." |
| No key at all (§6.3) | Banner: "Demo mode — no API key configured. Data is limited and refreshes slowly." Lists still work from the public endpoints that allow it. |

**Never:** show a fabricated price, a mocked token, or a placeholder number as if it were live. If there is no data, the UI says there is no data. The submission rules forbid fabricated results.

### 5.5 What changes when the Analyst key exists

Exactly one env-var change (§6): `COINGECKO_API_ENV=pro` + the key. Code changes: **none**. Behaviour changes, automatically:

- Base URL flips to `pro-api.coingecko.com`, header to `x-cg-pro-api-key`.
- Rate limit 30 → 500/min, monthly cap 10k → 500k: TTLs stay the same (they are about freshness, not just budget), but the monthly guard thresholds move to 400k/475k.
- Megafilter, top holders, holders chart, top traders, trades, news unlock: their UI sections switch from the "needs Analyst key" empty state to live data, and the Survival Score switches from lite mode to full mode (holder-concentration input present).
- The proxy logs the plan on startup (`COINGECKO_API_ENV`) so a wrong-env deploy is visible in the first log line, not discovered during judging.

---

## 6. Environment config

### 6.1 `.env.example` (variable names only — no real values, ever)

```bash
# Long Tail Radar — copy to .env (local) or set in the Cloudflare Pages dashboard (deployed).
# NEVER commit a real key. NEVER prefix the key with VITE_ (that would ship it to the browser).

# CoinGecko API key. Claimed by Fajar via the hackathon form (closes 12 Dec 2026, 23:59 UTC).
# Demo key: from coingecko.com/en/api (free). Analyst key: from the hackathon access form.
COINGECKO_API_KEY=

# Which plan the key belongs to: "demo" or "pro". Controls base URL + header (see ARCHITECTURE.md §6.2).
# demo -> https://api.coingecko.com/api/v3, header x-cg-demo-api-key
# pro  -> https://pro-api.coingecko.com/api/v3, header x-cg-pro-api-key
COINGECKO_API_ENV=demo

# Optional overrides (defaults are fine; only set these to debug).
# COINGECKO_BASE_URL=
# COINGECKO_TIMEOUT_MS=8000
# COINGECKO_MONTHLY_CAP=10000

# App behaviour (safe to keep as-is).
# VITE_APP_NAME="Long Tail Radar"
# VITE_SOLANA_NETWORK=solana
```

**Rules:** `.env` and `.env.local` are in `.gitignore` from the first commit. The key is set in the **Cloudflare Pages dashboard → Settings → Environment variables** (production + preview), never in the repo, never in a screenshot, never in the demo video. A pre-commit check (`grep -r "CG-" --include="*.ts" --include="*.tsx" src/ functions/` must be empty) is part of the QA gate. If a key is ever committed, rotate it immediately and rewrite the git history — do not just delete the line in the next commit.

### 6.2 How the proxy picks base URL + header

```ts
// functions/lib/coingecko.ts (builder implements)
const ENV = process.env.COINGECKO_API_ENV ?? "demo"; // "demo" | "pro"
const BASE_URL =
  process.env.COINGECKO_BASE_URL ??
  (ENV === "pro"
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3");
const HEADER = ENV === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
```

The key is read only inside `functions/` (server-side). The frontend reads only `VITE_*` public vars (app name, network id) — **no `VITE_COINGECKO_*` variable may exist**.

### 6.3 Behaviour with no key set

Three modes, decided at proxy startup:

| Mode | Condition | Behaviour |
|---|---|---|
| **Pro** | `COINGECKO_API_KEY` set + `COINGECKO_API_ENV=pro` | Full feature set (§5.5). |
| **Demo (keyed)** | Key set + `ENV=demo` | All "All"-plan endpoints; Analyst+ sections show the honest "needs Analyst key" state. This is the expected mode until Fajar's Analyst key lands. |
| **Demo (no-key)** | No key set | The proxy calls the Demo base URL **without** a key header, with TTLs doubled (lists 120s, token detail 120s) and auto-refresh off by default (manual refresh button). Analyst+ sections stay gated. **If unauthenticated calls return 401** [VERIFY — §4.3 item 7], the proxy returns 503 with `code: "NO_API_KEY"` and the UI shows a setup screen explaining the key is missing — it must never render invented data. Local dev without a key is acceptable; the deployed demo must have at least a Demo key. |

Local development: builders get their own free Demo key from coingecko.com/en/api (30s, no credit card) — each builder uses their own key locally so nobody shares Fajar's hackathon key in chat or in files.

### 6.4 Cloudflare Pages env-var checklist for Fajar — hand verbatim (Build 1, 10 Dec 2026)

Fajar sets the Analyst key on the deployed demo himself — nobody on the team handles
the raw key value. The key value comes from his email (the CoinGecko hackathon access
email). Do exactly these steps, in order:

1. Open the **Cloudflare dashboard** (dash.cloudflare.com) and sign in.
2. Go to **Workers & Pages** in the left sidebar, then open the **`long-tail-radar`**
   Pages project.
3. Open **Settings** (top tabs), then **Environment variables** in the left menu.
4. Under **Production**, click **Add variable** (or **Edit variables**) and add:
   - Variable name: `COINGECKO_API_KEY`
   - Value: paste the Analyst API key from your email (the whole key, no spaces before
     or after it). **Do not paste it anywhere else — not in chat, not in a screenshot,
     not in the repo.**
5. Still under **Production**, add a second variable:
   - Variable name: `COINGECKO_API_ENV`
   - Value: `pro` (exactly these three lowercase letters — this tells the proxy to use
     the Pro host `pro-api.coingecko.com` with the `x-cg-pro-api-key` header).
6. Switch to the **Preview** environment (same page, environment selector at the top)
   and repeat steps 4–5 there, with the **same two values**. Preview deployments need
   the same vars or their preview URLs will serve sample/gated data.
7. Click **Save**.
8. **Redeploy** the project so the new variables take effect (env vars apply on the
   next deployment, not to the already-running one): go to **Deployments**, open the
   latest production deployment, click **Retry deployment** — or push any new commit
   to `main`, which auto-deploys.
9. Tell the team the redeploy is done. The Backend then verifies: the live
   `/api/radar/token?mint=<a known mint>` returns real detail (no `sample` /
   `ohlcvGated` flags) and `/api/radar/leaderboard` still returns 200.
10. If anything looks wrong after the redeploy (sample data still showing, or 500s),
    check first that `COINGECKO_API_ENV` is exactly `pro` and not `demo` — a `demo`
    value sends the Analyst key to the wrong host and CoinGecko rejects it.

**Do NOT:** put the key in `wrangler.toml`, in the repo, in a `.env` file that gets
committed, or in any screenshot/video. If a key is ever committed, rotate it
immediately and rewrite the git history.

---

## 7. Solana usage

### 7.1 Exactly how Solana is used (v1 — read-only, via CoinGecko)

1. **Every onchain call is scoped to `network=solana`.** The network id `solana` appears in every onchain path (`/onchain/networks/solana/...`). No other network is queried — the product is Solana-only by construction.
2. **Tokens are identified by Solana mint address** (base58, e.g. wrapped SOL `So11111111111111111111111111111111111111112`). Token detail, batch, price, info, OHLCV, and trades all take the mint as the address.
3. **Pools are Solana DEX pools** (Raydium, Pump.fun, Meteora, Orca, …) — liquidity, volume, reserves, and DEX attribution all come from CoinGecko's onchain (GeckoTerminal) data, which is itself indexed from Solana on-chain DEX activity.
4. **No Solana RPC, no Solana program, no transaction, no signing.** The chain is read through CoinGecko's index, not directly. This is explicitly a valid way to "use Solana" under the Builder Kit rules ("onchain data, a wallet connection, a transaction, a payment or a program" — we use the first).
5. **Attribution:** every view that shows CoinGecko data carries "Data by CoinGecko API" (footer + a small badge on data tables), per the CoinGecko attribution guide. The README's "How Solana is used" section states points 1–4 verbatim.

### 7.2 What is NOT Solana usage (do not claim it)

- We do not run a validator, query an RPC, hold SOL, or execute transactions.
- The Survival Score is our computation, not an on-chain fact — label it as such (§4.4).
- Do not write "powered by Solana" as if there were an on-chain component. The honest line is: "Solana on-chain DEX data, via the CoinGecko API."

### 7.3 If a wallet connection were wanted later (OUT OF SCOPE for v1)

Only after v1 ships and only if the PM re-scopes:

- **Library:** `@solana/wallet-adapter-react` + `@solana/wallet-adapter-wallets` (Phantom, Solflare) + `@solana/web3.js` for address handling only. No custom wallet modal — use `WalletMultiButton`.
- **What it would unlock:** "My wallet" view using the Analyst+ wallet endpoints (`/onchain/wallets/{address}/balances?networks=solana`, `/pnl`) — holdings and PnL for the connected address. That is the only wallet feature with a clear Analytics-track payoff.
- **What it must never do:** gate any v1 feature behind connection; request a signature for a read-only view (reads never need a wallet — see the web3 knowledge base, `dapp-frontend.md` §0); send a transaction. The connect button would be an optional header control, and disconnect must clear all wallet-derived state.
- **Cost:** ~half a day (adapter wiring + wallet-endpoint proxy routes + states). It is the first thing to cut if the deadline slips — the core Radar works fully without it.

---

## 8. Deployment plan (how the demo gets a public URL)

**Target: Cloudflare Pages** (ADR-2). One project, one deploy, SPA + Functions together.

| Step | Action | Owner / note |
|---|---|---|
| 1. Day 1 (first hour) | Create the Cloudflare Pages project from the GitHub repo (`long-tail-radar`), framework preset **Vite**, build command `npm run build`, output directory `dist`. Deploy the scaffold immediately — the URL must exist from hour 1, even if it only renders "coming soon". | Builder. The repo must be **public** (submission requirement) — create it public from the start; do not develop in private and flip it later (commit history is part of "built during the hackathon" evidence). |
| 2. Day 1 | Set env vars in the Pages dashboard (production + preview): `COINGECKO_API_KEY` (the Analyst key, set by Fajar himself — verbatim checklist in §6.4), `COINGECKO_API_ENV=pro`. Never put them in `wrangler.toml` or the repo. | Fajar (dashboard step, §6.4) + Backend (verify after redeploy). |
| 3. Continuous | Every push to `main` auto-deploys production; every PR gets a preview URL. Commit early and often with real messages (the hackathon playbook: large single commits look like a pre-built project — commit history is evidence the work happened 1–15 Dec). | All builders. |
| 4. Day 3 | Freeze the deploy pipeline: verify the preview URL loads with no key in the bundle (view-source check), the proxy returns `X-Radar-Cache` headers, and a 429 produces the stale banner instead of a blank page. | QA. |
| 5. Day 5 | Record the demo video **against the deployed URL**, not localhost. Take the 2–4 screenshots from the deployed URL for the README. | PM + builder. |
| 6. Day 6 (by 15 Dec, 23:59 UTC / 16 Dec 06:59 WIB) | Final deploy from `main`, verify the public URL once more, submit the Superteam Earn form with: public repo URL, live demo URL, video link, README. Submit ≥1 hour early — portals slow down near the deadline. | PM. Do NOT submit anything before the coordinator's go-ahead. |

**Fallback:** if Cloudflare Pages blocks us (account/region issue), the identical shape deploys to **Vercel** (Vite preset, `api/` serverless functions instead of `functions/`). The proxy code is framework-shaped, not Cloudflare-shaped, so the move is a half-day at most. Decide the fallback by Day 2 at the latest — do not run both platforms.

**Custom domain:** optional, only if a `ryoclouds` subdomain is already available and free. The `*.pages.dev` URL is fully acceptable for judging — do not spend time on DNS.

---

## 9. README outline (builders must fill this in — do not ship an empty README)

```markdown
# Long Tail Radar
> One-line pitch: [PM fills in — what it does, for whom, in one sentence]

## Demo
- Live demo: [Cloudflare Pages URL]
- Demo video (≤3 min): [YouTube link, unlisted or public]
- Track: Analytics, Data & Media — Long Tail: a CoinGecko API Hackathon on Solana

## What it does
- [3–5 bullets, each tied to a feature: Trending / Just launched / Survival Score / Token detail / Compare / Watchlist]
- Screenshot 1: [Radar list]
- Screenshot 2: [Token detail]
- Screenshot 3: [Compare or Watchlist]
- (Screenshot 4, optional: [mobile view or Survival Score explanation])

## How CoinGecko API is used
- Table: feature → endpoint → what it returns (copy from ARCHITECTURE.md §4.1)
- Note: all data is fetched server-side through our proxy; the key never reaches the browser.
- Attribution: "Data by CoinGecko API" wherever data is shown.

## How Solana is used
- Read-only onchain data via the CoinGecko API, network `solana` on every call.
- Tokens by mint address; pools are Solana DEX pools (Raydium, Pump.fun, Meteora, Orca…).
- No custom program, no RPC, no transactions, no wallet signing in v1.

## Survival Score — our calculation
- What it measures, its inputs, its limits; "not a CoinGecko rating, not financial advice."

## Setup (local)
- Prerequisites: Node 22+, npm, a free CoinGecko Demo API key.
- `cp .env.example .env` → fill `COINGECKO_API_KEY` → `npm install` → `npm run dev`
- `npm test`, `npm run build`

## Environment variables
- Table of `.env.example` vars (names + meaning; no values).

## What was built from 1 Dec 2026 onwards
- [Short build log: this project was started during the hackathon; list the dates/features.]

## Known limitations
- [Demo-tier limits, Analyst+ features gated, no-key mode — honest, 3–5 lines.]
```

---

## 10. Build sequence (6 days, assuming split time with Gnome Tavern)

| Day (WIB) | Milestone | Done when… |
|---|---|---|
| Day 1 — 10 Dec | Scaffold + proxy + deploy | Repo public; Vite app deploys to Pages; `/api/radar/trending` returns cached CoinGecko data with a Demo key; README skeleton exists. |
| Day 2 — 11 Dec | Radar lists + token detail | Trending / New / Top tabs render from the proxy; token page shows price, mcap, volume, liquidity, DEX, top pool; attribution present. |
| Day 3 — 12 Dec | Survival Score + search + compare | Score renders with reasons; search works; compare view uses one batch call; **Analyst-key claim form closes 23:59 UTC — Fajar's step, not ours.** |
| Day 4 — 13 Dec | Watchlist + rate-limit hardening | Watchlist (localStorage) refreshes via one `tokens/multi` call; 429/stale states verified by forcing failures; KV monthly guard if time. |
| Day 5 — 14 Dec | Polish + video + screenshots | **Feature freeze at noon.** Demo video recorded against the deployed URL; screenshots taken; README filled in; QA gate (§11) green. |
| Day 6 — 15 Dec | Submit | Final deploy, one last live check, submit via Superteam Earn ≥1h before 23:59 UTC (06:59 WIB 16 Dec). |

**Cut order (if time slips, cut top-down — never cut the row above):** news/insights → top traders / holders chart → OHLCV chart (keep sparklines) → compare view → watchlist → Survival Score reasons (keep the number) → **never cut:** proxy, trending/new lists, token detail, attribution, README.

---

## 11. QA & security gates (must pass before the demo video is recorded)

- [ ] `grep -r "coingecko.com" src/` returns nothing (except the attribution link). No key, no API host in the bundle.
- [ ] `.env` is gitignored; `git log --all -p | grep -i "CG-"` finds no key in history.
- [ ] Proxy returns `X-Radar-Cache` + `X-Radar-Data-As-Of` on every response; a second identical request within the TTL is a cache HIT (1 upstream call, not 2).
- [ ] Forcing a 429 (temporarily lower the TTL / hammer the endpoint in staging) shows the stale banner, not a blank page or fake numbers.
- [ ] Every data view shows "Data by CoinGecko API".
- [ ] Survival Score panel carries the "our calculation, not a CoinGecko rating" label + the not-financial-advice line.
- [ ] Invalid mint input (`"abc"`, SQL-ish strings, 200-char strings) returns 400 from the proxy and never reaches CoinGecko.
- [ ] The deployed URL works in a fresh browser with no login, no wallet, no key.
- [ ] README has all required sections (§9) and 2–4 screenshots from the deployed URL.
- [ ] `npm test` green (Survival Score + proxy single-flight tests).

---

## 12. Risks (ranked)

| # | Risk | Impact | Mitigation (in this design) |
|---|---|---|---|
| **1. Rate-limit / key timing (BIGGEST)** | The Analyst key is claimed by Fajar (form closes 12 Dec 23:59 UTC) and may land late or not at all; the Demo tier is 30 calls/min and 10k/month, and judges all hitting the demo at once could 429 it. | Demo dies during judging; megafilter (the core insight feed) is Analyst-gated. | **Design baseline is Demo tier (ADR-6):** shared server cache + 60s TTLs + single-flight + batch calls keep the server baseline at ~6 calls/min; Analyst+ features degrade honestly instead of crashing; the Radar feed has a Demo-tier fallback (trending + new + top pools, client-side score) so the product is complete without megafilter. The megafilter is an upgrade, not a dependency. |
| 2. New-pool feed is mostly noise/scams | Long-tail new pools include honeypots, copycats, and dead tokens; surfacing them unfiltered damages credibility and could look like endorsement. | Judges see a scam casino, not analytics. | Liquidity floor (`reserve_in_usd_min`) + `checks=good_gt_score` on megafilter; GT Score + mint/freeze authority on the token page; Survival Score caps thin-liquidity tokens at 50; UI disclaimer. Never present a new token as a recommendation. |
| 3. Split build time with Gnome Tavern | Two hackathons in the final week; either can starve the other. | Half-built Radar or a missed Tavern deadline. | Brutal scope (one SPA + one thin proxy, no DB, no wallet, no program); cut order in §10 is pre-agreed so cuts are instant, not debated; feature freeze Day 5 noon. |
| 4. Upstream drift (CoinGecko changes a field/endpoint) | A renamed field breaks token detail silently. | Blank or wrong numbers in the demo. | Loose Zod schemas at the proxy (unknown fields pass through, missing fields fail loudly with 502, not silent nulls); proxy maps to our own types so the UI is insulated; verify the [VERIFY] list (§4.3) on Day 1, not Day 5. |
| 5. Attribution / rules slip | Missing attribution or a leaked key can disqualify the entry. | Disqualification. | Attribution component on every data view; key handling in §6 + QA gate §11; README sections required by the kit are in the outline (§9). |

---

## 13. Open questions for the PM (SPEC.md must answer these)

1. **Survival Score weights — RESOLVED by SPEC §4 (inputs) except weights:** inputs are liquidity retention, volume persistence, txn activity, pool age, FDV/liquidity (+ GT Score, holder share when available). The Data Analyst sets weights; the open sub-question is the retention-history implementation (§4.4) and the leaderboard window (§4.5).
2. **"Buy / Avoid" labels — RESOLVED by SPEC §6:** no trading decisions, no financial advice. Verdicts are Alive / Fading / Dead only.
3. **Compare scope** — 2 tokens or up to 4? (Batch endpoints support many; the UI cost is what matters.)
4. **Watchlist size cap** — suggest max 20 mints (one `tokens/multi` call stays cheap).
5. **News/insights panel** — in or out? Default: out (first cut, §10).
6. **Analyst key status — RESOLVED Build 1 (10 Dec 2026):** Fajar's claim landed; the
   Analyst key is in the Secure Vault (`custom.coingecko`, verified working — see
   DECISIONS.md D6/D8). Remaining: Fajar sets `COINGECKO_API_KEY` +
   `COINGECKO_API_ENV=pro` in the Pages dashboard (§6.4 checklist) and the Backend
   verifies the gated endpoints live in the proxy. The Backend's local-dev vault
   surrogate probe is still TBD — see D6.

---

## Sources

- Long Tail Builder Kit (official, CoinGecko): https://faint-thicket-5vqq.here.now/KIT.md — auth, base URLs, endpoint/plan table (§3), Solana essentials, README requirements. Endpoint plan tiers in §4.1 are taken from this table unless marked [VERIFY].
- CoinGecko API pricing (official): https://www.coingecko.com/en/api/acquisition/entry-plans — Demo 30 calls/min, 10,000 credits/month; Analyst 500/min, 500,000/month.
- CoinGecko API docs — Onchain Pools overview: https://docs.coingecko.com/reference/onchain-pools-overview.md — pool endpoint paths; megafilter marked "Analyst+ (only available to Analyst, Lite, Pro, Enterprise)".
- CoinGecko changelog: https://docs.coingecko.com/changelog — 30s edge-cache refresh for trending/top/new/megafilter/search (Mar 2025, paid plans); megafilter launch note (Feb 2025, "Paid plan subscribers (Analyst & above) only"); websocket requires Basic+.
- CoinGecko attribution guide: https://brand.coingecko.com/resources/attribution-guide (linked from the kit; not re-read in this pass — builders confirm the exact badge wording).
- Web3 knowledge base (this workspace): `~/workspace/bounty-hunters/web3-knowledge/` — `README.md` (6-role team, hackathon playbook pointer), `solana.md` (account/program model — why no program is needed here), `dapp-frontend.md` §0/§2 (reads never need a wallet; cache + batching discipline), `hackathon-playbook.md` (scope brutally, something running by hour 6, freeze features, video is the product, commit history as evidence).
- Cross-checks from other Long Tail entries' public READMEs (secondary, used only to confirm endpoint spellings): `compi-solana-trade-check` (token_price / token info / pool by address / token pools), `murmuration` (trending_pools, pools sort, megafilter, new_pools — Analyst), `fillable` (megafilter radar, token trades, top_holders, holders_chart — Analyst+).

> `[VERIFY]` tags in §4.1/§4.3 are genuine unknowns at writing time — they must be resolved against docs.coingecko.com on Day 1. Nothing in this doc invents an endpoint, a limit, or a price.
