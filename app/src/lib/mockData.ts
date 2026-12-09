// Mock adapter data — REAL recorded CoinGecko payloads only.
// Source: API-RESEARCH.md §1.3 (CHAROC, new_pools, 9 Dec 2026 15:17 UTC)
// and §1.4 (LIANG + CLAUDIA, trending_pools, 9 Dec 2026 15:18 UTC),
// plus §1.6 (SOL price $62.57, +6.25% 24h).
// Nothing here is invented. Fields the API did not return are null and
// the UI says so ("not reported") instead of rendering $0.
// The mock adapter is DEV-ONLY: the UI shows a "Sample data" banner
// whenever it is active, and it is replaced by the /api/* proxy
// (Backend Programmer) the moment the proxy is up.

import type { RadarEntry, SolPrice } from './types'
import { scoreEntry } from './survivalScore'

export const MOCK_AS_OF = '2026-12-09T15:19:00Z'

function withScore(e: Omit<RadarEntry, 'score' | 'verdict' | 'reasons' | 'scoreLite'>): RadarEntry {
  const r = scoreEntry(e as RadarEntry, new Date(MOCK_AS_OF).getTime())
  return { ...e, score: r.score, verdict: r.verdict, reasons: r.reasons, scoreLite: r.lite }
}

export const MOCK_ENTRIES: RadarEntry[] = [
  withScore({
    poolAddress: 'J7SLUMCEDcFBZiXsJs2LzxNMhsW7Na4ywKEVLqyVhqvi',
    mint: 'h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump',
    name: 'LIANG / SOL',
    symbol: 'LIANG',
    dex: 'pumpswap',
    poolCreatedAt: '2026-12-03T01:07:50Z',
    priceUsd: 0.0002095854216805233,
    fdvUsd: 206187.653471735,
    marketCapUsd: 206187.65502035,
    reserveInUsd: 35443.0188,
    volumeUsd: { h24: 746917.932722944 },
    txns: { h24: { buys: 7983, sells: 7750, buyers: 2401, sellers: 2702, uniqueTraders: 3501 } },
    priceChangePct: { m5: 1.147, m15: -1.602, m30: -11.106, h1: -2.788, h6: 4.6, h24: -47.799 },
  }),
  withScore({
    poolAddress: '6JFWS72R6jDAJFmdLNi5gppcEBsHoVmt5XPkR4X8x2CF',
    mint: 'HaeMFDKU2DNkaSQBoyKq2gG5KqYAm54k5R5Sn3rfpump',
    name: 'CHAROC / SOL',
    symbol: 'CHAROC',
    dex: 'pump-fun',
    poolCreatedAt: '2026-12-09T15:17:07Z',
    priceUsd: 0.0000006573608792771,
    fdvUsd: 1280.5478788,
    // market_cap_usd was null in the recorded payload — brand-new pool.
    marketCapUsd: null,
    reserveInUsd: 458.559704184897,
    volumeUsd: { m5: 12.1828904822, h24: 12.1828904822 },
    txns: {
      m5: { buys: 2, sells: 1, buyers: 2, sellers: 1, uniqueTraders: 3 },
      h24: { buys: 2, sells: 1, buyers: 2, sellers: 1, uniqueTraders: 3 },
    },
    priceChangePct: { m5: -63.843, m15: -63.843, m30: -63.843, h1: -63.843, h6: -63.843, h24: -63.843 },
  }),
  // NOTE: CLAUDIA / SOL was the second trending item in the same payload,
  // but the research note did not record its pool/mint addresses, so it is
  // deliberately NOT in the mock — no invented addresses, ever.
]

export const MOCK_SOL: SolPrice = {
  usd: 62.57,
  change24hPct: 6.252534837231018,
  asOf: MOCK_AS_OF,
}
