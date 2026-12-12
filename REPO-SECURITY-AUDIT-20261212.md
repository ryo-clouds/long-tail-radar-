# Long Tail Radar — Repo / Binary / Security Audit (2026-12-12)

Auditor: Backend/Security/Repo subagent. Audit only — no push/upload/deploy/submit
performed. No secret values printed anywhere in this report.

## Verdict

- **Security: PASS.** No secret found in repo text, `.env.example`, or the
  `app/dist` bundle (details §4).
- **Binary upload: BLOCKED from this subagent.** All 28 binary assets are absent
  from the remote, and neither sanctioned connector route can carry binary
  (§3). One human/browser step by Master Ryo (or the parent's logged-in
  browser) closes it; exact file list in §5.

## 0. Identity of the remote (verified read-only)

- Repo: `ryo-clouds/long-tail-radar-` (trailing hyphen is part of the name;
  `long-tail-radar` without it returns 404). Public, default branch `main`.
- Remote head on `main`, verified via `list_commits`:
  `3dcab80769bac1e4144258d081b10aa775d7ac5f97aa7fcf97ebf175f89e86c4`
  (64-hex = SHA-256 object-format repo).
- Local checkout: single SHA-1 commit `835b5b1`, **no remote configured**.
  Local history is not pushable to a SHA-256 repo — do not add a remote to
  this checkout. Deploy stays Wrangler-only.
- GitHub connector: connected as `ryo-clouds` (OAuth + Muse GitHub App).
  Read tools used only: `search_repositories`, `get_me`, `list_commits`,
  `get_file_contents`, `list-tools`.

## 1. Binary asset inventory (local)

28 files, **2,694,516 bytes** total (excluding the ignored `app/dist` copy of
the logo). All PNGs verified as real PNG image data; the `.figcraft` file is a
ZIP archive (non-UTF-8).

### 1a. Original 15 (tracked in local git) — 1,249,559 bytes

| Path | Bytes | SHA-256 (first 16) |
|---|---:|---|
| app/screenshots/01-radar-board.png | 147,980 | c28e8d9602ca8589 |
| app/screenshots/02-token-detail.png | 123,250 | c87c9be13bf3fcdc |
| app/screenshots/03-leaderboard.png | 97,942 | f18e760bc4e813ce |
| app/screenshots/04-compare-empty.png | 59,113 | ba8cb03bb3af6f4b |
| app/screenshots/05-watchlist-empty.png | 51,181 | 2ee79f524d92d810 |
| app/screenshots/06-mobile-390.png | 67,698 | d0734c21b7bf46f7 |
| app/screenshots/07-radar-sorted.png | 146,358 | de9ae2de5957a408 |
| app/screenshots/08-live-proxy.png | 131,596 | e6cc5299147c5be4 |
| app/screenshots/09-token-detail-live.png | 121,333 | 9df856ea2886b539 |
| app/public/logos/geckoterminal-icon.png | 2,024 | d4906f2964c9887b |
| design/leaderboard.png | 65,683 | 5fbc06806db19fd4 |
| design/long-tail-radar.png | 10,057 | 708c2c36eb60748a |
| design/radar-board.png | 117,249 | b99f1fe2d35e09bc |
| design/token-detail.png | 92,081 | 989c32177b28151a |
| design/long-tail-radar.figcraft | 16,014 | d4f161fd58de3d77 |

### 1b. Additional screenshots (untracked locally) — 1,444,957 bytes

| Path | Bytes | SHA-256 (first 16) |
|---|---:|---|
| app/screenshots/live-01-radar-board.png | 161,926 | 36396e7a5f4240ce |
| app/screenshots/live-02-search-bonk.png | 164,288 | 0e554ab7bb717415 |
| app/screenshots/live-03-token-detail.png | 114,541 | 21f0ab234e4c6ceb |
| app/screenshots/live-04-token-liang.png | 110,102 | fff0237ad497732e |
| app/screenshots/live-05-leaderboard.png | 111,032 | 49303a89f815daf4 |
| app/screenshots/live-06-compare.png | 55,465 | 40a73ec75122f13e |
| app/screenshots/live-07-watchlist.png | 50,037 | 667f03cd347f648c |
| app/screenshots/live-08-mobile-390.png | 63,676 | 433644e061c320ae |
| app/screenshots/live-09-top-tab.png | 177,853 | e3a7db3ee04b8afe |
| app/screenshots/mock-01-radar-board.png | 150,493 | d6bb7a14da900eac |
| app/screenshots/mock-04-token-liang.png | 122,558 | 2f954a7b5d62b1e8 |
| app/screenshots/mock-05-leaderboard.png | 103,873 | a72d96c5ebd86835 |
| app/screenshots/mock-06-compare.png | 59,113 | ba8cb03bb3af6f4b |

Notes:

- `mock-06-compare.png` is byte-identical to `04-compare-empty.png`
  (same SHA-256). Uploading both is harmless; dropping the mock copy is a
  judgement call for the parent, not a security issue.
- `app/dist/logos/geckoterminal-icon.png` is the same bytes as the public
  logo; `dist/` is gitignored — do not upload it.
- `geckoterminal-icon.png` is not referenced by `app/src` (the SVG variants
  are); it ships via `public/` regardless. Keep for completeness.
- Largest file is 177,853 bytes — far under any web-upload per-file limit.

## 2. Remote tree check (read-only, at head above)

