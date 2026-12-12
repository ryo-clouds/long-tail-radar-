# Long Tail Radar — Superteam Submission Package

> **Status:** Siap copy-paste untuk packaging 12 Dec 2026. **Belum disubmit, belum diposting.**
> **Deadline:** 16 Dec 2026, 06:59 WIB.
> **Listing resmi (terverifikasi parent):** https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/
> **Snapshot data:** Angka utama berasal dari `BUILD2-REPORT.md`, snapshot **12 Dec 2026 (~09:53 WIB)**. QA final ~10:14 WIB (`QA-FINAL-20261212.md`) mengonfirmasi app/API live dan menunjukkan cohort sudah bergeser (7d pump-fun 0/54=0%; 30d pumpswap 1/19=5%, pump-fun 0/38=0%) karena window roll. Jangan campur dua snapshot dalam satu klaim; pilih snapshot final saat capture video/screenshot dan samakan semua teks.

---

## 0. Field verification status

### Terverifikasi dari listing publik (via parent)

- Live app link
- Public GitHub repo
- Demo video ≤3 menit, YouTube/Loom/X, viewable by anyone
- README dengan setup + `.env.example`
- "How CoinGecko API is used"
- "How Solana is used"
- 2–4 screenshots/GIFs
- Attribution
- Judging: usefulness / data / execution / Solana / design-demo; insight harus original, accurate, shareable

### Disebut secondary sources — BELUM terverifikasi dari listing publik

Siapkan jawabannya (sudah ada di dokumen ini), tapi konfirmasi field persisnya di form submit sebelum mengisi:

- [ ] Field project name / one-line description — **belum terverifikasi**
- [ ] Field "role of CoinGecko" (wording persisnya) — **belum terverifikasi**; isi dengan teks §6
- [ ] Field "Solana use" (wording persisnya) — **belum terverifikasi**; isi dengan teks §7
- [ ] Field X handles tim — **belum terverifikasi**; butuh handle dari Master Ryo (§13)

---

## 1. Track

```text
Analytics, Data & Media — Long Tail: a CoinGecko API Hackathon on Solana
```

## 2. Project title

```text
Long Tail Radar
```

## 3. One-liner

```text
Long Tail Radar tells you which new Solana tokens are surviving — and which launchpads keep killing them.
```

## 4. Short description

```text
Screeners rank new Solana tokens by hype. Long Tail Radar ranks them by survival: every pool gets a transparent 0–100 Survival Score (Alive / Fading / Dead) with the checkable numbers behind the verdict, plus a Launchpad Survival Leaderboard showing what share of each DEX/launchpad's pools are still alive after 7 and 30 days. Snapshot 12 Dec 2026: of 58 sampled pump-fun pools aged 7 days, 1 was Alive (2%); at 30 days, 0 of 36 pump-fun pools were Alive, and pumpswap was 1 of 21 (5%).
```

## 5. Long description

