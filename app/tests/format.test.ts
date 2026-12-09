import { describe, expect, it } from 'vitest'
import { fmtUsd, fmtPct, fmtAge, fmtCompact } from '../src/lib/format'

describe('format', () => {
  it('fmtUsd handles nulls and tiny prices without $0 lies', () => {
    expect(fmtUsd(null)).toBe('—')
    expect(fmtUsd(undefined)).toBe('—')
    expect(fmtUsd(0.0000006573)).toBe('$0.000001')
    expect(fmtUsd(35443.0188)).toBe('$35.4k')
    expect(fmtUsd(746917.93)).toBe('$746.9k')
    expect(fmtUsd(13_800_000)).toBe('$13.80M')
  })
  it('fmtPct signs positives', () => {
    expect(fmtPct(6.25)).toBe('+6.3%')
    expect(fmtPct(-47.799)).toBe('-47.8%')
    expect(fmtPct(null)).toBe('—')
  })
  it('fmtAge renders minutes/hours/days', () => {
    const now = new Date('2026-12-09T15:19:00Z').getTime()
    expect(fmtAge('2026-12-09T15:17:07Z', now)).toBe('1m')
    expect(fmtAge('2026-12-09T09:19:00Z', now)).toBe('6h')
    expect(fmtAge('2026-12-03T01:07:50Z', now)).toBe('6d')
  })
  it('fmtCompact shortens txn counts', () => {
    expect(fmtCompact(15733)).toBe('16K')
    expect(fmtCompact(null)).toBe('—')
  })
})
