// Stub CoinGecko upstream for offline contract verification (dev only).
// Serves the RECORDED payloads from app/functions/lib/mockData.ts as if
// they came from api.coingecko.com, so the proxy's mapping → flat contract
// → cache headers can be verified end to end without spending the keyless
// quota (which CoinGecko's edge exhausted for this sandbox IP on 9 Dec 2026:
// keyless list calls now 401 at the origin; cached copies still return 200).
// Everything else 401s, exactly like the real key-gated endpoints.
import { createServer } from "node:http";
import { RAW_NEW_POOL_CHAROC, RAW_TRENDING_POOL_LIANG } from "../functions/lib/mockData.ts";

const PORT = 8899;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const json = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === "/api/v3/onchain/networks/solana/trending_pools") {
    return json(200, { data: [RAW_TRENDING_POOL_LIANG, RAW_NEW_POOL_CHAROC] });
  }
  if (url.pathname === "/api/v3/onchain/networks/solana/new_pools") {
    return json(200, { data: [RAW_NEW_POOL_CHAROC, RAW_TRENDING_POOL_LIANG] });
  }
  if (url.pathname === "/api/v3/simple/price") {
    return json(200, { solana: { usd: 62.57, usd_market_cap: 37203727260, usd_24h_vol: 3373489181, usd_24h_change: 6.25 } });
  }
  return json(401, {
    status: { error_code: 401, error_message: "Requests without API key are not allowed for this endpoint." },
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Stub CoinGecko on http://127.0.0.1:${PORT}`);
});
