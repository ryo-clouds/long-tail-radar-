// Shared types for Long Tail Radar.
// These mirror the /api/radar/* contract in ARCHITECTURE.md §3.2/§3.3:
// the UI only ever talks to OUR proxy. The frontend NEVER calls
// *.coingecko.com directly (see src/lib/api.ts).

export type Verdict = 'Alive' | 'Fading' | 'Dead' | 'Too thin to judge'

export interface VolumeWindows {
  m5?: number | null
  m15?: number | null
  m30?: number | null
  h1?: number | null
  h6?: number | null
  h24?: number | null
}

export interface TxnWindow {
  buys: number
  sells: number
  buyers?: number
  sellers?: number
  uniqueTraders?: number
}

export interface TxnWindows {
  m5?: TxnWindow | null
  h1?: TxnWindow | null
  h6?: TxnWindow | null
  h24?: TxnWindow | null
}

export interface PriceChangeWindows {
  m5?: number | null
  m15?: number | null
  m30?: number | null
  h1?: number | null
  h6?: number | null
  h24?: number | null
}

/** One pool row, as returned by GET /api/radar/new | /trending | /top. */
export interface RadarEntry {
  poolAddress: string
  mint: string
  name: string // e.g. "LIANG / SOL"
  symbol: string
  dex: string // e.g. "pumpswap", "pump-fun"
  poolCreatedAt: string // ISO
  priceUsd: number | null
  fdvUsd: number | null
  /** null on brand-new pools — UI must fall back to fdvUsd and say so. */
  marketCapUsd: number | null
  /** Reserve in USD — the liquidity PROXY. Never label it "liquidity". */
  reserveInUsd: number | null
  volumeUsd: VolumeWindows
  txns: TxnWindows
  priceChangePct: PriceChangeWindows
  // Survival Score, computed server-side from the same payload (or
  // client-side by src/lib/survivalScore.ts over the mock adapter).
  score: number
  verdict: Verdict
  reasons: string[]
  scoreLite: boolean // true on Demo tier: no holder-concentration input
}

export interface RadarListResponse {
  entries: RadarEntry[]
  /** ISO timestamp the proxy cached this data at — shown as data age. */
  asOf: string
  cache: 'HIT' | 'STALE' | 'MISS'
  tier: 'demo' | 'pro' | 'none'
  /** True when the proxy served this from mock/sample data (dev only). */
  sample?: boolean
}

export interface OhlcvBar {
  timestamp: number // ms
  open: number
  high: number
  low: number
  close: number
  volumeUsd: number
}

export interface TokenDetail extends RadarEntry {
  ohlcv: OhlcvBar[] | null
  /** null on Demo tier — the UI shows the honest gated empty state. */
  ohlcvGated: boolean
  /** True when the proxy served this from mock/sample data (no key). */
  sample?: boolean
  /** Holders / safety (D16): populated only from live token /info.
   *  Null on failure/no-key (lite mode) — never invented. Individual
   *  fields may still be null when /info omits them. */
  holders: { count: number | null; top10SharePct: number | null } | null
  safety: {
    gtScore: number | null
    mintAuthority: string | null
    freezeAuthority: string | null
  } | null
}

export interface LeaderboardRow {
  dex: string
  alive: number
  fading: number
  dead: number
  total: number
  survivalPct: number // alive / total * 100
}

export interface LeaderboardResponse {
  rows: LeaderboardRow[]
  /** Honest window label, e.g. "48h cohort". Never 7d/30d from 48h data. */
  window: string
  asOf: string
  sample?: boolean
  /** 7d/30d rates need the Analyst key + megafilter. Each flag flips
   *  false ONLY when its rows array below is non-empty (D16). */
  sevenDayGated: boolean
  thirtyDayGated: boolean
  /** 7-day cohort rows (pools created 168–192h ago, megafilter).
   *  Absent/empty when gated — never derived from the 48h rows. */
  sevenDayRows?: LeaderboardRow[]
  /** 30-day cohort rows (pools created 696–720h ago, megafilter). */
  thirtyDayRows?: LeaderboardRow[]
  /** Cohort n sampled (pools) behind sevenDayRows / thirtyDayRows. */
  sevenDayPools?: number
  thirtyDayPools?: number
  /** Honest labelling for each cohort, as reported by the proxy. */
  sevenDayNote?: string
  thirtyDayNote?: string
}

export interface SolPrice {
  usd: number
  change24hPct: number | null
  asOf: string
}
