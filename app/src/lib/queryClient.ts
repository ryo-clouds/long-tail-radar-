import { QueryClient } from '@tanstack/react-query'

// TanStack Query defaults (ARCHITECTURE.md §5.2): staleTime mirrors the
// proxy TTLs; never refetch while the tab is hidden (refetchInterval is
// only set per-query with `refetchIntervalInBackground: false`); stop
// retrying a 401/404 — retrying a key-gated endpoint burns budget.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => {
        const status = (err as Error & { status?: number }).status
        if (status === 401 || status === 404 || status === 400) return false
        return count < 2
      },
    },
  },
})
