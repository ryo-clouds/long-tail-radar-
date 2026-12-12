import { useQuery } from '@tanstack/react-query'
import { api, cohortGatedDetail, cohortSectionState, sortedCohortRows } from '../lib/api'
import type { LeaderboardRow } from '../lib/types'
import { leaderboardSubtitle, tooThinCount } from '../lib/tierCopy'
import { Attribution } from './Attribution'
import { AnalystGated, DataErrorState, RateLimitBanner } from './RateLimitBanner'
import { fmtTimeWib } from '../lib/format'

function CohortRows({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <div className="space-y-3">
      {sortedCohortRows(rows).map((r) => (
        <div key={r.dex} className="rounded-lg border border-line bg-surface px-4 py-3">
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
              <div className="h-full bg-alive" style={{ width: `${r.survivalPct}%` }} />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function CohortSection({
  title,
  label,
  rows,
  pools,
  note,
  gated,
}: {
  title: string
  label: string
  rows?: LeaderboardRow[]
  pools?: number
  note?: string
  gated: boolean
}) {
  const state = cohortSectionState(rows, gated)
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {state === 'rows' && (
          <p className="mt-1 text-[13px] text-muted">
            {pools !== undefined ? `Pools sampled: n=${pools}. ` : ''}
            {note ?? ''}
          </p>
        )}
      </div>
      {state === 'rows' ? (
        <CohortRows rows={rows!} />
      ) : state === 'gated' ? (
        <AnalystGated feature={`${label} survival rates`} detail={cohortGatedDetail(label)} />
      ) : (
        <p className="rounded-md border border-line bg-surface px-4 py-10 text-center text-sm text-muted">
          No pools in this cohort — no data, not a zero.
          {note ? ` ${note}` : ''}
        </p>
      )}
    </section>
  )
}

/** Launchpad Survival Leaderboard (SPEC M4 — the shareable insight).
 *  Windows are labelled honestly: the 48h cohort from new_pools, plus
 *  7-day / 30-day cohorts (D16) only when the proxy returns actual
 *  megafilter cohort rows. Gated cohorts show gated copy — a 7d/30d
 *  rate is never computed from 48h data. */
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
            <CohortRows rows={data.rows} />
          )}
          <CohortSection
            title="Survival at 7 days — 7-day cohort"
            label="7-day"
            rows={data.sevenDayRows}
            pools={data.sevenDayPools}
            note={data.sevenDayNote}
            gated={data.sevenDayGated}
          />
          <CohortSection
            title="Survival at 30 days — 30-day cohort"
            label="30-day"
            rows={data.thirtyDayRows}
            pools={data.thirtyDayPools}
            note={data.thirtyDayNote}
            gated={data.thirtyDayGated}
          />
        </>
      )}
      <Attribution kind="onchain" />
    </div>
  )
}
