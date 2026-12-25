# Emberfall Vale — Starlight Courier

![Competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/gboy60134-ai/emberfall-vale-open-world/rank.svg)
![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/gboy60134-ai/emberfall-vale-open-world/reward.svg)

An original open-world courier adventure, entered in
[Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000)
on make.fun.

You are the Starlight Courier of Emberfall Vale. Cross a hand-drawn valley of
seven biomes — market town, pinewood, sunken rice fields, amber dunes,
observatory hill, crystal highlands and Mirror Lake — carrying parcels
between eleven named landmarks: the Emberfall Clock Tower, the Windmill of
Breezes, Lantern Bridge, the Star Observatory, Crystal Falls, Gullwing
Lighthouse, the Harbor Crane, the Sunken Arch Ruins and more.

Travel three ways: on foot with your lantern, by coral-red scooter along the
roads, or by sailboat across the lake and up the Lantern River. Six story
deliveries chain across the whole map, then endless Starlight Rounds keep the
parcels flowing.

## Features

- A 3400×2500 open world with seven distinct biomes and eleven landmarks
- Six chained courier tasks with a golden route line, quest card, minimap,
  full parchment map (M) and off-screen objective arrow
- Three ways to travel: foot, scooter and sailboat, each with its own feel
- Fourteen named villagers who wander, chat and hand you parcels
- A full day–night cycle: dawn, dusk lantern-light, fireflies, a rotating
  lighthouse beam and a clock tower that tells the real in-game time
- Forty hidden star shards, coins, courier levels and landmark discovery
- Sheep, ducks, wheeling birds, drifting cloud shadows, waterfall mist,
  fountain spray and finale fireworks — all drawn in code, no image assets
- WebAudio sound effects and a scooter engine hum (N to mute)
- Progress saved in `localStorage`

## Screenshots

1. **Market courier** — the plaza at Emberfall Market: fountain, stalls,
   clock tower, your scooter and the golden route to the Post Office.
2. **Harbor ride** — scootering the shore road past the Harbor Crane and
   Fish Market, sailboat at the dock, Gullwing Lighthouse ahead.
3. **Vale map** — the full parchment map with landmarks, biomes and the
   dashed route to the Star Observatory.
4. **Falls at dusk** — Crystal Falls and the Star Observatory in lantern
   light, carrying the Dawn Bell Parcel home.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move, ride, sail |
| Mouse click | Walk / ride / sail to a point |
| Shift | Hurry |
| E | Pick up, deliver, mount, sail, talk |
| M | Full map |
| H | Help |
| N | Mute |

## Run it

The game is static files with no build step and no network requests:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

`main.ts` (Node 22) stages `game/` and `screenshots/` into the output
directory and writes the judge's `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell
- `game/src/world.js` — geography, landmarks, roads, quests, prop placement
- `game/src/art.js` — every drawing: ground, buildings, people, vehicles
- `game/src/main.js` — game loop, movement, quests, HUD, map, audio, save
- `screenshots/` — real renders of the game
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged

MIT licensed; see `LICENSE`.
