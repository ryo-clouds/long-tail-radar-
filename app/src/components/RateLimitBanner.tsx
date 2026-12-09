import { fmtTimeWib } from '../lib/format'

/** Rate-limit / staleness UX (ARCHITECTURE.md §5.4). Never a spinner,
 *  never a fabricated number. Data age is always shown. */
export function RateLimitBanner({
  asOf,
  cache,
  sample,
}: {
  asOf: string | null
  cache?: 'HIT' | 'STALE' | 'MISS'
  sample?: boolean
}) {
  if (sample) {
    return (
      <div className="rounded-md border border-fading/40 bg-fading/10 px-4 py-3 text-[13px] text-fading">
        <strong>Sample data.</strong> The API proxy is not connected yet, so this view shows
        the 2 real pools recorded in API research (9 Dec 2026, {asOf ? fmtTimeWib(asOf) : '—'}{' '}
        WIB). No numbers here are invented — when the proxy lands, live data replaces this
        banner automatically.
      </div>
    )
  }
  if (cache === 'STALE' && asOf) {
    return (
      <div className="rounded-md border border-fading/40 bg-fading/10 px-4 py-3 text-[13px] text-fading">
        Live data is busy — showing data from {fmtTimeWib(asOf)} WIB. Refreshes automatically.
      </div>
    )
  }
  return null
}

/** Honest empty state for key-gated features.
 *  `detail` overrides the default Analyst-key copy — e.g. OHLCV is
 *  unlocked by any key (even a free Demo key), not Analyst-only. */
export function AnalystGated({ feature, detail }: { feature: string; detail?: string }) {
  return (
    <div className="rounded-md border border-line bg-surface px-4 py-6 text-center">
      <p className="text-sm font-semibold">{feature} is not available right now.</p>
      <p className="mt-1 text-[13px] text-muted">
        {detail ??
          'Needs the Analyst key — currently on the free tier. No data is shown rather than a placeholder.'}
      </p>
    </div>
  )
}

/** Full-screen error state (429 with no cache, 5xx). Retry, not a spinner. */
export function DataErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-md border border-line bg-surface px-4 py-10 text-center">
      <p className="text-sm font-semibold">CoinGecko is rate-limiting us right now.</p>
      <p className="mt-1 text-[13px] text-muted">Retry in ~60s. No data is shown rather than a guess.</p>
      <button
        onClick={onRetry}
        className="mt-4 rounded-md border border-accent/50 px-4 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent/10"
      >
        Retry
      </button>
    </div>
  )
}
