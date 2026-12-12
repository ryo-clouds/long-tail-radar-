import { Link } from 'react-router-dom'
import type { TokenDetail } from '../lib/types'
import { fmtAge, fmtCompact, fmtPct, fmtUsd, fmtUsdFull, shortMint } from '../lib/format'
import { holderSafetyStats } from '../lib/api'
import { SurvivalBadge } from './SurvivalBadge'
import { Attribution } from './Attribution'
import { ChangeSparkline, Sparkline } from './Sparkline'
import { AnalystGated } from './RateLimitBanner'
import { useWatchlist } from '../hooks/useWatchlist'

export function TokenDetailView({ token }: { token: TokenDetail }) {
  const { has, toggle } = useWatchlist()
  const txnsH24 = token.txns.h24 ? token.txns.h24.buys + token.txns.h24.sells : null
  const fdvReserve =
    token.fdvUsd !== null && token.reserveInUsd !== null && token.reserveInUsd > 0
      ? token.fdvUsd / token.reserveInUsd
      : null

  const holderSafety = holderSafetyStats(token)
  const stats: [string, string, string?][] = [
    ['FDV', token.fdvUsd !== null ? fmtUsd(token.fdvUsd) : '—'],
    [
      'Market cap',
      token.marketCapUsd !== null
        ? fmtUsd(token.marketCapUsd)
        : 'FDV, mcap not yet reported',
    ],
    [
      'Reserve (liq. proxy)',
      token.reserveInUsd !== null ? fmtUsdFull(token.reserveInUsd) : 'not reported',
    ],
    ['Volume h24', token.volumeUsd.h24 != null ? fmtUsdFull(token.volumeUsd.h24) : '—'],
    ['Txns h24', txnsH24 !== null ? fmtCompact(txnsH24) : '—'],
    ['FDV / reserve', fdvReserve !== null ? `${fdvReserve.toFixed(1)}×` : '—'],
  ]

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">
            {token.name} · {token.dex}
          </h1>
          <button
            onClick={() => toggle(token.mint)}
            className={`rounded-md border px-3 py-1.5 text-[13px] font-semibold ${
              has(token.mint)
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-line text-muted hover:text-text'
            }`}
          >
            {has(token.mint) ? '★ Watching' : '☆ Watch'}
          </button>
        </div>
        <p className="mt-1 text-[13px] text-muted">
          {token.priceUsd !== null ? fmtUsd(token.priceUsd) : 'Price not reported'} · h24{' '}
          {fmtPct(token.priceChangePct.h24)} · Pool created {fmtAge(token.poolCreatedAt)} ago · mint{' '}
          <span className="num">{shortMint(token.mint)}</span> ·{' '}
          <a
            className="text-accent hover:underline"
            href={`https://www.geckoterminal.com/solana/tokens/${token.mint}`}
            target="_blank"
            rel="noreferrer"
          >
            View on GeckoTerminal ↗
          </a>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {stats.map(([k, v, note]) => (
          <div key={k} className="rounded-lg border border-line bg-surface p-3">
            <p className="text-[11px] tracking-wide text-muted uppercase">{k}</p>
            <p className="num mt-1 text-[15px] font-bold break-words">{v}</p>
            {note && <p className="text-[11px] text-muted">{note}</p>}
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-line bg-surface p-4">
        <h2 className="text-lg font-bold">Survival read</h2>
        <div className="mt-2">
          <SurvivalBadge
            score={token.score}
            verdict={token.verdict}
            reasons={token.reasons}
            lite={token.scoreLite}
          />
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          Volume windows — m5 {fmtUsd(token.volumeUsd.m5)} · h1 {fmtUsd(token.volumeUsd.h1)} · h6{' '}
          {fmtUsd(token.volumeUsd.h6)} · h24 {fmtUsd(token.volumeUsd.h24)}. Missing windows mean
          the API did not report them, not zero volume.
          {holderSafety
            ? ' Holder and safety data below are as reported by the CoinGecko token info endpoint.'
            : ' Holder and safety data were not reported for this token in this snapshot, so they are not shown — never estimated.'}
        </p>
      </div>

      {holderSafety && (
        <div className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-lg font-bold">Holders &amp; safety</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            {holderSafety.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line bg-surface p-3">
                <p className="text-[11px] tracking-wide text-muted uppercase">{k}</p>
                <p className="num mt-1 text-[15px] font-bold break-words">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            As reported by the CoinGecko token info endpoint via our proxy. A mint or freeze
            authority of “none” means no authority was reported for this token; fields the API
            omitted read “not reported”, never estimated.
          </p>
        </div>
      )}

      <div className="rounded-lg border border-line bg-surface p-4">
        <h2 className="text-lg font-bold">Price</h2>
        {token.ohlcv && token.ohlcv.length > 1 ? (
          <>
            <Sparkline
              values={token.ohlcv.map((b) => b.close)}
              width={640}
              height={120}
              label="OHLCV closes from CoinGecko"
            />
            <p className="mt-2 text-[12px] text-muted">
              OHLCV closes, {token.ohlcv.length} bars, from the CoinGecko API via our proxy.
            </p>
          </>
        ) : token.ohlcvGated ? (
          <div className="mt-2 space-y-3">
            <ChangeSparkline
              changes={[
                token.priceChangePct.m5,
                token.priceChangePct.m15,
                token.priceChangePct.m30,
                token.priceChangePct.h1,
                token.priceChangePct.h6,
                token.priceChangePct.h24,
              ]}
            />
            <p className="text-[12px] text-muted">
              Sparkline from the price-change windows the pool payload reports (m5 → h24) — the
              OHLCV chart itself is key-gated (API-RESEARCH §1.5) and shows here once the API
              key is wired in. No bars are invented.
            </p>
            <AnalystGated
              feature="OHLCV chart"
              detail="Needs an API key — OHLCV is key-gated (a free Demo key unlocks it). No bars are shown rather than a placeholder."
            />
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">No OHLCV data was returned for this pool.</p>
        )}
      </div>

      <Attribution kind="both" />
      <p className="text-[12px] text-muted">
        <Link to="/" className="text-accent hover:underline">
          ← Back to the Radar
        </Link>
      </p>
    </div>
  )
}
