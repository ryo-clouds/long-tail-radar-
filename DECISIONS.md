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
