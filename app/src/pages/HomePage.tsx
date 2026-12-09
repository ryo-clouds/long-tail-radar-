import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { RadarTable, type Feed } from '../components/RadarTable'
import { TokenSearch } from '../components/TokenSearch'
import { Attribution } from '../components/Attribution'
import { DataErrorState, RateLimitBanner } from '../components/RateLimitBanner'
import { fmtTimeWib } from '../lib/format'

export function HomePage() {
  const [feed, setFeed] = useState<Feed>('new')
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ['radar', feed],
    queryFn: () => api.radar(feed),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false, // never poll while the tab is hidden
  })

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] leading-tight font-bold">
          Survival Lens — which new Solana tokens are surviving?
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Ranked by Survival Score, not volume. Alive / Fading / Dead, with the numbers that
          justify the label. Data as of{' '}
          {data?.asOf ? `${fmtTimeWib(data.asOf)} WIB` : '—'}
          {isFetching ? ' · refreshing…' : ''}
          {data?.tier ? ` · ${data.tier} tier` : ''}
        </p>
      </div>

      <TokenSearch />

      <RateLimitBanner asOf={data?.asOf ?? null} cache={data?.cache} sample={data?.sample} />

      {isError ? (
        <DataErrorState onRetry={() => refetch()} />
      ) : (
        <RadarTable
          entries={data?.entries ?? []}
          feed={feed}
          onFeed={setFeed}
          loading={!data}
        />
      )}

      <Attribution kind="onchain" />
    </div>
  )
}
