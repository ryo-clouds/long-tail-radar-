# Long Tail Radar — CoinGecko API Research

> **Date verified:** 9 Dec 2026, ~15:17–15:19 UTC (22:17–22:19 WIB)
> **Method:** live `curl` against the public API with **no API key at all** (no Demo key, no Analyst key, no Pro key). ~20 calls total, spaced out — deliberately economical.
> **Base URL used:** `https://api.coingecko.com/api/v3` (public/Demo base)
> **Also probed:** `https://pro-api.coingecko.com/api/v3` (paid base)
> **Status codes below are real.** Anything not actually called is marked `[VERIFY]`.
> **No key was registered, claimed, or leaked in this research.**

## 0. Headline findings (read this first)

1. **Two onchain list endpoints work with NO key:** `new_pools` and `trending_pools` on Solana (HTTP 200, full payloads). These alone can power the discovery feed.
2. **Everything needed for a token/pool DETAIL view and for CHARTS is key-gated:** token detail, pool detail, OHLCV, token price by address, top pools, token pools, search pools, new tokens, networks list — all return **HTTP 401** without a key, with the message *"Requests without API key are not allowed for this endpoint."* This is key-gating, NOT rate-limiting (no 429 was observed in this pass; the 401s reproduced across separate calls minutes apart, while keyless endpoints kept returning 200 in between).
3. **A free Demo key (not the Analyst key) is, per CoinGecko docs, enough to unlock those endpoints** — Demo uses the same `api.coingecko.com` base with header `x-cg-demo-api-key`. The Analyst key (free via the hackathon claim form, closes 12 Dec 2026 23:59 UTC) unlocks the same endpoints with far higher limits. See §6 for the exact blocker statement.
4. **Workaround that works keyless for LISTED tokens only:** `GET /coins/solana/contract/{mint}` returned full coin detail for a trending token (LIANG). Unlisted pump.fun tokens (the bulk of new pools) will 404 here — the workaround does not cover the true long tail.
5. **Standard (non-onchain) endpoints work keyless:** `/simple/price`, `/coins/markets`, `/search/trending`, `/coins/{id}/market_chart`, `/rwas/markets` — all HTTP 200.
6. **Keyless rate limit is tiny and IP-shared:** ~3–5 calls/min per IP in practice (docs-adjacent sources; see §3). Every call counts, including 4xx errors and `/ping`.

---

## 1. Live verification log (real responses, trimmed)

### 1.1 `GET /ping` — 200, no key
```
{"gecko_says":"(V3) To the Moon!"}
```
Counts against the rate limit — do not use as a keep-alive.

### 1.2 `GET /onchain/networks?page=1` — 401, no key
```json
{"status":{"timestamp":"2026-12-09T15:18:08.884Z","error_code":401,
"error_message":"Requests without API key are not allowed for this endpoint. Sign up for an API plan at: https://www.coingecko.com/en/api/pricing."}}
```
The networks list itself is key-gated. Hard-code `solana` as the network slug (verified working in the paths below); do not depend on this endpoint at runtime.

### 1.3 `GET /onchain/networks/solana/new_pools?page=1` — 200, no key
First item (pool created ~1 min before the call — genuinely fresh):
```json
{"id":"solana_6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF","type":"pool",
 "attributes":{"address":"6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF",
  "name":"CHAROC / SOL","pool_created_at":"2026-12-09T15:17:07Z",
  "base_token_price_usd":"0.00000065736087927712023146408008794819854674540495335244947375800671",
  "quote_token_price_usd":"62.576734121592829438499791907856593367675714871",
  "fdv_usd":"1280.5478788","market_cap_usd":null,
  "price_change_percentage":{"m5":"-63.843","m15":"-63.843","m30":"-63.843","h1":"-63.843","h6":"-63.843","h24":"-63.843"},
  "transactions":{"m5":{"buys":2,"sells":1,"buyers":2,"sellers":1,"unique_traders":3},
                  "h24":{"buys":2,"sells":1,"buyers":2,"sellers":1,"unique_traders":3}},
  "volume_usd":{"m5":"12.1828904822","h24":"12.1828904822"},
  "reserve_in_usd":"458.559704184897"},
 "relationships":{"base_token":{"data":{"id":"solana_HaeMFDKU2DNkaSQBoyKq2gG5KqYAm54k5R5Sn3rfpump","type":"token"}},
  "quote_token":{"data":{"id":"solana_So11111111111111111111111111111111111111112","type":"token"}},
  "dex":{"data":{"id":"pump-fun","type":"dex"}}}}
```
Notes: `market_cap_usd` is `null` on brand-new pools (only `fdv_usd` present); `reserve_in_usd` can also be `null`; prices are very-long decimal strings — parse as decimal/string, never float64, if doing arithmetic.

