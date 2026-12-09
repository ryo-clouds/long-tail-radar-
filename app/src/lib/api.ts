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
  RadarEntry,
  RadarListResponse,
  SolPrice,
  TokenDetail,
} from './types'
import { MOCK_AS_OF, MOCK_ENTRIES, MOCK_SOL } from './mockData'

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

  search(q: string): Promise<RadarEntry[]> {
    if (USE_MOCK) {
      const needle = q.trim().toLowerCase()
      if (needle.length < 2) return Promise.resolve([])
      return Promise.resolve(
        MOCK_ENTRIES.filter(
          (e) =>
            e.symbol.toLowerCase().includes(needle) ||
            e.name.toLowerCase().includes(needle) ||
            e.mint.toLowerCase().includes(needle),
        ),
      )
    }
    return getJson<RadarEntry[]>(`/api/radar/search?q=${encodeURIComponent(q)}`).then((r) => r)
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
