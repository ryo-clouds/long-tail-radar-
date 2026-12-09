import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { MEGAFILTER_GATED_DETAIL, leaderboardSubtitle, tooThinCount } from '../lib/tierCopy'
import { Attribution } from './Attribution'
import { AnalystGated, DataErrorState, RateLimitBanner } from './RateLimitBanner'
import { fmtTimeWib } from '../lib/format'

/** Launchpad Survival Leaderboard (SPEC M4 — the shareable insight).
 *  Window is labelled honestly: the 48h cohort only, because new_pools
 *  returns 48h. 7d/30d rates are gated ("Needs the Analyst key") until
 *  the Analyst key + megafilter exist — never computed from 48h data. */
export function LeaderboardView() {
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => api.leaderboard(),
    staleTime: 3_600_000, // leaderboard snapshot: 1h (ARCHITECTURE.md §5.2)
  })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Launchpad Survival Leaderboard</h1>
        <p className="mt-1 text-[13px] text-muted">
          Which launchpads&rsquo; tokens are still alive — and which are graveyards.{' '}
          {leaderboardSubtitle(data?.sample)}
        </p>
      </div>

      <RateLimitBanner asOf={data?.asOf ?? null} sample={data?.sample} />

      {isError ? (
        <DataErrorState onRetry={() => refetch()} />
      ) : !data ? (
        <p className="py-10 text-center text-sm text-muted">Loading the leaderboard…</p>
      ) : (
        <>
          <p className="text-[13px] text-muted">
            Window: <strong className="text-text">{data.window}</strong>
            {data.asOf ? ` · snapshot ${fmtTimeWib(data.asOf)} WIB` : ''}
            {isFetching ? ' · refreshing…' : ''}
          </p>
          {data.rows.length === 0 ? (
            <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">
              No pools in this cohort — no data, not a zero.
            </p>
          ) : (
            <div className="space-y-3">
              {[...data.rows]
                .sort((a, b) => b.survivalPct - a.survivalPct)
                .map((r) => (
                  <div
                    key={r.dex}
                    className="rounded-lg border border-line bg-surface px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="w-32 font-bold">{r.dex}</span>
                      <span
                        className={`num text-lg font-bold ${
                          r.survivalPct >= 50
                            ? 'text-alive'
                            : r.survivalPct >= 30
                              ? 'text-fading'
                              : 'text-dead'
                        }`}
                      >
                        {r.survivalPct.toFixed(0)}% alive
                      </span>
                      <span className="text-[13px] text-muted">
                        n={r.total} · {r.alive} alive · {r.fading} fading · {r.dead} dead
                        {tooThinCount(r) > 0 ? ` · ${tooThinCount(r)} too thin to judge` : ''}
                      </span>
                      <div className="h-2 min-w-40 flex-1 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full bg-alive"
                          style={{ width: `${r.survivalPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-line bg-surface p-4">
              <h2 className="font-bold">Survival at 7 days</h2>
              {data.sevenDayGated ? (
                <div className="mt-2">
                  <AnalystGated feature="7-day survival rates" detail={MEGAFILTER_GATED_DETAIL} />
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">Live 7d rates would render here.</p>
              )}
            </div>
            <div className="rounded-lg border border-line bg-surface p-4">
              <h2 className="font-bold">Survival at 30 days</h2>
              {data.thirtyDayGated ? (
                <div className="mt-2">
                  <AnalystGated feature="30-day survival rates" detail={MEGAFILTER_GATED_DETAIL} />
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted">Live 30d rates would render here.</p>
              )}
            </div>
          </div>
        </>
      )}
      <Attribution kind="onchain" />
    </div>
  )
}
