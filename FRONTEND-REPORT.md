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
