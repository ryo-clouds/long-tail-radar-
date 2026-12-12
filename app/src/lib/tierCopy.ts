// Tier-aware UI copy — pure helpers so the rule is testable, not
// scattered through components:
//
//   "sample" / "needs a key" wording may appear ONLY when the proxy
//   actually reports it (the `sample` flag on a list response, or
//   `ohlcvGated: true` on a token detail). Live data (tier demo/pro,
//   no sample flag) must never carry that copy.
//
// The gated empty states themselves live in RateLimitBanner.tsx /
// TokenDetail.tsx and are rendered only on those same flags.

/** Suffix for the Compare empty state — sample note only in sample mode. */
export function compareEmptyNote(sample?: boolean): string | null {
  return sample ? 'In sample mode only the recorded pools are searchable.' : null
}

/** Leaderboard subtitle — "live" is claimed only when the feed is live. */
export function leaderboardSubtitle(sample?: boolean): string {
  return sample
    ? 'Survival rate by DEX/launchpad, computed from the sample pool set — see the banner above.'
    : 'Survival rate by DEX/launchpad, computed from live CoinGecko pool data.'
}

/** Token-page error note. Deliberately says nothing about an API key:
//  with a key wired in, a failed detail fetch is an upstream/lookup
//  problem, not a missing key — claiming otherwise would be wrong. */
export const TOKEN_ERROR_NOTE =
  'No data for this mint in the current feed — it may be unlisted, too new for the cached lists, or the detail endpoint is temporarily unavailable.'

/** Leaderboard rows tally only Alive/Fading/Dead; pools below the $1k
 *  floor ("Too thin to judge") are the unjudged remainder. Derived from
 *  the proxy's own numbers — never invented. */
export function tooThinCount(row: {
  total: number
  alive: number
  fading: number
  dead: number
}): number {
  return Math.max(0, row.total - row.alive - row.fading - row.dead)
}

/** 7d/30d gated detail. The Analyst key IS wired (tier pro) — what is
 *  missing is the megafilter feed, so the copy must not claim "currently
 *  on the free tier". Used for both the 7d and 30d boxes. */
export const MEGAFILTER_GATED_DETAIL =
  'Needs the Analyst megafilter feed — when cohort data is unavailable or too small to present, the 48h cohort above is the live window. No data is shown rather than a placeholder.'
