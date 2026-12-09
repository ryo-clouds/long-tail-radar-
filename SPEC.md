# Long Tail Radar — Product Spec

> **Competition:** "Long Tail: a CoinGecko API Hackathon on Solana" — Superteam Earn
> **Track:** Analytics, Data & Media (ONE project, ONE track — do not enter another track)
> **Deadline:** 15 Dec 2026, 23:59 UTC = **16 Dec 2026, 06:59 WIB**
> **Results:** 22 Dec 2026
> **Status:** Spec v1 — 9 Dec 2026, 22:17 WIB. Approved by Fajar ("gas", 9 Dec 2026 22:16 WIB).
> **Build rule:** No code in this task — spec and plan only. Build starts 10 Dec.

---

## Build 1 status (PM — 9 Dec 2026, 23:15 WIB; full plan in BUILD1-PLAN.md)

Day 0 delivered most of the Must scope a day early. Fresh verification
9 Dec ~23:10 WIB: `npm test` **32/32 passed**, `npm run build` clean.

| Must | Status |
|---|---|
| M1 Radar board (score-ranked) | **DONE** — sorts score desc; live keyless lists verified |
| M2 Survival Score + verdict | **DONE** — server formula canonical (D1), FE mock adapter unified, same weights/floor |
| M3 Token / pool detail + OHLCV | **IN PROGRESS** — UI built; OHLCV/detail key-gated (labelled sample until key wired) |
| M4 Launchpad Survival Leaderboard | **IN PROGRESS** — 48h cohort live by DEX; 7d/30d gated (needs Analyst key + megafilter) |
| M5 Watchlist + compare | **DONE** (mock) — live batch refresh check pending mock flip |
| M6 Rate-limit-safe data layer | **DONE** — proxy + Cache API + SWR + single-flight; 0 key/host matches in bundle |
| M7 Submission hygiene | **IN PROGRESS** — attribution + README done; repo public; live demo + video still to do |

**Key update:** Fajar's CoinGecko Analyst API key is now in the Secure Vault
(verified working). Wiring is Fajar's step: set `COINGECKO_API_KEY` **and**
`COINGECKO_API_ENV=pro` in the Cloudflare Pages dashboard. Repo is public at
`ryo-clouds/long-tail-radar-` (trailing hyphen). **Blockers:** mock mode defaults
on (`VITE_USE_MOCK=true` — must flip to `false` at deploy); local git (1 commit,
no remote) out of sync with GitHub (2 commits); binary assets
(`app/screenshots/*.png`, `app/public/logos/geckoterminal-icon.png`,
`design/*.png`, `design/*.figcraft`) are committed locally but **not on GitHub
yet** (text-only snapshot; `app/screenshots` path 404s) — binary-capable upload
needed at finalization. No live demo URL yet. **Verdict: on track for 15 Dec
packaging.**

---

## 1. Problem

Solana mints thousands of new tokens a day. A generic screener answers "what is
pumping right now?" — it sorts by 24h volume, which is hype, wash, and
pump-and-dump noise. It never answers the question a real long-tail hunter
actually has:

> **"This token is new. Is it actually surviving — or is it already dying?"**

Most new Solana tokens lose their liquidity within days. The death is visible
in the data (liquidity draining, volume collapsing across time windows,
transactions drying up) — but no screener surfaces it, because screeners rank
by the *current* number, not by the *trajectory*. The user who finds a token
on a screener has no idea whether they are early or already late to a corpse.

## 2. Target user

The **long-tail Solana hunter**: a retail researcher/trader who scans new
launches daily, has been rugged or caught a dead pool before, and wants a
5-minute triage before spending more time (or money) on a token. They are not
looking for another price chart — they want a **verdict**: alive, fading, or
dead, with the evidence one click away.

## 3. The ONE insight angle (why this wins)

**The Survival Lens.** Every new Solana token gets a *survival read*, not a
hype rank.

- A generic screener hides **decay**: it shows a token with $50k 24h volume
  and never says that volume was $800k at 5m and is collapsing, or that
  liquidity has halved since launch.
- Long Tail Radar ranks new pools by **survival quality** — liquidity
  retention, volume persistence across 5m → 1h → 6h → 24h, transaction
  activity, pool age, and FDV-to-liquidity sanity — and labels each token
  **Alive / Fading / Dead** with the numbers that justify the label.
- The shareable insight is the **Launchpad Survival Leaderboard**: which
  launchpads' tokens are still alive after 7 and 30 days, and which are
  graveyards. That is a finding people screenshot and share — exactly the
  track's lens ("is the insight original and accurate, and would people
  share it?").

**One-line pitch:** *Long Tail Radar tells you which new Solana tokens are
surviving — and which launchpads keep killing them.*

