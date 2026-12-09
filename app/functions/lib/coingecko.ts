// CoinGecko upstream client + response mapping (server-side only).
// The frontend never calls *.coingecko.com — only our /api/* (ARCH ADR-1).
// The API key lives in the Cloudflare env var, never in code or the bundle.

import { z } from "zod";
import { computeSurvivalScore } from "./survivalScore";
import type { PoolSummary, TxnWindow, VolumeWindow } from "./types";
import type { UpstreamResult } from "./proxyCore";

export interface RadarEnv {
  COINGECKO_API_KEY?: string;
  COINGECKO_API_ENV?: string;
  COINGECKO_BASE_URL?: string;
  COINGECKO_TIMEOUT_MS?: string;
}

export interface CoingeckoConfig {
  baseUrl: string;
  headerName: string;
  key: string | null;
  env: "demo" | "pro";
  timeoutMs: number;
  /** True when a key is configured (keyed Demo or Pro mode). */
  hasKey: boolean;
}

export function getCoingeckoConfig(env: RadarEnv): CoingeckoConfig {
  const plan = env.COINGECKO_API_ENV === "pro" ? "pro" : "demo";
  const key = env.COINGECKO_API_KEY?.trim() ? env.COINGECKO_API_KEY.trim() : null;
  const baseUrl =
    env.COINGECKO_BASE_URL?.trim() ||
    (plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3");
  const timeoutMs = Number.parseInt(env.COINGECKO_TIMEOUT_MS ?? "8000", 10) || 8000;
  return {
    baseUrl,
    headerName: plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
    key,
    env: plan,
    timeoutMs,
    hasKey: key != null,
  };
}

/** TTL seconds. Detail is 30s on Pro, 60s on Demo; everything doubles with no key (ARCH §6.3). */
export function ttlFor(kind: "list" | "detail" | "ohlcv" | "tokenInfo" | "leaderboard" | "solPrice", cfg: CoingeckoConfig): number {
  const base =
    kind === "list"
      ? 60
      : kind === "detail"
        ? cfg.env === "pro"
          ? 30
          : 60
        : kind === "ohlcv"
          ? 300
          : kind === "tokenInfo"
            ? 3600
            : kind === "leaderboard"
              ? 3600
              : 60;
  return cfg.hasKey ? base : base * 2;
}

export async function fetchUpstream(url: string, cfg: CoingeckoConfig): Promise<UpstreamResult> {
  // Identify our server proxy honestly by product name. Do NOT send the
  // default undici UA: CoinGecko's edge 401s keyless calls carrying it
  // (verified 9 Dec 2026: undici UA → 401, product UA → 200 on the same URL).
  // No explicit Accept header — fetch defaults to */*, which matches the
  // edge-cache path for these list endpoints.
  const headers: Record<string, string> = {
    "User-Agent": "Long-Tail-Radar/0.1 (CoinGecko API Hackathon entry; server-side proxy)",
  };
  if (cfg.key) headers[cfg.headerName] = cfg.key;
  let res: Response;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(cfg.timeoutMs) });
  } catch (err) {
    // Server-side log only (never leaks the key: headers are not logged).
    console.error(`[radar] upstream fetch failed for ${new URL(url).pathname}:`, err instanceof Error ? err.message : err);
    return { status: 502, body: { error: "Upstream request failed or timed out" } };
  }
  const retryAfterHeader = res.headers.get("Retry-After");
  const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) || undefined : undefined;
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = { error: "Upstream returned non-JSON" };
  }
  if (res.status !== 200) {
    console.error(`[radar] upstream ${res.status} for ${new URL(url).pathname}:`, JSON.stringify(body).slice(0, 300));
  }
  return { status: res.status, body, retryAfter };
}

// ── Loose Zod validation at the proxy boundary ──────────────────────────
// Schemas are deliberately loose (unknown fields pass through): a changed
// upstream field must fail loudly with a 502, not silently render garbage,
// and must not break on every upstream addition (ARCH §1, §3.3 step 6).
const poolListSchema = z
  .object({ data: z.array(z.unknown()).optional().default([]) })
  .passthrough();

function toNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function pickWindows(
  obj: unknown,
  windows: VolumeWindow[],
): Partial<Record<VolumeWindow, number>> {
  const out: Partial<Record<VolumeWindow, number>> = {};
  if (typeof obj !== "object" || obj === null) return out;
  for (const w of windows) {
    const v = toNum((obj as Record<string, unknown>)[w]);
    if (v != null) out[w] = v;
  }
  return out;
}

const WINDOWS: VolumeWindow[] = ["m5", "m15", "m30", "h1", "h6", "h24"];

/** Map one raw JSON:API pool item (live or mock) to our flat PoolSummary. Returns null when unmappable. */
export function mapPool(raw: unknown): PoolSummary | null {
  if (typeof raw !== "object" || raw === null) return null;
  const item = raw as Record<string, unknown>;
  const attrs = (item.attributes ?? {}) as Record<string, unknown>;
  const rels = (item.relationships ?? {}) as Record<string, { data?: { id?: string } }>;
  const address = typeof attrs.address === "string" ? attrs.address : typeof item.id === "string" ? item.id.replace(/^solana_/, "") : null;
  if (!address) return null;
  const strip = (id: string | undefined) => (id ? id.replace(/^solana_/, "") : "");
  const txns = (attrs.transactions ?? {}) as Record<string, Record<string, unknown>>;
  const txnTotals: Partial<Record<VolumeWindow, number>> = {};
  const txnWindows: Partial<Record<VolumeWindow, TxnWindow>> = {};
  for (const w of WINDOWS) {
    const t = txns[w];
    if (t && typeof t === "object") {
      const total = (toNum(t.buys) ?? 0) + (toNum(t.sells) ?? 0);
      txnTotals[w] = total;
      txnWindows[w] = {
        buys: toNum(t.buys) ?? 0,
        sells: toNum(t.sells) ?? 0,
        ...(toNum(t.buyers) != null ? { buyers: toNum(t.buyers) as number } : {}),
        ...(toNum(t.sellers) != null ? { sellers: toNum(t.sellers) as number } : {}),
        ...(toNum(t.unique_traders) != null ? { uniqueTraders: toNum(t.unique_traders) as number } : {}),
      };
    }
  }
  const uniqueTradersH24 =
    txns.h24 && typeof txns.h24 === "object" ? toNum(txns.h24.unique_traders) : null;

  const name = typeof attrs.name === "string" ? attrs.name : address;
  const partial = {
    poolAddress: address,
    name,
    symbol: name.split(" / ")[0] ?? name,
    baseMint: strip(rels.base_token?.data?.id),
    quoteMint: strip(rels.quote_token?.data?.id),
    dex: rels.dex?.data?.id ?? "unknown",
    poolCreatedAt: typeof attrs.pool_created_at === "string" ? attrs.pool_created_at : "",
    priceUsd: toNum(attrs.base_token_price_usd),
    fdvUsd: toNum(attrs.fdv_usd),
    marketCapUsd: toNum(attrs.market_cap_usd),
    reserveInUsd: toNum(attrs.reserve_in_usd),
    volumeUsd: pickWindows(attrs.volume_usd, WINDOWS),
    transactions: txnTotals,
    txnWindows,
    uniqueTradersH24,
    priceChangePct: pickWindows(attrs.price_change_percentage, WINDOWS),
  };
  return {
    ...partial,
    survival: computeSurvivalScore({
      poolAddress: address,
      name: partial.name,
      reserveInUsd: partial.reserveInUsd,
      fdvUsd: partial.fdvUsd,
      marketCapUsd: partial.marketCapUsd,
      poolCreatedAt: partial.poolCreatedAt || null,
      volumeUsd: partial.volumeUsd,
      transactions: partial.transactions,
      uniqueTradersH24: partial.uniqueTradersH24,
    }),
  };
}

/** Validate + map a pool-list upstream body. Throws on schema failure (caller maps to 502). */
export function mapPoolList(body: unknown): PoolSummary[] {
  const parsed = poolListSchema.safeParse(body);
  if (!parsed.success) throw new Error("Upstream pool list failed validation");
  const out: PoolSummary[] = [];
  for (const item of parsed.data.data) {
    const mapped = mapPool(item);
    if (mapped) out.push(mapped);
  }
  return out;
}
