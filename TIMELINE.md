# Long Tail Radar — Timeline & Checklist

Product: Long Tail Radar (Analytics track, Superteam Earn / CoinGecko API Hackathon on Solana).
Live demo: https://long-tail-radar.pages.dev (deployed via Wrangler direct deploy; Git deploys are broken — repo is SHA-256 and Cloudflare cannot clone it. NEVER use dashboard Retry deployment; all deploys go via Wrangler with the stored Cloudflare token.)
Repo: ryo-clouds/long-tail-radar- (SHA-256; text-only snapshots via GitHub connector).
Hard deadline: Wed 16 Dec 2026, 06:59 WIB (15 Dec 23:59 UTC). Results 22 Dec 2026.

## Status (10 Dec 00:57 WIB)
- Build 1 LIVE with real data (trending, SOL $61.83, search bonk). Env vars set in dashboard (COINGECKO_API_KEY + COINGECKO_API_ENV=pro, Production + Preview).
- Binary assets (15 files: screenshots, design PNGs, .figcraft, logo) NOT on GitHub yet — upload at finalization (15 Dec).

## Milestones
- [x] Day 0 (9 Dec) — spec, architecture, scaffold, 32/32 tests.
- [x] Build 1 (9 Dec) — Analyst key wired, live token detail/OHLCV/search, 60/60 tests, deployed live.
- [ ] **Sat 12 Dec — Day 3 / Build 2** (pulled forward from 13 Dec for buffer). Deferred items: P2 (approved), token /info wiring, megafilter 7d/30d leaderboard (D14: drop good_gt_score, sort pool_created_at_desc, paginate, min n=5). D15 search sample-flag if fixable. Cron `long-tail-day3-work-20261212` dispatches the coordinator at ~09:00 WIB. Deploy via Wrangler after; verify live.
- [ ] **Sun 13 Dec** — buffer / Build 2 overflow if needed.
- [ ] **Mon 14 Dec — QA + feature freeze.** Full QA on Build 2/3. No new features after today, bug fixes only.
- [ ] **Tue 15 Dec — Packaging + demo video.** README, 2–4 screenshots/GIFs, demo video (max 3 min), upload 15 binary assets to GitHub. Fajar reviews the package. Do NOT submit until parent verifies the full package.
- [ ] **Wed 16 Dec — Submit.** Internal deadline 05:00 WIB; hard deadline 06:59 WIB. Submit to Superteam Earn after parent verification. Results 22 Dec.

## Fajar's action items
- None for Long Tail until 15 Dec (review the package). The team handles Day 3, QA, packaging, and submit.
- Do NOT click dashboard "Retry deployment" (re-runs the broken Git clone). Deploys go via Wrangler from the team.

## Reminders set (one-time, main chat)
- `long-tail-remind-day3-20261212` — Sat 12 Dec ~09:17 WIB.
- `long-tail-remind-qa-20261214` — Mon 14 Dec ~09:17 WIB.
- `long-tail-remind-package-20261215` — Tue 15 Dec ~09:17 WIB.
- `long-tail-remind-submit-20261216` — Wed 16 Dec 06:30 WIB (hard deadline 06:59 WIB).
- `btc-ledger-remind-20261211` — Fri 11 Dec ~09:17 WIB (BTC Ledger deadline 19:00 WIB, needs Fajar's PAT/repo decision).

## Related dates (other tracks, already reminded)
- Gnome Tavern Adena verification — Sat 12 Dec (reminder set).
- Gnome Tavern demo video + public repo — Tue 15 Dec (reminder set).
- Gnome Tavern submit target — Thu 17 Dec (reminder set); hard deadline Fri 18 Dec 08:00 WIB.
- BTC Ledger — Fri 11 Dec 19:00 WIB (reminder set above).
- Makoyo playbook — Thu 10 Dec 07:30 WIB (blocked, needs Fajar's plain-words go-ahead; no reminder set, do not re-dispatch without approval).
