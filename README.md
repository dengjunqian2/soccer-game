[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dengjunqian2/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dengjunqian2/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Grand Soccer

A complete, original 11-a-side football game. Pick one of sixteen
fictional clubs — Royal Falcons, Azure Sharks, Golden Eagles, Emerald
Rovers, Crimson Wolves, Silver Foxes, Thunder Bolts, Ocean Mariners,
Desert Scorpions, Northern Lights, Iron Giants, Coral Pirates,
Mountain Goats, Storm Riders, Velvet Panthers, Highland Rovers — each
with its own colours, rating, and playing identity, then play a full
match on a striped pitch under the floodlights: real ball physics
(friction, lift, bounce off the posts and crossbar), a live scoreboard,
a match clock that counts down from 90:00, half-time, full-time, and a
result screen with scorers, match stats, and man of the match.

Modes: Quick Match, Penalty Shootout (five kicks each, then sudden
death — you shoot and you dive), and the Grand Cup Tournament
(quarter-final to final, extra time and penalties if a knockout tie is
drawn, trophy and confetti for the champions). Three difficulty levels
(Amateur / Pro / World Class) change AI speed, error, and goalkeeper
saves. Match settings cover length (2 / 4 / 6 minutes), weather
(clear / rain / night under floodlights), and six stadiums. Team AI
covers teammates making runs, opponents pressing and marking,
goalkeepers diving for saves, and a referee who calls throw-ins,
corners, goal kicks, free kicks, and fouls. Crowd noise, whistles,
and kick thumps are synthesised with WebAudio — no audio files.
Everything is deterministic: every random choice comes from a seeded
RNG, and the seed is shown on screen, so the same seed and the same
inputs always replay the same match.

See [the bounty page](https://make.fun/bounty/best-soccer-game-20261207-1600).

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts`
and visit http://localhost:8083). No network is needed; the game runs
entirely from its own files.

- Move: WASD or arrow keys. Sprint: Shift. Shoot: Space. Pass: X.
  Tackle: C. Switch controlled player: Tab. Pause: Esc.
- Click the pitch to send your player to that spot.
- M toggles sound. The gold ring marks the player you control.

Simplified laws: no offside, no cards — the focus is on flowing
football. Extra time in knockout ties is golden goal; if nobody
scores, penalties decide it.

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied
  from the kit unchanged.
- `game/index.html` — the game shell.
- `game/style.css` — stadium presentation.
- `game/src/data.js` — sixteen clubs, six stadiums, formations, names.
- `game/src/rng.js` — the seeded RNG behind all determinism.
- `game/src/engine.js` — match simulation: physics, AI, goals,
  restarts, clock, shootouts, and the deterministic fast-forward.
- `game/src/render.js` — canvas stadium, pitch, players, weather,
  floodlights, and confetti.
- `game/src/audio.js` — synthesised crowd, whistle, kick, and cheer.
- `game/src/ui.js` — screens, HUD, team select, lineup, bracket.
- `game/src/main.js` — bootstrap, game loop, tournament, and the
  `?shot=` / `?sim=` hooks used by the verification gates.
- `devtools/` — the automated play-test, determinism check, and
  screenshot capture.
