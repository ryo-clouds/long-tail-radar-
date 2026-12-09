// Hand-rolled SVG sparkline (ARCHITECTURE.md §1: no chart lib in v1).
// Drawn from real numbers only — OHLCV closes when available, otherwise
// the price-change windows the pool payload actually reports.

export function Sparkline({
  values,
  width = 120,
  height = 36,
  label,
}: {
  values: number[]
  width?: number
  height?: number
  label?: string
}) {
  if (values.length < 2) {
    return (
      <span className="text-[12px] text-muted">
        {label ?? 'Not enough points for a sparkline'}
      </span>
    )
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (width - 4) + 2
    const y = height - 3 - ((v - min) / span) * (height - 6)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const up = values[values.length - 1] >= values[0]
  const color = up ? '#22c55e' : '#ef4444'
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label ?? 'Price sparkline'}
      className="shrink-0"
    >
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.5" />
      <circle
        cx={pts[pts.length - 1].split(',')[0]}
        cy={pts[pts.length - 1].split(',')[1]}
        r="2.5"
        fill={color}
      />
    </svg>
  )
}

/** Derive a sparkline from the price-change windows the payload reports
 *  (m5 → m15 → m30 → h1 → h6 → h24), indexed to 100 at the oldest window. */
export function ChangeSparkline({ changes }: { changes: (number | null | undefined)[] }) {
  const present = changes.filter((c): c is number => typeof c === 'number')
  if (present.length < 2) return <Sparkline values={[]} label="No window history reported" />
  // changes are % vs now; index backwards from 100 (now) to reconstruct a path.
  const values = [100]
  for (let i = present.length - 1; i >= 0; i--) {
    values.push(100 / (1 + present[i] / 100))
  }
  return <Sparkline values={values.reverse()} label="Price path implied by reported change windows" />
}
