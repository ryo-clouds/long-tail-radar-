# Long Tail Radar — Build 1 Plan (PM)

> **Owner:** Project Manager (web3 specialist role). Written 9 Dec 2026, ~23:15 WIB.
> **Competition:** "Long Tail: a CoinGecko API Hackathon on Solana" (Superteam Earn),
> track **Analytics, Data & Media**. Deadline **16 Dec 2026, 06:59 WIB**
> (internal deadline: 16 Dec 05:00 WIB).
> **Repo (public, exists): `ryo-clouds/long-tail-radar-`** — note the TRAILING hyphen.
> Verified live on GitHub 9 Dec 23:09 WIB: public, default branch `main`,
> created 2026-12-09T15:58:16Z, 2 commits, HEAD `fc79493`.
> **Do NOT submit anything to Superteam Earn** — submission only after parent
> verification. Nothing in this plan authorises a submission.

## 1. Build 1 scope

**Must-items M1–M7 first. Should-items (S1–S5) only if Must is green by end of
13 Dec. No new features after 14 Dec 18:00 WIB** — fixes, polish, packaging,
and the demo video only. Could-items (C1–C3) are not started unless QA signs
off the full Must set with a green run.

Day 0 (9 Dec) already delivered most of the Must scope ahead of schedule (see
§3). Build 1 is therefore **integration + key wiring + hardening + packaging**,
not a from-scratch build. The remaining real work is: wire the Analyst key into
the deployed proxy, flip the frontend off mock mode, verify the key-gated
endpoints live, run the QA gate, deploy the demo, record the video, and package.

## 2. Must-item checklist (status verified 9 Dec ~23:10 WIB, fresh evidence)

| # | Must-item | Status | Evidence / note |
|---|---|---|---|
| M1 | Radar board (ranked by Survival Score) | **DONE** (mock + live keyless lists) | Board renders, sorts `score` desc in every tab (`RadarTable.tsx:43`, `api.ts:40`). Live keyless: trending 20 entries, new feed live (BE verified 9 Dec 15:46). Remaining: end-to-end live check after mock flip. |
| M2 | Survival Score + verdict (transparent, 0–100) | **DONE** | Server formula canonical per DECISIONS.md D1 (volume-persistence 30 / txn 20 / liquidity 20 / FDV 15 / age 15, $1,000 floor, ≥65 Alive / 35–64 Fading / <35 Dead). FE mock adapter now uses the SAME weights/floor — verified in `app/src/lib/survivalScore.ts` (30/20/20/15/15, `LIQUIDITY_FLOOR_USD = 1000`). `npm test` 32/32 incl. 4 frontendSurvivalScore tests. |
| M3 | Token / pool detail (+ OHLCV chart, deep-linkable) | **IN PROGRESS** | UI + routes built (`/token/:mint`); proxy route live. OHLCV + full detail are **key-gated**: without a key they serve labelled sample / `ohlcvGated: true`. Unblocks the moment the Analyst key is set in the Pages env (no code change). |
| M4 | Launchpad Survival Leaderboard (7d + 30d) | **IN PROGRESS** | 48h cohort by DEX live (cached 1h, honestly labelled; `sevenDayGated`/`thirtyDayGated: true`). 7d/30d needs the Analyst key + megafilter — build the leaderboard WITHOUT megafilter first (done), use megafilter only as an accelerator once the key lands. Never present a 7d/30d number computed from 48h of data. |
| M5 | Watchlist + compare (localStorage, 2–3 tokens) | **DONE** (mock) | Routes `/watchlist`, `/compare` built; localStorage max 20 mints; empty states screenshotted. Remaining: live batch refresh check after mock flip. |
| M6 | Rate-limit-safe data layer (proxy + cache) | **DONE** | Proxy in `app/functions/` (Cache API primary + in-memory fallback, SWR, single-flight, 503 + Retry-After, `X-Radar-Cache` / `X-Radar-Data-As-Of` headers). Verified live keyless 9 Dec. Hygiene verified fresh: **0 matches** for `api.coingecko.com` in the built bundle; no key material anywhere; `.env`/`.env.local` gitignored. Remaining: re-verify the key-gated endpoints with the Analyst key. |
| M7 | Submission hygiene (attribution, README, screenshots, repo, demo, video) | **IN PROGRESS** | Attribution on every data surface (CoinGecko + GeckoTerminal, footer "Powered by CoinGecko"). `app/README.md` complete (all §9 sections). 9 screenshots exist locally in `app/screenshots/`. Repo public on GitHub. **Not yet done:** live demo URL, demo video (≤3 min), screenshots re-taken from the deployed URL, submission. |

