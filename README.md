# Long Tail Radar

> **Which new Solana tokens are surviving — and which launchpads keep killing them.**

Long Tail Radar ranks new Solana pools by a transparent Survival Score, not by
hype volume. It labels pools **Alive / Fading / Dead**, shows the checkable
numbers behind each verdict, and publishes a Launchpad Survival Leaderboard for
48-hour, 7-day, and 30-day cohorts.

- **Live demo:** https://long-tail-radar.pages.dev
- **Repository:** https://github.com/ryo-clouds/long-tail-radar-
- **Demo video:** upload pending — a 69.4-second captioned draft is prepared
  locally at `demo/long-tail-radar-demo.mp4`; the public YouTube/Loom/X URL will
  replace this line before submission.
- **Track:** Analytics, Data & Media — “Long Tail: a CoinGecko API Hackathon on
  Solana” (Superteam Earn)
- **Deadline:** 15 Dec 2026, 23:59 UTC (16 Dec 2026, 06:59 WIB)

## What is shipped

- Radar board ranked by Survival Score descending, with reserve/DEX/verdict
  filters and live search.
- Token detail with multi-window volume/txns, reserve, FDV/market-cap handling,
  OHLCV, and CoinGecko token `/info` holder/safety fields when reported.
- Launchpad Survival Leaderboard: 48h cohort plus Analyst-megafilter 7d/30d
  cohorts. Rows with n<5 are hidden; gated cohorts are labelled, never estimated
  from 48h data.
- Compare 2–3 tokens and a localStorage-only watchlist.
- Server-side CoinGecko proxy with caching, single-flight dedup,
  stale-while-revalidate, and honest sample/gated states. The API key never
  reaches the browser.

Snapshot evidence from 12 Dec 2026 is recorded in `BUILD2-REPORT.md` and
`QA-FINAL-20261212.md`: 97/97 tests, clean typecheck/build/lint, live tier
`pro`, and no sample flag on keyed trending/search/token responses. Cohort
numbers roll with their windows and are labelled with their snapshot date and
reserve filter wherever quoted.

## Screenshots

Fresh Build 2 screenshots are the remaining packaging capture. Existing
9 Dec screenshots predate the 7d/30d leaderboard rows and token holders/safety
card, so they are **not** presented as final evidence. `DEMO-ASSETS.md` lists
the selected draft assets and the exact fresh captures still required at
1440/768/390 px. Binary assets also still need a GitHub web upload because the
connector snapshot route is UTF-8-only; see
`REPO-SECURITY-AUDIT-20261212.md`.

## Quick start

```bash
cd app
cp .env.example .env   # fill COINGECKO_API_KEY locally; never commit it
npm install
npm run dev
npm test               # 97 tests
npm run typecheck:functions
npm run lint
VITE_USE_MOCK=false npm run build
```

See [`app/README.md`](app/README.md) for setup, architecture, the API contract,
“How CoinGecko API is used”, “How Solana is used”, the Survival Score formula,
and known limitations.

## Repository map

- `app/` — deployable Vite + React + TypeScript app and Cloudflare Pages
  Functions proxy.
- `SPEC.md`, `ARCHITECTURE.md`, `DECISIONS.md` — product, architecture, and
  binding build decisions.
- `BUILD2-REPORT.md`, `QA-FINAL-20261212.md` — shipped scope and fresh QA.
- `SUBMISSION-PACKAGE.md` — copy-paste Superteam fields, video script, and
  final checklist.
- `DEMO-ASSETS.md`, `REPO-SECURITY-AUDIT-20261212.md` — asset inventory,
  blockers, and secret-scan evidence.

Submission is not complete until the public video URL, fresh screenshots, and
binary assets are in place and Master Ryo submits on Superteam Earn.
