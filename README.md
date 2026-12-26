# wangwang-island-night-kitchen

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yowl070816-ui/wangwang-island-night-kitchen/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yowl070816-ui/wangwang-island-night-kitchen/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Wangwang Island Night Kitchen (汪汪岛夜宵铺)** is an open-world cooking and delivery game for the browser. Bao, a small dog with a three-wheeled food cart, roams one seamless island from dusk to midnight: take an order, gather its ingredients at the landmarks, cook it in a ten-second kitchen game, and carry it through the lantern light while it is still hot. The fifth supper goes up the mountain, where the lighthouse has gone dark.

![Bao at the lookout above the island, with the golden route running down to Lantern Harbor](screenshots/1-lookout-over-the-island.jpg)

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080>, or skip the server and double-click `game/index.html`. The game makes no network requests and needs no build step.

## What is on the island

- Five landmarks you can recognise from across the map: Lantern Harbor, Mirror Terraces, Whisper Bamboo, Yuzu Springs and Cloudtop Light.
- A coast road, a mountain road and steep walking trails, all crossable on foot or by cart with no loading.
- Five orders with their own dish, places, customer and kitchen game. Being late only costs stars, never the story.
- A world that pushes back: crates, barrels and melons tumble, roll and float; the cart rides on springs, drifts on a steered brake, swings round when it clips a wall and shoulders its way through bamboo.
- Ten hidden bone badges; each one enlarges the cart's steam boost.
- An evening that turns to night as you play, while lanterns, windows and fireflies come on.
- Progress is kept in the browser. If storage is blocked, the game simply plays without it.

## Controls

| Key | On foot | In the cart |
| --- | --- | --- |
| W A S D | walk | drive and steer |
| Mouse | look around | look around |
| Shift | run | steam boost |
| Space | jump | brake; steer as well to drift |
| E | use, talk, hop on | hop off, use |
| H | woof | honk |
| R | | put a stuck cart back on the road |
| M / N / Esc | map / sound / pause | map / sound / pause |

## How the source is laid out

| Folder | What lives there |
| --- | --- |
| `game/src/world` | terrain, roads, landmarks, plants, townsfolk, sea, collision, loose props |
| `game/src/player`, `game/src/vehicle` | Bao, the chase camera, the cart, its suspension and tyre marks |
| `game/src/quests`, `game/src/cooking` | orders, route finding, badges, the kitchen games |
| `game/src/render` | toon materials, sky and day cycle, ink outlines, bloom and grading |
| `game/src/audio` | all music and sound, synthesised with WebAudio |
| `game/src/ui` | ticket, minimap, island map, title and ending |
| `art` | the Blender scripts that sculpt Bao, the islanders, trees and stones |

The scripts are classic `<script>` files rather than ES modules, because browsers refuse to load modules from `file://`.

Bao, the eight kinds of islander, the broad trees, bushes and stones are sculpted by script in Blender: simple shapes are melted into one skin, trimmed to a triangle budget, and given soft shadow by casting rays. Everything else is built in code when the game loads. To sculpt them again:

```sh
blender --background --factory-startup --python art/island_models.py
```

This rewrites `game/models/sculpts.min.js`, which is generated data and not meant to be edited by hand.

Everything is original except [three.js](https://threejs.org) r159, bundled in `game/vendor` under its own MIT licence.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