## 4. Feature list

### Must (ship or do not submit)

| # | Feature | What it does |
|---|---|---|
| M1 | **Radar board** | New Solana pools (24h / 7d) ranked by Survival Score, not volume. Columns: token, age, price, liquidity, volume (multi-window), txns, score, verdict (Alive / Fading / Dead). |
| M2 | **Survival Score + verdict** | Transparent, explainable score (0–100) from liquidity retention, volume persistence, txn activity, pool age, FDV/liquidity ratio. Every component shown; no black box, no "AI says so". |
| M3 | **Token / pool detail** | Price, FDV/market cap, liquidity, volume, txns, DEX, pool age, OHLCV chart, token security + holder data where the API returns it. Deep-linkable URL per token. |
| M4 | **Launchpad Survival Leaderboard** | Survival rate at 7d and 30d, grouped by launchpad/DEX. The shareable insight. A static snapshot is acceptable if live grouping is too slow — but the numbers must be real, computed from API data, never fabricated. |
| M5 | **Watchlist + compare** | Watchlist (localStorage, no login) + side-by-side compare of 2–3 tokens on the same survival metrics. |
| M6 | **Rate-limit-safe data layer** | Server-side proxy + cache (60s TTL for lists, 30s for detail). The demo must never 429 in front of a judge. Works on the Demo key; swaps to the Analyst key by env var only. |
| M7 | **Submission hygiene** | CoinGecko attribution on every data surface ("Data: CoinGecko API"), README with setup + `.env.example`, "How CoinGecko API is used", "How Solana is used", 2–4 screenshots, public repo, live demo, ≤3 min demo video. |

### Should (build if Must is green by 13 Dec)

| # | Feature |
|---|---|
| S1 | Filters: min liquidity, min pool age, DEX selector, verdict selector. |
| S2 | Search by token symbol, name, or contract address. |
| S3 | "Fading" movers: tokens whose verdict flipped Alive → Fading in the last 24h. |
| S4 | Share card: one-click copyable summary / OG-style image of a finding (e.g. a launchpad survival stat) for X. |
| S5 | Tokenized-asset corner: tokenized stocks/ETFs/commodities on Solana (CoinGecko covers them; a small dedicated view shows the long tail is not only memecoins). |

### Could (only if everything above is done and QA is green)

| # | Feature |
|---|---|
| C1 | Live trade stream via CoinGecko WebSocket (Analyst plan only). |
| C2 | Wallet PnL lookup (paste an address, see its long-tail holdings). |
| C3 | Email/X alerts when a watched token flips verdict. |

### Hard cut line

**Everything below the Must list is cut if Must is not fully working by end
of 13 Dec.** Should-items are built in S1 → S5 order and each is individually
droppable. Could-items are not started unless QA has signed off the Must set
with a full green run. No new feature work after 14 Dec 18:00 WIB — only
fixes, polish, packaging, and the demo video.

## 5. Data sources per feature

All data is CoinGecko API (`https://api.coingecko.com/api/v3`, `/onchain`
namespace, network `solana`). No other data source is core; anything else is
garnish and must not be load-bearing.

| Feature | Endpoint(s) | Notes |
|---|---|---|
| M1 Radar board | `GET /onchain/networks/solana/new_pools`, `GET /onchain/networks/solana/pools` | New pools = the long tail; top pools = baseline. Paginate, cache 60s. |
| M1/M2 Survival inputs | `GET /onchain/networks/solana/pools/{address}` (multi-window volume/txns/liquidity), `GET /onchain/networks/solana/pools/{address}/ohlcv/{timeframe}` | Volume persistence needs 5m/1h/6h/24h windows; OHLCV backs the chart + decay evidence. |
| M3 Detail | `GET /onchain/networks/solana/tokens/{address}`, `GET /onchain/networks/solana/tokens/{address}/pools`, `GET /onchain/simple/networks/solana/token_price/{addresses}` | Token metadata + all its pools + batched price (max 30 addresses on Demo). |
| M3 Security/holders | Token security + holder fields returned by the onchain token/pool payloads where available | Show only what the API returns; never invent a security verdict. |
| M4 Leaderboard | Same pool endpoints, aggregated by launchpad/DEX + pool creation time; **megafilter** (`/onchain/pools/megafilter`) if the Analyst key is available | Megafilter is an Analyst-exclusive endpoint — build the leaderboard WITHOUT it first; use it only as an accelerator if the key lands. |
| S2 Search | `GET /onchain/search/pools?query=...`, `GET /search?query=...` | — |
| S5 Tokenized assets | `GET /onchain/networks/solana/pools` filtered to tokenized-stock/ETF pools, or `/coins/markets` category filter | Small view; cut first if time is short. |
| C1 (Could) | CoinGecko WebSocket trade stream | Analyst plan only; never on the critical path. |