| Path | Remote state |
|---|---|
| `README.md` | **Present**, 1,557 bytes (matches local size) |
| `app/README.md` | **Present**, 10,287 bytes (matches local size) |
| `app/screenshots/` | **Absent** (directory does not exist) |
| `design/` | **Absent** (directory does not exist) |
| `app/public/logos/geckoterminal-icon.png` | **Absent** — dir contains only `coingecko.svg` (5,188 B) and `geckoterminal-symbol.svg` (2,339 B) |

So the text snapshot (including Build-2 docs) is already on the remote; only
the 28 binaries are missing. Root `README.md` references `design/` as
"FigCraft design source + renders", which currently dangles on the remote.

Caveat: `get_file_contents` on a single file fails on this repo with
"contents API returned malformed Git blob SHA" (the tool expects a SHA-1
blob id; this repo's are SHA-256). Directory listings work. This also means
`create_or_update_file` **updates** to existing files are unreliable here
(they require the blob SHA); creates of new text files are unaffected.

## 3. Binary-capable upload routes — assessment

Per `/opt/hatch/connectors/github/CONNECTOR.md` +
`references/snapshot-push.md` (read before assessing):

1. **Snapshot `push-files` (connector): cannot.** UTF-8 files only, ≤2,000
   files / 16 MiB; non-UTF-8 content rejects the whole snapshot. PNG and
   `.figcraft` (ZIP) are non-UTF-8.
2. **`create_or_update_file` (connector): cannot.** Schema says content is a
   string, "exactly as it should appear once written. Do not base64-encode
   it; this server does that before calling the REST API." Raw binary bytes
   cannot survive a JSON string, and base64-ing them would commit the base64
   text, not the image.
3. **`gh` CLI: no existing auth.** `gh auth status` → "You are not logged
   into any GitHub hosts" (exit 1). The snapshot guide forbids starting a
   separate auth flow (`gh auth login`, device flow, PAT, chat-supplied
   OAuth). Not attempted.
4. **Local `git push`: not viable.** No remote, no credentials, and the
   local SHA-1 object format cannot push into the SHA-256 remote repo.
5. **GitHub web upload / fresh clone by the account owner: viable.** This
   is the only legitimate binary route. It needs Master Ryo's own logged-in
   session (or the parent agent's browser acting in it) — a generic
   subagent has no browser.

### Exact options for parent / Master Ryo

**Option A — GitHub web upload (fastest, no clone):**
Logged in as `ryo-clouds`, open the repo, branch `main`, and use
*Add file → Upload files* once per target directory (create the path by
uploading into it), preserving paths exactly:

- `app/screenshots/` ← the 22 PNGs (01–09, live-01–09, mock-01/04/05/06)
- `design/` ← 4 PNGs + `long-tail-radar.figcraft`
- `app/public/logos/` ← `geckoterminal-icon.png`

Commit message suggestion: `Add screenshots, design renders, and logo assets`.
Then re-verify: directory listings for `app/screenshots` and `design`, and
spot-check one file size against §1.

**Option B — Master Ryo's own machine:**
Fresh `git clone` of the SHA-256 repo (not this SHA-1 checkout), copy the
28 files in at the same relative paths, commit, push with his own auth.
Only worth it if he already has a clone set up; Option A is less work.

Do **not**: paste a PAT/token into chat, run `gh auth login` in the VM, or
add a remote to the local SHA-1 checkout.

## 4. Secret scan

Method: pattern scan (private-key blocks, GitHub/AWS/Slack/OpenAI-style
tokens, JWTs, bearer literals, `COINGECKO_API_KEY=` assignments,
`VITE_*COINGECKO*`, generic `api_key/secret/password/token = "..."`) over
109 text files / ~1.35 MB, excluding `.git`, `node_modules`, and binaries.
Values never printed; hits classified by length/placeholder only.

- **No real secret found.** The only `COINGECKO_API_KEY=` assignments in
  docs are masked placeholders (`<…>`, `<redacted>`).
- `VITE_*COINGECKO*` appears only in docs warning *against* it — no such
  variable is defined or used in code.
- `app/.env.example` (names only): `COINGECKO_API_KEY` = **empty**;
  `COINGECKO_API_ENV` and `VITE_USE_MOCK` hold short non-secret values.
  No real `.env` file exists in the workspace.
- `app/dist` bundle (`index-CRvCpWH7.js`, 330,520 B): **zero** occurrences
  of `x-cg-demo-api-key`, `x-cg-pro-api-key`, `COINGECKO_API_KEY`,
  `VITE_COINGECKO`, or either CoinGecko API host. The key header names
  exist only server-side in `app/functions/lib/coingecko.ts`; `app/src`
  is clean.
- `app/wrangler.toml`: only name/compatibility/output-dir — no vars/secrets.
- `.gitignore` (root + app) covers `.env`, `.env.local`, `dist/`,
  `node_modules/`. `app/.wrangler/` is empty.
- `app/package.json`: no credential-bearing scripts; deps are the expected
  React/Vite/Wrangler set.

Limits of this scan: pattern-based (a novel-format secret could evade it),
PNG metadata not inspected, `node_modules` excluded, and GitHub's own
`run_secret_scanning` was not invoked (it is a write-class tool; this audit
was read-only). None of these change the verdict for the known key.

## 5. Blocker summary

| Item | State |
|---|---|
| Text content on remote | Done (head `3dcab80…`) |
| 28 binary assets on remote | **Missing — needs Option A or B above** |
| Secret hygiene | PASS, no action |
| `create_or_update_file` updates on this repo | Unreliable (SHA-256 blob SHA vs tool) — prefer snapshot push for text |

This audit file itself is a new local text file; if the parent wants it on
the remote, it can go via the normal UTF-8 snapshot route.
