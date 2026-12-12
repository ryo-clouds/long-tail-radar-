# Long Tail Radar — System Analyst Spec, Day 3 / Build 2

> SA pass, 12 Dec 2026. Sources: DECISIONS.md D14–D16, ARCHITECTURE.md
> §4.1/§4.4/§4.5/§5.2/§5.4/§6.3, `app/src/lib/types.ts`,
> `app/functions/lib/contract.ts` + `types.ts`, BACKEND-BUILD1.md §2,
> DATA-BUILD1.md §4. **Spec only — no code edited by this pass.**
> D16 is the contract-change authority per D7. Items marked
> **[D16-AMBIG]** are places where D16 is silent or self-tensioning;
> this spec picks one exact behaviour and flags it for coordinator
> confirmation rather than leaving it to the builder.

## 0. Scope of Build 2 (three contract extensions, nothing else)

1. Token `/info` → `TokenDetail.holders` / `safety` + full-mode score.
2. Megafilter 7d/30d cohorts → `LeaderboardResponse` new fields.
3. Search no-key sample → `X-Radar-Sample: true` header, surfaced by FE.

Plus P2 mechanics (D16 last bullet, D13): persistence recent window
= h1, identical in both `survivalScore.ts` files. Formula weights,
floor ($1,000), thresholds (65/35) unchanged (D1).

Hard rules carried over: flat shapes only (D7); never a 7d/30d number
from 48h data (D9/D14/D16); never invent a missing input (ARCH §4.4);
key server-side only, env-var wiring unchanged (D6/D10).

---

## 1. Exact contract diff

### 1.1 `app/src/lib/types.ts` — `TokenDetail`

Current (v1, reserved fields):

```ts
holders: null
safety: null
```

Build 2:

```ts
/** From live token /info only; null on no-key / /info failure (lite mode). */
holders: { count: number | null; top10SharePct: number | null } | null
/** Authorities are upstream strings verbatim ("no" = none/renounced);
 *  never coerced to boolean. */
safety: {
  gtScore: number | null
  mintAuthority: string | null
  freezeAuthority: string | null
} | null
```

Presence semantics **[D16-AMBIG — D16 does not define partial data]**:

- `/info` not called (no key) or failed/malformed → `holders: null`
  **and** `safety: null`, `scoreLite: true`. Never fatal; token
  response is still 200 if the detail call succeeded.
- `/info` 200 → each object is non-null **iff at least one of its
  fields is non-null**; otherwise that object is `null`. (Avoids an
  empty safety panel when upstream returns an all-null payload.)
  Individual missing fields stay `null` inside a present object —
  FE renders "not reported", never 0.
- `scoreLite: false` iff the score was recomputed with
  `gtScore != null || top10SharePct != null` (OR — see §2.3 flag).

### 1.2 `app/src/lib/types.ts` — `LeaderboardResponse`

Current: `{ rows, window, asOf, sample?, sevenDayGated, thirtyDayGated }`.
Build 2 adds exactly six optional fields (D16):

```ts
sevenDayRows?: LeaderboardRow[]      // same row shape as 48h rows, unchanged
thirtyDayRows?: LeaderboardRow[]
sevenDayPools?: number               // cohort n sampled (see §3.3)
thirtyDayPools?: number
sevenDayNote?: string                // honest labelling, see §3.4
thirtyDayNote?: string
```

`LeaderboardRow` is **unchanged**: `{ dex, alive, fading, dead, total,
survivalPct }`, `total = alive+fading+dead+tooThin`,
`survivalPct = alive/total*100`. (The internal server row's
`tooThin`/`medianScore` stay internal, as today.)

Presence semantics **[D16-AMBIG — "48h rows only" vs notes]**.
D16 says no-key/Demo/megafilter-failure → "gated true, 48h rows only",
yet also adds note fields for "honest labelling". Exact resolution:

