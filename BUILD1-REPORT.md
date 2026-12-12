# Long Tail Radar — Build 1 Report (Coordinator)

> Build 1 close-out, 10 Dec 2026 ~23:30 WIB. All 6 web3 specialist roles
> reported. Nothing submitted to Superteam Earn. This report is the
> coordinator's synthesis; per-role detail lives in `BACKEND-BUILD1.md`,
> `FRONTEND-REPORT.md` (Build 1 section), `DATA-BUILD1.md`, `QA-BUILD1.md`,
> `BUILD1-PLAN.md`, `ARCHITECTURE.md`, and `DECISIONS.md` (D6–D15).

## 1. What Build 1 delivered

**Analyst key wired into dev/test — verified live end to end.**
- The vault surrogate works as `COINGECKO_API_KEY` in the local dev-server
  (`COINGECKO_API_ENV=pro`): Sentinel swaps the `hsurr:` surrogate for the
  real key on approved egress, so Node fetch works exactly like the Python
  helper. Verified 9 Dec 23:09 WIB (Backend) and re-verified by the
  coordinator on current code: token (Wrapped SOL) 200, search 200,
  OHLCV 200, no `sample` flag, `ohlcvGated: false`.
- **Key-gated endpoints now flow live (with a key):** token detail, OHLCV,
  search, top pools. Without a key they still serve labelled samples
  (fallback kept intact and re-verified). **With a key, nothing is mocked.**
- **Mapping fixes (TDD, real payloads):** `/top_pools` 404s even with a key
  → `top.ts` now uses `/pools?sort=h24_volume_usd_desc`; `mapTokenDetail`
  reads `total_reserve_in_usd` (not `reserve_in_usd`); `mapOhlcv` sorts bars
  ascending (live rows arrive newest-first). 6 real fixtures in
  `app/tests/fixtures/` (token detail ×2, OHLCV, search, top pools,
  megafilter). Real payload shapes recorded (no longer `[VERIFY]`): token
  detail carries h24-only `volume_usd` and `launchpad_details`, no
  `gt_score`; OHLCV rows newest-first.
- **Megafilter verified accessible** (HTTP 200, Analyst key): 7d/30d cohorts
  are samplable with corrected params (drop `checks=good_gt_score`,
  sort `pool_created_at_desc`, paginate ~3 pages/cohort). Not yet wired into
  the leaderboard route — Day-3 upgrade (D14).

**Frontend — tier-aware UI + search (M3, S2).**
- Token-detail OHLCV renders live bars when `ohlcvGated: false`; the gated
  empty state appears only on the genuinely keyless fallback. UI copy no
  longer claims "needs a key" when live data flows (new `tierCopy.ts`, TDD).
- Leaderboard 7d/30d gated copy fixed (it said "free tier" while tier was
  `pro`); rows now sum to n ("· 11 too thin to judge").
- **S2 search shipped:** `TokenSearch.tsx` on the board (debounced 400ms,
  min 2 chars, dropdown of 5). Verified in-browser ("bonk" → 5 results).
- Screenshots refreshed: `live-01`–`live-09` (keyed) + `mock-01/04/05/06`
  (keyless fallback) in `app/screenshots/`.

**Data — score + leaderboard validated on live data.**
- Score distribution on 55 live pools: Alive 17 (31%) · Fading 32 (58%) ·
  Dead 0 · Too thin 6 (11%). Sensible; no thin-liquidity hype scoring high.
  LIANG 79–94 Alive across snapshots (drift = real market movement, same
  formula). Frontend formula confirmed identical to server.
- Leaderboard math verified against an independent aggregation. Caveats:
  4 of 5 rows are n=1 — show `n` per row, caveat/hide n<5; pump-fun 0% is
  largely a formula prior, not a measured 48h survival rate.
- Proposals P1–P4 recorded (D12/D13): **P1 fixed** (negative
  `liquidityDepth` clamped at 0, both files, 11 tests). P2 approved for
  Day 3 (h1 as recent window). P3/P4 deferred.