**Rate limits (verified 9 Dec 2026):**
- Demo (free) key: **30 calls/min, 10,000 calls/month**, header `x-cg-demo-api-key`.
- Keyless public API (no key): ~5 calls/min shared-IP — fallback only, not the demo path.
- Analyst plan (Fajar claims by 12 Dec 23:59 UTC): **500k calls, 500 RPM**, free until 31 Dec.
- Design rule: **server-side cache + batched calls** so one page load costs
  ≤ 3 upstream calls; never call CoinGecko from the browser directly.

**Solana usage (read-only, no custom program):** all Solana data arrives via
the CoinGecko onchain API (network `solana`, Solana DEX pools, Solana token
mints). No wallet connection required, no transactions, no program to deploy.
The README's "How Solana is used" section states this explicitly. This
satisfies "use Solana" per the listing ("Solana onchain data" counts).

## 6. Non-goals (explicit)

- **No trading / execution.** No swaps, no buy/sell buttons, no wallet
  connect, no transaction signing. Paper-trading views are out of scope.
- **No custom Solana program.** Read-only API integration only.
- **No price predictions, no financial advice.** Verdicts describe observed
  survival data; the UI says so in plain words.
- **No multi-chain.** Solana only. Other networks are a different product.
- **No social sentiment scraping, no Twitter/X data, no influencer tracking.**
- **No user accounts, no backend database.** Watchlist lives in localStorage;
  cache is in-memory on the server.
- **No reskin of the Long Tail Builder Kit.** The kit is reference only; the
  UI, scoring, and leaderboard are original.
- **No fabricated data.** Every number shown comes from the API or is a
  labelled computation over API data (the Survival Score formula is published
  in the README). Empty states say "no data", never a plausible-looking fake.

## 7. Tech sketch (for the build team, not a decision lock)

- **Stack:** Next.js (App Router, TypeScript) — same strongest stack as the
  team, fastest to a polished deploy. Server routes proxy CoinGecko (key
  stays server-side), in-memory cache with TTL.
- **Deploy:** Vercel or Cloudflare Workers (Fajar's Cloudflare is already
  proven for Gnome Tavern). Pick whichever the build team can ship fastest;
  decide on 10 Dec, do not re-litigate after.
- **Styling:** team frontend design skills apply (reference-first, anti-slop
  gate, FigCraft design before build where time allows — but a clean,
  dense, data-first dashboard is the priority over a marketing page).
- **Quality gates:** Superpowers TDD for the scoring logic (score function
  has unit tests with fixed fixtures before it ships); QA gates the final
  build; no green tests = no ship.

## 8. Day-by-day plan: 10 Dec → 16 Dec 06:59 WIB

Gnome Tavern runs in parallel (Adena verification Sat 12 Dec, demo video +
repo Tue 15 Dec, submit Thu 17 Dec). The build team is shared — Long Tail
gets the **morning/daytime build slots**; Gnome keeps its fixed milestones.
If a day collides, Gnome's dated milestone wins and Long Tail slips a
Should-item, never a Must-item.

| Day | Date (WIB) | Milestone | Owner / notes |
|---|---|---|---|
| Thu | **10 Dec** | **Spec lock + design.** SPEC.md frozen by noon. System Analyst: scoring formula + API call budget (≤3 calls/page). Frontend: FigCraft design of Radar board + detail view, shown to Fajar for review before build (standing anti-slop rule). Repo name confirmed to Fajar. | PM + SA + FE |
| Fri | **11 Dec** | **Build day 1 — data layer + Radar board.** Server proxy + cache, new-pools feed, Survival Score v1 with unit tests, Radar board rendering real data end-to-end. | BE + FE + QA |
| Sat | **12 Dec** | **Build day 2 — detail + leaderboard + watchlist/compare.** Token detail + OHLCV chart, Launchpad Survival Leaderboard, watchlist + compare. **Fajar action: claim the Analyst API key — form closes 12 Dec 23:59 UTC (= 13 Dec 06:59 WIB).** Gnome Adena verification is also today — Long Tail build pauses for it; expect a shorter build day. | Team (split) + **Fajar: claim key** |
| Sun | **13 Dec** | **Build day 3 — Should-items + hardening.** S1–S5 in order, each droppable. Swap in Analyst key if claimed (env var only, never committed). Cache/rate-limit stress test. **Hard cut: Must set must be fully working by end of day, or Should-items are dropped.** | BE + FE + QA |
| Mon | **14 Dec** | **QA day.** Full QA pass: real-data run, rate-limit behaviour, mobile + desktop, broken-pool/empty-state handling, attribution check, README draft. No new features after 18:00 WIB — fixes only. | QA gates |
| Tue | **15 Dec** | **Package day.** Public repo live (Fajar creates it — see §9), README complete (setup, `.env.example`, CoinGecko/Solana sections, 2–4 screenshots), live demo deployed, demo video recorded (≤3 min). **Gnome demo video + repo are also today — record Long Tail video in the morning, Gnome in the afternoon, or vice versa; do not let one eat the other.** Submit to Superteam Earn only after parent verification. | PM + FE + **Fajar: repo** |
| Wed | **16 Dec** | **Buffer + submit by 06:59 WIB.** Final parent verification, submission on Superteam Earn, confirmation screenshot + submission ID recorded. Deadline 06:59 WIB — treat 05:00 WIB as the internal deadline. | PM + coordinator |