| Cohort outcome | `*Rows` | `*Pools` | `*Note` | `*Gated` |
|---|---|---|---|---|
| Success, ≥1 row survives n≥5 | present, non-empty | present | present | **false** |
| Success, 0 rows survive (empty cohort or all DEX rows n<5) | present, `[]` | present (0..60) | present, explains small sample | **true** |
| Not attempted (no key / Demo) or megafilter failure | **absent** | **absent** | present, explains why gated | **true** |

Rationale: `*Pools` presence is the FE's only signal distinguishing
"Analyst key present but sample too small" from "needs Analyst key"
(see flag F2, §6). `sevenDayGated`/`thirtyDayGated` flip false
**only** when the corresponding rows array is non-empty (D16,
verbatim). The two cohorts are independent: one may be live while
the other is gated.

### 1.3 Search — `X-Radar-Sample` header (D15 → D16)

- Route `GET /api/radar/search?q=` response body is unchanged
  (flat `RadarEntry[]`, relevance order, D11).
- **No-key sample branch only:** response carries header
  `X-Radar-Sample: true` (exact name, exact lowercase value).
- Keyed/live branch and all error responses: header **absent**
  (not `false`).
- Existing headers on every response unchanged:
  `X-Radar-Cache: HIT|STALE|MISS`, `X-Radar-Data-As-Of: <ISO>`,
  `Cache-Control: no-store`.
- Implementation note (not code): `radarHeaders()`/`jsonResponse()`
  in `functions/lib/radar.ts` currently accept no extra headers —
  they need an optional extra-headers parameter. Same-origin fetch
  can read the header; no CORS exposure needed.
- FE: `getJson()` in `src/lib/api.ts` discards headers today, and
  `api.search()` returns `Promise<RadarEntry[]>`. Surfacing the flag
  therefore requires an **internal FE type change**, e.g.
  `search(q): Promise<{ entries: RadarEntry[]; sample: boolean }>`
  with callers updated. In `VITE_USE_MOCK` mode there is no proxy
  and no header: FE must report `sample: true` locally (mock search
  is sample data). **[D16-AMBIG: D16 says "FE surfaces it" but does
  not name the FE shape; the proxy contract above is the binding
  part.]**

### 1.4 Server-internal types (`app/functions/lib/types.ts`)

No FE-visible change, but the builder needs one internal shape.
Recommended (name free, fields exact):

```ts
export interface TokenInfo {
  gtScore: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  holderCount: number | null;
  top10SharePct: number | null;
}
```