**Docs — decisions D6–D15, deployment checklist.**
- `DECISIONS.md`: D6 finalized (probe outcome), D11 server-side score-desc
  sort, D12 P1 fix, D13 P2/P3/P4, D14 token-`/info` + megafilter leaderboard
  (Day 3), D15 search no-key sample flag (known limitation).
- `ARCHITECTURE.md` §6.4: verbatim Cloudflare dashboard checklist for
  Fajar (see §4 below).

## 2. Verification (fresh evidence, coordinator re-run 10 Dec ~23:25 WIB)

| Check | Result |
|---|---|
| `npm test` | **60/60 passed, 11 files, exit 0** (Day 0: 32/32; Backend 43/43; FE 45/45; QA 59/59; +1 D11 sort test) |
| `npm run typecheck:functions` | **exit 0 clean** (FE fixed the 2 pre-existing errors) |
| `npm run build` | **exit 0** — 328.44 kB JS / 101.75 kB gzip |
| `npm run lint` | **0 errors, 1 pre-existing warning** (unused import in `search.ts`) |
| Keyed E2E (fresh server, current code) | trending 20 entries, tier `pro`, no `sample`, scores sorted desc `[100,100,95,94,94,94,93,88,82,78,74,72,69,67,66,65,64,62,61,61]`; token LIANG 200, score 94 Alive, `ohlcvGated: false`, 7 real bars ascending; search "bonk" 20 results; leaderboard 200, 48h cohort, 7d/30d gated |
| No-key fallback | token/OHLCV/top serve labelled samples; invalid mint → 400; `tier: "none"` |
| 429 / stale | Post-TTL 429 → 200 STALE; no-cache 429 → 503 + `Retry-After`; amber banner wired |
| Security gates | `coingecko.com` in `src/` attribution-only; 0 `api.coingecko.com` in bundle; no `x-cg-*` values, no `VITE_COINGECKO_*`, 0 `CG-` in code/git log; 0 `hsurr:` anywhere; `.env` gitignored, no `.env` file; fixtures clean |

## 3. Must-item status (M1–M7)

| # | Status |
|---|---|
| M1 Radar board | Done (live keyless + keyed lists, score-desc sort server-side now) |
| M2 Survival Score + verdict | Done (unified formula, 60/60 tests, live-validated) |
| M3 Token detail + OHLCV | Done (live with key; chart renders real bars) |
| M4 Launchpad Leaderboard | Done for 48h cohort (live by DEX, honest window); 7d/30d = Day-3 upgrade |
| M5 Watchlist + compare | Done (mock); live batch-refresh check pending mock flip |
| M6 Rate-limit-safe data layer | Done (proxy + Cache API + SWR + single-flight, hygiene verified) |
| M7 Submission hygiene | In progress — attribution + README done, repo public; live demo + video still to do |

