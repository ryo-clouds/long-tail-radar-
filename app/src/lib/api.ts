// Typed client for OUR /api/* proxy ONLY (ARCHITECTURE.md §3.2).
// The frontend NEVER calls *.coingecko.com directly — the only
// coingecko.com / geckoterminal.com strings in src/ are the attribution
// links in src/components/Attribution.tsx.
//
// Until the Backend Programmer's proxy is up, VITE_USE_MOCK=true (default)
// serves the recorded-payload mock adapter (src/lib/mockData.ts) through
// the SAME shapes, so swapping to live data is a one-flag change and the
// UI cannot tell the difference except for the `sample` flag.

import type {
  LeaderboardResponse,
  LeaderboardRow,
  RadarEntry,
  RadarListResponse,
  SolPrice,
  TokenDetail,
} from './types'
import { MOCK_AS_OF, MOCK_ENTRIES, MOCK_SOL } from './mockData'
import { fmtInt } from './format'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
const API_BASE = import.meta.env.VITE_API_BASE ?? ''

export const isMockMode = USE_MOCK

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`)
  if (!res.ok) {
    const err = new Error(`API ${res.status} on ${path}`) as Error & { status: number }
    err.status = res.status
    throw err
  }
  return res.json() as Promise<T>
}

/** Search result plus sample state (D16 / D15 fix). The search route
 *  returns a flat RadarEntry[] with no envelope, so no-key sample
 *  results are signalled via the `X-Radar-Sample: true` header.
 *  `api.search` keeps its RadarEntry[] return type for existing
 *  consumers; callers that can surface a sample banner should use
 *  `api.searchWithMeta` instead. */
export interface SearchResult {
  entries: RadarEntry[]
  /** True when results are mock/sample data, not live search. */
  sample: boolean
}

function mockList(feed: 'new' | 'trending' | 'top'): RadarListResponse {
  // D2: the board is ranked by Survival Score, not volume — in EVERY tab,
  // including 'new' (which used to sort by pool creation time, putting the
  // newest — often dead — pool first). Feed only selects the source set.
  void feed
  const entries = [...MOCK_ENTRIES].sort((a, b) => b.score - a.score)
  return { entries, asOf: MOCK_AS_OF, cache: 'HIT', tier: 'demo', sample: true }
}

export const api = {
  radar(feed: 'new' | 'trending' | 'top', page = 1): Promise<RadarListResponse> {
    if (USE_MOCK) return Promise.resolve(mockList(feed))
    return getJson<RadarListResponse>(`/api/radar/${feed}?page=${page}`)
  },

  token(mint: string): Promise<TokenDetail> {
    if (USE_MOCK) {
      const e = MOCK_ENTRIES.find((x) => x.mint === mint)
      if (!e) {
        return Promise.reject(new Error(`No data for mint ${mint} in the sample set`))
      }
      // OHLCV is key-gated (API-RESEARCH.md §1.5: 401 without a key), so
      // the mock honestly reports it gated instead of inventing bars.
      return Promise.resolve({ ...e, ohlcv: null, ohlcvGated: true, holders: null, safety: null })
    }
    return getJson<TokenDetail>(`/api/radar/token?mint=${encodeURIComponent(mint)}`)
  },

  async searchWithMeta(q: string): Promise<SearchResult> {
    if (USE_MOCK) {
      const needle = q.trim().toLowerCase()
      if (needle.length < 2) return { entries: [], sample: true }
      return {
        entries: MOCK_ENTRIES.filter(
          (e) =>
            e.symbol.toLowerCase().includes(needle) ||
            e.name.toLowerCase().includes(needle) ||
            e.mint.toLowerCase().includes(needle),
        ),
        // Mock adapter results are sample data by definition.
        sample: true,
      }
    }
    const path = `/api/radar/search?q=${encodeURIComponent(q)}`
    const res = await fetch(`${API_BASE}${path}`)
    if (!res.ok) {
      const err = new Error(`API ${res.status} on ${path}`) as Error & { status: number }
      err.status = res.status
      throw err
    }
    const entries = (await res.json()) as RadarEntry[]
    // D16: no-key sample search sets X-Radar-Sample: true (flat array
    // has no envelope to carry a flag). Absent/other = live results.
    return { entries, sample: res.headers.get('X-Radar-Sample') === 'true' }
  },

  /** Back-compat wrapper: existing consumers keep RadarEntry[].
   *  Prefer searchWithMeta where a sample banner can be shown. */
  search(q: string): Promise<RadarEntry[]> {
    return api.searchWithMeta(q).then((r) => r.entries)
  },

  leaderboard(): Promise<LeaderboardResponse> {
    if (USE_MOCK) {
      const byDex = new Map<string, { alive: number; fading: number; dead: number; total: number }>()
      for (const e of MOCK_ENTRIES) {
        const row = byDex.get(e.dex) ?? { alive: 0, fading: 0, dead: 0, total: 0 }
        row.total += 1
        if (e.verdict === 'Alive') row.alive += 1
        else if (e.verdict === 'Fading') row.fading += 1
        else if (e.verdict === 'Dead') row.dead += 1
        byDex.set(e.dex, row)
      }
      return Promise.resolve({
        rows: [...byDex.entries()].map(([dex, r]) => ({
          dex,
          ...r,
          survivalPct: r.total ? (r.alive / r.total) * 100 : 0,
        })),
        // Honest window: new_pools only returns 48h. 7d/30d need Analyst.
        window: '48h cohort (new_pools feed)',
        asOf: MOCK_AS_OF,
        sample: true,
        sevenDayGated: true,
        thirtyDayGated: true,
      })
    }
    return getJson<LeaderboardResponse>('/api/radar/leaderboard')
  },

  solPrice(): Promise<SolPrice> {
    if (USE_MOCK) return Promise.resolve(MOCK_SOL)
    return getJson<SolPrice>('/api/radar/sol')
  },
}

// --- Pure D16 display helpers -------------------------------------
// Kept here (not in the .tsx components) so tests can import them
// under tsconfig.functions.json, which has no JSX. tierCopy.ts would
// be their natural home; it is outside this build's ownership.

/** Which state a 7d/30d cohort section is in (D16). Rows render ONLY
 *  when the proxy actually returned cohort rows — the 48h rows are
 *  never relabelled as a 7d/30d cohort. Gated (no key / Demo /
 *  megafilter failure) keeps the honest gated copy; ungated-but-empty
 *  is an honest empty state, not a placeholder. */
export type CohortSectionState = 'rows' | 'gated' | 'empty'

export function cohortSectionState(
  rows: LeaderboardRow[] | undefined,
  gated: boolean,
): CohortSectionState {
  if (rows && rows.length > 0) return 'rows'
  return gated ? 'gated' : 'empty'
}

/** Cohort rows ranked by survival rate, same order as the 48h board. */
export function sortedCohortRows(rows: LeaderboardRow[]): LeaderboardRow[] {
  return [...rows].sort((a, b) => b.survivalPct - a.survivalPct)
}

/** Gated copy for a cohort with no rows in this snapshot. Deliberately
 *  does not claim a specific cause (no key, Demo tier, megafilter
 *  failure, or too-small cohort all land here) and never implies the
 *  48h numbers above are the cohort. */
export function cohortGatedDetail(label: string): string {
  return `No ${label} cohort rows in this snapshot — this cohort needs the Analyst key + megafilter feed. The 48h cohort above is a separate, shorter window; no ${label} rate is derived from it.`
}

/** Display a mint/freeze authority value exactly as reported (D16).
 *  The /info payload reports "no" when the authority is revoked/none —
 *  say that plainly without inventing an address; any other value
 *  (e.g. an authority address) is shown verbatim. Null = not reported. */
export function authorityLabel(value: string | null | undefined): string {
  if (value === null || value === undefined || value.trim() === '') return 'not reported'
  const v = value.trim()
  if (v.toLowerCase() === 'no') return 'none (reported as \u201cno\u201d)'
  if (v.toLowerCase() === 'yes') return 'present (reported as \u201cyes\u201d)'
  return v
}

/** Holder/safety stat rows, or null when neither was reported at all
 *  (lite mode / no key / /info failure) — then the UI keeps the honest
 *  not-reported copy instead of a grid of placeholders. Individual
 *  missing fields inside a reported object read "not reported". */
export function holderSafetyStats(
  token: Pick<TokenDetail, 'holders' | 'safety'>,
): [string, string][] | null {
  if (!token.holders && !token.safety) return null
  return [
    [
      'Holder count',
      token.holders?.count != null ? fmtInt(token.holders.count) : 'not reported',
    ],
    [
      'Top-10 holder share',
      token.holders?.top10SharePct != null
        ? `${token.holders.top10SharePct.toFixed(1)}%`
        : 'not reported',
    ],
    [
      'GT Score',
      token.safety?.gtScore != null
        ? Number.isInteger(token.safety.gtScore)
          ? String(token.safety.gtScore)
          : token.safety.gtScore.toFixed(1)
        : 'not reported',
    ],
    ['Mint authority', token.safety ? authorityLabel(token.safety.mintAuthority) : 'not reported'],
    [
      'Freeze authority',
      token.safety ? authorityLabel(token.safety.freezeAuthority) : 'not reported',
    ],
  ]
}
