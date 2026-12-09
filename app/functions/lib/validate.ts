// Input validation for the /api/radar/* proxy. Runs BEFORE anything touches
// CoinGecko — invalid input gets a 400 and never reaches the upstream.

const BASE58_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Solana mint / pool address: base58, 32–44 chars. Rejects SQL-ish strings, overlong input, non-base58 chars (0, O, I, l). */
export function isBase58Mint(value: string | null | undefined): value is string {
  return typeof value === "string" && BASE58_MINT.test(value);
}

/** ?page=N, clamped to 1..100. Defaults to 1. */
export function parsePage(value: string | null | undefined): number {
  const n = Number.parseInt(value ?? "1", 10);
  if (!Number.isFinite(n)) return 1;
  return Math.min(100, Math.max(1, n));
}

/** Search query: trimmed, 2–100 chars. Returns null when invalid. */
export function parseSearchQuery(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const q = value.trim();
  if (q.length < 2 || q.length > 100) return null;
  return q;
}
