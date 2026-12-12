# Long Tail Radar — Timeline & Checklist

Product: Long Tail Radar (Analytics track, Superteam Earn / CoinGecko API Hackathon on Solana).
Live demo: https://long-tail-radar.pages.dev (deployed via Wrangler direct deploy; Git deploys are broken — repo is SHA-256 and Cloudflare cannot clone it. NEVER use dashboard Retry deployment; all deploys go via Wrangler with the stored Cloudflare token.)
Repo: ryo-clouds/long-tail-radar- (SHA-256; text-only snapshots via GitHub connector).
Hard deadline: Wed 16 Dec 2026, 06:59 WIB (15 Dec 23:59 UTC). Results 22 Dec 2026.

## Status (12 Dec 2026, packaging pulled forward)
- Build 2 LIVE with real CoinGecko data at https://long-tail-radar.pages.dev; fresh QA 97/97, typecheck/build/lint clean, live endpoints 200, tier pro, no sample flags (`QA-FINAL-20261212.md`).
- Master Ryo pulled packaging/submit prep forward on 12 Dec: submission copy/script (`SUBMISSION-PACKAGE.md`), draft GIF/video (`DEMO-ASSETS.md`), repo/security audit (`REPO-SECURITY-AUDIT-20261212.md`).
- Remaining blockers: fresh Build 2 screenshots 1440/768/390 (existing shots are 9 Dec pre-Build2), binary upload to GitHub via web/fresh clone (28 existing binaries + final assets; connector snapshot is UTF-8-only), public video upload URL, X handles/approval, and Master Ryo's Superteam submit click. Nothing submitted yet.

## Milestones
- [x] Day 0 (9 Dec) — spec, architecture, scaffold, 32/32 tests.
- [x] Build 1 (9 Dec) — Analyst key wired, live token detail/OHLCV/search, 60/60 tests, deployed live.
- [x] **Sat 12 Dec — Day 3 / Build 2** (pulled forward from 13 Dec for buffer). Deferred items: P2 (approved), token /info wiring, megafilter 7d/30d leaderboard (D14: drop good_gt_score, sort pool_created_at_desc, paginate, min n=5). D15 search sample-flag if fixable. Cron `long-tail-day3-work-20261212` dispatches the coordinator at ~09:00 WIB. Deploy via Wrangler after; verify live.
- [x] **Sat 12 Dec — packaging pulled forward.** QA final, submission package, draft demo assets, repo/security audit. Fresh screenshots + binary/video upload remain.
- [x] **QA + feature freeze pulled to 12 Dec.** App QA PASS; screenshot evidence FAIL until fresh Build 2 captures. Bug fixes only.
- [ ] **Packaging finish (ASAP, before submit).** Fresh 2–4 screenshots/GIF, public demo video URL, binary assets on GitHub, README video URL. Parent verifies full package.
- [ ] **Wed 16 Dec — Submit.** Internal deadline 05:00 WIB; hard deadline 06:59 WIB. Submit to Superteam Earn after parent verification. Results 22 Dec.

## Fajar's action items
- Review package; provide/confirm X handles; upload or approve upload of demo video; GitHub web-upload binaries if parent browser cannot; click Superteam submit after parent verification.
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
