// One formatting helper, used everywhere (ARCHITECTURE.md §3.2).

export function fmtUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  if (n === 0) return '$0'
  const abs = Math.abs(n)
  if (abs < 0.01) return `$${n.toFixed(6)}`
  if (abs < 1) return `$${n.toFixed(4)}`
  if (abs < 1000) return `$${n.toFixed(2)}`
  if (abs < 1_000_000) return `$${(n / 1000).toFixed(1)}k`
  if (abs < 1_000_000_000) return `$${(n / 1_000_000).toFixed(2)}M`
  return `$${(n / 1_000_000_000).toFixed(2)}B`
}

export function fmtUsdFull(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  })
}

export function fmtCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return Intl.NumberFormat('en-US', { notation: 'compact' }).format(n)
}

export function fmtInt(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  return Math.round(n).toLocaleString('en-US')
}

export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)}%`
}

export function fmtAge(iso: string, nowMs = Date.now()): string {
  const ms = nowMs - new Date(iso).getTime()
  if (Number.isNaN(ms) || ms < 0) return '—'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d`
  return `${Math.floor(days / 30)}mo`
}

export function fmtTimeWib(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })
}

export function shortMint(mint: string): string {
  if (mint.length <= 10) return mint
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`
}
