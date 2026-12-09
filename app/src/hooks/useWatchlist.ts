import { useEffect, useState } from 'react'

const KEY = 'long-tail-radar:watchlist:v1'
export const MAX_WATCHLIST = 20

function read(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as unknown
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Watchlist lives in localStorage only — no accounts, no DB (ADR-5). */
export function useWatchlist() {
  const [mints, setMints] = useState<string[]>(() => read())

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(mints))
    } catch {
      // storage full/blocked: keep in-memory only, never crash the page
    }
  }, [mints])

  return {
    mints,
    has: (mint: string) => mints.includes(mint),
    toggle: (mint: string) =>
      setMints((prev) =>
        prev.includes(mint)
          ? prev.filter((m) => m !== mint)
          : prev.length >= MAX_WATCHLIST
            ? prev // at cap: silently keep the list; the view explains the cap
            : [...prev, mint],
      ),
    remove: (mint: string) => setMints((prev) => prev.filter((m) => m !== mint)),
    clear: () => setMints([]),
    atCap: mints.length >= MAX_WATCHLIST,
  }
}
