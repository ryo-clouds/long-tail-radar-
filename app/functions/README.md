# functions/ — Backend Programmer owned (BUILT 10 Dec 2026)

Cloudflare Pages Functions: the /api/* proxy (ARCHITECTURE.md §3.2/§3.3).
The frontend (src/) only talks to these routes and never to CoinGecko
directly. Do not edit this directory from the frontend side — the Backend
Programmer builds the proxy here against the same contract.

Status: proxy implemented and verified (see the coordinator handoff /
backend report for 10 Dec 2026). Contract: the frontend's FLAT shapes
(app/src/lib/types.ts) — lists `{ entries, asOf, cache, tier, sample? }`,
token flat TokenDetail, search flat `RadarEntry[]`, leaderboard flat
LeaderboardResponse, sol flat SolPrice. Headers on every response:
`X-Radar-Cache` + `X-Radar-Data-As-Of`. No key is committed anywhere;
the key lives in the Cloudflare Pages dashboard / `.env` (gitignored).
