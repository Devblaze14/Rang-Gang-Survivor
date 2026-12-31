# Game design

You are one kid in white with one pichkari. Move and dodge; weapons fire by themselves. Colour everyone, choose
upgrades, and stop a washing machine from bleaching the world white.

## Four ideas

1. **Painted ground.** Every shot paints. On pink you are 15% faster (Chintu 27%) and heal 1 HP a second; on enemy colours you are 12% slower.
2. **Beaten bosses join you.** Each one becomes a helper you can call once per level.
3. **The last boss removes colour.** SAFEDI 9000 takes 30% damage while under 35% of its arena is pink, normal damage up to 60%, and double above that. Painting is attacking.
4. **Colour Loop.** You leave a wet trail for 4.5 seconds. When it meets itself, everything inside turns pink, everyone in it is splashed, and shots in it vanish. Then it rests for 5 seconds. More kids inside means more damage.

All numbers live in `src/data`; those of the Colour Loop and the street events are at the top of `src/game/loop.ts` and `src/game/events.ts`.

## Heroes

Different, not stronger. `npm run balance -- --heroes` compares them; none should finish 10 points more or less often than the average.

| Hero | First weapon | Rule |
|---|---|---|
| Chintu | Pichkari | Extra speed on pink |
| Tara | Gujiya Boomerang | Skates leave a pink trail; less HP, wide turns |
| Dholu | Dhol Drum | More HP, the blast stuns; slower |
| Bijli | Rang Rocket | Splashing kids on pink recharges the blast |
| Nani Turbo | Balloon Mortar | Laddoos heal double; fast, turns very wide |
| Bubbles | Spinning Hose | Walking on enemy paint turns it pink |

## Fusions

Two gold weapons melt into one and free a slot: Pichkari + Hose = Monsoon Cannon, Mortar + Rocket = Comet Shower,
Drum + Shotgun = Thunder Dhol, Gujiya + Hose = Gujiya Halo. The parts are not offered again in that run.

## Street events

One per wave, a third to half of the way in: catch the golden balloon, paint a square pink, or rush hour with double drops.
The first two pay a chest.

## Changes from the first design

The starting values had never been played. The autopilot showed bosses falling in under 15 seconds and nobody
losing after Level 1, so these were changed:

| Value | First design | Now |
|---|---|---|
| Enemy HP by level | ×1, 1.7, 2.8, 4.4, 6.5 | ×1, 2.5, 5, 14, 26 |
| Enemy damage by level | ×1, 1.15, 1.3, 1.5, 1.7 | ×1, 1.25, 1.5, 2.15, 3 |
| Spawns per second, L2 to L5 | 1.2→2.8, 1.4→3.2, 1.6→3.6, 2→3.6 | 1.4→3.2, 2→4.4, 2.4→5, 3→6 |
| Boss HP | 900, 2,400, 5,000, 9,000, 16,000 | 3,400, 4,700, 18,000, 41,000, 70,000 |
| Map | 2800 × 2000 | 3600 × 2600; boss arenas keep their size |
| DJ speaker HP | 450 | 550 |
| Bleach Field | one growing circle | a white wave every few seconds, so there is time to repaint |
| Scooty Sisters | 230 px/s | ride at 150, dash at about 480 after the warning |

SAFEDI also bleaches its arena as it enters, so all the pink in that fight is yours.

## Balance check

`npm run balance -- 80`, 80 seeded games plus 10 that stand still:

```text
Full game won      30/80 (38%)   target 25-45%
Level 1 BALLOON BUNTY          beaten 76/80 (95%)   lost in wave 0, to boss 4   boss fight median 30 s (14-62)
Level 2 DJ DHAMAKA             beaten 61/76 (80%)   lost in wave 7, to boss 8   boss fight median 38 s (18-92)
Level 3 PROFESSOR PAKKA RANG   beaten 55/61 (90%)   lost in wave 2, to boss 4   boss fight median 32 s (16-67)
Level 4 TANKER CHACHI          beaten 33/55 (60%)   lost in wave 18, to boss 4   boss fight median 44 s (20-72)
Level 5 SAFEDI 9000            beaten 30/33 (91%)   lost in wave 1, to boss 2   boss fight median 23 s (16-43)
First upgrade      median 7.8 s   target < 15 s
Winning run        median 9.9 min of play
Standing still     loses Level 1 10/10 (100%)   target 100%
```

The autopilot has slow, clumsy reactions on purpose: about a fifth of a second between decision and movement, one decision in six
is random, and it notices warnings late. It picks upgrades at random. **It is not a person.** The numbers say the curve is
sensible; only real players can say whether it feels right.
