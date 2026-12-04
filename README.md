[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/soyoungsalo-design/vela-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/soyoungsalo-design/vela-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# VELA SURVEY — Chart the Unmapped Reaches

A complete space exploration game built for make.fun's
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty ($175, top 50 paid). Original idea, art and sound; plain static files, no network.

## The game

You fly the survey ship **SSV Kestrel** through Sector 7, the Unmapped Reaches.
Six sites wait in the dark — a volcanic world, a ringed gas giant, an ice world,
a silent derelict station, alien ruins, and a breathing nebula. Scan them all
and bring the log home.

- **Thrust with inertia** — WASD / arrow keys; the ship drifts, so every burn is a decision.
- **Fuel is finite** — thrust drains it; dock at Meridian Station to refuel and repair.
- **Scan to discover** — hold Space (or click a site) inside its scan ring; each
  survey writes itself into the discovery log and earns credits — the farther
  the site, the richer the payout.
- **A signal in the dark** — every surveyed site hands over one fragment of a
  signal. Collect all six and the sector tells you what it has been hiding.
- **Mission window** — the survey window is 10:00 long; slow flying costs score.
- **Hazards** — drifting asteroids dent the hull; the ringed giant pulls ships
  that come too close.
- **Win** — survey all six sites. Score comes from samples, speed and fuel left.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Thrust |
| Space (hold) | Scan a site in range |
| Click a site | Scan it |
| Enter / click | Launch |
| R | Restart after finishing or being stranded |
| M | Mute |

## Play it

Serve `game/` as static files (any static server) and open `index.html` in a
desktop browser — for example:

```sh
npx serve game
```

No build step, no install, no network request.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — world data and tuning
- `game/src/random.js` — seeded random numbers
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the simulation (ship, sector, scans, log)
- `game/src/render.js` — all drawing (sector, ship, HUD, log, minimap)
- `game/src/audio.js` — procedural sound, no audio files
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=`)
- `game/src/main.js` — the game loop and screens
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged
- `screenshots/` — 4 real renders of the game running in a browser

---

<sub>Entered on [make.fun](https://make.fun/?ref=xnae7b30&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
