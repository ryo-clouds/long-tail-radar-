// Local dev server for THIS sandbox only (not the deploy path).
// Why it exists: `wrangler pages dev` (workerd) cannot reach the internet
// here — the sandbox intercepts egress at the network level and workerd's
// fetch fails with an OpenSSL WRONG_VERSION_NUMBER error, while Node's
// fetch (NODE_USE_ENV_PROXY=1) goes through the egress proxy fine.
// The deployed path is Cloudflare Pages Functions (`npm run dev` on a
// normal network); this server imports the SAME route handlers and the
// same proxy core, so it verifies the real code end to end. The only part
// it does not exercise is the Cache API store (Node falls back to the
// in-memory store — the documented dev/test fallback).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { onRequest as trending } from "../functions/api/radar/trending";
import { onRequest as newPools } from "../functions/api/radar/new";
import { onRequest as top } from "../functions/api/radar/top";
import { onRequest as token } from "../functions/api/radar/token";
import { onRequest as search } from "../functions/api/radar/search";
import { onRequest as ohlcv } from "../functions/api/radar/ohlcv";
import { onRequest as leaderboard } from "../functions/api/radar/leaderboard";
import { onRequest as sol } from "../functions/api/radar/sol";
import { onRequest as solPrice } from "../functions/api/radar/sol-price";
import type { RadarContext } from "../functions/lib/radar";

const PORT = Number(process.env.PORT ?? 8790);
const DIST = fileURLToPath(new URL("../dist/", import.meta.url));

const routes: Record<string, (ctx: RadarContext) => Promise<Response>> = {
  "/api/radar/trending": trending,
  "/api/radar/new": newPools,
  "/api/radar/top": top,
  "/api/radar/token": token,
  "/api/radar/search": search,
  "/api/radar/ohlcv": ohlcv,
  "/api/radar/leaderboard": leaderboard,
  "/api/radar/sol": sol,
  "/api/radar/sol-price": solPrice,
};

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
    const handler = routes[url.pathname];
    if (handler) {
      const ctx: RadarContext = {
        request: new Request(url.toString(), { method: req.method, headers: req.headers as Record<string, string> }),
        env: {
          COINGECKO_API_KEY: process.env.COINGECKO_API_KEY,
          COINGECKO_API_ENV: process.env.COINGECKO_API_ENV,
          COINGECKO_BASE_URL: process.env.COINGECKO_BASE_URL,
        },
        waitUntil: (p) => {
          p.catch(() => undefined);
        },
      };
      const out = await handler(ctx);
      res.writeHead(out.status, Object.fromEntries(out.headers.entries()));
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    // Static SPA fallback.
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    try {
      const body = await readFile(join(DIST, file));
      res.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      const index = await readFile(join(DIST, "index.html"));
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(index);
    }
  } catch (err) {
    console.error(err);
    res.writeHead(500);
    res.end("dev server error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Long Tail Radar dev server on http://127.0.0.1:${PORT}`);
});