Should-items: S1 filters already existed; **S2 search shipped**; S3 blocked
(needs verdict-flip history the proxy doesn't keep); S4/S5 queued for the
13 Dec Should-day. Could-items not started (correctly).

## 4. Env vars + Cloudflare dashboard steps for Fajar

Exactly two variables, **production + preview**, in the Cloudflare Pages
dashboard (`long-tail-radar` project → Settings → Environment variables).
Verbatim checklist in `ARCHITECTURE.md` §6.4 — hand it to Fajar as written:

1. Open dash.cloudflare.com, sign in.
2. Workers & Pages → open the `long-tail-radar` Pages project.
3. Settings → Environment variables.
4. Under **Production**, add `COINGECKO_API_KEY` = the Analyst key from his
   email (whole key, no surrounding spaces). Do not paste it anywhere else.
5. Still under **Production**, add `COINGECKO_API_ENV` = `pro` (exactly,
   lowercase).
6. Switch to **Preview** and repeat steps 4–5 with the same two values.
7. Save.
8. **Redeploy** (env vars apply on the next deployment only).
9. Tell the team the redeploy is done; Backend verifies live token detail
   (no `sample`/`ohlcvGated` flags) and leaderboard still 200.
10. If sample data persists or 500s appear, check first that
    `COINGECKO_API_ENV` is exactly `pro` — `demo` sends the Analyst key to
    the wrong host and CoinGecko rejects it.

**Also still Fajar's step:** `VITE_USE_MOCK=true` is the build default — the
deployed demo must build with `VITE_USE_MOCK=false`, or it shows only the
2 mock pools (PM blocker B2).

## 5. Blockers / open items for the parent

1. **Repo: RESOLVED.** Public repo `ryo-clouds/long-tail-radar-`
   (trailing hyphen) exists, branch `main`, HEAD `fc79493`. Build 1 snapshot
   pushed by the coordinator (see §6).
2. **Binary assets NOT on GitHub yet.** 15 files (screenshots PNGs,
   `geckoterminal-icon.png`, `design/*.png`, `design/*.figcraft`) are in the
   local git commit but excluded from the text-only snapshot push (PM verified
   `tree/main/app/screenshots` → 404). They need a binary-capable upload
   (GitHub web UI or `create_or_update_file` with base64) at finalization
   (15 Dec). Flagged here as instructed.
3. **No live demo URL yet.** No Cloudflare Pages project deploy evidence in
   this workspace. Deploy is the 15 Dec packaging step (needs Fajar's env
   vars first, §4).
4. **Local git vs GitHub:** local repo has 1 commit (`835b5b1`), no remote;
   GitHub has 2 commits, HEAD `fc79493`. Reconciled for snapshot-push via
   the sync record (head verified = record head, no divergence). Do not
   force-push; local git history stays a separate line.
5. **Deferred to Day 3 (13 Dec):** P2 (h1 recent window), token `/info`
   wiring (full-mode score inputs), megafilter 7d/30d leaderboard
   (drop `good_gt_score`, sort `pool_created_at_desc`, paginate, minimum
   n=5). P3/P4 deferred with rationale in D13. S3 blocked (verdict-flip
   history). D15 search no-key sample flag = known limitation.
6. **Dev-server incident (QA, recorded):** while restarting the no-key test
   server, QA ran `pkill -f "dev-server.ts"`, which matched its own command
   line and killed the Backend's keyed dev-server on `:8790`. The
   coordinator's own cleanup later used the same pattern and stopped the
   FE's `:8792` server the same way. No dev servers are running now; no
   production impact (all verification evidence was already captured).
   Lesson: kill by exact PID, never `pkill -f` with a pattern that matches
   your own command line.
7. **Upstream pressure observed:** the board twice rendered from STALE cache
   with the correct amber banner while Backend verification + FE screenshots
   ran concurrently against the shared Analyst key. Watch before the demo
   video; the 500 RPM Analyst budget is ample for judging, but concurrent
   verification hammers it.

## 6. GitHub push (Build 1 snapshot)

- Repo `ryo-clouds/long-tail-radar-`, branch `main`, via the snapshot-push
  procedure (`/opt/hatch/connectors/github/references/snapshot-push.md`),
  reusing `~/workspace/bounty-hunters/long-tail.muse-github-snapshot-sync.json`.
- Pre-push checks: branch head `fc79493…` = sync-record head (no
  divergence); new paths confirmed absent remotely; manifest 91 files,
  all UTF-8, 817 KB (limit 16 MiB), no binaries, no sync record.
- New commit SHA: `64f50a126fb1c4eb7b1f55979abbe801f61777292087b4b144abb0bfa4eca68a`
  (verified on GitHub: `main` HEAD, message "Long Tail Radar — Build 1:
  Analyst key wired, live token detail/OHLCV/search, mapping fixes,
  tier-aware UI + search (60/60 tests)", 2026-12-09T16:27:15Z). Sync record
  updated (2 entries, 91 paths in the new entry).
- Binary assets excluded (see §5.2) — they are NOT in this commit.
