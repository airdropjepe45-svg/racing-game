# Apex Circuit

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/airdropjepe45-svg/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/airdropjepe45-svg/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down racing game that runs in a desktop browser from plain static
files — no build step, no network, no libraries. Six cars line up on the
Apex Circuit, a hand-shaped loop with a fast start straight, a tightening
hairpin and a set of esses; you race three laps against five rivals who
brake for corners, defend their line and stay close all race long.

## How to play

Open `game/index.html` in a desktop browser (serve the folder with any
static server, e.g. `node serve.ts` in this directory).

- **Drive** — arrow keys or WASD.
- **Handbrake** — Space. Kills rear grip so the car slides; use it to
  rotate through the hairpin.
- **Start** — Enter, or click the game.
- **Restart** — R. **Pause** — P or Esc.

The HUD shows the lap counter, your position, the race clock with last and
best lap, the live running order, a minimap of the whole circuit and a
speedometer. Grass slows you down, the barrier scrapes, and the chequered
line at the start straight is where every lap is counted.

Tip: brake before the hairpin, not in it — a short handbrake tap rotates
the car, then get back on the throttle as the esses open up.

## Layout

- `game/` — the playable game (`index.html` plus ES modules under `src/`,
  one job per file: config, track spline and pre-render, car physics, AI
  drivers, race state, rendering and HUD, input, screenshot scenes, boot).
- `main.ts` — the make.fun hand-in program: copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — renders of the game taken by its maker.
