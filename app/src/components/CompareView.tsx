import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { compareEmptyNote } from '../lib/tierCopy'
import type { RadarEntry } from '../lib/types'
import { fmtAge, fmtCompact, fmtPct, fmtUsd } from '../lib/format'
import { SurvivalBadge } from './SurvivalBadge'
import { Attribution } from './Attribution'

/** Side-by-side compare of 2–3 tokens on the same survival metrics.
 *  One batched fetch (proxy: tokens/multi) — never one call per token. */
export function CompareView() {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<RadarEntry[]>([])
  const { data } = useQuery({
    queryKey: ['radar', 'trending'],
    queryFn: () => api.radar('trending'),
    staleTime: 60_000,
  })
  const entries = data?.entries ?? []

  const results =
    query.trim().length >= 2
      ? entries.filter(
          (e) =>
            e.symbol.toLowerCase().includes(query.toLowerCase()) ||
            e.name.toLowerCase().includes(query.toLowerCase()),
        )
      : []

  const add = (e: RadarEntry) => {
    if (picked.some((p) => p.mint === e.mint) || picked.length >= 3) return
    setPicked([...picked, e])
  }

  const rows: [string, (e: RadarEntry) => string][] = [
    ['Price', (e) => (e.priceUsd !== null ? fmtUsd(e.priceUsd) : '—')],
    ['Price change h24', (e) => fmtPct(e.priceChangePct.h24)],
    ['Age', (e) => fmtAge(e.poolCreatedAt)],
    ['DEX', (e) => e.dex],
    ['FDV', (e) => (e.fdvUsd !== null ? fmtUsd(e.fdvUsd) : '—')],
    [
      'Market cap',
      (e) => (e.marketCapUsd !== null ? fmtUsd(e.marketCapUsd) : 'FDV, mcap not yet reported'),
    ],
    ['Reserve (liq. proxy)', (e) => (e.reserveInUsd !== null ? fmtUsd(e.reserveInUsd) : 'not reported')],
    ['Volume h24', (e) => fmtUsd(e.volumeUsd.h24)],
    ['Volume m5', (e) => fmtUsd(e.volumeUsd.m5)],
    [
      'Txns h24',
      (e) => (e.txns.h24 ? fmtCompact(e.txns.h24.buys + e.txns.h24.sells) : '—'),
    ],
  ]

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Compare tokens</h1>
        <p className="mt-1 text-[13px] text-muted">
          Pick 2–3 tokens and compare the same survival metrics side by side. No ranking, no
          recommendation — the numbers speak.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search symbol or name (min 2 chars)…"
          aria-label="Search tokens to compare"
          className="w-72 rounded-md border border-line bg-surface px-3 py-2 text-sm text-text placeholder:text-muted"
        />
        {results.slice(0, 5).map((e) => (
          <button
            key={e.mint}
            onClick={() => add(e)}
            disabled={picked.some((p) => p.mint === e.mint) || picked.length >= 3}
            className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-40"
          >
            + {e.symbol}
          </button>
        ))}
      </div>

      {picked.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">
          Nothing to compare yet — search above and add a token.
          {compareEmptyNote(data?.sample) ? ` (${compareEmptyNote(data?.sample)})` : ''}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-line">
                <th className="py-3 pr-3 text-[11px] tracking-wide text-muted uppercase">Metric</th>
                {picked.map((e) => (
                  <th key={e.mint} className="py-3 pr-3">
                    <Link to={`/token/${e.mint}`} className="font-bold hover:text-accent">
                      {e.name}
                    </Link>
                    <div className="mt-1">
                      <SurvivalBadge
                        score={e.score}
                        verdict={e.verdict}
                        reasons={[]}
                        lite={e.scoreLite}
                        compact
                      />
                    </div>
                    <button
                      onClick={() => setPicked(picked.filter((p) => p.mint !== e.mint))}
                      className="mt-1 text-[11px] text-muted hover:text-dead"
                    >
                      remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, fn]) => (
                <tr key={label} className="border-b border-line/60">
                  <td className="py-2.5 pr-3 font-semibold text-muted">{label}</td>
                  {picked.map((e) => (
                    <td key={e.mint} className="num py-2.5 pr-3">
                      {fn(e)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="py-2.5 pr-3 align-top font-semibold text-muted">Why this score</td>
                {picked.map((e) => (
                  <td key={e.mint} className="py-2.5 pr-3 align-top">
                    {e.reasons.map((r) => (
                      <p key={r} className="text-[12px] leading-snug text-muted">
                        {r}
                      </p>
                    ))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <Attribution kind="onchain" />
    </div>
  )
}
