import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { TOKEN_ERROR_NOTE } from '../lib/tierCopy'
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
        <p className="text-sm text-muted">{TOKEN_ERROR_NOTE}</p>
        <DataErrorState onRetry={() => refetch()} />
      </div>
    )
  }
  if (!data) return <p className="py-10 text-center text-sm text-muted">Loading token…</p>
  return <TokenDetailView token={data} />
}
