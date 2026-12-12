# Long Tail Radar — Demo Assets (packaging, 12 Dec 2026)

Live app: https://long-tail-radar.pages.dev · Build 2 live-verified 12 Dec 2026
(`BUILD2-REPORT.md`). Nothing here was deployed, posted, or submitted; README untouched.

## ⚠️ Honesty note — read first

**All existing screenshots are from 9 Dec 2026, i.e. pre-Build 2.** They do **not**
show Build 2's headline features:

- Token detail says holders/safety are "not shown" — the Build 2 holders & safety
  card (LIANG live: 1,386 holders, top-10 29.6%, GT Score 68.94, mint/freeze
  authority "no") is **not visible** in any existing screenshot.
- Leaderboard shows 7-day/30-day as "not available right now / not wired into
  this build yet" — Build 2 cohorts are live (7d n=60 pump-fun 2% alive; 30d
  n=60 pumpswap 5%, pump-fun 0%) but **not visible** in any existing screenshot.
- Radar reasons cite the old m5 persistence window; Build 2 reads h1 vs h24.
- No screenshot shows the Build 2 "Sample results" search banner.

The GIF/video below compensate with an explicit on-screen "Build 2 — live
12 Dec 2026" text card carrying the verified numbers, plus amber footnotes on
the token/leaderboard scenes. They are a **captioned slideshow draft, not a
live screen recording** — the end card says so. Do not present them as a
screen recording.

## Selected screenshots — `app/screenshots/final/`

Copies (byte-identical, sha256-verified against sources; originals untouched):

| Final file | Source | Size | Dimensions | Shows |
|---|---|---|---|---|
| `01-radar-just-launched-live-9dec-pre-build2.png` | `live-01-radar-board.png` | 161,926 B | 1440×900 | Just-launched (48h) radar, Fading verdicts + reasons. Has an amber "Live data is busy" banner (honest live state, 9 Dec 23:13 WIB). |
| `02-search-bonk-live-9dec-pre-build2.png` | `live-02-search-bonk.png` | 164,288 B | 1440×900 | Search "bonk" dropdown, each result with its Survival Score. |
| `03-token-detail-liang-live-9dec-pre-build2-no-holders-card.png` | `live-04-token-liang.png` | 110,102 B | 1440×900 | LIANG detail: 85 Alive, FDV/reserve/volume/txns cards, survival read, OHLCV price. **No holders/safety card (pre-Build 2).** |
| `04-leaderboard-48h-live-9dec-pre-build2-7d-30d-gated.png` | `live-05-leaderboard.png` | 111,032 B | 1440×900 | 48h launchpad leaderboard. **7d/30d panels gated (pre-Build 2).** |

Rejected: `mock-*` (sample-data banner), compare/watchlist (empty states),
`live-08-mobile-390.png` (390×844 but table clipped at right edge),
`live-09-top-tab.png` (Most-traded Alive rows are prettier but off-thesis and
cite old m5 reasons), `08-live-proxy.png` (sparse, "none tier", outdated
"no holders" footer).

## GIF — `app/screenshots/final/long-tail-radar-demo.gif`

- 960×540, 4 frames (the 4 selected scenes with caption bars), 2.6 s/frame,
  loops, **299,305 B** (<10 MB). Built with PIL from the selected screenshots.
- Suitable for README/X once Build 2 screenshots replace the frames.

## Video draft — `demo/long-tail-radar-demo.mp4`

- **69.4 s** (≤2:45 ✓), **1280×720, H.264, 30 fps**, silent AAC track (no TTS
  available in VM; caption-only by design), **1,901,973 B**, faststart.
  Verified with ffprobe; frames spot-checked at 0:30 and 0:57.
- Structure: title card (5 s) → 4 captioned screenshot scenes (12 s each,
  0.6 s crossfades) → "Build 2 — live 12 Dec 2026" numbers card (14 s) →
  end card with live URL + disclaimers (6 s).
- Uploadable as-is to YouTube/Loom/X as a **draft**, but see gap below before
  using it as the submission demo.

## Gap — what's still needed before submission

1. **Fresh Build 2 screenshots (highest value, ~10 min with a browser):**
   radar (h1 reasons), token detail with holders & safety card visible,
   leaderboard with real 7d/30d rows, search (live + sample-banner state),
   mobile 390. No local Chromium in VM — needs Master Ryo's browser or a
   browser-capable agent session. Then re-run the same GIF/video pipeline
   (frames swap 1:1, captions lose the amber footnotes).
2. **Real screen recording + voice (recommended for the final demo):**
   Master Ryo records ~2 min on the live site (radar → search → token
   holders/safety → leaderboard 7/30 → sample banner) with voiceover; the
   caption script in this draft doubles as the voiceover outline. A slideshow
   is honest but weaker than watching the real app respond.
3. If neither is possible before the deadline: ship this draft **as labelled**
   (slideshow + Build 2 card). It never claims the screenshots show Build 2.

## Rebuild notes

Frames rendered with PIL (DejaVu Sans, dark `#0a0e12`, teal accent matching
the app), assembled with ffmpeg `xfade` + libx264 CRF 20. Build 2 numbers on
the card are copied from `BUILD2-REPORT.md` live checks (12 Dec ~09:53 WIB);
cohorts roll, so re-verify numbers if re-rendering later.
