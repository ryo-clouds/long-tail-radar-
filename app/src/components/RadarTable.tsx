import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { RadarEntry, Verdict } from '../lib/types'
import { fmtAge, fmtCompact, fmtPct, fmtUsd, shortMint } from '../lib/format'
import { SurvivalBadge } from './SurvivalBadge'
import { useWatchlist } from '../hooks/useWatchlist'

export type Feed = 'new' | 'trending' | 'top'

const FEED_LABEL: Record<Feed, string> = {
  new: 'Just launched (48h)',
  trending: 'Trending',
  top: 'Most traded',
}

export function RadarTable({
  entries,
  feed,
  onFeed,
  loading,
}: {
  entries: RadarEntry[]
  feed: Feed
  onFeed: (f: Feed) => void
  loading: boolean
}) {
  const [minReserve, setMinReserve] = useState(0)
  const [dex, setDex] = useState('all')
  const [verdict, setVerdict] = useState<'all' | Verdict>('all')
  const { has, toggle } = useWatchlist()

  const dexes = [...new Set(entries.map((e) => e.dex))]
  // D2: rank by Survival Score descending in every tab. The proxy returns
  // lists in upstream order (newest / most active first), so the board —
  // not the data source — owns the ranking.
  const filtered = entries
    .filter((e) => {
      if ((e.reserveInUsd ?? 0) < minReserve) return false
      if (dex !== 'all' && e.dex !== dex) return false
      if (verdict !== 'all' && e.verdict !== verdict) return false
      return true
    })
    .sort((a, b) => b.score - a.score)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {(Object.keys(FEED_LABEL) as Feed[]).map((f) => (
          <button
            key={f}
            onClick={() => onFeed(f)}
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
              feed === f ? 'bg-accent/15 text-accent' : 'text-muted hover:text-text'
            }`}
          >
            {feed === f ? '● ' : ''}
            {FEED_LABEL[f]}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[12px] text-muted">
          <label className="flex items-center gap-1.5">
            Min reserve
            <select
              value={minReserve}
              onChange={(e) => setMinReserve(Number(e.target.value))}
              className="rounded border border-line bg-surface px-2 py-1 text-text"
              aria-label="Minimum reserve in USD"
            >
              <option value={0}>any</option>
              <option value={1000}>$1k</option>
              <option value={10000}>$10k</option>
              <option value={100000}>$100k</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            DEX
            <select
              value={dex}
              onChange={(e) => setDex(e.target.value)}
              className="rounded border border-line bg-surface px-2 py-1 text-text"
              aria-label="DEX filter"
            >
              <option value="all">all</option>
              {dexes.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            Verdict
            <select
              value={verdict}
              onChange={(e) => setVerdict(e.target.value as 'all' | Verdict)}
              className="rounded border border-line bg-surface px-2 py-1 text-text"
              aria-label="Verdict filter"
            >
              <option value="all">all</option>
              <option value="Alive">Alive</option>
              <option value="Fading">Fading</option>
              <option value="Dead">Dead</option>
              <option value="Too thin to judge">Too thin to judge</option>
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-muted">
          Loading the radar… (cached lists refresh every 60s)
        </p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">
          No pools match these filters — no data, not a hidden result. Loosen a filter or try
          another feed.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-[11px] tracking-wide text-muted uppercase">
                <th className="py-3 pr-2 font-semibold">#</th>
                <th className="py-3 pr-2 font-semibold">Token</th>
                <th className="py-3 pr-2 font-semibold">Age</th>
                <th className="py-3 pr-2 font-semibold">Price</th>
                <th className="py-3 pr-2 font-semibold">Reserve (liq. proxy)</th>
                <th className="py-3 pr-2 font-semibold">Vol m5 → h24</th>
                <th className="py-3 pr-2 font-semibold">Txns h24</th>
                <th className="py-3 pr-2 font-semibold">Survival Score</th>
                <th className="py-3 font-semibold">Watch</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e, i) => {
                const txnsH24 = e.txns.h24 ? e.txns.h24.buys + e.txns.h24.sells : null
                return (
                  <tr
                    key={e.poolAddress}
                    className="border-b border-line/60 transition-colors hover:bg-surface"
                  >
                    <td className="num py-3 pr-2 text-muted">{i + 1}</td>
                    <td className="py-3 pr-2">
                      <Link to={`/token/${e.mint}`} className="font-bold text-text hover:text-accent">
                        {e.name}
                      </Link>
                      <div className="text-[11px] text-muted">
                        {e.dex} · {shortMint(e.mint)}
                      </div>
                    </td>
                    <td className="num py-3 pr-2">{fmtAge(e.poolCreatedAt)}</td>
                    <td className="num py-3 pr-2">
                      {e.priceUsd !== null ? fmtUsd(e.priceUsd) : '—'}
                      <div
                        className={`text-[11px] ${((e.priceChangePct.h24 ?? 0) >= 0 ? 'text-alive' : 'text-dead')}`}
                      >
                        {fmtPct(e.priceChangePct.h24)} / 24h
                      </div>
                    </td>
                    <td className="num py-3 pr-2">
                      {e.reserveInUsd !== null ? fmtUsd(e.reserveInUsd) : 'not reported'}
                    </td>
                    <td className="num py-3 pr-2">
                      {e.volumeUsd.m5 != null ? fmtUsd(e.volumeUsd.m5) : '—'} →{' '}
                      {e.volumeUsd.h24 != null ? fmtUsd(e.volumeUsd.h24) : '—'}
                    </td>
                    <td className="num py-3 pr-2">{txnsH24 !== null ? fmtCompact(txnsH24) : '—'}</td>
                    <td className="py-3 pr-2">
                      <SurvivalBadge
                        score={e.score}
                        verdict={e.verdict}
                        reasons={e.reasons}
                        lite={e.scoreLite}
                      />
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => toggle(e.mint)}
                        aria-label={has(e.mint) ? `Remove ${e.symbol} from watchlist` : `Watch ${e.symbol}`}
                        className={`rounded-md border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                          has(e.mint)
                            ? 'border-accent/50 bg-accent/10 text-accent'
                            : 'border-line text-muted hover:text-text'
                        }`}
                      >
                        {has(e.mint) ? '★ Watching' : '☆ Watch'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-[12px] text-muted">
        Ranked by Survival Score, not volume. Reserve is the liquidity proxy (
        <code>reserve_in_usd</code>); the API returns no <code>liquidity_usd</code> field. No
        holder and safety data (GT Score, top-10 share, authorities) appear on the token page when CoinGecko reports them.
      </p>
    </div>
  )
}
