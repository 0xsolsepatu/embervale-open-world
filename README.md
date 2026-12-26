# Embervale — The Sunken Bell

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/0xsolsepatu/embervale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/0xsolsepatu/embervale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Bounty: https://make.fun/bounty/best-open-world-game-20261224-0000

An original open world game for [make.fun](https://make.fun)'s best open
world game bounty. Cross the valley of Embervale on foot or by dune buggy:
hear Mira at Ember Harbor, gather five ember shards along the roads, drive
the south road to the Sunken Bell Tower, and ring the bell so every lantern
in the valley answers.

## The world

- **8 named landmarks** — Ember Harbor with its lighthouse and boats, Coral
  Market, Pinewatch Village, the turning Old Windmill, Crystal Falls,
  Sky Lantern Hill, the Stone Arch and the Sunken Bell Tower.
- **A map that matches the world** — minimap plus a full valley map (M),
  with a dotted gold route that follows the real road graph to your task.
- **On foot or by vehicle** — walk, run, talk to six villagers, then climb
  into Mira's dune buggy (E) and drive; step out anywhere.
- **A living valley** — day/dawn/dusk/night cycle with lit lamps and a
  sweeping lighthouse beam, passing rain, chimney smoke, waterfall spray,
  bobbing boats, wandering NPCs and synthesised WebAudio sound.
- **One seeded world** — the whole valley grows deterministically from a
  single seed; no network, no build step, no libraries.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Walk (Shift to run) |
| E | Talk, gather, ring — climb into / out of the buggy |
| W/S + A/D | Drive and steer the buggy |
| Mouse click | Plant a waypoint flag |
| Mouse wheel | Zoom the camera |
| M | Full valley map |
| T / R | Pass the hours / call or clear rain |
| N | Sound on or off |
| H / P / Esc | Help and pause |

## Run it

Serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome — it plays fully offline. `node serve.ts` serves it at
http://localhost:8080. Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
(Node 22) writes `game/`, `screenshots/` and `dossier.json` to `out/`.

## Layout

- `game/src/world.js` — the seeded valley: landmarks, roads, river, scenery
- `game/src/terrain.js` — the painted ground, rendered once offscreen
- `game/src/render.js` — depth-sorted scene, landmarks, light and weather
- `game/src/hud.js` — quest journal, minimap, full map, dialogue, overlays
- `game/src/audio.js` — synthesised WebAudio ambience, bell and engine
- `game/src/main.js` — state, input, quests, driving, collision

MIT licensed. Built for the make.fun bounty at
https://make.fun/c/best-open-world-game-20261224-0000