### 1.4 `GET /onchain/networks/solana/trending_pools?page=1` — 200, no key (verified twice)
First item:
```json
{"id":"solana_J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi","type":"pool",
 "attributes":{"address":"J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi",
  "name":"LIANG / SOL","pool_created_at":"2026-12-03T01:07:50Z",
  "base_token_price_usd":"0.000209585421680523296356909774368153958235088815638367202926238918",
  "base_token_price_native_currency":"0.00000338729998550442",
  "quote_token_price_usd":"62.631611067179269777491026627686761497205352454",
  "fdv_usd":"206187.653471735","market_cap_usd":"206187.65502035",
  "price_change_percentage":{"m5":"1.147","m15":"-1.602","m30":"-11.106","h1":"-2.788","h6":"4.6","h24":"-47.799"},
  "transactions":{"h24":{"buys":7983,"sells":7750,"buyers":2401,"sellers":2702,"unique_traders":3501}},
  "volume_usd":{"h24":"746917.932722944"},
  "reserve_in_usd":"35443.0188"},
 "relationships":{"base_token":{"data":{"id":"solana_h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump","type":"token"}},
  "dex":{"data":{"id":"pumpswap","type":"dex"}}}}
```
Second item was `CLAUDIA / SOL` (pumpswap, FDV/mcap ~$13.8M, h24 volume ~$1.37M, h24 +14.99%). Response size for page 1: **33,446 bytes**. Fields present in every pool item: `base_token_price_usd`, `base_token_price_native_currency`, `quote_token_price_usd`, `quote_token_price_native_currency`, `base_token_price_quote_token`, `quote_token_price_base_token`, `address`, `name`, `pool_created_at`, `fdv_usd`, `market_cap_usd`, `price_change_percentage` (m5/m15/m30/h1/h6/h24), `transactions` (buys/sells/buyers/sellers/unique_traders per window), `volume_usd` (per window), `reserve_in_usd`, plus `relationships.base_token / quote_token / dex` (dex `id` e.g. `pump-fun`, `pumpswap`).
**No `liquidity_usd` field** — `reserve_in_usd` is the liquidity proxy. **No holders, no audit/safety flags, no socials** in this payload.

### 1.5 Token / pool detail — 401, no key (the blocker)
- `GET /onchain/networks/solana/tokens/h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump` → **401** (same 401 JSON as §1.2)
- `GET /onchain/networks/solana/pools/J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi` → **401**
- `GET /onchain/networks/solana/pools/{pool}/ohlcv/day?aggregate=1&limit=5` → **401**
- `GET /onchain/simple/networks/solana/token_price/{token}` → **401**
- `GET /onchain/networks/solana/tokens/{token}/pools?page=1` → **401**
- `GET /onchain/networks/solana/top_pools?page=1` → **401**
- `GET /onchain/networks/solana/new_tokens?page=1` → **401**
- `GET /onchain/search/pools?query=LIANG&network=solana&page=1` → **401**

### 1.6 Standard endpoints — 200, no key
- `GET /simple/price?ids=solana&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true` → 200:
  ```json
  {"solana":{"usd":62.57,"usd_market_cap":37203727260.50107,"usd_24h_vol":3373489181.1496825,"usd_24h_change":6.252534837231018}}
  ```
- `GET /coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=3&page=1&price_change_percentage=24h` → 200. Returns full market rows (`current_price`, `market_cap`, `fully_diluted_valuation`, `total_volume`, `price_change_percentage_24h`, `circulating_supply`, `ath`/`atl`, `last_updated`, …). **Caveat:** the `solana-ecosystem` category is loose — USDT and USDC topped the list (multi-chain stablecoins tagged into the category). Do not present category results as "Solana-only" without filtering.
- `GET /search/trending` → 200. Returns `coins[]` with `item.id/symbol/market_cap_rank/thumb`, `data.price`, `data.price_change_percentage_24h`, `data.market_cap`, `data.total_volume`, `sparkline` URL. (Trending here is global, not Solana-scoped.)
- `GET /coins/solana/market_chart?vs_currency=usd&days=7` → 200. Returns `{"prices":[[1796223600000,72.199...],...]}` — `[timestamp_ms, price]` pairs. (Note: timestamps in the live payload predate the call by the API's own clock; quote the API's `last_updated`, never the wall clock, when displaying freshness.)
- `GET /coins/solana/contract/h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump` → **200** (see §4.5 — the listed-token workaround).
- `GET /rwas/markets?per_page=2&page=1` → **200** (see §4.4).