## 9. GitHub repo

- **Primary name to ask Fajar to create: `long-tail-radar`**
  (owner: `ryo-clouds` → `github.com/ryo-clouds/long-tail-radar`)
- **Fallback if taken: `solana-long-tail-radar`**
- The GitHub connector cannot create repos — **Fajar must create it himself**
  (public repo). Ask him on 10 Dec so the repo exists before build day 1;
  code lives in `~/workspace/bounty-hunters/long-tail/` until then, then moves
  to the repo. **Never commit any API key** — `.env.example` only, real key in
  `.env.local` / deploy-platform env vars.

## 10. Risks and mitigations

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | **CoinGecko rate limits kill the demo.** Demo key is 30 calls/min, 10k/month; a judge clicking around (or the keyless 5/min fallback) 429s the product live. | High / High | Server-side proxy + 60s/30s cache; ≤3 upstream calls per page load; batched price calls; graceful degraded UI on 429 ("data refreshing, showing cached") instead of an error wall. Analyst key (500 RPM) swaps in by env var the moment Fajar's claim lands. Load-test the cache path on 13 Dec. |
| R2 | **6-day runway collides with Gnome Tavern final week.** Shared team; Gnome has fixed dated milestones (Adena 12 Dec, demo+repo 15 Dec, submit 17 Dec). Long Tail slips and ships a half-built board. | High / High | Hard cut line (§4): Must-only scope, Should-items droppable one by one, feature freeze 14 Dec 18:00 WIB. Mornings/daytime to Long Tail, Gnome's dated milestones are protected. If 13 Dec ends with Must incomplete, cut S-items and ship Must only — a polished Must-only product beats a sprawling broken one. |
| R3 | **Demo video becomes the bottleneck.** Video needs a finished, deployed, good-looking product + recording + editing; Gnome also needs a video on 15 Dec; one person (Fajar/parent) is the recorder. | Medium / High | Record Long Tail on the morning of 15 Dec against the 14 Dec QA-green build; keep the video simple (screen capture + voiceover, ≤3 min, script written on 14 Dec). If the build slips, record against the 13 Dec build — a video of a working Must-only product beats no video. Never let video wait for a Could-item. |
| R4 | **Analyst key claim missed.** Form closes 12 Dec 23:59 UTC (13 Dec 06:59 WIB) and only Fajar can claim it; without it, no megafilter and Demo-tier limits all week. | Medium / Medium | Product is designed to work fully on the Demo key (M4 leaderboard built without megafilter first). Flag the claim to Fajar on 10 Dec and again on 12 Dec morning; treat the key as a bonus, never a dependency. |
| R5 | **The "insight" bar is missed — judges see just another screener.** The track's lens is originality + accuracy + shareability; a volume-sorted table scores zero on it. | Medium / High | The Survival Score + verdict and the Launchpad Leaderboard ARE the product — they are Must-items M2/M4, not garnish. QA checks on 14 Dec include an explicit "would a stranger share this finding?" test on the leaderboard. If the leaderboard numbers are thin, the demo video leads with the survival story, not the table. |

## 11. Submission checklist (for packaging day, 15 Dec)

- [ ] Public GitHub repo (`long-tail-radar`) with README: setup, `.env.example`,
      "How CoinGecko API is used", "How Solana is used", 2–4 screenshots
- [ ] Live demo link (deployed, loads on Demo key, no key in client bundle)
- [ ] Demo video ≤ 3 min
- [ ] CoinGecko attribution on every data surface
- [ ] No API keys committed (grep before push); no fabricated numbers
- [ ] Track: Analytics, Data & Media only
- [ ] Submitted on Superteam Earn before 15 Dec 23:59 UTC / 16 Dec 06:59 WIB,
      only after parent verification; submission ID recorded