**Day-0 verification (re-run fresh by PM, 9 Dec ~23:10 WIB):** `npm test` **32/32
passed** (6 files), `npm run build` clean (326.51 kB JS / 101.32 kB gzip).

## 3. Per-role assignments (Build 1, 10–15 Dec)

| Role | Owns | Done (Day 0) | Remaining |
|---|---|---|---|
| **PM (me)** | SPEC.md status, this plan, packaging checklist, coordination, conflict/blocker flags to the coordinator | SPEC v1, DECISIONS D1–D5 recorded, this plan | Daily Must-status tracking; 15 Dec packaging; submission packet assembly (no submit without parent verification) |
| **System Analyst** | ARCHITECTURE.md, stack/cache/TTL/contract decisions | Stack (Vite + React 19 + TS, Cloudflare Pages), Cache API, 30s pro / 60s demo TTLs, flat `/api/radar/*` contract, canonical root `app/` — all settled and recorded | Megafilter plan for M4 7d/30d once the key lands; keep the contract flat; no re-litigation of settled decisions |
| **Data Analyst** | Survival Score formula, leaderboard cohort definitions, README score section | Formula defined + unified (D1); lite-mode rules; 48h-cohort honesty rules | Verify live scored numbers match mock after the key lands (LIANG must agree both sides); confirm leaderboard window labelling; check the README score description against the shipped formula |
| **QA** | Test gate (ARCHITECTURE §11), 14 Dec full pass | No separate QA report filed yet — **flagged**: QA owns the 14 Dec gate, nothing to sign off before then | 14 Dec: real-data run, 429/stale behaviour, mobile + desktop, broken-pool/empty states, attribution check, key-hygiene grep, "would a stranger share this?" test on the leaderboard |
| **Frontend Programmer** | UI, routes, mock adapter, design, screenshots | Full Must-scope UI built + verified (mock); FigCraft design in `design/` (review gate open — see §5); 9 screenshots | Flip path off mock (see blocker B2); OHLCV chart wiring once the key lands; re-take screenshots from the deployed URL; video support |
| **Backend Programmer** | Proxy, cache, Survival Score (server), API contract | Proxy complete + live-verified keyless; server score canonical; mock adapter for gated endpoints | Re-verify gated endpoints (token, OHLCV, search, top) with the Analyst key; record the real OHLCV/detail payload shapes (currently defensive-mapped, `[VERIFY]`); monthly-guard KV is a stretch — drop if time is short |

## 4. Blockers & decisions needed

| # | Blocker / decision | Impact | Owner / next step |
|---|---|---|---|
| **B1** | **Analyst key wiring is Fajar's step.** The key is now available in the Secure Vault (custom.coingecko, verified working — value never printed, never asked for). It is NOT yet in the deployed proxy. | M3/M4-full/M6-gated endpoints stay on labelled sample data until wired. | **Fajar** sets in the Cloudflare Pages dashboard (production + preview): `COINGECKO_API_KEY=<key>` **and** `COINGECKO_API_ENV=pro` (pro → `pro-api.coingecko.com` + `x-cg-pro-api-key`; leaving it at `demo` would send the Analyst key to the wrong host/header). No code change needed. Flag again on 10 Dec morning; key-claim risk R4 is now closed, wiring risk remains. |
| **B2** | **Mock mode is the build default.** `VITE_USE_MOCK=true` in `.env.example` and `api.ts` defaults to mock unless the flag is `false`. | If deployed as-is, the live demo shows only the 2 recorded mock pools (LIANG / CHAROC) — judges would see sample data, not the product. | **Frontend/Backend, at deploy time:** set `VITE_USE_MOCK=false` in the Pages build environment (or ship a `.env.production`). Verify the deployed board shows live lists, not the "Sample data" banner. QA to check this explicitly on 14 Dec. |
| **B3** | **Local git is out of sync with GitHub.** Local workspace: 1 commit (`835b5b1`), clean, **no remote configured**. GitHub `ryo-clouds/long-tail-radar-`: **2 commits**, HEAD `fc79493`. | A final push from this workspace could diverge/overwrite; the push history must be reconciled before packaging. | **PM + coordinator, before 15 Dec:** add the remote, fetch, compare trees, and decide the single source of truth for the final push. Do not force-push without the coordinator's say-so. |
| **B4** | **Binary assets are NOT on GitHub yet.** Locally the binaries ARE committed (15 files: `app/screenshots/*.png`, `app/public/logos/geckoterminal-icon.png`, `design/*.png`, `design/*.figcraft`), but GitHub shows a text-only snapshot: root listing has no `design/` directory, and `tree/main/app/screenshots` returns **404** (verified 9 Dec 23:10 WIB). | README screenshots + design assets will be missing from the submitted repo unless a binary-capable upload happens at finalization. | **Packaging day (15 Dec):** push the binaries with a binary-capable upload (git push from a checkout that includes them, after B3 reconciliation). Verify on GitHub afterwards: `design/` present, `app/screenshots/` present, logo present. |
| **B5** | **No live demo URL yet.** `wrangler.toml` names the Pages project `long-tail-radar`, but no deploy evidence exists in this workspace. | M7 cannot close; the video must be recorded against the deployed URL. | **Backend/Frontend, 11 Dec:** create/link the Cloudflare Pages project from the repo, deploy the scaffold, set env vars (B1), confirm the URL loads with no key in the bundle. |
| **B6** | **No separate QA or Data Analyst report files yet.** Only `BACKEND-REPORT.md` and `FRONTEND-REPORT.md` exist; SA work lives in `ARCHITECTURE.md`. | No independent QA sign-off exists before the 14 Dec gate — acceptable now, but the gate must produce a written report. | **QA:** file a QA report on 14 Dec (pass/fail per ARCHITECTURE §11 item). **Data Analyst:** confirm the live-vs-mock score agreement in writing once the key lands. |

