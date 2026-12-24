# Lanternwild

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nonicon/Lanternwild/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nonicon/Lanternwild/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An open-world courier adventure playable offline in a desktop browser.
The beacons of the Lantern Valley have gone cold. Walk its roads or drive
the Brasshopper steam cart, gather ember shards, wake the Lake Lumen
lighthouse, align the brass observatory lens, and carry the flame to the
Summit Beacon — by whatever route you choose.

![Lanternwild cover](screenshots/1-cover.jpg)

## The valley

One continuous 3600 × 2600 world with no loading screens: Lanternwick
Village, Willow Windmill, Lake Lumen and its lighthouse, Stonebridge
Crossing over the River Senn, Pinewatch Forest, the Brass Observatory,
the Sunscar Ruins and the Summit Beacon. Meadow, pine forest, desert and
snowfield biomes are joined by a real road network; wading the river is
slow, the cart cannot swim, and the bridge is the only dry crossing.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Walk, or steer the cart |
| Shift | Sprint (drains stamina) |
| F | Board / leave the Brasshopper cart |
| E | Talk, read signs, light beacons |
| M or Tab | Open the valley map |
| Mouse click | Set a route waypoint (in-world or on the map) |
| Mouse wheel | Zoom the camera |
| H / P / R | Help / pause / restart |

A five-task chain always marks the current objective on the compass, the
minimap, the full map and a dotted route in the world. Seven named
villagers give directions and lore, deer and rabbits scatter from a fast
courier, every landmark discovered is named and mapped, and a nine-minute
day cycle turns dawn gold, dusk amber and night lantern-lit. All art is
canvas-drawn and all sound is procedural WebAudio — the game ships no
image or audio files and makes no network requests.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well.

## Hand in the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library. Screenshots are real
renders of the game taken at its `?shot=cover|map|vehicle|summit` poses
(`game/src/shots.js`).

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`
- `game/src/config.js` — world constants, landmarks, roads, palette
- `game/src/world.js` — seeded scatter, terrain painting, collision
- `game/src/entities.js` — villagers, deer, rabbits and birds
- `game/src/quests.js` — the five-task chain and its route marker
- `game/src/render.js` — scene, character, cart, landmarks and light
- `game/src/hud.js` — quest journal, compass, minimap and full map
- `game/src/input.js` / `game/src/audio.js` — bindings and procedural sound
- `game/src/main.js` — game state, movement, driving and interactions
- `main.ts` / `vendor/makefun-game.ts` — the make.fun hand-in program

MIT licensed. Built for the make.fun
[best open world game](https://make.fun/c/best-open-world-game-20261224-0000)
competition.
