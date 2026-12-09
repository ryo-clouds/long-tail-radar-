// Attribution — mandatory on every data view (API-RESEARCH.md §5).
// On-chain data → GeckoTerminal logo + "On-chain data powered by
// GeckoTerminal" → geckoterminal.com. Market/price data → CoinGecko logo +
// "Data provided by CoinGecko" → coingecko.com. Plus the literal
// "Powered by CoinGecko" string (≥10px, API Terms) in the footer.
// Logos are local files downloaded from the official sources — never
// hotlinked sample images, never modified. No endorsement language.

export function Attribution({ kind = 'onchain' }: { kind?: 'onchain' | 'market' | 'both' }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-muted">
      {(kind === 'onchain' || kind === 'both') && (
        <a
          href="https://www.geckoterminal.com?utm_source=long-tail-radar&utm_medium=referral"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 hover:text-text"
        >
          <img src="/logos/geckoterminal-symbol.svg" alt="GeckoTerminal logo" className="h-4 w-4" />
          <span>On-chain data powered by GeckoTerminal</span>
        </a>
      )}
      {(kind === 'market' || kind === 'both') && (
        <a
          href="https://www.coingecko.com?utm_source=long-tail-radar&utm_medium=referral"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 hover:text-text"
        >
          <img src="/logos/coingecko.svg" alt="CoinGecko logo" className="h-4 w-4" />
          <span>Data provided by CoinGecko</span>
        </a>
      )}
    </div>
  )
}

/** Footer strip: literal "Powered by CoinGecko" (API Terms, ≥10px). */
export function PoweredByFooter() {
  return (
    <footer className="border-t border-line px-5 py-4 text-[11px] leading-relaxed text-muted">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <span>
          Powered by CoinGecko · Solana on-chain DEX data, via the CoinGecko API. Survival
          Scores are our own calculation, not a CoinGecko rating. Not financial advice.
        </span>
        <Attribution kind="both" />
      </div>
    </footer>
  )
}