### 1.7 `GET /ping` on the paid base — 401, no key
`https://pro-api.coingecko.com/api/v3/ping` → `{"status":{"error_code":10002,"error_message":"API Key Missing"}}`, HTTP 401. Paid base always needs `x-cg-pro-api-key`. Demo keys must NOT be sent to `pro-api` (docs error 10011) and Pro keys must NOT be sent to `api.coingecko.com` (error 10010) — mixing bases is the most common setup error.

### 1.8 Anomaly, recorded honestly
One `curl -D -` header probe of `trending_pools` returned HTTP 401 once, then the identical URL returned HTTP 200 (33,446 bytes) on immediate retry. Likely a proxy/edge artifact, not a real gating change — the endpoint is 200 keyless. If builders see a stray 401 on a known-200 endpoint, retry once after a pause before concluding it is gated.

---

## 2. Verified endpoint table

Auth legend: **none** = verified 200 with no key (this pass). **key** = verified 401 without a key; needs at least a Demo key on `api.coingecko.com` (per docs; the exact minimum plan per endpoint is `[VERIFY]` — CoinGecko's docs mark most Onchain endpoints as Demo-available, some (trades, holders) as Analyst+; re-check the per-endpoint plan badge in docs before promising a Demo key suffices for every row).

| Endpoint | Returns (fields that matter) | Auth | Notes |
|---|---|---|---|
| `GET /ping` | `gecko_says` | none | Counts vs limit; never a keep-alive |
| `GET /onchain/networks/solana/new_pools?page=N` | Pool list: price USD (+native), FDV, mcap (often null when new), price-change m5–h24, txns buys/sells/buyers/sellers, volume m5–h24, `reserve_in_usd` (liquidity proxy), `pool_created_at`, token + DEX ids | none | **Core feed #1. Verified 200.** No `liquidity_usd`, no holders |
| `GET /onchain/networks/solana/trending_pools?page=N` | Same pool shape as above | none | **Core feed #2. Verified 200.** |
| `GET /onchain/networks` | Network list | key | Hard-code `solana`; skip at runtime |
| `GET /onchain/networks/solana/new_tokens` | New tokens list | key | 401 verified |
| `GET /onchain/networks/solana/top_pools` | Top pools by network | key | 401 verified |
| `GET /onchain/networks/solana/pools/{address}` | Single pool detail | key | 401 verified — **needed for detail view** |
| `GET /onchain/networks/solana/pools/multi/{addresses}` | Multiple pools, one call | key | [VERIFY — not called; same family as single-pool, expect key] |
| `GET /onchain/networks/solana/pools/{pool}/info` | Pool metadata (token details, socials) | key | [VERIFY — not called; expect key] |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | OHLCV bars (`day`/`hour`/`minute`; params `aggregate`, `limit`, `currency`, `token`) | key | 401 verified — **needed for charts** |
| `GET /onchain/networks/solana/tokens/{token}/ohlcv/{timeframe}` | Token OHLCV bars | key | [VERIFY — not called; expect key] |
| `GET /onchain/networks/solana/tokens/{address}` | Token detail | key | 401 verified — **needed for detail view** |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | Multiple tokens, one call | key | [VERIFY — not called; expect key] |
| `GET /onchain/networks/solana/tokens/{address}/info` | Token metadata (name, symbol, CoinGecko ID, socials) | key | [VERIFY — not called; expect key] |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Top pools for a token | key | 401 verified |
| `GET /onchain/networks/solana/pools/{pool}/trades` | Past-24h trades by pool | key | [VERIFY — not called; docs-adjacent sources say Analyst+ and capped at last 300 trades/24h] |
| `GET /onchain/simple/networks/solana/token_price/{addresses}` | Price (+`include_market_cap`, `include_24hr_vol`, `include_24hr_price_change`, `include_total_reserve_in_usd`) | key | 401 verified — **needed for watchlist refresh** |
| `GET /onchain/search/pools?query=&network=solana` | Pool/token search | key | 401 verified — **needed for search** |
| `GET /onchain/networks/{network}/dexes/{dex}/pools` | Top pools by DEX (e.g. `pumpswap`, `raydium`) | key | [VERIFY — not called; expect key] |
| `GET /onchain/categories` / `/onchain/categories/{id}/pools` | GeckoTerminal categories → pools | key | [VERIFY — not called] |
| `GET /simple/price?ids=&vs_currencies=` | Price, mcap, 24h vol/change (bulk, 500+ ids/call per docs) | none | Verified 200 for `solana` |
| `GET /simple/token_price/{id}?contract_addresses=` | Price by token address (listed coins) | none | [VERIFY — not called; standard endpoint, expect none] |
| `GET /coins/markets?vs_currency=usd&category=&order=&per_page=&page=` | Full market rows: price, mcap, FDV, volume, 24h change, supply, ATH/ATL | none | Verified 200 (`solana-ecosystem`); category tagging is loose — filter |
| `GET /coins/solana/contract/{mint}` | Full coin detail by Solana mint (see §4.5) | none | **Verified 200 for a listed token** |
| `GET /coins/{id}/market_chart?vs_currency=usd&days=` | `[timestamp_ms, price]` series | none | Verified 200 (`solana`, 7d) |
| `GET /coins/{id}/ohlc?vs_currency=usd&days=` | OHLC by coin ID | none | [VERIFY — not called; standard endpoint, expect none] |
| `GET /search/trending` | Trending coins/NFTs/categories, 24h | none | Verified 200 (global, not Solana-scoped) |
| `GET /search?query=` | Coin/category/market search (+`rwas` section per Nov 2026 changelog) | none | [VERIFY — not called; standard endpoint, expect none] |
| `GET /rwas/list`, `/rwas/markets`, `/rwas/{id}` | Tokenized stocks/commodities/ETFs: price, mcap, volume, `asset_type` | none | **Verified 200 for `/rwas/markets`** (Gold, Nvidia in payload) |
| `GET /rwas/{id}/tickers`, `/rwas/{id}/market_chart` | RWA tickers / history | key (Basic+) | Per CoinGecko changelog 27 Aug 2026: Basic plan and above |
| `GET /coins/megafilter` | Coins filtered by mcap/volume/FDV/price/price-change, by category/exchange/asset-platform | key | [VERIFY — not called; plan tier unconfirmed] |

---

## 3. Rate limits (public / Demo / Analyst) and the 429 shape

### 3.1 Numbers

| Tier | Calls / minute | Calls / month | Price | Source |
|---|---|---|---|---|
| **Keyless (no key, `api.coingecko.com`)** | **~3–5/min per IP, shared** — not a published guarantee; observed in independent tests Nov 2026 (6th call in a minute → 429; another skill records 429 on call 3–4 with no delay) | No monthly quota published; the per-minute bucket is the binding constraint | $0 | Secondary sources (fincodelabs test 26 Nov 2026; browser-skills/coingecko). **Treat as ~5/min worst case, ~3/min safe.** |
| **Demo (free key, `x-cg-demo-api-key`, same base)** | **100/min** | **10,000/mo** | $0 | CoinGecko pricing/docs via multiple secondary confirmations (Sep–Nov 2026). 1 credit = 1 successful (HTTP 200) call, flat. |
| **Basic** | 300/min | 100,000/mo | $35/mo ($29 annual) | Pricing page via secondary sources, Sep–Nov 2026 |
| **Analyst** (the hackathon free-claim tier) | **500/min** | **500,000/mo** | $129/mo ($103.20 annual) — free via hackathon claim form until 12 Dec 2026 23:59 UTC | Pricing page via secondary sources, Sep–Nov 2026 |
| Lite / Pro | 500 / 1,000/min | 2M / 5M/mo | $499 / $999/mo | Same |

Caveats: (a) older CoinGecko pages quote Demo at 30 calls/min — the 100/min figure is the current (2026) one from the pricing page and docs; re-check `coingecko.com/en/api/pricing` at build time. (b) Demo data freshness is ~60s; Analyst is real-time. (c) Demo history: 1 year daily; Analyst: from 2013. (d) **All requests count toward the per-minute limit, including 4xx/5xx** (per CoinGecko errors docs via secondary source) — a retry loop hammering a 401 burns the budget it is waiting for. Only HTTP 200 deducts a monthly credit.

### 3.2 What a 429 looks like (not observed live in this pass — from docs/secondary sources)
- HTTP **429 Too Many Requests**, with a `Retry-After: 60` header (seconds). Body is a CoinGecko error JSON (exact shape `[VERIFY]` — not captured live here because no 429 was triggered; ~20 spaced calls stayed under the keyless bucket).
- Keyless 429s are per-IP and shared with everyone on that IP (cloud VMs, serverless, office NATs suffer most). A 429 on the demo/judging network is plausible if the venue IP is shared.

### 3.3 Fetch / caching policy the builders MUST follow (so the demo never 429s)

1. **Server-side proxy only — never call CoinGecko from the browser.** The key (Demo/Analyst) must live server-side; the browser talks to our own API. Keyless browser calls would also share the judge's IP bucket with every other tab.
2. **One shared server cache, stale-while-revalidate.** All users read the cache; only the server fetches upstream. Cache TTLs: list feeds (new/trending pools) **60s**; token/pool detail **120s**; OHLCV **300s** (bars don't change fast on `day` timeframe; `hour`/`minute` 60s); SOL price / market rows **60s**.
3. **Poll budget (Demo key, 10,000 credits/mo ≈ 322/day):**
   - Lists: 2 endpoints × 1 call/min = 2,880/day — fits, but leaves ~7,100/day for detail/charts. **Poll lists every 60s, not faster.** With a Demo key, 30s polling (5,760/day) still fits but leaves little headroom for judging-day traffic — don't.
   - Keyless (no key at all): **max ~3 calls/min TOTAL across all endpoints, with ≥20s gaps.** That means: alternate the two list endpoints (one call per ~40s) and serve everything else from cache or don't serve it. Keyless cannot support a live demo with detail views — see §6.
   - Detail/charts/watchlist: **on demand only** (user clicks a token, or watchlist visible). Batch with `multi` endpoints (one call for up to N addresses) instead of N calls. Never prefetch detail for a whole list page.
4. **Backoff:** on 429, stop, wait `Retry-After` (60s) — do not retry after 1s. Exponential backoff 1s → 2s → 4s, max 5 attempts, then serve stale cache with a visible "data may be stale" badge. Never retry a 401 (it will never become a 200 without a key).
5. **Dedupe + single-flight:** concurrent requests for the same URL share one in-flight upstream call.
6. **Monthly budget guard (Demo):** log every upstream call; alert at 7,000 credits/month; hard-stop non-essential polling at 9,500. With the Analyst key (500k/mo) this guard is non-binding for the hackathon, but keep the code path identical so the demo works on either key.
7. **Demo-day rule:** pre-warm the cache 10 minutes before judging; serve the pre-warmed snapshot if upstream fails. A frozen-but-real snapshot beats a live 429 spinner.

---

## 4. Which "long tail" slices are actually reachable

| Slice (product direction) | Reachable? | Endpoint + filter |
|---|---|---|
| **New Solana pools** | ✅ Yes, keyless | `GET /onchain/networks/solana/new_pools?page=N` — sorted newest-first by API. `pool_created_at` is the age signal. Filter client-side by age (e.g. <24h), DEX (`relationships.dex.data.id`), quote token SOL. |
| **Trending Solana pools** | ✅ Yes, keyless | `GET /onchain/networks/solana/trending_pools?page=N` — API-ranked by recent activity. Use `transactions.h24.unique_traders` + `volume_usd.h24` as the "why trending" evidence. |
| **Top gainers** | ⚠️ Derived, not native | No "top gainers" onchain endpoint. Derive client-side: sort `trending_pools` (or `new_pools`) by `price_change_percentage.h24` desc. For *listed* coins only, `/coins/markets?category=solana-ecosystem&order=price_change_percentage_24h_desc` is a native sort — but it excludes the unlisted long tail. Present as "top movers in trending", never as an API-native ranking. |
| **Low-mcap / micro-cap tokens** | ⚠️ Derived, keyless for lists | No mcap filter param on the pool endpoints. Filter client-side on `fdv_usd` / `market_cap_usd` (e.g. FDV < $100k, < $1M bands). **Trap:** `market_cap_usd` is `null` on most brand-new pools — fall back to `fdv_usd`, and say so in the UI ("FDV, mcap not yet reported"). For listed coins, `/coins/markets?...&order=market_cap_asc` sorts natively. |
| **Token detail (price, mcap, volume, liquidity, DEX)** | ⚠️ Partial keyless; full = key | Keyless: everything in the pool-list item already (price, FDV/mcap, volume windows, `reserve_in_usd` as liquidity proxy, DEX id). Missing keyless: per-token detail endpoint, `token_price` refresh, trades, holders, socials/metadata (`/info`). **Detail view must be built on the list-item payload + (listed tokens) the §4.5 workaround until a key exists.** |
| **Comparison (token vs token)** | ✅ Yes, keyless for lists; key for detail | Compare any two pools/tokens already present in the cached list payloads (price, FDV, volume, change, traders). Deep comparison (OHLCV overlay, trades) needs the key. |
| **Watchlist** | ✅ Yes (client-side) | Watchlist itself is local state (localStorage). Refresh via `token_price` (key) or, keyless, by re-matching watchlist addresses against the cached `trending/new_pools` payloads + `/simple/price` for listed coins. Do not poll per-watchlist-item keyless — one list refresh covers all. |
| **Tokenized stocks / ETFs / commodities on Solana** | ⚠️ Yes as a category, **not Solana-scoped** | `GET /rwas/markets` (verified 200 keyless) returns aggregated tokenized markets — Gold (`xau`, commodity, mcap ~$5.36B in payload), Nvidia (`nvda`, stock) etc., with `asset_type` (`stock`/`commodity`/`etf` [VERIFY — `etf` value not seen in the 2-item sample]) and `tokenized_market_data` (price, mcap, volume, 24h change). **But:** RWA endpoints aggregate across chains; there is no documented `network=solana` filter, and the per-RWA `tokens` list (which would carry the Solana mint) comes from `/rwas/{id}` — `[VERIFY]` whether that response exposes a Solana mint and whether `/rwas/{id}` is keyless. **Spec cut:** do not promise a "tokenized stocks *on Solana*" slice; ship it as "Tokenized RWAs (all chains, CoinGecko aggregated)" or cut it if `/rwas/{id}` can't prove a Solana mint. `/rwas/{id}/tickers` and `/rwas/{id}/market_chart` need Basic+. |
| **New tokens (not pools)** | ❌ Key-gated | `/onchain/networks/solana/new_tokens` → 401. Use `new_pools` + its `base_token` relationship instead. |
| **Pool/token search** | ❌ Key-gated | `/onchain/search/pools` → 401. Keyless substitute: client-side filter over cached lists + `/search?query=` (standard, `[VERIFY]` keyless) for listed coins only. |
| **Price history / charts for long-tail pools** | ❌ Key-gated | Pool/token OHLCV → 401. Keyless substitute: `/coins/{id}/market_chart` works only for *listed* coins (e.g. SOL). **No keyless chart exists for an unlisted pool token — the chart panel is the single most key-dependent feature.** |
| **Holders / trades / safety signals** | ❌ Not in any verified payload; trades endpoint is Analyst+ per docs-adjacent sources | Do not spec holders, holder distribution, or "rug check" from CoinGecko data. If the spec wants safety, it needs another source — flag to PM, do not fake it from price data. |

### 4.5 Workaround detail — `GET /coins/solana/contract/{mint}` (verified 200, no key)
For the trending token LIANG (`h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump`):
```json
{"id":"justice-for-liang-jie-cai","symbol":"liang","name":"Justice for Liang Jie Cai",
 "asset_platform_id":"solana",
 "platforms":{"solana":"h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump"},
 "detail_platforms":{"solana":{"decimal_place":6,"contract_address":"h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump",
  "geckoterminal_url":"https://www.geckoterminal.com/solana/tokens/h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump"}},
 "categories":["Charity","Solana Ecosystem","Pump.fun Ecosystem"],"preview_listing":false, ...}
```
(The full response continues with localization, market data, links — the head above is the identity half.) Use: when a pool's base token turns out to be a listed coin, this endpoint gives the CoinGecko `id`, categories, decimals and market data keylessly — and that `id` then unlocks `/coins/{id}/market_chart` and `/coins/markets?ids=...` for it. **Limit:** unlisted tokens return 404 here. Most `new_pools` tokens are unlisted, so treat this as an enrichment path, not the detail path.

---

## 5. Attribution requirements (exact)

Source: CoinGecko Brand Guidelines — Attribution Guide (`brand.coingecko.com/resources/attribution-guide`, read 9 Dec 2026) + API Terms of Service.

**API Terms (binding):** *"You shall duly attribute ownership of the CoinGecko API to CoinGecko by displaying prominently the message 'Powered by CoinGecko' in a legible font (an example of a legible font type being 'Arial') no smaller than font size 10."*

**Brand guide — two cases, and Long Tail Radar is mostly the second:**

| Data shown | Text attribution (pick one, link it) | Logo attribution |
|---|---|---|
| Crypto price & market data (via CoinGecko — e.g. `/simple/price`, `/coins/markets`, SOL price, market_chart) | "Data provided by [CoinGecko](https://www.coingecko.com)" · "Price data by [CoinGecko](https://www.coingecko.com)" · "Source: [CoinGecko](https://www.coingecko.com)" · "Powered by [CoinGecko API](https://www.coingecko.com/en/api/)" | CoinGecko logo, hyperlinked to `https://www.coingecko.com` or `https://www.coingecko.com/en/api`. Add the text "Data powered by" or "Price data provided by" next to the logo manually (own font; Inter recommended). |
| **On-chain data (via GeckoTerminal / CoinGecko API — i.e. all `/onchain/*` pool data: new/trending pools, token/pool detail, OHLCV)** | "On-chain data provided by [GeckoTerminal](https://www.geckoterminal.com)" · "Powered by [GeckoTerminal](https://www.geckoterminal.com)" · "Source: [GeckoTerminal](https://www.geckoterminal.com)" · "Powered by [CoinGecko API](https://www.coingecko.com/en/api/)" | **GeckoTerminal logo**, hyperlinked to `https://www.geckoterminal.com` or `https://www.coingecko.com/en/api`, depending on data source. Add "On-chain data powered by" or "On-chain data provided by" next to it manually. |

**Rules that apply to both:**
- Place attribution **in a visible location, close to where the data is displayed** — above or below the dataset (footer-only attribution for a dashboard whose data is at the top is not compliant in spirit; put a compact attribution line under each data section / in the card footer).
- Download the **actual SVG/PNG logos from the CoinGecko Brand Kit** — do NOT hotlink or re-use the sample images on the attribution guide page.
- Do NOT modify or alter the logos; do not remove or obscure attribution; do not attribute another provider's data to CoinGecko/GeckoTerminal.
- Do NOT imply endorsement/partnership: never "We partner with CoinGecko", "CoinGecko is our official data partner", "Endorsed by CoinGecko", "Together with CoinGecko…", etc.
- Optional UTM on the link: `?utm_source=long-tail-radar&utm_medium=referral` (use the project name).
- Keep it minimal but clear — one attribution per data section, not one per row.
- **Practical build rule:** footer + per-section microcopy — e.g. under the pools table: *"On-chain data powered by [GeckoTerminal logo → geckoterminal.com]"*; under market/price panels: *"Data provided by [CoinGecko → coingecko.com]"*; plus the literal "Powered by CoinGecko" string (≥10px) somewhere prominent to satisfy the API Terms sentence. QA must check this before submission — attribution is a judging/compliance surface, not a cosmetic one.

---

## 6. Blocker flag — YES, partial, and specific

**Yes — a real key is a blocker for the full product, but it is NOT specifically an Analyst-key blocker.**

Key-gated on the public (keyless) tier, verified 401 in this pass — the product **cannot** develop or demo these without *some* API key:
- `GET /onchain/networks/solana/tokens/{address}` (token detail)
- `GET /onchain/networks/solana/pools/{address}` (pool detail)
- `GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` and token OHLCV (charts)
- `GET /onchain/simple/networks/solana/token_price/{addresses}` (watchlist refresh)
- `GET /onchain/networks/solana/top_pools`, `/tokens/{address}/pools`, `/search/pools`, `/new_tokens`, `/onchain/networks`

**What this means in practice:**
- **Development CAN proceed now, without any key,** on: discovery feeds (`new_pools`, `trending_pools`), SOL/market prices, `/coins/markets`, trending search, listed-coin charts, RWA markets, and the full UI shell. Detail/chart views must be built against the **real recorded payloads in §1** (mock adapter seeded with the §1.3/§1.4 samples) and swapped to live calls the moment a key lands. No fabricated numbers in the shipped demo — mocked data must be labelled as sample data until the key is wired in.
- **The demo CANNOT be fully live without a key.** The token detail view, pool charts, search, and watchlist refresh will 401 keyless. A demo that only shows the two list feeds is shippable but thin for an Analytics-track entry whose bar is insight.
- **The key that unblocks it does not have to be the Analyst key.** Per CoinGecko docs, a **free Demo key** (`x-cg-demo-api-key`, same `api.coingecko.com` base, 100 calls/min, 10,000/mo) unlocks the Onchain endpoints above. The Analyst key (free via the hackathon claim form, closes **12 Dec 2026 23:59 UTC**) unlocks the same endpoints with 500 calls/min + 500,000/mo and real-time data — strictly better for judging day. **Either key unblocks development; the Analyst key is the right one to claim, and the claim belongs to Fajar, not to this research.**
- **Recommended sequencing for the coordinator:** (1) builders start now on the keyless surface + mock adapter for detail/charts; (2) Fajar claims the Analyst key before 12 Dec (and, as a fallback, a free Demo key can be created in minutes by anyone if the Analyst claim stalls — flag to Fajar, do not create accounts/keys on his behalf); (3) the moment a key exists, one builder wires it into the server proxy, re-runs the §1.5 calls with the key, and confirms 200s + records the real OHLCV/detail payload shapes (currently `[VERIFY]` for shape, since the 401s returned no data).

---

## 7. Things NOT to do (from this research)

- Do not call CoinGecko from the browser/client — key exposure + shared-IP rate limits.
- Do not put any API key in the repo, in frontend code, or in a screenshot/video of the demo.
- Do not present `fdv_usd` as market cap, or `reserve_in_usd` as "liquidity" without labelling it as the reserve proxy. New-pool `market_cap_usd` is frequently `null` — handle nulls, don't render $0.
- Do not invent holders, safety scores, or "rug risk" — no verified CoinGecko payload in this pass contains them.
- Do not use `/coins/markets?category=solana-ecosystem` as a "Solana-only" list — it includes multi-chain assets (USDT/USDC topped it).
- Do not hammer the keyless tier during development (≤3 calls/min, ≥20s gaps) or the whole team's IP gets 429'd for 60s at a time.

## 8. Sources
- Live curl, 9 Dec 2026 15:17–15:19 UTC, `https://api.coingecko.com/api/v3` (no key). Raw payloads trimmed in §1; full trending page 1 saved during verification (33,446 bytes).
- CoinGecko Brand Guidelines, Attribution Guide — https://brand.coingecko.com/resources/attribution-guide (read 9 Dec 2026).
- CoinGecko API Terms of Service (attribution clause, "Powered by CoinGecko", font ≥ 10).
- CoinGecko API docs, Endpoint Overview — https://docs.coingecko.com/reference/endpoint-overview (endpoint catalogue; per-endpoint plan badges not re-verified per row).
- CoinGecko API pricing (Demo 100/min + 10k/mo; Basic 300/min + 100k/mo; Analyst 500/min + 500k/mo; $129/mo / $103.20 annual) — pricing page via multiple secondary confirmations Sep–Nov 2026; re-check at build time, prices/limits change.
- Keyless limit behaviour (~5 calls/min/IP, 429 + `Retry-After: 60`; all requests incl. 4xx count) — fincodelabs.com test 26 Nov 2026; browser-skills/coingecko skill notes.
- RWA endpoints + plan gating (`/rwas/{id}/tickers`, `/rwas/{id}/market_chart` = Basic+) — CoinGecko API changelog, 27 Aug 2026.
- Trades endpoint Analyst+ note — Codex CoinGecko migration guide (secondary).

## 9. Open `[VERIFY]` items for the build phase (after a key exists)
1. Real OHLCV + token/pool detail payload shapes (401'd in this pass) — re-call with the key and paste trimmed samples here.
2. Whether a Demo key alone unlocks every §2 "key" row, or some rows need Analyst+ (check the plan badge per endpoint in docs).
3. `/rwas/{id}` — does it expose a Solana mint per token (needed for a genuinely Solana-scoped RWA slice)?
4. `/search`, `/simple/token_price/{id}`, `/coins/{id}/ohlc`, `/onchain/.../multi/...`, `/dexes/{dex}/pools` — keyless or key (predicted in §2, not called).
5. Exact 429 response body shape (not observed live).
6. Demo-plan rate limit: confirm 100/min (current pricing page) vs the older 30/min figure still quoted on some CoinGecko pages.