```text
Solana mints thousands of new tokens a day, and a generic screener answers the wrong question: "what is pumping right now?" Long Tail Radar answers the long-tail hunter's real question — "this token is new; is it actually surviving, or is it already dying?"

The Radar board lists new Solana pools ranked by Survival Score, not volume. The score is a transparent, published formula (volume persistence 30 / txn activity 20 / liquidity depth 20 / FDV-to-liquidity sanity 15 / pool age 15), with verdicts Alive (≥65), Fading (35–64), Dead (<35), and "Too thin to judge" below a $1,000 reserve floor. Every verdict ships with its top reasons naming checkable numbers — no black box, no "AI says so", and it is labelled as our calculation from CoinGecko data, not a CoinGecko rating and not financial advice.

The shareable finding is the Launchpad Survival Leaderboard: survival by DEX/launchpad at 48 hours, 7 days, and 30 days. The 7d/30d cohorts are sampled via CoinGecko's Analyst megafilter (pools created 168–192h / 696–720h ago, reserve ≥ $1,000, up to 3 pages per cohort, rows with n<5 hidden). Snapshot 12 Dec 2026: 7-day cohort n=60 sampled — pump-fun 1 Alive of 58 total (2%); 30-day cohort n=60 — pumpswap 1 of 21 (5%), pump-fun 0 of 36 (0%). Honest caveat, labelled in the UI: these rates are survival among pools still holding ≥$1k reserve at that age, so they are upward-biased versus all launches — and the Alive share is still near zero. That near-zero number, even under a generous sample, is the long-tail finding. A 7d/30d rate is never derived from 48h data; without an Analyst key those cohorts show as gated, not estimated.

Token detail pages show price, FDV/market cap, reserve (labelled as the liquidity proxy), multi-window volume/txns, an OHLCV chart, and — when the CoinGecko token /info payload reports them — holder count, top-10 holder share, GT Score, and mint/freeze authority. Snapshot example, 12 Dec 2026: LIANG scored 73 Alive in full mode, with 1,386 holders, top-10 share 29.64%, GT Score 68.94, and mint/freeze authority both "no". Fields the API does not return are shown as absent, never invented. Watchlist (localStorage, no account) and side-by-side compare of 2–3 tokens round out the triage workflow.

Engineering: Vite + React 19 + TypeScript SPA on Cloudflare Pages, with a server-side proxy (Pages Functions) so the CoinGecko key never reaches the browser. Caching, single-flight dedup, and stale-while-revalidate keep the demo from 429-ing in front of a judge; sample/gated states are labelled honestly when no key is wired. Test suite: 97/97 passing (snapshot 12 Dec 2026), typecheck/build/lint clean, and no API key or key header name in the client bundle.

No trading, no wallet connect, no price predictions, no fabricated data. Just a survival read on the Solana long tail, with the evidence one click away.
```

## 6. How CoinGecko API is used

```text
All data comes from the CoinGecko API (/onchain namespace, network solana), fetched server-side through our /api/* proxy on Cloudflare Pages Functions — the API key never reaches the browser and the frontend never calls CoinGecko directly.

- Radar lists: GET /onchain/networks/solana/new_pools, trending_pools, and pools — ranked server-side by Survival Score descending.
- Token/pool detail: GET /onchain/networks/solana/tokens/{address} and pools/{address}; holder count, top-10 share, GT Score, and mint/freeze authority come from GET /onchain/networks/solana/tokens/{address}/info (cached 1h; any failure degrades to lite mode, never fatal).
- Chart: GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}.
- Search: GET /onchain/search/pools — live with a key; without one, sample results are flagged via an X-Radar-Sample header and a UI banner.
- Launchpad Survival Leaderboard: 48h cohort from the new_pools feed; 7d/30d cohorts from the Analyst megafilter endpoint (GET /onchain/pools/megafilter, networks=solana, sort=pool_created_at_desc, reserve_in_usd_min=1000, pool-created windows 168–192h and 696–720h, up to 3 pages per cohort, deduped, rows with n<5 hidden). Without an Analyst key the 7d/30d cohorts are shown gated — never estimated from 48h data.
- Watchlist/compare refresh: batched GET /onchain/simple/networks/solana/token_price/{addresses}; SOL price via GET /simple/price?ids=solana.

Rate-limit safety: server-side cache (lists 60s, detail 30s pro / 60s demo, OHLCV 5 min, leaderboard 1h, token /info 1h), single-flight dedup, stale-while-revalidate, and 503 + Retry-After only when upstream fails with no cache. Works on a Demo key; the Analyst key swaps in by env var only (COINGECKO_API_KEY + COINGECKO_API_ENV), no code change.

Attribution: "On-chain data powered by GeckoTerminal" on on-chain views, "Data provided by CoinGecko" on market/price views, and "Powered by CoinGecko" in the footer.
```

## 7. How Solana is used

