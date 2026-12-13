# Glowmaze — The Sunken Lantern

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/miqdadvu-source/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/miqdadvu-source/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun bounty **Make the best maze game**:
https://make.fun/bounty/best-maze-game-20261212-1200

The halls below the harbour have swallowed your light. Carry the lantern
through the maze, fill your map as you walk, steal back the scattered
embers, find the brass key, and open the golden exit portal — before the
wardens catch your glow.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit
the printed address). No build step, no network, no dependencies.

- **WASD / arrow keys** walk, **Shift** sprints (watch the stamina bar)
- **Mouse click** a corridor to walk there
- **F** burns one of 3 flares to reveal the route to the key or the exit
- **P** pause, **R** restart, **M** mute

Every run is **timed and counted**: the HUD tracks time, steps, embers,
score and whether you hold the key. Wrong turns cost all of them — and a
warden catch sends you back to START with +5 seconds on the clock.

## What's inside

- Seeded maze generation (recursive backtracker + loop knock-throughs), so
  every level is the same maze for every player and best times compare
- Five named levels that get bigger, darker and better guarded for a
  reason, then endless deeper halls on the same curve
- Fog-of-war lantern light plus a sidebar **map that fills as you go**
- A locked golden **exit portal** with a beacon you can always find, a
  brass key hidden in a far dead end, embers in the dead ends worth the
  detour, and wardens that patrol, chase, and cost you when they catch you
- Win screen with stars, time vs par, steps vs the shortest route, embers,
  map explored, catches and flares — then descend to the next level
- All art drawn on canvas, all sound synthesized with WebAudio; plain
  JavaScript modules, one clear job per file under `game/src/`

## Hand-in

`node main.ts` (with `MAKEFUN_OUTPUT_DIR` set outside the grader) copies
`game/` and `screenshots/` to the output directory and writes
`dossier.json` via the kit's `vendor/makefun-game.ts`.
