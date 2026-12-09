# Long Tail Radar — Frontend Report (Frontend Programmer)

**Date:** 9 Dec 2026, ~22:30 WIB (Day 0 — design + scaffold, ahead of the 10 Dec build day)
**Status:** FigCraft design done (for coordinator review) + full Must-scope UI built and verified against the mock adapter. **Nothing submitted.**

## 1. FigCraft design — FOR REVIEW (anti-slop gate)

- Source: `design/long-tail-radar.figcraft`
- Renders: `design/radar-board.png`, `design/token-detail.png`, `design/leaderboard.png`
  (the first export caught only a footer strip — re-exported per frame by id; all three renders were inspected.)
- Direction: dark data-terminal (#0B0E11 bg, #5EEAD4 accent), dense tabular table, Survival Score + verdict as the hero column, score-explainer strip, per-section attribution, amber stale-data banner. Reference: GeckoTerminal/Dune-style dense dashboards, not a marketing page.
- **Known FigCraft artifact, disclosed honestly:** the auto-layout table columns run together in the FigCraft render (no fixed column widths in the design tool). The code build uses a real CSS grid/table with proper columns — see `app/screenshots/01-radar-board.png`, which renders correctly. The design is the direction + copy + hierarchy, not a pixel spec.
- **Gate status: design shown here for coordinator/parent review before the build is treated as final.** The code below implements this design; if the coordinator wants direction changes, they land in the `.figcraft` file first, then code.

## 2. What is built (in `app/`)

Stack: Vite + React 19 + TypeScript, Tailwind CSS v4, TanStack Query v5, react-router-dom — per ARCHITECTURE.md §1/§3.2. No backend divergence was recorded by the Backend Programmer at build time, so the ARCHITECTURE stack stands (SPEC §7's Next.js sketch was a non-lock).

- **Routes:** `/` Radar board, `/token/:mint`, `/compare`, `/watchlist`, `/leaderboard`.
- **Components (all per §3.2):** `RadarTable`, `TokenDetail`, `CompareView`, `WatchlistView`, `LeaderboardView`, `Sparkline` (hand-rolled SVG), `SurvivalBadge`, `Attribution`, `RateLimitBanner` (+ `AnalystGated`, `DataErrorState`).
- **API client:** `src/lib/api.ts` — typed client for OUR `/api/*` only. Mock adapter is the default (`VITE_USE_MOCK=true`); one flag flip (`false`) points it at the proxy with identical shapes.
- **Survival Score:** `src/lib/survivalScore.ts` — pure function, v1 lite formula documented in code + `app/README.md` (reserve 30 / volume 25 / activity 25 / age+sanity 20; reserve < $1k caps total at 50; null reserve → "Too thin to judge"). UI always shows "Survival Score — our calculation from CoinGecko data, not a CoinGecko rating" + not-financial-advice. No Buy/Avoid anywhere.
- **Attribution:** GeckoTerminal logo + "On-chain data powered by GeckoTerminal" on on-chain views; CoinGecko logo + "Data provided by CoinGecko" on market views; literal "Powered by CoinGecko" (≥10px) in the footer. Logos are local files in `app/public/logos/` — GeckoTerminal symbol SVG from the official `s.geckoterminal.com` CDN; CoinGecko mark from the cryptocons open-source set (see §5 caveat — Brand Kit Drive folder needs a Google-signed-in download).
- **Rate-limit UX:** stale banner with data age ("showing data from HH:MM WIB"), honest empty states ("Needs the Analyst key — currently on the free tier" for 7d/30d; "Needs an API key — a free Demo key unlocks it" for OHLCV), retry button instead of an infinite spinner, no fabricated numbers anywhere.
- **Watchlist/compare:** localStorage only, max 20 mints, no accounts, no wallet.
- **Honesty rules enforced:** `reserve_in_usd` labelled as the liquidity proxy (no `liquidity_usd` field exists); `market_cap_usd` null → "FDV, mcap not yet reported"; no holders / safety / rug-scores shown; no RWA view (not Solana-scoped); no fabricated rows — mock is exactly the 2 fully-recorded pools (LIANG, CHAROC).

## 3. Verification (fresh evidence, 9 Dec 22:30 WIB)

- `npm test`: **9/9 passed** (5 survivalScore incl. LIANG Alive / CHAROC capped-at-50 / null-reserve "Too thin to judge" / FDV-ratio penalty; 4 format).
- `npm run build`: **succeeds** (`tsc -b && vite build`, 324 kB JS / 100.7 kB gzip). Two fixes during verification: reasons ordering (FDV-ratio reason was sliced out — now promoted to reason #2 when stretched) and the OHLCV gated copy (was wrongly "Analyst key"; OHLCV needs any key, Demo suffices).
- `grep -r "coingecko.com" src/`: only attribution links (`Attribution.tsx`, `App.tsx` footer) + comments. No API host, no fetch to CoinGecko. `grep api.coingecko dist/assets/*.js`: **0 matches**.
- No keys anywhere: no `CG-`, no `x-cg-*`, no `VITE_COINGECKO_*` in `src/`/`functions/`; `.env`/`.env.local` gitignored; `.env.example` names only.
- Rendered against `vite preview` (production build) in headless Chromium at 1440×900 and 390×844 — screenshots in `app/screenshots/`: radar board (LIANG 86 ALIVE / CHAROC 16 DEAD, real recorded numbers), token detail (LIANG, sparkline from reported change windows + honest OHLCV gated state), leaderboard (pumpswap 100% n=1 / pump.fun 0% n=1, 48h window labelled, 7d/30d gated), compare + watchlist honest empty states, mobile 390px (header wraps, table scrolls horizontally, no overlap).

## 4. Still stubbed / mocked (pending proxy or key)

- **Mock adapter active** (`VITE_USE_MOCK=true`): only 2 pools (LIANG, CHAROC) — the only pools with fully recorded addresses in API-RESEARCH.md. CLAUDIA was deliberately excluded (its addresses were not recorded; no invented mint). The UI shows a "Sample data" banner while mocking.
- **Proxy:** `functions/` contains only a README noting Backend ownership. The frontend is ready for the proxy contract (`/api/radar/new|trending|top`, `/api/radar/token?mint=`, `/api/radar/search`, `/api/radar/leaderboard`, `/api/radar/sol`); nothing in `src/` needs changing when it lands except `VITE_USE_MOCK=false`.
- **OHLCV chart:** gated empty state (key-gated, 401 without a key). Sparkline falls back to the reported price-change windows.
- **Leaderboard 7d/30d:** gated (needs Analyst key + megafilter). v1 shows the 48h cohort only.
- **Search (S2):** client-side filter over cached lists in mock mode; full search needs the proxy's key-gated `/onchain/search/pools`.
- **Not built (cut per ARCHITECTURE §10):** lightweight-charts (Day-4 stretch), RWA view, news/insights, wallet.

## 5. Blockers / decisions needed

1. **CoinGecko logo source:** the official Brand Kit is a Google Drive folder (linked from brand.coingecko.com) — curl/GitBook file links 404 without a signed-in session. The current `coingecko.svg` is the cryptocons open-source gecko mark (pre-2025 design), downloaded locally, not hotlinked. If the coordinator/parent can download the official Brand Kit SVGs, swap `app/public/logos/coingecko.svg` (and add the official GeckoTerminal wordmark if desired) — a 1-file change, no code impact.
2. **No Backend decision recorded yet** on the three ARCHITECTURE divergences (stack/cache-store/detail TTL). Frontend built to ARCHITECTURE §3.2 as instructed; if the Backend settles differently, the only frontend impact would be the proxy base path/TTLs, not the UI.
3. **API key:** no key was registered or claimed (per instructions). Detail/OHLCV/search stay gated until a Demo key (or Fajar's Analyst key, form closes 12 Dec 23:59 UTC) is wired into the proxy.
4. **Design review:** FigCraft renders are in `design/` for the coordinator's review gate — the build is implemented from them, but treat the gate as open until the coordinator signs off.

---

# Build 1 — Frontend Report (Frontend Programmer)

**Date:** 9 Dec 2026, ~23:35 WIB (Build 1, same night — a day ahead of the SPEC plan)
**Status:** OHLCV wired to live data + tier-aware UI fixed + S1/S2 done. Must-items green on the keyed proxy. **Nothing submitted.**

## 1. What changed (all in `app/src/**` — `functions/` untouched)

- **OHLCV chart → live (M3):** no code change was needed to render real bars — `TokenDetail` already rendered `token.ohlcv` when present and showed the `AnalystGated` state only when `ohlcvGated: true`. Verified live: LIANG detail returns `ohlcvGated: false` with 7 real day-bars (closes 0.00000408 → 0.000151), rendered as the sparkline with "OHLCV closes, 7 bars, from the CoinGecko API via our proxy." The gated state now appears ONLY in the genuinely keyless fallback (mock adapter / tier `none`) — verified in mock screenshots.
- **Tier-aware UI (new `src/lib/tierCopy.ts`, TDD — failing tests first, `tests/tierAwareUi.test.ts`):**
  - `TokenPage` error copy no longer claims the detail endpoint "needs the API key" — it was shown on *any* error, even keyed. Now neutral.
  - `CompareView` empty state shows "(In sample mode only the recorded pools are searchable.)" only when the feed actually reports `sample`.
  - `LeaderboardView` subtitle claims "live CoinGecko pool data" only when the feed is live; sample mode says "sample pool set".
  - **Leaderboard 7d/30d gated copy fixed:** it said "Needs the Analyst key — currently on the free tier" while the proxy reports tier `pro` — the key IS wired, megafilter is what's missing. Now: "Needs the Analyst megafilter feed, which is not wired into this build yet — the 48h cohort above is the live window."
  - **Leaderboard rows now sum to n:** the proxy tallies only Alive/Fading/Dead, so a 48h cohort of 14 showed "0 alive · 3 fading · 0 dead" with 11 pools silently missing. The UI now shows the derived remainder ("· 11 too thin to judge") from the proxy's own numbers.
- **S2 Search (Must green → Should in order; S1 filters already existed in `RadarTable`):** new `src/components/TokenSearch.tsx` on the Radar board — debounced 400ms, min 2 chars, dropdown of up to 5 results linking to token pages. Live search verified in-browser ("bonk" → 5 results with prices + scores) and via API (20 results).
- **Score parity (D1) re-verified:** frontend mock adapter is still a faithful port — `tests/frontendSurvivalScore.test.ts` asserts LIANG 80 Alive / CHAROC "Too thin to judge" with identical components to the server on the recorded fixture (see the test's note: live-trending LIANG 88 was a different snapshot, not the fixture). Live LIANG now scores 79–85 depending on the snapshot — same formula, moving data, not a disagreement. No retune.

## 2. Verification (fresh evidence, 9 Dec 23:xx WIB)

- `npm test`: **45/45 passed, 8 files** (was 32/32; +7 tier-aware/search tests, +6 Backend `liveMapper` tests). `npm run build`: clean (live build `VITE_USE_MOCK=false`, 327.66 kB JS / 101.53 kB gzip). `npm run typecheck:functions`: clean (one fix: `/// <reference types="vite/client" />` in the new test file — it imports `src/lib/api`, which reads `import.meta.env`). `npm run lint`: 0 errors, 1 warning in `functions/api/radar/search.ts` (unused `cacheKeyFor` import — Backend-owned, pre-existing, not touched).
- **Keyed proxy verified through my own dev server on `http://127.0.0.1:8792`** (started with the vault Analyst key via the `hsurr:` surrogate — key value never read, printed, or stored; server still running for coordinator inspection; restart: `python3 /tmp/start-keyed-dev.py` then `VITE_USE_MOCK=false npm run build`): trending/new/top all tier `pro`, 20 entries each; token LIANG `ohlcvGated: false`, 7 bars ascending; search `bonk` 20 results; leaderboard 5 rows, `sevenDayGated`/`thirtyDayGated: true`; SOL $62.49–62.57. Lists render sorted by score desc in every tab (D2).
- **Hygiene:** `coingecko.com` in the bundle = attribution links only (`https://www.coingecko.com`); `api.coingecko` / `x-cg-` / `CG-` = 0 matches in `src/` + `dist/`.
- **Screenshots** (`app/screenshots/`, supersede the Day-0 set): `live-01` radar board (pro tier, no sample banner), `live-02` search dropdown, `live-03/04` token detail incl. LIANG real OHLCV sparkline, `live-05` leaderboard (fixed rows + gated copy), `live-06/07` compare/watchlist, `live-08` mobile 390px, `live-09` Most-traded tab; `mock-01/04/05/06` keyless-fallback set (sample banner, LIANG 80 Alive / CHAROC 43 Too thin, OHLCV gated state).

## 3. Findings for the coordinator / Backend (not frontend blockers, but read them)

1. **`GET /onchain/networks/solana/top_pools` does not exist — 404 even with the Analyst key** (verified direct via the keyed helper). The proxy's keyed `/api/radar/top` 404'd because of it. The Backend has already fixed it in the working tree (`top.ts` → `/pools?sort=h24_volume_usd_desc`) and the fix is verified live through my server (top tab renders, `live-09-top-tab.png`). Frontend needed no change.
2. **Upstream was busy during verification:** the board twice rendered from a STALE cache response with the honest amber banner ("Live data is busy — showing data from HH:MM WIB") — correct per ARCH §5.4, but it means the shared key budget is under pressure while Backend verification + my screenshots run concurrently. Worth watching before the demo video.
3. **Score-reason numbers can differ slightly from the stat cards** on a token page (e.g. LIANG reasons cited FDV $140,367 / liquidity $30,281 while the cards showed FDV $145.1k / reserve $21,470): the score is computed from the top-pool snapshot, the cards from the token payload's `total_reserve_in_usd`. Both real, different fields/times — a Backend mapping note, not a frontend bug.
4. **If megafilter ever lands, the frontend 7d/30d fallback is a stub** ("Live 7d rates would render here") — the leaderboard response has no 7d/30d rows field, so the contract would need extending first. Flag now so it isn't discovered on packaging day.
5. **S3 "Fading movers" is blocked, not started:** it needs verdict-flip history (Alive → Fading in 24h) and the proxy keeps no snapshots. Needs a coordinator/Backend call (KV history or cut). S4 share card + S5 tokenized corner not started — queued for the 13 Dec Should-day per SPEC; not attempted tonight to keep a green build green.

## 4. Must / Should status after Build 1

- M1 Radar board ✓ (live, score-sorted, 3 tabs incl. fixed top tab) · M2 score+verdict ✓ (parity-tested) · M3 detail ✓ (live OHLCV) · M4 leaderboard ✓ (live 48h; 7d/30d honestly gated) · M5 watchlist+compare ✓ · M6 rate-limit layer ✓ (stale banner observed live) · M7 hygiene ✓ (attribution everywhere, no keys in bundle; README/video are packaging-day work, 15 Dec)
- S1 filters ✓ (already in RadarTable) · S2 search ✓ (new board search) · S3 blocked (see §3.5) · S4/S5 not started.