```text
Read-only Solana on-chain data via the CoinGecko API, with network=solana on every call. Tokens are identified by Solana mint address; every pool is a Solana DEX pool (e.g. pump-fun, pumpswap, Raydium, Meteora, Orca), and the Launchpad Survival Leaderboard groups survival by those Solana DEXes/launchpads. The product is Solana-only by design — no other network is queried.

No custom Solana program, no RPC calls, no wallet connection, no transactions or signing in v1. The Solana usage is the data itself: new-pool discovery, pool reserve/volume/txn trajectories, holder distribution, and mint/freeze authority for Solana tokens, turned into a survival verdict for long-tail research.
```

## 8. Links

```text
Live demo: https://long-tail-radar.pages.dev
GitHub repo: https://github.com/ryo-clouds/long-tail-radar-
Demo video: [TODO — paste YouTube/Loom/X URL after upload; must be viewable by anyone, ≤3:00]
```

> Catatan: live demo terverifikasi 12 Dec 2026 (~09:53 WIB, semua endpoint 200, tier pro, tanpa sample flag). Re-check URL + leaderboard sebelum submit; jangan klaim "live permanen" di form.

## 9. Screenshots / GIFs (2–4) — placeholder final

Ambil ulang dari build final setelah QA freeze, desktop 1440px (kecuali disebut), data live keyed (bukan sample banner). Nama file final:

| # | File placeholder | Scene | Caption (copy-paste) |
|---|---|---|---|
| 1 | `01-radar-board.png` | Radar board `/`, ranked by Survival Score, verdict badges terlihat | `Radar board: new Solana pools ranked by Survival Score, not volume.` |
| 2 | `02-leaderboard-7d-30d.png` | `/leaderboard`, section 7d + 30d dengan note window/reserve/n | `Launchpad Survival Leaderboard: 7d/30d Alive share by DEX (snapshot 12 Dec 2026 — pump-fun 1/58 = 2% at 7d, 0/36 at 30d; reserve ≥$1k sample, upward-biased).` |
| 3 | `03-token-detail.png` | Token detail full-mode (contoh snapshot: LIANG 73 Alive, holders/safety card) | `Token detail: Survival Score with checkable reasons, holders, top-10 share, GT Score, mint/freeze authority from CoinGecko token /info.` |
| 4 | `04-compare-watchlist.png` | `/compare` 2–3 token side-by-side (atau watchlist bila compare kosong) | `Compare 2–3 tokens on the same survival metrics; watchlist is localStorage-only, no account.` |

- [ ] 4 screenshot final terambil dari build yang sama dengan video — **BELUM**: screenshot existing 9 Dec pre-Build2, tidak menunjukkan 7d/30d rows/holders-safety, dan 768px tidak ada (`QA-FINAL-20261212.md`, `DEMO-ASSETS.md`)
- [ ] Angka di screenshot cocok dengan caption snapshot 12 Dec, atau caption diperbarui ke tanggal capture baru
- [ ] Screenshot ter-upload ke repo — **BELUM**: 28 binary existing absent dari remote; snapshot connector UTF-8-only, perlu GitHub web upload/fresh clone (`REPO-SECURITY-AUDIT-20261212.md`)
- [ ] Attribution CoinGecko/GeckoTerminal terlihat di minimal satu screenshot data surface

## 10. Demo video (≤3:00, target 2:45)

### Video title

```text
Long Tail Radar — Which new Solana tokens are actually surviving? | CoinGecko API Hackathon
```

### Video description

