# Splat Gang: Colour Survivor

![Splat Gang title screen](docs/screenshots/social.jpg)

This branch is the edition for the Playgama catalogue. It is based on the author's earlier game on the `main` branch.

Every kid in town is armed with colour. You have one water pump and clean white clothes. Move, dodge, splash
everyone, grow absurdly powerful, and stop a giant washing machine from bleaching the world white.

A 2D survivor game in TypeScript and Canvas 2D, with the Playgama Bridge as its only runtime library. All its art is drawn by code while you play; its sound is mixed from CC0 recordings.

![Gameplay: the bazaar, the railway and the final boss](docs/screenshots/gameplay.webp)

## What makes it different

It is inspired by mobile survivor games, including *Apple Grapple: Survivor*: you steer, weapons fire by themselves,
and you grow fast. No names, art, sounds, layouts, text or level data come from them. The parts that are its own:

- **Painted ground is health and weapon.** Every shot paints the street. On your pink you run faster and heal; on their colours you slow down.
- **Colour Loop.** Run a circle around a crowd. When your wet trail closes, everything inside turns pink and everyone in it is splashed.
- **Beaten bosses become helpers.** Each boss laughs, joins you, and can be called once in later levels.
- **The final boss erases colour.** SAFEDI 9000 is armoured while the floor is white. You beat it by painting.

Nobody is hurt. A kid at zero HP is fully coloured, does a dance and runs off laughing.

## Objective

Survive each level's timer, beat its boss, spend coins at the Mithai Shop, pick a helper, and go on. Five levels,
one continuous run of roughly ten minutes. If you are fully coloured you can retry the level with the build you brought to it.

## How to play

| | PC | Phone |
|---|---|---|
| Move | WASD, arrows, or hold the mouse | Drag anywhere |
| Gulal Blast: clears shots, pushes everyone back | Space | Big pink button |
| Call helper | E | Yellow button |
| Choose an upgrade | Click, or 1 / 2 / 3 | Tap |
| Pause | P | Top-right button |

Portrait, landscape and square windows all work. If you are splashed out, you can watch an ad once per attempt to get back up; nothing in the game needs one. Settings has volume, vibration, and less shaking and flashing.

| Portrait play | Pick one of three | Final boss |
|:---:|:---:|:---:|
| <img src="docs/screenshots/level-1-phone.jpg" width="240" alt="Level 1 on a phone in portrait"> | <img src="docs/screenshots/cards-phone.jpg" width="240" alt="Choosing one of three upgrades on a phone"> | <img src="docs/screenshots/boss-5-phone.jpg" width="240" alt="SAFEDI 9000 on a phone"> |

## Heroes

Six heroes, each with an own first weapon and an own rule. They are different, not stronger.

| Hero | Starts with | Rule |
|---|---|---|
| Chintu | Pichkari | Extra speed on pink |
| Tara | Gujiya Boomerang | Skates leave a pink trail; less HP |
| Dholu | Dhol Drum | More HP, the blast stuns; slower |
| Bijli | Rang Rocket | Splashing kids on pink recharges the blast |
| Nani Turbo | Balloon Mortar | Laddoos heal double; wide turns on her scooter |
| Bubbles | Spinning Hose | Walking on enemy paint turns it pink |

## Weapons

Up to six at once, each with four levels. Level 4 is gold.

| Weapon | What it does | Gold |
|---|---|---|
| Pichkari | Fast single stream | Pierces two |
| Gulal Shotgun | Wide powder cone, pushes back | Slows |
| Balloon Mortar | Splash on the thickest crowd | Splits in three |
| Spinning Hose | Circles you | Two hoses |
| Dhol Drum | Ring on the beat | Stuns |
| Gujiya Boomerang | Passes through, comes back | 60% bigger |
| Rang Rocket | Homes in on the toughest | Explodes |

Two gold weapons can melt into one of four fusions, such as the Monsoon Cannon, which frees a slot.

There are also eight stats to raise: HP, speed, range, damage, attack speed, magnet, armour and crit.

## Enemies

The bigger the kid, the bigger the danger.

| Enemy | Watch for |
|---|---|
| Chhotu | Runs at you in groups |
| Pistol Pinky | Single shots from a distance |
| Balloon Bablu | Balloon on a marked circle |
| Scooty Sisters | A line, then a dash along it |
| Bada Bhai | Three-shot spread |
| Dabba Kid | Bucket blocks shots from the front |
| Pehelwan | Jumps and slams |

