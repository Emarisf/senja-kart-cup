# Senja Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Emarisf/senja-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Emarisf/senja-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Eight karts at dusk.** Senja Kart Cup is an original top-down kart racer
that plays fully offline in a desktop browser: a kerbed circuit with a
hairpin, esses and a dirt **shortcut** through the west loop, a grandstand
on the start straight, a lake in the infield, and seven AI rivals who drift,
bump, and use their items on you.

![The grid under the gantry, countdown running](screenshots/1-start.png)
![Lap 2, drift boost charged, item in the slot](screenshots/2-play.png)
![Item pickup: Turbo Jamu in the slot, ? boxes ahead](screenshots/3-item.png)
![Crossing the finish first: podium and results](screenshots/4-finish.png)

## The race

- **Track**: one closed circuit, **3 laps**, lap counter and live standings
  always on screen, a minimap with every kart, and a checkered finish line
  under the Senja Kart Cup gantry you can cross first.
- **Grid**: 8 karts on the grid — you (Sinta, #1) plus Bima, Rara, Dimas,
  Laras, Fajar, Intan and Galih — with a 3-2-1 countdown.
- **Items you pick up**: drive through the glowing **? boxes** for a
  **Turbo Jamu** boost, a **Bamboo Shield** that blocks one hit, a slippery
  **Mango Peel** to drop behind you, or a homing **Paper Rocket**.
  Comeback weighting means the back of the pack gets the speed.
- **Drifting**: hold Shift through a turn to charge a mini-turbo (blue
  sparks, then orange for the super boost), release to fire it. Boost pads,
  off-road slowdown, kart-to-kart bumps and spin-outs that turn you exactly
  once round out the feel.
- **Finish**: podium for the top three, full results, your time and best
  lap, and a saved best cup time.

## Controls

| Control | Action |
| --- | --- |
| W A S D / arrow keys | Drive and steer |
| Shift (hold in a turn) | Drift — release for a boost |
| Space / right-click | Use the item you picked up |
| Mouse hold | Gas and steer toward the pointer |
| Enter / click | Start, race again |
| P / Esc | Pause |
| R | Restart |
| M | Mute |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network, no assets: every pixel is Canvas 2D and every
sound is procedural WebAudio (engine hum, countdown, item chimes, fanfare).

## Layout

- `game/index.html` + `game/src/` — the game, split by job: `config`
  (tuning and racers), `track` (circuit spline, shortcut, scenery),
  `race` (physics, AI, items, laps), `render` (world and karts),
  `hud` (lap counter, standings, minimap, podium), `input`, `audio`,
  `shots` (deterministic `?shot=start|play|item|finish&seed=1` scenes),
  `main` (loop and screens).
- `screenshots/` — four real browser renders of those scenes.
- `main.ts` — the make.fun entry program: copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with
  the vendored library in `vendor/makefun-game.ts` (kit copy, unchanged).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
