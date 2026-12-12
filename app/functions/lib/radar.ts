// Shared helpers for the /api/radar/* Pages Functions.
// Every response carries X-Radar-Cache + X-Radar-Data-As-Of (ARCH §3.3 step 7).

import type { CacheStatus, ProxyResponse } from "./proxyCore";
import { getCacheStore } from "./cacheStore";
import type { RadarEnv } from "./coingecko";
import type { DataSource, RadarEnvelope } from "./types";

/** Minimal Pages Function context (avoids the DOM vs workers-types Response clash). */
export interface RadarContext {
  request: Request;
  env: RadarEnv;
  waitUntil: (p: Promise<unknown>) => void;
}

export type RadarHandler = (context: RadarContext) => Promise<Response>;

/** Single-flight map, one per isolate, shared by all radar routes. */
export const inflight = new Map<string, Promise<ProxyResponse>>();

export function radarHeaders(
  cache: CacheStatus,
  asOf: string,
  retryAfter?: number,
  extraHeaders?: Record<string, string>,
): Headers {
  const h = new Headers({
    "Content-Type": "application/json",
    "X-Radar-Cache": cache,
    "X-Radar-Data-As-Of": asOf,
    "Cache-Control": "no-store",
  });
  if (retryAfter != null) h.set("Retry-After", String(retryAfter));
  if (extraHeaders) for (const [k, v] of Object.entries(extraHeaders)) h.set(k, v);
  return h;
}

export function jsonResponse(
  body: unknown,
  status: number,
  cache: CacheStatus,
  asOf: string,
  retryAfter?: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), { status, headers: radarHeaders(cache, asOf, retryAfter, extraHeaders) });
}

export function envelope<T>(
  data: T,
  meta: { source: DataSource; asOf: string; cache: CacheStatus; attribution: string; window?: string; sampleNote?: string },
): RadarEnvelope<T> {
  return { data, meta };
}

export function errorBody(code: string, message: string, extra?: Record<string, unknown>): Record<string, unknown> {
  return { error: message, code, ...extra };
}

export const ONCHAIN_ATTRIBUTION = "On-chain data provided by GeckoTerminal";
export const COINGECKO_ATTRIBUTION = "Data provided by CoinGecko";

/** The cache store for this isolate (Cache API in production, memory fallback in dev/tests). */
export function cacheStore() {
  return getCacheStore();
}
