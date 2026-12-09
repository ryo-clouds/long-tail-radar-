import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { TokenDetailView } from '../components/TokenDetail'
import { DataErrorState } from '../components/RateLimitBanner'

export function TokenPage() {
  const { mint } = useParams<{ mint: string }>()
  const { data, isError, refetch } = useQuery({
    queryKey: ['token', mint],
    queryFn: () => api.token(mint ?? ''),
    enabled: Boolean(mint),
    staleTime: 60_000,
  })

  if (!mint) return <p className="text-sm text-muted">No mint in the URL.</p>
  if (isError) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          No data for this mint in the current feed — it may be unlisted, too new for the
          cached lists, or the detail endpoint needs the API key (detail is key-gated,
          API-RESEARCH §1.5).
        </p>
        <DataErrorState onRetry={() => refetch()} />
      </div>
    )
  }
  if (!data) return <p className="py-10 text-center text-sm text-muted">Loading token…</p>
  return <TokenDetailView token={data} />
}
