# Rang Gang: Holi Survivor

![SAFEDI 9000 bleaching the floor while the player paints it back](docs/screenshots/boss-5-friends.jpg)

**Play:** _add your link here after uploading_

It's Holi morning and every kid in town is armed. You have one pichkari and white clothes. Move, dodge, colour
everyone, grow absurdly powerful, and stop a giant washing machine from bleaching Holi out of the world.

A 2D survivor game for PC and phone, in TypeScript and Canvas 2D, with no runtime libraries, sound files or image files.

## What makes it different

It is inspired by mobile survivor games, including *Apple Grapple: Survivor*: you steer, weapons fire by themselves,
and you grow fast. No names, art, sounds, layouts, text or level data come from them. The parts that are its own:

- **Painted ground is health and weapon.** Every shot paints the street. On your pink you run faster and heal; on their colours you slow down.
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
| Pause | Esc or P | Top-right button |

Portrait and landscape both work. Settings has volume, vibration, and less shaking and flashing.

| | |
|---|---|
| ![Level 2, Rang Bazaar](docs/screenshots/level-2.jpg) | ![Choosing one of three upgrades](docs/screenshots/cards.jpg) |
| ![The Professor's surprise test](docs/screenshots/boss-3.jpg) | ![Tanker Chachi lining up a charge](docs/screenshots/boss-4.jpg) |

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

Kids with crowns are elites: tougher, and they drop a chest with a free upgrade.

## Levels and bosses

| Level | Twist | Boss | How to win | As your helper |
|---|---|---|---|---|
| Mohalla Gully | Water drums burst | **Balloon Bunty** | Hit him while he is dizzy; later, find the one in sunglasses | Giant balloon |
| Rang Bazaar | Powder piles chain | **DJ Dhamaka** | Break the speakers, run through ring gaps, strike after the drop | Stunning rings |
| School Maidan | Taps heal you | **Professor Pakka Rang** | Pass his test, lure him over orange puddles | Turns enemy paint pink |
| Railway Colony | An express train | **Tanker Chachi** | Make her hit the parked carriage, hide from the hose | Tanker charge |
| The White Factory | Jets wash paint away | **SAFEDI 9000** | Paint the floor, run against the spin, colour your friends back | |

## Holi background

People often [wear white so the colours show](https://www.cathaypacific.com/cx/en_CN/inspiration/travel/holi-indias-spring-awakening.html).
[Powder, water, dhol, gujiya and thandai](https://www.incredibleindia.gov.in/en/festivals-and-events/holi) are part of the festival, and
["Bura na mano, Holi hai"](https://amp.scmp.com/lifestyle/article/3002448/holi-explained-indias-festival-colours-all-about-fun-freedom-and) means
"don't be offended, it's Holi". The bosses, weapons and paint rules are invented. More in [Festival notes](docs/FESTIVAL_NOTES.md).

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

## Host it on GitHub Pages

The workflow in `.github/workflows/deploy.yml` tests, builds and publishes the game on every push to `main`.
In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.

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
│  ├─ audio/        synthesised music and sound effects
│  ├─ systems/      input, storage, seeded random, title demo
│  └─ assets/fonts/ Baloo 2 and Nunito, with licences
├─ tests/           unit tests and the autopilot
├─ e2e/             browser tests
├─ scripts/         balance check, screenshots, frame times, test server
├─ docs/            architecture, design, festival notes, screenshots
├─ public/          favicon and font licences
└─ .github/         test and deploy workflow
```

## Known limits

- Balance was tuned with an autopilot, not with a group of players.
- Phone play was tested in Chrome's phone emulation, not on a real phone.

## AI tools used

Claude Code (Anthropic) wrote the code, art, sound and documentation from the author's design brief.

## Credits and licence

Made by Nikhil Kumar Singh.
Fonts: Baloo 2 and Nunito, SIL Open Font License. Details in [CREDITS.md](CREDITS.md). Code: [MIT](LICENSE).
