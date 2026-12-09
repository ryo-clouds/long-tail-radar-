import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RAW_NEW_POOL_CHAROC, RAW_TRENDING_POOL_LIANG } from "../functions/lib/mockData";
import { onRequest as top } from "../functions/api/radar/top";

// QA regression test (Build 1, 9 Dec 2026): the keyed /api/radar/top route
// returned HTTP 404 from the live pro upstream on 3 consecutive calls
// (verified against the keyed dev server on :8790), because it called the
// non-existent path /onchain/networks/solana/top_pools. Per CoinGecko's
// docs, top pools by network is /onchain/networks/{network}/pools
// (optionally ?sort=h24_volume_usd_desc). The stub below records the exact
// pathname the route requests and only serves the documented one.
describe("GET /api/radar/top (keyed)", () => {
  let server: Server;
  let baseUrl: string;
  const requestedPaths: string[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      requestedPaths.push(url.pathname);
      if (url.pathname === "/api/v3/onchain/networks/solana/pools") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ data: [RAW_TRENDING_POOL_LIANG, RAW_NEW_POOL_CHAROC] }));
      } else {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: { error_code: 404, error_message: "Not found" } }));
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as { port: number }).port;
    baseUrl = `http://127.0.0.1:${port}/api/v3`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("requests the documented /onchain/networks/solana/pools path and returns 200 with live entries", async () => {
    const res = await top({
      request: new Request("http://127.0.0.1/api/radar/top?page=1"),
      env: { COINGECKO_API_KEY: "qa-dummy-key", COINGECKO_API_ENV: "demo", COINGECKO_BASE_URL: baseUrl },
      waitUntil: () => undefined,
    });
    expect(requestedPaths).toContain("/api/v3/onchain/networks/solana/pools");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { entries: { symbol: string }[]; sample?: boolean; tier: string };
    expect(body.entries).toHaveLength(2);
    expect(body.entries[0]?.symbol).toBe("LIANG");
    expect(body.sample).toBeUndefined();
    expect(body.tier).toBe("demo");
  });
});
