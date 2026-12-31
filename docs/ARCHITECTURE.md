# Architecture

The rules of the game run without a browser. Everything you see and hear is a reaction to them.

```text
 input.ts ──► Run.step(1/60 s, input) ──► events ──► effects, paint layer, sound
                    │
                    └── state (player, enemies, boss …) ──► renderer, HUD, screens
```

## The two halves

**Rules** (`src/data`, `src/game`, `src/bosses`, `src/systems/rng.ts`) never touch the DOM. All chance comes from one
seeded generator, so the same seed and inputs replay the same game. That is what lets the unit tests and the
40-game balance check run in Node, much faster than real time.

**Presentation** (`src/render`, `src/audio`, the rest of `src/systems`, `src/main.ts`) reads the state each frame and
handles the events of each step: `splat`, `hit`, `defeat`, `sound`, `shake`, `freeze`, `beat` and so on. Removing it
would not change a single result.

## The step

`Run.step` advances a small phase machine:

`wave → bossIntro → boss → bossDefeat → shop → map → next wave`, ending in `ending → won`, or `lost` from any fight.

While cards, the shop or the map are open, `step` returns at once, so choosing is a true pause.
`main.ts` runs fixed 1/60 s steps from an accumulator, caps a frame at 0.1 s, and smooths the player and camera
between steps for screens faster than 60 Hz.

## Parts worth knowing

| Part | Idea |
|---|---|
| `territory.ts` | A 20 px ownership grid drives speed, healing and SAFEDI's armour. The pink total is kept up to date on every change. The splats you see are stamps on a separate layer, kept in 400 px tiles so that a splash only makes the browser copy the tiles it touches. |
| `loop.ts`, `events.ts` | The Colour Loop (a trail that closes into a polygon) and the street events. Both only use the seeded generator and events, like all rules. |
| `hazards.ts` | All warned attacks are `Zone`s: drawn while filling, applied when full. Anything dangerous on the floor therefore has a warning, and the autopilot can dodge it the same way a player does. |
| `boss.ts` | HP, parts, weak moments and contact damage. Each boss file is a state machine on top. |
| `spatialGrid.ts`, `pool.ts` | Neighbour lookups for 110 enemies, and reuse of enemies, shots and pickups. |
| Beat clock | `Run` counts beats at the level's tempo. DJ Dhamaka and the Dhol Drum act on it, and the music scheduler is pulled onto it. |
| `draw.ts` | `sprite()` and `sticker()` draw a figure once in memory, crop it and put it on a shared 2048 px sheet; frames only stamp and squash it. `Renderer.enter` prepares a level's pictures over the first frames, and `prime` uses every kind of drawing once behind the title, because graphics cards stop briefly at each new kind. |

## The platform

`boot.ts` starts the Playgama Bridge first, then loads the game, and reports it ready once the title is on screen.
`systems/platform.ts` is the only file that talks to the Bridge: device type, saves, pause and mute requests, level
messages and ads. Every call survives a Bridge that is missing or fails, so the game also runs on a plain web server.
Ads appear only at breaks (a lost level, the way to the next level, a new game) or when the player presses a button marked with the ad symbol.

## Phones

Pixel ratio is capped at 1.5, particles at 180, enemies at 75, and the paint layer has 0.75 of full size. Screens above 100 Hz
draw every second frame. `Renderer.watch` lowers the sharpness one step when frames stay slow for 3 seconds, never in the first 10,
and takes the step back if it did not help.

## Tests

| Command | What it covers |
|---|---|
| `npm test` | Heroes, Colour Loop, street events, fusions, upgrades, weapons, spawner, territory, bosses, helpers, getting back up, balance guards |
| `npm run balance` | 40 full games by the autopilot in worker threads, plus 10 that stand still |
| `node scripts/perf.ts` | Processor time per frame with a full crowd. `--vs <folder>` compares two builds. Run it alone |
| `npm run build:e2e && npm run e2e` | The real game in Chrome from a sub-folder: win, lose, retry, pause, saves, every card, every boss phase, touch, ads, eight screen sizes, no console errors, no outside requests |

`build:e2e` exposes the game object on `window` for those tests. The normal build does not contain that line.
