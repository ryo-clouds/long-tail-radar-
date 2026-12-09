import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useWatchlist, MAX_WATCHLIST } from '../hooks/useWatchlist'
import { fmtUsd, fmtPct } from '../lib/format'
import { SurvivalBadge } from './SurvivalBadge'
import { Attribution } from './Attribution'

/** Watchlist: localStorage only, max 20 mints. Refresh is one batched
 *  call in the proxy (tokens/multi) — the mock matches by mint against
 *  the cached list payloads (API-RESEARCH.md §4: keyless refresh path). */
export function WatchlistView() {
  const { mints, remove, clear, atCap } = useWatchlist()
  const { data, isError, refetch } = useQuery({
    queryKey: ['radar', 'trending'],
    queryFn: () => api.radar('trending'),
    staleTime: 30_000,
  })
  const entries = (data?.entries ?? []).filter((e) => mints.includes(e.mint))
  const missing = mints.filter((m) => !entries.some((e) => e.mint === m))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Watchlist</h1>
          <p className="mt-1 text-[13px] text-muted">
            Saved on this device only (localStorage, no account). {mints.length}/{MAX_WATCHLIST}{' '}
            slots used.
            {atCap && ' At the cap — remove one to add another.'}
          </p>
        </div>
        {mints.length > 0 && (
          <button
            onClick={clear}
            className="rounded-md border border-line px-3 py-1.5 text-[13px] text-muted hover:text-dead"
          >
            Clear all
          </button>
        )}
      </div>

      {isError && (
        <p className="rounded-md border border-fading/40 bg-fading/10 px-4 py-3 text-[13px] text-fading">
          Refresh failed — your saved mints are still here. <button onClick={() => refetch()} className="font-bold underline">Retry</button>
        </p>
      )}

      {mints.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">
          Your watchlist is empty. Add tokens from the Radar board with the ☆ Watch button.
        </p>
      ) : entries.length === 0 && missing.length > 0 ? (
        <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">
          None of your watched tokens are in the current feed — they may have left the
          trending/new lists. No data is shown rather than a stale guess.
        </p>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <div
              key={e.mint}
              className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3"
            >
              <div className="min-w-40">
                <Link to={`/token/${e.mint}`} className="font-bold hover:text-accent">
                  {e.name}
                </Link>
                <div className="text-[12px] text-muted">
                  {e.priceUsd !== null ? fmtUsd(e.priceUsd) : '—'} ·{' '}
                  <span className={(e.priceChangePct.h24 ?? 0) >= 0 ? 'text-alive' : 'text-dead'}>
                    {fmtPct(e.priceChangePct.h24)} / 24h
                  </span>
                </div>
              </div>
              <div className="flex-1">
                <SurvivalBadge score={e.score} verdict={e.verdict} reasons={e.reasons} lite={e.scoreLite} compact />
              </div>
              <button
                onClick={() => remove(e.mint)}
                className="rounded-md border border-line px-3 py-1.5 text-[13px] text-muted hover:text-dead"
              >
                Remove
              </button>
            </div>
          ))}
          {missing.length > 0 && (
            <p className="text-[12px] text-muted">
              {missing.length} watched mint{missing.length > 1 ? 's' : ''} not in the current
              feed — kept saved, shown once it reappears.
            </p>
          )}
        </div>
      )}
      <Attribution kind="onchain" />
    </div>
  )
}
