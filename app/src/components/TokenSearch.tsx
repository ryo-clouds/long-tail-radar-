import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { fmtUsd } from '../lib/format'

/** S2 — search by token symbol, name, or contract (mint) address.
//  Debounced 400ms (ARCHITECTURE.md §5.2: search is per-query, never
//  cached, min 2 chars). Live mode hits the proxy's /onchain/search;
//  mock mode filters the recorded sample set. */
export function TokenSearch() {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 400)
    return () => clearTimeout(t)
  }, [q])

  const { data, isFetching } = useQuery({
    queryKey: ['search', debounced],
    queryFn: () => api.searchWithMeta(debounced),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
  })
  const results = data?.entries ?? []
  const sample = data?.sample ?? false
  const open = debounced.length >= 2

  return (
    <div className="relative w-full max-w-md">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search symbol, name, or mint address…"
        aria-label="Search tokens"
        className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-text placeholder:text-muted"
      />
      {open && (
        <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-line bg-surface shadow-lg">
          {isFetching ? (
            <p className="px-3 py-2 text-[13px] text-muted">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-[13px] text-muted">
              No matches — try a symbol, name, or mint address.
            </p>
          ) : (
            <>
              {sample && (
                <p className="border-b border-line px-3 py-2 text-[12px] text-muted">
                  Sample results — live search needs an API key.
                </p>
              )}
              {results.slice(0, 5).map((e) => (
              <Link
                key={e.poolAddress}
                to={`/token/${e.mint}`}
                className="flex items-center justify-between gap-3 px-3 py-2 text-[13px] hover:bg-accent/10"
              >
                <span>
                  <strong>{e.symbol}</strong>{' '}
                  <span className="text-muted">{e.name}</span>
                </span>
                <span className="num text-muted">
                  {e.priceUsd !== null ? fmtUsd(e.priceUsd) : '—'} · score {e.score}
                </span>
              </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
