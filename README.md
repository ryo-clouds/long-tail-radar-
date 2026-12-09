# Long Tail Radar

> **Which new Solana tokens are surviving — and which launchpads keep killing them.**
> Track: Analytics, Data & Media — "Long Tail: a CoinGecko API Hackathon on Solana" (Superteam Earn).
> Deadline: 15 Dec 2026, 23:59 UTC (16 Dec 2026, 06:59 WIB).

## Where things live

- **`app/` — the project.** The deployable Vite + React + TypeScript app: SPA in `app/src/`, Cloudflare Pages Functions proxy in `app/functions/`, tests in `app/tests/`. Its README (`app/README.md`) is the full project README: setup, API contract, Survival Score, known limitations.
- **`SPEC.md`** — product spec (PM, v1, 9 Dec 2026).
- **`ARCHITECTURE.md`** — architecture + the Day-1 decisions record (stack, cache store, TTLs, canonical root `app/`, flat API contract, Survival Score formula divergence).
- **`API-RESEARCH.md`** — live-verified CoinGecko API research (9 Dec 2026, no key): what works keyless, what is key-gated, recorded payloads.
- **`FRONTEND-REPORT.md`** — Frontend Programmer's report (design + UI, 9 Dec 2026).
- **`design/`** — FigCraft design source + renders.

## Quick start

```bash
cd app
cp .env.example .env   # fill COINGECKO_API_KEY (never commit it)
npm install
npm run dev            # SPA dev server (proxy served by Cloudflare on deploy)
npm run dev:node       # Node dev server: dist/ + real /api/* handlers (sandbox-safe)
npm test               # 28 tests green
npm run build
```

Do NOT submit anything — submission happens only after parent verification, on Superteam Earn, before 16 Dec 2026 06:59 WIB.