**No other blockers.** No repo blocker (repo exists, public), no key-existence
blocker (key in Vault), no formula conflict (D1 settled, verified unified),
no sort bug (D2 fixed, verified), no stack conflict (D3/D4 settled).

## 5. Open review gates (not blockers, but must close before the video)

1. **FigCraft design review** (Frontend report §1): design direction shown for
   coordinator/parent review; the auto-layout table columns run together in the
   FigCraft render (known artifact — the code build renders correctly, see
   `app/screenshots/01-radar-board.png`). Treat the gate as open until the
   coordinator signs off; direction changes land in the `.figcraft` file first.
2. **CoinGecko logo source** (Frontend report §5.1): current `coingecko.svg` is
   the cryptocons open-source gecko mark (pre-2025 design), not the official
   Brand Kit SVG (Drive folder needs a Google-signed-in download). Swap is a
   1-file change if the official asset becomes available — nice-to-have, not
   a Must.
3. **Demo-video script** (write on 14 Dec): screen capture + voiceover, ≤3 min,
   leads with the survival story / leaderboard, not the table.

## 6. Risks (from SPEC §10, updated for Day-0 state)

| # | Risk | Status 9 Dec 23:15 WIB |
|---|---|---|
| R1 | Rate limits kill the demo (Demo 30/min; keyless flaky — sandbox saw 401s when the shared-IP quota exhausted) | **Mitigated by design** (proxy + cache + SWR + single-flight); residual risk closes when B1 (Analyst key, 500 RPM) lands. Deployed demo must have at least a Demo key — never demo keyless. |
| R2 | 6-day runway collides with Gnome Tavern final week (Adena Sat 12 Dec, demo+repo Tue 15 Dec, submit Thu 17 Dec) | **Live.** Long Tail takes morning/daytime slots; Gnome's dated milestones win on collision; Long Tail slips a Should-item, never a Must-item. 15 Dec is a shared video day — record Long Tail in the morning, Gnome in the afternoon (or vice versa); do not let one eat the other. |
| R3 | Demo video becomes the bottleneck | **Open.** Script on 14 Dec, record 15 Dec morning against the 14 Dec QA-green build. If the build slips, record against the 13 Dec build — a video of a working Must-only product beats no video. |
| R4 | Analyst key claim missed (form closed 12 Dec 23:59 UTC) | **CLOSED — key exists in the Secure Vault.** Replaced by wiring risk B1 (Fajar's dashboard step). |
| R5 | "Insight" bar missed — judges see just another screener | **Guarded.** Survival Score + verdict (M2) and the Launchpad Leaderboard (M4) are Must-items, not garnish. QA's 14 Dec pass includes the explicit "would a stranger share this finding?" test. |

## 7. Day-by-day (10–16 Dec, WIB) — Build 1 execution

| Day | Date | Milestone | Notes |
|---|---|---|---|
| Thu | **10 Dec** | Spec lock + design review + key-wiring ask | SPEC frozen by noon. Coordinator signs off FigCraft direction. **Flag B1 to Fajar** (set key + `COINGECKO_API_ENV=pro` in Pages). Pages project created (B5). |
| Fri | **11 Dec** | Integration day — proxy + live data end-to-end | Mock flip path (B2) proven in a preview deploy; gated endpoints re-verified with the key; DA confirms live-vs-mock score agreement. |
| Sat | **12 Dec** | Detail + leaderboard + watchlist/compare live | Token detail + OHLCV live; leaderboard 48h live, megafilter evaluated for 7d/30d. **Gnome Adena verification is today — short Long Tail day; expect a split team.** |
| Sun | **13 Dec** | Should-items (S1→S5 in order, each droppable) + hardening | Cache/rate-limit stress test. **Hard cut: Must set fully working by end of day or Should-items are dropped.** |
| Mon | **14 Dec** | QA day | Full QA pass + written QA report (ARCHITECTURE §11). **No new features after 18:00 WIB** — fixes only. Video script written. |
| Tue | **15 Dec** | **Package day** | Reconcile git (B3), push binaries (B4), README complete with live demo URL + screenshots from the deployed URL, live demo verified, **video recorded (Long Tail morning / Gnome afternoon)**. Gnome demo+repo also today. Submit only after parent verification. |
| Wed | **16 Dec** | Buffer + submit by **06:59 WIB** | Final parent verification; submit on Superteam Earn; **internal deadline 05:00 WIB**; record submission ID + confirmation screenshot. |

## 8. Packaging readiness for 15 Dec

| Item | Status | Note |
|---|---|---|
| Public repo `ryo-clouds/long-tail-radar-` (trailing hyphen) | ✅ | Public, `main`, 2 commits on GitHub. Still needs: git reconciliation (B3) + binary upload (B4). |
| README (setup, `.env.example`, CoinGecko/Solana sections, score formula) | ✅ content | `app/README.md` complete; root `README.md` points at it. Still needs: live demo URL + video link filled in. |
| 2–4 screenshots | ⚠️ local only | 9 screenshots in `app/screenshots/` (mock + live-proxy). Must re-take from the deployed URL and push the binaries (B4). |
| Live demo (deployed, loads on the key, no key in bundle) | ❌ | Pages project not yet deployed from this workspace (B5); mock flip (B2) + key wiring (B1) are prerequisites. |
| Demo video ≤ 3 min | ❌ | Script 14 Dec, record 15 Dec morning. |
| CoinGecko attribution on every data surface | ✅ | Verified in UI + footer; QA re-checks 14 Dec. |
| No keys committed | ✅ | Grep-verified fresh (0 matches in bundle; `.env` gitignored; `.env.example` names only). Re-grep before the final push. |
| No fabricated numbers | ✅ | Sample data is labelled; empty states say "no data"; leaderboard windows labelled honestly. |
| Track: Analytics, Data & Media only | ✅ | One project, one track. |
| Submission | ❌ (not yet — correct) | Only after parent verification, before 16 Dec 06:59 WIB (internal 05:00 WIB). |

**Verdict: ON TRACK for 15 Dec packaging.** The Must scope is largely built
a day early; the remaining work is integration, one Fajar dashboard step (B1),
one deploy step (B5), and the binary push (B4). The critical path is
**B1 → B5 → B2 → QA (14 Dec) → video + package (15 Dec)**. Nothing on that
path is blocked except Fajar's two env vars, and the product remains submittable
on the Demo tier even if the Analyst key wiring slips — M4 7d/30d would stay
gated, but no Must-item depends on the Analyst key.

## 9. Coordination notes

- **Role reports read for this plan:** `BACKEND-REPORT.md` (10 Dec build,
  verified), `FRONTEND-REPORT.md` (9 Dec 22:30 WIB), `ARCHITECTURE.md`
  (incl. Day-1 decisions 1–7), `DECISIONS.md` (D1–D5), `API-RESEARCH.md`.
  **No separate System Analyst / Data Analyst / QA report files exist yet**
  (see B6) — their work is embedded in ARCHITECTURE.md and the code.
- **Conflicts found:** none open. D1 (formula) and D2 (sort) were conflicts on
  Day 0; both are decided and verified fixed. Stack/cache/TTL/contract
  divergences are settled (D3/D4) and recorded in ARCHITECTURE.md.
- **Gnome Tavern non-interference:** Gnome keeps Adena (Sat 12 Dec), demo+repo
  (Tue 15 Dec), submit (Thu 17 Dec). Long Tail does not block Gnome work; on
  collision days Gnome's dated milestone wins and Long Tail drops a
  Should-item.
- **Standing rules honoured:** no submission without parent verification;
  no key in chat, files, or bundle; no fabricated data; FigCraft design shown
  for review before the build is treated as final.
