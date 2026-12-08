# Grand Soccer — Verification

Bounty: best-soccer-game-20261207-1600 ($100 pool, 50 places, 1st $20).
Deadline Dec 9 2026 00:00 Beijing. Repo: https://github.com/dengjunqian2/soccer-game
(public, README + MIT). Work dir: ~/workspace/more-bounties/soccer-game-20261207/

## Gates

### 1. Full play-through (real browser, dev server port 8083)
- `node devtools/playtest.cjs` — **16/16 PASS**, no console/page errors.
  Menu → Quick Match → 16-team select → lineup (11 rows) → kickoff →
  HUD live, clock counts down (89:45 → 88:31) → keyboard move/sprint/pass →
  Esc pause → Simulate to full-time → result screen with score and man of
  the match → shootout screen opens, first kick recorded on the board.
- Tournament smoke test (separate scripted run) — **PASS**, no errors:
  bracket (7 ties) → QF lineup → kickoff → simulate → result
  Royal Falcons 1–0 Velvet Panthers → Next round → bracket shows 4 played
  QF ties and 2 SF ties built.
- Engine headless sim (Node): full match simulates to Royal Falcons 1–0
  Azure Sharks (scorer Marco Almeida 8', 8/3 shots); knockout draw path
  reaches penalties (seed 2: 2–3, pens h miss/goal/miss/goal/miss,
  a goal/goal/miss/goal).

### 2. Determinism
- `node devtools/determinism.cjs` — **PASS**. `?sim=1&seed=20261208` run
  twice: byte-identical JSON (Royal Falcons 1–0 Azure Sharks, MOTM Rafael
  Xu). Different seed (424242) gives a different result (0–0).
  All randomness comes from the seeded RNG (`game/src/rng.js`); the seed
  is shown in the HUD.

### 3. Screenshots — exactly 4, each under 256 KiB
- `node devtools/shots.cjs` — **PASS**, no console/page errors.
  - `screenshots/1-cover.jpg` — 126,197 B — main menu over the live demo match.
  - `screenshots/2-match.jpg` — 146,060 B — live play, RFL 1–0 AZS, 75:15.
  - `screenshots/3-goal.jpg` — 153,758 B — GOAL! celebration banner.
  - `screenshots/4-final.jpg` — 93,867 B — tournament trophy + confetti.
  All taken from the real running game in headless Chromium (1280×800).

### 4. README badges + bounty link
- **PASS**. First badge is the short standard format
  `[![make.fun · best-soccer-game-20261207-1600](...badge....svg)](...bounty...?utm_source=github...)`.
  Rank and reward badges carry the full `/dengjunqian2/soccer-game/` path.
  Real Markdown link present: `See [the bounty page](https://make.fun/bounty/best-soccer-game-20261207-1600).`

### 5. Clean-directory hand-in run
- **PASS**. Copied only repo files to /tmp/soccer-clean, ran
  `MAKEFUN_OUTPUT_DIR=/tmp/soccer-out node main.ts` → exit 0.
  `dossier.json` is valid `makefun/dossier/v1`, cover 0, 4 JPEG images.
  Dossier text 107,986 bytes (cap 163,840) with **no cut line** — all 9
  source files fit whole. Game block: 9 source files (107,326 bytes),
  0 vendored, no assets, 10 entries total.
- `vendor/makefun-game.ts` is byte-identical to the kit file
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).

### 6. Repo size
- **PASS**. Work dir total 706,796 bytes (~0.67 MB): game/ 107,326 B,
  screenshots/ ~520 KB, vendor/ 56,282 B, plus main.ts, serve.ts,
  README, LICENSE, devtools, shots.json. Well within the caps
  (game_max_files 993, game_max_bytes 50,331,648).

## Files created
- `main.ts`, `serve.ts` (port 8083), `shots.json`, `README.md`, `LICENSE`,
  `SPEC.md` (input), `VERIFICATION.md` (this file)
- `vendor/makefun-game.ts` (kit file, reproduced verbatim)
- `game/index.html`, `game/style.css`
- `game/src/data.js` (16 clubs, 6 stadiums, formations, names),
  `game/src/rng.js`, `game/src/audio.js`, `game/src/engine.js`
  (physics, AI, goals, restarts, clock, shootouts, deterministic sim),
  `game/src/render.js`, `game/src/ui.js`, `game/src/main.js`
  (bootstrap, tournament, `?shot=` / `?sim=` hooks)
- `devtools/shots.cjs`, `devtools/playtest.cjs`, `devtools/determinism.cjs`
- `screenshots/1-cover.jpg`, `2-match.jpg`, `3-goal.jpg`, `4-final.jpg`

## Bugs found and fixed during verification
- Engine return object lacked `config` / `rng` getters → renderer threw
  on first frame and the game loop died (clock frozen). Fixed.
- `render.js` used `BALL_R` without importing/exporting it → same loop
  death. Fixed (exported from engine.js).
- HUD possession label div was missing its CSS class, so the three spans
  collapsed together. Fixed; re-screenshotted.

## Known limitations (not gate failures)
- `game/index.html` uses ES modules, so opening it directly from
  `file://` is blocked by browser CORS rules; play it via
  `node serve.ts` (http://localhost:8083) as the README says. The
  hand-in is served over HTTP by the grader.
- Simplified laws: no offside, no cards. Extra time is golden goal.
- Dev server (port 8083, PID recorded in /tmp/soccer-serve.pid) was
  killed at build end; no server left running.

## Not done in this run (by design)
- No bundle, no push, no signing — the parent handles those later.
