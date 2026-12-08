# Soccer Game — Builder Spec (make.fun bounty best-soccer-game-20261207-1600)

## Bounty facts
- Bounty: best-soccer-game-20261207-1600, $100 pool, 50 places, 1st $20.
- Opened Dec 8 2026 00:00 Beijing; deadline Dec 9 2026 00:00 Beijing.
- Judging: AI pairwise on screenshots + source outline. Completeness is the threshold; content depth decides. Stack content volume and make it look grand.
- Repo (created Dec 8 00:05, public, README + MIT): https://github.com/dengjunqian2/soccer-game — About website set to the bounty URL, topic `makefun`.

## Work directory
`~/workspace/more-bounties/soccer-game-20261207/`

## Required layout (mirror the point-and-click v40 pattern in ~/workspace/more-bounties/point-and-click-game-20261206-v40/)
- `main.ts` at root: the hand-in program (Node 22, stdlib only). It copies `game/` and `screenshots/` beside it into the output dir (honour `MAKEFUN_OUTPUT_DIR`, default `/output`) and writes the dossier via the vendored make.fun library. Fail early with a clear error if `game/` or screenshots are missing.
- `vendor/makefun-game.ts`: the vendored make.fun library. Reuse the file from the point-and-click v40 work dir — read it and reproduce it via muse.write (do not copy with exec).
- `game/`: the static game files (index.html plus JS/CSS), fully self-contained, offline playable in a desktop browser, no network fetches.
- `screenshots/`: exactly 4 screenshots, each under 256 KiB.
- `README.md`: badges (first badge in the short standard format) plus a real Markdown link to the bounty page (not a plain-text URL). Reward badge URL must carry the full `/dengjunqian2/soccer-game/` path.
- `VERIFICATION.md`: record of every gate check and its result.
- `LICENSE`: MIT (already in the repo; keep the short SPDX-style text if size matters).

## The game — a complete original soccer game
Core, all working: a full pitch with markings, two goals, two teams, a ball with real physics (friction, bounce off posts, goal detection), a scoreboard, a match clock that counts down, and matches that can actually end (full-time, extra time / penalties if drawn in knockout mode, final result screen).
- Player control: move with WASD or arrow keys, sprint, pass, shoot, tackle; switch controlled player. Mouse/touch optional but keyboard must fully work.
- AI: teammates make runs and support; opponents press, mark, and shoot; goalkeeper dives and saves. Difficulty levels (Amateur / Pro / World Class) that change AI speed and error.
- Modes for content volume: Quick Match, Penalty Shootout, and a Tournament (quarter-final → semi → final, with a trophy screen). Team select with at least 12 named fictional teams, each with distinct colours, ratings, and a short blurb. Match settings: match length, weather (clear / rain / night under floodlights changes visuals), stadium name.
- Match flow: team select → lineup/formation screen → kickoff → play with live scoreboard, clock, possession and shots stats → half-time → full-time → result screen with man-of-the-match and stats. Goals trigger a celebration overlay and replay-style banner; crowd noise via WebAudio (synthesised, no audio files).
- Presentation: grand look — green striped pitch, floodlights, crowd stands drawn around the pitch, animated ball shadow, goal net ripple, confetti on tournament win. HUD: score, clock, team names, scorers list.
- Determinism: all randomness from a seeded RNG; same seed + same inputs = same match. Expose the seed in the UI/debug so a play-through can be reproduced.
- Offline: no external assets, fonts, or CDN. Everything inline or local.

## Gates (all must pass, record in VERIFICATION.md)
1. Full play-through: start a match from the menu, play or simulate to full-time, reach the result screen — verify in a real browser via the dev server, not just by reading code.
2. Determinism: same seed reproduces the same result.
3. Exactly 4 screenshots, each under 256 KiB, taken from the real running game in a browser (menu, live play, goal celebration, tournament/result screen).
4. README badges + real Markdown bounty link; reward badge URL has the full user/repo path.
5. Every file main.ts reads at runtime exists in the repo; run the hand-in from a clean directory containing only repo files.
6. Repo size within the cap; keep only required files.

## Hard rules
- ALL code via muse.write / muse.edit only — never write files with exec, heredocs, or redirection. (The transcript check matches code against write calls.)
- Dev server on port 8083 only. Kill the server by PID at build end; leave no server running.
- Do NOT bundle, push, or sign anything. Build only; the parent handles bundle/push/signing later.
- Original code only — write the game from this prose spec, do not paste code from elsewhere except the vendored make.fun library file.
- When done, report: files created, gate results, screenshot sizes, and anything unverified.