Once per wave the street has a surprise: a golden balloon to catch, a square to paint, or rush hour with double drops.

Kids with crowns are elites: tougher, and they drop a chest with a free upgrade.

## Levels and bosses

| Level | Twist | Boss | How to win | As your helper |
|---|---|---|---|---|
| Mohalla Gully | Water drums burst | **Balloon Bunty** | Hit him while he is dizzy; later, find the one in sunglasses | Giant balloon |
| Rang Bazaar | Powder piles chain | **DJ Dhamaka** | Break the speakers, run through ring gaps, strike after the drop | Stunning rings |
| School Maidan | Taps heal you | **Professor Pakka Rang** | Pass his test, lure him over orange puddles | Turns enemy paint pink |
| Railway Colony | An express train | **Tanker Chachi** | Make her hit the parked carriage, hide from the hose | Tanker charge |
| The White Factory | Jets wash paint away | **SAFEDI 9000** | Paint the floor, run against the spin, colour your friends back | |

| | |
|:---:|:---:|
| ![Balloon Bunty splits into three](docs/screenshots/boss-1-split.jpg)<br>**Balloon Bunty** splits; the real one wears sunglasses | ![DJ Dhamaka's sound ring with a gap](docs/screenshots/boss-2.jpg)<br>**DJ Dhamaka** sends rings with one gap |
| ![Professor Pakka Rang beside an orange puddle](docs/screenshots/boss-3-grown.jpg)<br>**Professor Pakka Rang** and the orange puddle | ![Tanker Chachi lining up a charge](docs/screenshots/boss-4.jpg)<br>**Tanker Chachi** lines up a charge |
| ![SAFEDI 9000 and the four bleached friends](docs/screenshots/boss-5-friends.jpg)<br>**SAFEDI 9000** bleaches your friends; colour them back | ![An express train crossing Railway Colony](docs/screenshots/level-4.jpg)<br>**Railway Colony** has a train to dodge |

<details>
<summary>Show the ending (spoiler)</summary>

![Everyone celebrates in a fully coloured street](docs/screenshots/ending.jpg)

</details>

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev        # development server
npm run build      # typecheck and production build into dist/
npm run preview    # look at the production build
```

## Tests

```bash
npm test                             # unit tests
npm run balance                      # 40 full games by the autopilot
npm run build:e2e && npm run e2e     # browser tests, using installed Chrome
```

## Hosting

The build uses relative paths, so `dist/` also works on any other static host, such as itch.io or Netlify.

## How it is built

TypeScript 7 (strict), Vite 8, Canvas 2D, Web Audio, Vitest, Playwright. The rules know nothing about the browser and use a seeded
random source, so whole games run in tests. See [Architecture](docs/ARCHITECTURE.md) and [Game design](docs/GAME_DESIGN.md).

```text
.
├─ src/
│  ├─ main.ts       ties rules, picture, sound and menus together
│  ├─ data/         every number: player, weapons, enemies, levels, bosses, upgrades, palette
│  ├─ game/         rules: run, combat, weapons, projectiles, spawner, territory, helpers …
│  ├─ bosses/       one state machine per boss
│  ├─ render/       world, characters, bosses, effects, HUD, screens
│  ├─ audio/        plays the music and sound effects
│  ├─ systems/      platform (ads, saves, pause), input, storage, seeded random, title demo
│  └─ assets/       recordings, and the fonts Baloo 2 and Nunito with licences
├─ tests/           unit tests and the autopilot
├─ e2e/             browser tests
├─ scripts/         balance check, screenshots, frame times, test server, audio mixing
├─ docs/            architecture, design, festival notes, screenshots
├─ public/          favicon, Bridge settings and licences
└─ .github/         test and deploy workflow
```

## Known limits

- Balance was tuned with an autopilot, not with a group of players.
- The new sound was checked by measurement, not yet by ear.
- Phone play was tested in Chrome's phone emulation, not on a real phone.

## Credits and licence

Made by Nikhil Kumar Singh.
Fonts: Baloo 2 and Nunito, SIL Open Font License. Recordings: CC0. Playgama Bridge: LGPL-3.0. Details in [CREDITS.md](CREDITS.md). Code: [MIT](LICENSE).
