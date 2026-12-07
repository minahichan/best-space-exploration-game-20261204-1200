# Starlight Surveyor

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/minahichan/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/minahichan/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game for the
[make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
Pilot a lone survey ship across the Kestrel Sector: chart 8 worlds, 2 fuel
stations and 3 strange anomalies before your 5-minute survey window closes.

## How to play

- **WASD / arrow keys** — thrust (burns fuel, and the ship drifts)
- **Click the map** — set a course; the autopilot flies there
- **E** (or click a nearby site) — scan it and bank survey data + salvage
- **Space** — brake
- **P** — pause, **R** — fly the sector again after the mission ends

Thrust burns fuel, so every route is a decision: stations refuel you for
free if you can reach one, and anomalies pay the most data — but a deep scan
costs 8 fuel. Every discovery lands in the Discovery Log on the right, and
the sector map in the corner shows where you have been. Your score is data
and salvage plus a bonus for the fuel you bring home.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network
request, no library. Open `game/index.html` from any static server and play.

## Layout

- `game/index.html` — the page and canvas
- `game/style.css` — page chrome around the canvas
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded random numbers (the same seed, the same map)
- `game/src/world.js` — the star map, the ship, scans, fuel and the clock
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — everything the player sees
- `game/src/shots.js` — deterministic `?shot=` states for screenshots
- `game/src/main.js` — the frame loop and screen state
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `serve.ts` — a small static server for local play
- `screenshots/` — four real renders of the game (see `shots.json`)

## Screenshots

1. `1-start.jpg` — the title screen over the fresh sector map
2. `2-play.jpg` — mid-mission: thrusting past a ringed world, log filling up
3. `3-discover.jpg` — a deep scan lands on The Whisper Signal anomaly
4. `4-log.jpg` — mission complete: the final score and the full discovery log

## License

MIT — see `LICENSE`.