`contract.ts::toTokenDetail(detail, ohlcv, ohlcvGated, sample)`
gains the info (or the derived `holders`/`safety` + recomputed
score fields) as an added parameter; its hardcoded
`holders: null, safety: null` and the stale comment ("no verified
CoinGecko payload contains them") must be replaced.
`contract.ts::toLeaderboardResponse` must stop hardcoding
`sevenDayGated: true, thirtyDayGated: true` and instead map the
cohort outcomes per §1.2. Header comments in `contract.ts`
listing the flat shapes must be updated to the Build 2 shapes.

---

## 2. Upstream token `/info`

### 2.1 Endpoint and verified shape (BACKEND-BUILD1.md §2)

```
GET {base}/onchain/networks/solana/tokens/{mint}/info
```

Verified live once (LIANG, Pro host, Analyst key): HTTP 200 with

| Upstream field | Verified value/type | Maps to |
|---|---|---|
| `gt_score` | `71.43` (number) | `safety.gtScore`, score input |
| `mint_authority` | `"no"` (string) | `safety.mintAuthority` verbatim |
| `freeze_authority` | `"no"` (string) | `safety.freezeAuthority` verbatim |
| `holders.count` | `1678` (number) | `holders.count` |
| `holders.distribution_percentage.top_10` | `"28.6068"` (**string**) | `holders.top10SharePct` (parsed number), score input |

Also present upstream, **not** in the D16 contract — do not surface
in Build 2: `gt_score_details`, `is_honeypot`, `categories`,
socials, `developer_holding_percentage`,
`distribution_percentage.{"11_20","21_40",rest}`,
`holders.last_updated`.

**[GAP — flag F4, §6]** BACKEND-BUILD1 §2 records field names but
not the envelope nesting, and no `/info` fixture was saved (the six
fixtures in `app/tests/fixtures/` do not include one). The token
detail payload nests under `data.attributes`; whether `/info` does
the same is unrecorded. Builder must: unwrap defensively
(`data.attributes ?? data`), add a fixture in the recorded shape,
and live-verify one mint after wiring. Do not assume nesting.

### 2.2 Mapping rules (never invent)

- `gt_score`: finite number in [0, 100] → value; anything else
  (missing, non-numeric, out of range) → `null`. No clamping —
  an out-of-range value is unreported, not corrected.
- `top_10`: string (or number) parseable to finite in [0, 100] →
  that number (keep full precision, e.g. `28.6068`; FE formats).
  Else `null`.
- `holders.count`: finite number ≥ 0 → integer value; else `null`.
- Authorities: non-empty string → verbatim (`"no"` stays `"no"`);
  missing/empty/non-string → `null`. FE copy interprets `"no"` as
  none/renounced and any other string as a present authority shown
  verbatim; FE must not treat unknown strings as safe.
- Malformed body (non-object, no recognisable fields) → whole
  `/info` treated as failed: `holders/safety = null`, lite mode.

### 2.3 Full-mode score recompute

Existing formula already supports the inputs
(`SurvivalScoreInput.gtScore/top10HolderSharePct`, both
`survivalScore.ts` files): adjustments gtScore <40 → −5, ≥70 → +3;
top10 >50% → −8, >80% → −15; then $1,000-floor cap 50, clamp
0–100, thresholds unchanged. Mode is `"full"` when
`top10 != null || gtScore != null`.

- **[D16-AMBIG — flag F1]** D16: "When gtScore/top10 present,
  recomputes in full mode." The slash reads as AND; the shipped
  code (both files, D1-identical) is OR. This spec keeps **OR**
  (either input alone adjusts and flips `scoreLite: false`).
  Coordinator to confirm; switching to AND would be a formula
  change needing its own decision.
- Recompute inputs: the **top pool's** inputs exactly as
  `mapPool` scored them (reserve, FDV, volume, txns, age) **plus**
  gtScore/top10. Do **not** substitute the token-aggregate
  `total_reserve_in_usd` that the contract layer displays —
  otherwise the same pool scores differently on the board (lite,
  pool reserve) and the detail page for a non-safety reason, and
  the floor verdict could flip between views. Only
  `score/verdict/reasons/scoreLite` on the returned `TokenDetail`
  change; list/search scores stay lite (no `/info` per row —
  call budget, ARCH §5.3).
- No top pool (`topPools` empty): there are no base inputs to
  recompute from. `holders`/`safety` still populate from `/info`,
  but score stays the current fallback (0 / "Too thin to judge" /
  `scoreLite: true`). **[D16-AMBIG: literal D16 would flip
  `scoreLite: false` whenever gt/top10 present; that would label a
  data-less fallback "full". This spec does not.]**
- Reasons: recomputed by the existing top-2-components rule.
  Note the gt/top10 adjustment itself never appears in `reasons`
  (existing behaviour); the safety panel shows the numbers, so
  the adjustment remains checkable. Changing reason composition
  is out of Build 2 scope.

### 2.4 Call pattern

Token route, keyed branch only: detail call first (404/401
short-circuit as today — do not spend an `/info` call on a token
that does not exist), then `/info` and OHLCV in parallel
(OHLCV needs the top pool from detail; `/info` needs only the
mint). Worst case 3 upstream calls per token-detail cache miss;
`/info` is cached 1h (§5), OHLCV 5 min, detail 30s/60s.
`/info` failure of any kind degrades exactly like OHLCV failure
today: gated/null, never fatal, token still 200.

**Demo tier [D16-AMBIG — flag F3]:** D16 says holders/safety are
"null on failure/no-key" and is silent on Demo. ARCH §4.1 lists
token info as plan "All" (unlike megafilter/top-holders,
Analyst+). Spec: **attempt `/info` on any keyed tier (Demo or
Pro)**; if Demo actually 401s, the failure path already yields
null + lite. This makes ARCH §4.4's "lite on Demo tier" stale
when it succeeds — update that copy, and FE must key its
lite/full label off `scoreLite`, never off tier.

---

## 3. Megafilter cohorts (7d/30d leaderboard)

### 3.1 Exact upstream params (D14 + D16, DATA-BUILD1 §4)

```
GET {base}/onchain/pools/megafilter
  ?networks=solana
  &sort=pool_created_at_desc
  &reserve_in_usd_min=1000
  &include=base_token,quote_token,dex
  &pool_created_hour_min={min}&pool_created_hour_max={max}
  &page={1..3}
```

| Cohort | `pool_created_hour_min` | `pool_created_hour_max` | Meaning |
|---|---|---|---|
| 7d | 168 | 192 | pools created 7–8 days ago (24h slice) |
| 30d | 696 | 720 | pools created 29–30 days ago (24h slice) |

- **No `checks=good_gt_score`** (D14: it is the binding filter —
  30d cohort returned 0 with it, 20 without; DATA-BUILD1 §4).
  No `no_honeypot` (unsupported on Solana, ARCH §4.3.8).
- Sort is `pool_created_at_desc`, **not** `h6_trending`
  (trending = survivorship bias, D14).
- Paginate up to 3 pages/cohort (20/page, max 60 sampled/cohort,
  ≤6 megafilter calls per leaderboard refresh + 1 `new_pools`).
  Stop early when a page returns <20 pools. Dedupe by pool
  address across pages before counting.
- Response is the standard JSON:API pool shape;
  `mapPoolList` handles it unchanged (verified, BACKEND-BUILD1 §4).
  Cohort pools are scored with the same lite formula as the 48h
  rows (megafilter carries no gt_score; no per-pool `/info`).
- Attempted **only when `COINGECKO_API_ENV=pro` with a key**
  (megafilter is Analyst+, D8). No-key and Demo: do not call it
  at all — gated outcome per §1.2. (Calling it on Demo to "try"
  would burn budget for a known 401/403.)

### 3.2 Row computation and minimum-n

- Group sampled pools by DEX, same aggregation as
  `computeLeaderboard` (alive/fading/dead/tooThin, survivalPct),
  rows sorted survivalPct desc, then total desc.
- **Rows with `total < 5` are hidden server-side** (D14/D16).
  Hidden rows are dropped, not merged into an "other" row.
- **[D16-AMBIG — flag F5]** D16's n<5 sentence sits inside the
  LeaderboardResponse bullet; read in context it applies to the
  7d/30d rows. This spec does **not** apply it to the 48h `rows`
  (v1 behaviour; hiding could empty the board — DATA-BUILD1 L1
  asked for an n-caveat there, and the FE already shows `n=`).
  Coordinator to confirm.
- Internal refactor note: `computeLeaderboard` hardcodes the 48h
  window label/start; cohort reuse needs the window parameterised
  or a shared grouping helper. Internal only, no contract effect.

### 3.3 `sevenDayPools` / `thirtyDayPools` semantics

`{cohort}Pools` = number of pools actually sampled and scored for
that cohort: after dedupe, after dropping unmappable items,
**before** n<5 row hiding. So `sum(rows[].total)` may be less
than `{cohort}Pools`; the difference is pools in hidden small-n
rows, and the note must say so when it is non-zero (§3.4).
It is **not** "all pools launched that day" — see bias note.

### 3.4 Mandatory note content (honest labelling)

`{cohort}Note` is server-composed and must state, in plain words:

1. The slice: e.g. "Pools created 7–8 days ago" (not "7-day
   survival" unqualified — it is a 24h creation slice).
2. The sample: "n={pools} sampled (newest first, up to 60)".
3. The filter bias: "only pools still holding ≥$1,000 reserve are
   sampled, so this overstates survival vs all launches."
   (`reserve_in_usd_min=1000` filters on **current** reserve:
   pools that died and drained below $1k are excluded from the
   denominator by construction. Presenting `survivalPct` without
   this caveat would be a fabricated-precision claim.)
4. When rows were hidden: "{k} pools in DEX rows with n<5 hidden."
5. When no row survives: "No DEX reached n≥5 in this sample —
   no rate shown." (with `*Pools` present, `*Gated: true`)
6. When not attempted/failed: reason — "Needs the Analyst key +
   megafilter" (no-key/Demo) or "Megafilter unavailable right
   now — showing the 48h cohort only" (failure). FE renders the
   note; it must not show the Analyst-gated upsell copy when
   `*Pools` is present (sample-too-small is not a tier gate).

The 48h `window` label stays as-is. README must state the shipped
windows (D9).

---

## 4. Failure / fallback matrix

Token detail (`GET /api/radar/token?mint=`):

| Situation | HTTP | holders/safety | scoreLite | Other |
|---|---|---|---|---|
| No key | 200 sample (404 if mint not in sample set) | null/null | true | `sample: true`, `ohlcv: null`, `ohlcvGated: true` (unchanged) |
| Demo key, `/info` 200 | 200 live | populated per §1.1 | false if gt/top10 present | full mode on Demo possible (F3) |
| Demo/Pro, `/info` 401/403/404/429/5xx/timeout/malformed | 200 live | null/null | true | never fatal; no error field added |
| Pro, `/info` 200, gt/top10 both missing but authorities present | 200 live | safety present, holders per §1.1 | true | panel shows authorities, score stays lite |
| Detail call 401 / 404 / other | 502 / 404 / upstream status (unchanged) | — | — | `/info` not called |
| OHLCV failure (any) | 200 live | per `/info` | per `/info` | `ohlcvGated: true` (unchanged, independent of `/info`) |

Leaderboard (`GET /api/radar/leaderboard`):

| Situation | 48h rows | 7d/30d fields | Gated flags |
|---|---|---|---|
| No key | live from keyless `new_pools` (unchanged; not sample) | rows/pools absent, notes present | true/true |
| Demo key | live | rows/pools absent, notes present; megafilter **not called** | true/true |
| Pro, both cohorts succeed, rows survive | live | rows+pools+notes present | false/false |
| Pro, cohort succeeds, all rows n<5 or cohort empty | live | rows `[]`, pools present, note explains | true for that cohort |
| Pro, megafilter fails page 1 (429/5xx/401/timeout) for a cohort | live | that cohort: rows/pools absent, failure note | true for that cohort; other cohort unaffected |
| Pro, megafilter fails on page 2/3 after ≥1 good page | live | **discard partial sample** for that cohort → failure outcome above | true for that cohort |
| `new_pools` fails, composed cache exists | stale composed response (all cohorts as cached) | as cached | as cached, `X-Radar-Cache: STALE` |
| `new_pools` fails, no cache | 503 + Retry-After (unchanged) | — | — |

Partial-page rule rationale: a 20-pool first page is the newest
slice of the window, not a representative sample; silently
scoring it would mislabel n. All-or-nothing per cohort keeps
`{cohort}Pools` honest. **[D16 silent; spec decision, flag F6.]**

Search (`GET /api/radar/search?q=`):

| Situation | Body | `X-Radar-Sample` |
|---|---|---|
| No key | sample `RadarEntry[]` (may be `[]`) | `true` |
| Keyed, live 200 | live `RadarEntry[]` | absent |
| Keyed, upstream 401 | 502 `UPSTREAM_AUTH` (unchanged) | absent |
| Invalid `q` | 400 (unchanged) | absent |

FE mock mode (`VITE_USE_MOCK`): token holders/safety null, lite;
leaderboard gated true/true with `sample: true`; search sample
flagged locally (§1.3). Mock never fabricates 7d/30d rows.

---

## 5. Cache TTLs

Existing `ttlFor()` (`functions/lib/coingecko.ts`) already defines
every kind Build 2 needs — **no TTL values change**:

| Kind | Keyed (Demo) | Keyed (Pro) | No key | Build 2 use |
|---|---|---|---|---|
| `list` | 60s | 60s | 120s | new/trending/top; leaderboard `new_pools` fetch |
| `detail` | 60s | 30s | 120s | token detail upstream |
| `ohlcv` | 300s | 300s | 600s | OHLCV upstream |
| `tokenInfo` | 3600s | 3600s | 7200s (moot — never called keyless) | **`/info` upstream (new use)** |
| `leaderboard` | 3600s | 3600s | 7200s | composed leaderboard; megafilter pages |
| `solPrice` | 60s | 60s | 120s | SOL price |
| search | 0 (no cache) | 0 | sample, uncached | unchanged (ARCH §5.2) |

Rules:

- `/info` cached per mint via `proxyFetch` + `cacheKeyFor(url)`
  at `ttlFor("tokenInfo")` = 1h keyed (D14/D16, ARCH §5.2).
  Composed `TokenDetail` is **not** cached as a whole (as today:
  upstream bodies cached separately, composition per request), so
  a fresh detail can pair with a ≤1h-old `/info` — acceptable;
  `X-Radar-Data-As-Of` remains the detail call's `asOf`.
- Failure is not negatively cached: `proxyFetch` stores only
  200s (429/5xx serve stale if present, else 503; 4xx pass
  through). A persistently failing `/info` is therefore retried
  on every token-detail request. Accepted for Build 2 (Analyst
  500/min; detail itself is cached 30s but composition is not
  rate-limited per mint). Flagged so QA does not file it as a bug.
- Megafilter pages cached per page URL at
  `ttlFor("leaderboard")` (1h); composed leaderboard cached 1h
  as today. `asOf` = composition time; on composed-cache HIT the
  stored `asOf` is returned (existing behaviour).
- **[Required change — flag F7]** Composed leaderboard cache key
  is currently the constant `leaderboard:v1` and the cached body
  is the 48h-only internal shape. Build 2 must bump the key
  (e.g. `leaderboard:v2:{tier}`) — otherwise a pre-Build-2 cached
  body (or a no-key/Demo gated body cached before the Pro key was
  wired, TTL up to 2h keyless) keeps serving gated 7d/30d after
  the upgrade. Tier in the key also prevents a Demo-gated body
  being served to a Pro deployment sharing the Cache API.
- Stale-while-revalidate and single-flight semantics of
  `proxyFetch` apply unchanged to `/info` and megafilter pages.

Call budget per refresh, worst case: leaderboard 7 upstream calls
per hour (1 + 3 + 3, fewer on cache hits); token detail 3 per
miss with `/info` amortised to 1/hour/mint. Trivial on Analyst
(500/min), safe on Demo (megafilter never called; `/info` 1h).

---

## 6. Inconsistencies / ambiguities vs D16 (coordinator calls)

- **F1 — Full-mode trigger OR vs AND (§2.3).** D16 "gtScore/top10
  present" vs shipped code OR in both formula files. Spec keeps
  OR. Confirm, or D16 needs an amendment (AND = formula change).
- **F2 — `*Gated: true` conflates "needs Analyst" with "sample
  too small" (§1.2/§3.4).** D16 flips gated false only on
  non-empty rows, so a Pro deployment with a thin cohort still
  reports gated — FE copy keyed only off `*Gated` would falsely
  upsell the Analyst key. Spec resolves via `*Pools` presence +
  note; FE must implement that branch. No contract change needed,
  but D16 alone does not say this.
- **F3 — Demo-tier `/info` (§2.4).** D16 silent; ARCH §4.1 says
  plan "All", ARCH §4.4 assumes lite-on-Demo. Spec attempts on
  Demo, degrades to lite on failure. ARCH §4.4 copy goes stale.
- **F4 — `/info` envelope nesting unrecorded, no fixture (§2.1).**
  D16 assumes the BACKEND-BUILD1 §2 field list is sufficient; it
  is not quite — nesting (`data.attributes` vs top-level) was not
  recorded. Defensive unwrap + fixture + live re-verify required.
- **F5 — n<5 scope (§3.2).** Spec applies hiding to 7d/30d rows
  only, not the 48h rows. If D16 meant all rows, the 48h board
  changes behaviour vs v1/DATA-BUILD1 L1 (caveat, not hide).
- **F6 — Partial megafilter pagination (§4).** D16 silent on
  page-2/3 failure. Spec: discard partial cohort sample.
- **F7 — Leaderboard cache key/shape (§5).** D16 does not mention
  the existing `leaderboard:v1` composed cache; without a version
  + tier bump the new fields can be masked for up to the TTL
  (2h keyless) after deploy/key-wiring.
- **F8 — Cohort honesty vs D16's own params (§3.4).**
  `reserve_in_usd_min=1000` + newest-first 60-cap means the
  "7d/30d survival rate" is survival among still-liquid sampled
  pools in a 24h creation slice, not among all launches. D16
  mandates the params and "honest labelling" but does not spell
  out the bias; the note content in §3.4 is therefore mandatory,
  and UI/README must not headline the rate without it.
- **F9 — No-top-pool full mode (§2.3)** and **partial `/info`
  presence (§1.1)**: D16's types allow these states but do not
  define them; spec definitions above.
- **F10 — Search FE shape (§1.3).** D16's header is exact, but
  "FE surfaces it" necessarily changes `api.search()`'s return
  type (headers are currently discarded). Internal FE change;
  proxy contract unaffected.
- Minor: D16 "`/info` cached 1h (`ttlFor("tokenInfo")`)" — the
  existing `ttlFor` doubles to 2h keyless, but keyless never
  calls `/info`, so the 1h statement holds wherever it matters.
  No change needed; noted so nobody "fixes" `ttlFor`.

No other conflicts found: D16's types match the reserved v1
fields; megafilter params match D14/DATA-BUILD1; TTLs match
ARCH §5.2; flat-shape rule (D7) preserved; P2 mechanics match D13.

## 7. Builder checklist (acceptance)

Backend: `/info` mapper + fixture (F4) + defensive unwrap;
token route parallel `/info`+OHLCV, failure→null/lite;
full-mode recompute from top-pool inputs; megafilter cohorts
(pro-only, ≤3 pages, dedupe, all-or-nothing per cohort);
n<5 hiding (7/30d only); notes per §3.4; cache key bump (F7);
`X-Radar-Sample` on no-key search only; `contract.ts` comments
updated; P2 h1 window in server formula.
Frontend: types per §1; safety/holders panel (null = "not
reported", `"no"` authority copy); leaderboard 7/30d sections
render rows+note, small-sample vs Analyst-gated branch (F2);
search sample surfacing incl. mock mode; P2 h1 window in mock
formula (identical to server, D1); stale "holders/safety not in
payload" copy removed (TokenDetail/RadarTable).
QA: matrix §4 row by row; header present/absent; gated flips
only on non-empty rows; n<5 hidden but counted in `*Pools`;
mock vs live score agreement after P2 (D1/D2 regression).