```text
Long Tail Radar ranks new Solana pools by survival, not hype. Every token gets a transparent 0–100 Survival Score (Alive / Fading / Dead) with the checkable numbers behind it, and the Launchpad Survival Leaderboard shows what share of each DEX/launchpad's pools are still alive after 7 and 30 days.

Snapshot shown in this video (12 Dec 2026): 7-day cohort n=60 sampled — pump-fun 1 Alive of 58 (2%); 30-day cohort n=60 — pumpswap 1 of 21 (5%), pump-fun 0 of 36 (0%). Rates are survival among pools still holding ≥$1k reserve at that age (upward-biased vs all launches) — labelled in the UI. Numbers move as cohort windows roll.

Live demo: https://long-tail-radar.pages.dev
GitHub: https://github.com/ryo-clouds/long-tail-radar-
Track: Analytics, Data & Media — Long Tail: a CoinGecko API Hackathon on Solana (Superteam Earn)

All data: CoinGecko API (on-chain data powered by GeckoTerminal), network solana, fetched server-side — the API key never reaches the browser. Survival Score is our calculation from CoinGecko data, not a CoinGecko rating and not financial advice. No trading, no wallet connect.
```

### Script + timestamp (total ≤2:45)

| Time | Scene | Narasi (voiceover) |
|---|---|---|
| 0:00–0:20 | Radar board, scroll pelan | "Solana launches thousands of tokens a day. Screeners tell you what's pumping. Long Tail Radar tells you what's surviving." |
| 0:20–0:50 | Radar board, highlight score + verdict + reasons | "Every new pool is ranked by a transparent Survival Score — volume persistence, txn activity, liquidity depth, FDV sanity, pool age. Alive, Fading, or Dead, with the exact numbers behind the verdict. No black box." |
| 0:50–1:25 | Leaderboard 7d/30d, zoom ke pump-fun/pumpswap rows + caveat note | "Here's the finding. Of 58 sampled pump-fun pools aged seven days, one was Alive — two percent. At thirty days, zero of thirty-six. Pumpswap: one of twenty-one. And this sample only counts pools still holding a thousand dollars of reserve, so it's biased upward. Even generously measured, the long tail mostly dies — and now you can see which launchpads it dies on." |
| 1:25–1:55 | Token detail (snapshot LIANG), holders & safety card, OHLCV | "Open any token for the evidence: reserve, multi-window volume, OHLCV, plus holder count, top-ten share, GT Score, and mint and freeze authority from CoinGecko's token info. If the API doesn't report a field, we show it absent — never invented." |
| 1:55–2:20 | Compare + watchlist, search | "Compare two or three tokens on the same survival metrics, keep a watchlist with no account, and search by symbol or mint. Sample or gated data is always labelled." |
| 2:20–2:45 | Footer attribution + board wide shot | "All data comes from the CoinGecko API on Solana, through a server-side proxy — the key never reaches the browser, and caching keeps the demo from rate-limiting. Ninety-seven of ninety-seven tests passing. Long Tail Radar: which new Solana tokens are surviving — and which launchpads keep killing them." |

> Aturan rekam: sebut "snapshot 12 Dec 2026" lisan atau overlay saat angka cohort tampil; bila capture di tanggal lain, perbarui angka + tanggal di narasi, deskripsi, dan caption screenshot bersamaan. Jangan rekam sample/mock mode.

## 11. X post draft (JANGAN posting tanpa approval Master Ryo)

```text
Screeners rank new Solana tokens by hype. We ranked them by survival. 🛰️

Long Tail Radar snapshot (12 Dec): pump-fun pools still Alive after 7 days — 1 of 58 (2%). After 30 days — 0 of 36. Even in a ≥$1k-reserve sample that's biased upward.

Transparent Survival Score + Launchpad Survival Leaderboard, built on @coingecko_api data for @superteam's Long Tail hackathon.

Live: https://long-tail-radar.pages.dev
Repo: https://github.com/ryo-clouds/long-tail-radar-
```

