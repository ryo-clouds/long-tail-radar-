// Shared types for Long Tail Radar. The frontend talks ONLY to our /api/*
// contract (see functions/); it never reads CoinGecko `attributes.*` directly.

export type Verdict = "Alive" | "Fading" | "Dead" | "Too thin to judge";

export type VolumeWindow = "m5" | "m15" | "m30" | "h1" | "h6" | "h24";

/** Raw per-window txn counts as CoinGecko reports them (buys/sells + traders).
 * Optional fields are omitted when the API does not report them (never null),
 * matching the frontend's TxnWindow shape. */
export interface TxnWindow {
  buys: number;
  sells: number;
  buyers?: number;
  sellers?: number;
  uniqueTraders?: number;
}

/** Flat pool summary mapped from a CoinGecko onchain pool payload. */
export interface PoolSummary {
  poolAddress: string;
  name: string;
  /** Token symbol derived from the pool name ("LIANG / SOL" → "LIANG"). */
  symbol: string;
  baseMint: string;
  quoteMint: string;
  dex: string;
  poolCreatedAt: string; // ISO timestamp from `pool_created_at`
  priceUsd: number | null;
  /** FDV is the fallback when `market_cap_usd` is null on brand-new pools. */
  fdvUsd: number | null;
  marketCapUsd: number | null;
  /** Liquidity proxy: CoinGecko has no `liquidity_usd` field. */
  reserveInUsd: number | null;
  volumeUsd: Partial<Record<VolumeWindow, number>>;
  /** Total txns (buys + sells) per window. */
  transactions: Partial<Record<VolumeWindow, number>>;
  /** Raw per-window txn breakdown (buys/sells/traders) — the frontend's `txns` shape. */
  txnWindows: Partial<Record<VolumeWindow, TxnWindow>>;
  uniqueTradersH24: number | null;
  priceChangePct: Partial<Record<VolumeWindow, number>>;
  survival: SurvivalScoreResult;
}

export interface SurvivalScoreInput {
  poolAddress: string;
  name?: string;
  reserveInUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd?: number | null;
  poolCreatedAt: string | null;
  volumeUsd: Partial<Record<VolumeWindow, number>>;
  transactions: Partial<Record<VolumeWindow, number>>;
  uniqueTradersH24?: number | null;
  /** GT Score from token info, when available (Demo tier: absent). */
  gtScore?: number | null;
  /** Top-10 holder share %, Analyst+ only (Demo tier: absent). */
  top10HolderSharePct?: number | null;
  /** Override "now" for tests. Defaults to new Date(). */
  now?: Date | string;
}

export interface SurvivalScoreResult {
  /** 0–100 integer. */
  score: number;
  verdict: Verdict;
  /** "lite" = holder/GT inputs absent (Demo tier / keyless). "full" = present. */
  mode: "lite" | "full";
  /** Component sub-scores (each 0..its max), so the UI can show every input. */
  components: {
    volumePersistence: number; // /30
    txnActivity: number; // /20
    liquidityDepth: number; // /20
    fdvLiquidity: number; // /15
    poolAge: number; // /15
  };
  /** Top 2 reasons, each naming a checkable number. */
  reasons: string[];
  /** True when reserve is below the liquidity floor (or unknown). */
  belowLiquidityFloor: boolean;
  /** Fixed label — the UI must render this next to the score. */
  label: string;
}

/** Holder data from token /info (D16). Fields null when /info omits them. */
export interface TokenHolders {
  count: number | null;
  top10SharePct: number | null;
}

/** Safety data from token /info (D16). Authorities are upstream strings ("no"/address). */
export interface TokenSafety {
  gtScore: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
}

export interface TokenDetail {
  mint: string;
  name: string | null;
  symbol: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  reserveInUsd: number | null;
  volumeUsd: Partial<Record<VolumeWindow, number>>;
  transactions: Partial<Record<VolumeWindow, number>>;
  uniqueTradersH24: number | null;
  priceChangePct: Partial<Record<VolumeWindow, number>>;
  dex: string | null;
  poolAddress: string | null;
  poolCreatedAt: string | null;
  gtScore: number | null;
  /** From live token /info only (D16); null on failure/no-key (lite mode). */
  holders: TokenHolders | null;
  safety: TokenSafety | null;
  topPools: PoolSummary[];
  survival: SurvivalScoreResult | null;
  /** Listed-coin enrichment (from /coins/solana/contract/{mint}) when available. */
  coinGeckoId: string | null;
  categories: string[];
}

export interface OhlcvBar {
  /** Unix seconds. */
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
}

export type DataSource = "live" | "sample";

/** Envelope for every /api/radar/* response. */
export interface RadarEnvelope<T> {
  data: T;
  meta: {
    /** "live" = CoinGecko upstream. "sample" = labelled mock/sample data (no key wired yet). */
    source: DataSource;
    asOf: string; // ISO timestamp of the data
    cache: "HIT" | "STALE" | "MISS";
    attribution: string;
    /** Present on the leaderboard: the honest window the numbers cover. */
    window?: string;
    /** Present when source === "sample". */
    sampleNote?: string;
  };
}

export interface LeaderboardRow {
  dex: string;
  pools: number;
  alive: number;
  fading: number;
  dead: number;
  tooThin: number;
  /** Alive / total pools in the window, %. */
  survivalRatePct: number;
  medianScore: number;
}

export interface LeaderboardData {
  rows: LeaderboardRow[];
  /** Honest window label, e.g. "past 48h (new_pools feed window)". Never 7d/30d from 48h of data. */
  window: string;
  windowStart: string;
  windowEnd: string;
  computedAt: string;
  poolsConsidered: number;
  /** Megafilter cohorts (D16): rows hidden per-DEX when total < 5 (D14 min-n).
   * Empty/absent → gated in the contract; never derived from 48h data. */
  sevenDayRows?: LeaderboardRow[];
  thirtyDayRows?: LeaderboardRow[];
  /** Cohort pools sampled (after dedupe), even when all rows are hidden. */
  sevenDayPools?: number;
  thirtyDayPools?: number;
  /** Honest labelling for each cohort (window sampled, or why gated). */
  sevenDayNote?: string;
  thirtyDayNote?: string;
}
