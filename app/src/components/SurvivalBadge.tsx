import type { Verdict } from '../lib/types'

const verdictStyle: Record<Verdict, string> = {
  Alive: 'bg-alive/15 text-alive border-alive/40',
  Fading: 'bg-fading/15 text-fading border-fading/40',
  Dead: 'bg-dead/15 text-dead border-dead/40',
  'Too thin to judge': 'bg-muted/15 text-muted border-muted/40',
}

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase ${verdictStyle[verdict]}`}
    >
      {verdict}
    </span>
  )
}

/** Score + verdict + top reasons, always with the "our calculation" label. */
export function SurvivalBadge({
  score,
  verdict,
  reasons,
  lite,
  compact = false,
}: {
  score: number
  verdict: Verdict
  reasons: string[]
  lite: boolean
  compact?: boolean
}) {
  const barColor =
    verdict === 'Alive' ? 'bg-alive' : verdict === 'Fading' ? 'bg-fading' : verdict === 'Dead' ? 'bg-dead' : 'bg-muted'
  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
          <div className={`h-full ${barColor}`} style={{ width: `${score}%` }} />
        </div>
        <span className="num text-sm font-bold">{score}</span>
        <VerdictPill verdict={verdict} />
      </div>
      {!compact && (
        <div className="mt-1.5 space-y-0.5">
          {reasons.map((r) => (
            <p key={r} className="text-[12px] leading-snug text-muted">
              {r}
            </p>
          ))}
          <p className="text-[11px] text-muted/80">
            Survival Score — our calculation from CoinGecko data, not a CoinGecko rating
            {lite ? ' (lite mode: holder data not available on the free tier)' : ''}. Not
            financial advice.
          </p>
        </div>
      )}
    </div>
  )
}
