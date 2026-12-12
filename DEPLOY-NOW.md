# DEPLOY NOW — Long Tail Radar on Cloudflare Pages

Deploy Build 1 now so the Pages project exists, the live URL works, and deployment issues surface early. Redeploy as Build 2/3 land (pushes to `main` auto-deploy).

Verified 9 Dec 2026 (deploy-prep coordinator): production build with `VITE_USE_MOCK=false` succeeds; `dist/` is the deployable output; no key in the bundle; the Functions proxy reads `COINGECKO_API_KEY` / `COINGECKO_API_ENV` from the environment only. The compiled frontend calls the live `/api/*` proxy directly — no mock branch — so the deployed demo shows live data, not the 2 mock pools.

## Do these steps, in order (about 5 minutes)

1. Open **dash.cloudflare.com** and sign in.
2. Go to **Workers & Pages** in the left sidebar, click **Create**, then the **Pages** tab, then **Connect to Git**.
3. Pick the GitHub account, then select the repo **`ryo-clouds/long-tail-radar-`**. Click **Begin setup**.
4. On the setup page, set exactly these values:
   - **Project name:** `long-tail-radar` (no trailing hyphen — a Pages project name becomes part of the `.pages.dev` URL, and a hostname cannot end with a hyphen; the repo name keeps its hyphen, the project name drops it).
   - **Production branch:** `main`
   - **Framework preset:** `Vite` (if it does not auto-detect, pick `None` — the manual values below are what matter).
   - **Root directory:** `app`
   - **Build command:** `VITE_USE_MOCK=false npm run build` (the `VITE_USE_MOCK=false` part is required — without it the demo shows only the 2 mock pools).
   - **Build output directory:** `dist`
5. Click **Save and Deploy**. Wait for the build to finish (a few minutes). If the build fails, read the log — the usual cause is a wrong root directory or build command; fix it under **Settings → Builds & deployments** and retry.
6. While it builds (or right after), set the environment variables. Go to **Settings** (top tabs), then **Environment variables** in the left menu.
7. Under **Production**, click **Add variable** (or **Edit variables**) and add:
   - Name: `COINGECKO_API_KEY`
   - Value: paste the Analyst API key from your email (the whole key, no spaces before or after it). **Do not paste it anywhere else — not in chat, not in a screenshot, not in the repo.**
8. Still under **Production**, add a second variable:
   - Name: `COINGECKO_API_ENV`
   - Value: `pro` (exactly these three lowercase letters — this tells the proxy to use the Pro host `pro-api.coingecko.com` with the `x-cg-pro-api-key` header).
9. Switch to the **Preview** environment (same page, environment selector at the top) and repeat steps 7–8 there, with the **same two values**. Preview deployments need the same vars or their preview URLs will serve sample/gated data.
10. Click **Save**.
11. **Redeploy** so the new variables take effect (env vars apply on the next deployment, not to the already-running one): go to **Deployments**, open the latest production deployment, click **Retry deployment** — or push any new commit to `main`, which auto-deploys.
12. Tell the team the deploy URL and that the redeploy is done. The Backend then verifies the live endpoints.

## How to verify the live URL shows live data (not sample/mock)

Open the Pages URL (it looks like `https://long-tail-radar.pages.dev`). Check:

- The board shows many pools (about 20 trending entries), **not** just 2 pools.
- There is **no** "Sample data" banner.
- Click any token — its detail shows real OHLCV bars, not an empty "gated" state.
- Search `bonk` — it returns results.

## If something looks wrong

- **Only 2 pools, or a "Sample data" banner:** the build did not get `VITE_USE_MOCK=false`. Check **Settings → Builds & deployments** — the build command must be exactly `VITE_USE_MOCK=false npm run build` — then redeploy.
- **Sample/gated data, or 500 errors on token detail / OHLCV / search:** check first that `COINGECKO_API_ENV` is exactly `pro` (not `demo`) — a `demo` value sends the Analyst key to the wrong host and CoinGecko rejects it. Then redeploy.
- **Build fails:** read the build log. The usual causes are a wrong root directory (must be `app`) or a wrong build command. Fix under **Settings → Builds & deployments** and retry.

## After this deploy

- Every push to `main` auto-deploys, so Build 2/3 land on the live URL automatically. Env vars persist — no need to re-enter them.
- The 15 binary assets (screenshots, design PNGs, `.figcraft`, logo PNG) are not on GitHub yet and are not needed for this deploy. They get added at finalization (15 Dec).
- Do NOT put the key in `wrangler.toml`, in the repo, in a `.env` file that gets committed, or in any screenshot/video. If a key is ever committed, rotate it immediately.