- [ ] Handle `@coingecko_api` dan `@superteam` dikonfirmasi persis sebelum posting (dari brief parent; verifikasi ejaan handle di X)
- [ ] Lampirkan screenshot leaderboard (§9 #2) saat posting
- [ ] Posting hanya atas approval eksplisit Master Ryo

## 12. Field checklist sebelum submit

- [ ] Track: Analytics, Data & Media (satu project, satu track)
- [ ] Title + one-liner (§2–3) — field-nya sendiri belum terverifikasi dari listing publik, siapkan untuk di-paste bila muncul
- [ ] Short + long description (§4–5)
- [ ] How CoinGecko API is used (§6)
- [ ] How Solana is used (§7)
- [ ] Live demo URL (§8) — dibuka ulang dan leaderboard/token/search dicek live (bukan sample) sesaat sebelum submit
- [ ] Public GitHub repo https://github.com/ryo-clouds/long-tail-radar- — dibuka tanpa login untuk memastikan public
- [x] README repo final: setup + `.env.example`, live demo + repo URL sudah masuk root/app README 12 Dec; URL video publik masih pending upload
- [ ] Binary assets (screenshot/logo/design/GIF/video draft) ter-upload ke GitHub — belum; route sah GitHub web upload/fresh clone
- [ ] Demo video ≤3:00 ter-upload YouTube/Loom/X, viewable by anyone (cek mode incognito), URL di-paste ke §8 + README
- [ ] 2–4 screenshots/GIFs final (§9) ter-attach
- [ ] Attribution tampil di app + disebut di §6
- [ ] Angka cohort/LIANG di semua teks cocok dengan snapshot terakhir yang diverifikasi; tanggal snapshot disebut; tidak ada klaim live permanen
- [ ] Tidak ada API key di repo/bundle (grep ulang sebelum submit)
- [ ] X handles tim terisi bila field-nya muncul (belum terverifikasi dari listing publik)
- [ ] Submit sebelum 16 Dec 2026 06:59 WIB; screenshot konfirmasi + submission ID dicatat

## 13. Yang persis butuh Master Ryo

1. **Akun Superteam Earn** — login dan akses form submit listing di atas (tim tidak submit atas nama Master Ryo).
2. **X handle tim** — handle persis untuk field X handles (bila muncul) dan untuk posting §11; konfirmasi juga ejaan `@coingecko_api` / `@superteam`.
3. **Upload demo video** — draft MP4 69,4 dtk siap di `demo/long-tail-radar-demo.mp4` (slideshow ber-caption, dilabeli jujur, bukan screen recording); lebih kuat bila screen-record live + voice. Upload ke YouTube/Loom/X dari akun Master Ryo, set viewable by anyone, kirim URL final untuk §8 + README. Script siap di §10.
4. **Approval posting X** — draft §11 tidak diposting tanpa go-ahead eksplisit.
5. **Klik submit final** — setelah parent memverifikasi package lengkap (live demo, repo public, video, screenshot, README) sebelum 16 Dec 2026 06:59 WIB.

---

*Sumber angka: `BUILD2-REPORT.md` snapshot 12 Dec 2026 — tests 97/97; 7d n=60, pump-fun 1/58 Alive = 2%; 30d n=60, pumpswap 1/21 = 5%, pump-fun 0/36 = 0%; caveat reserve ≥$1k upward bias; LIANG 73 Alive, holders 1,386, top-10 29.64%, GT Score 68.94, mint/freeze authority "no". Formula/endpoint: `DECISIONS.md` D1/D13/D16/D17, `SPEC.md`, `app/README.md`.*


## 14. Packaging status 12 Dec 2026 (coordinator)

- QA final: app/API PASS — 97/97, typecheck/build/lint clean, live trending/leaderboard/search/token/SOL 200, tier pro, no sample flags, attribution present, secret scan PASS.
- Draft assets: `app/screenshots/final/long-tail-radar-demo.gif` (960×540, 299 KB) dan `demo/long-tail-radar-demo.mp4` (69.4s, 1280×720 H.264, 1.9 MB), keduanya dari screenshot 9 Dec + kartu angka Build 2 dan dilabeli slideshow draft.
- Blockers sebelum siap-klik: fresh Build 2 screenshots 1440/768/390; binary upload ke GitHub; public video URL; X handles/approval; akun Superteam + klik submit Master Ryo.
