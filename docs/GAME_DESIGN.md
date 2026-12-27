# Game design

You are one kid in white with one pichkari. Move and dodge; weapons fire by themselves. Colour everyone, choose
upgrades, and stop a washing machine from bleaching Holi out of the world.

## Three ideas

1. **Painted ground.** Every shot paints. On pink you are 15% faster and heal 1 HP a second; on enemy colours you are 12% slower.
2. **Beaten bosses join you.** Each one becomes a helper you can call once per level.
3. **The last boss removes colour.** SAFEDI 9000 takes 30% damage while under 35% of its arena is pink, normal damage up to 60%, and double above that. Painting is attacking.

All numbers live in `src/data`.

## Changes from the first design

The starting values had never been played. The autopilot showed bosses falling in under 15 seconds and nobody
losing after Level 1, so these were changed:

| Value | First design | Now |
|---|---|---|
| Enemy HP by level | ×1, 1.7, 2.8, 4.4, 6.5 | ×1, 2.2, 5, 11, 18 |
| Enemy damage by level | ×1, 1.15, 1.3, 1.5, 1.7 | ×1, 1.15, 1.5, 2, 2.4 |
| Spawns per second, L2 to L5 | 1.2→2.8, 1.4→3.2, 1.6→3.6, 2→3.6 | 1.4→3.2, 2→4.4, 2.4→5, 3→6 |
| Boss HP | 900, 2,400, 5,000, 9,000, 16,000 | 3,400, 4,200, 18,000, 34,000, 52,000 |
| DJ speaker HP | 450 | 550 |
| Bleach Field | one growing circle | a white wave every few seconds, so there is time to repaint |
| Scooty Sisters | 230 px/s | ride at 150, dash at about 480 after the warning |

SAFEDI also bleaches its arena as it enters, so all the pink in that fight is yours.

## Balance check

`npm run balance`, 40 seeded games plus 10 that stand still:

```text
Full game won      13/40 (33%)   target 25-45%
Level 1 BALLOON BUNTY          beaten 35/40 (88%)   lost in wave 0, to boss 5   boss fight median 35 s (20-72)
Level 2 DJ DHAMAKA             beaten 32/35 (91%)   lost in wave 1, to boss 2   boss fight median 47 s (28-152)
Level 3 PROFESSOR PAKKA RANG   beaten 23/32 (72%)   lost in wave 5, to boss 4   boss fight median 34 s (16-104)
Level 4 TANKER CHACHI          beaten 16/23 (70%)   lost in wave 7, to boss 0   boss fight median 37 s (25-52)
Level 5 SAFEDI 9000            beaten 13/16 (81%)   lost in wave 0, to boss 3   boss fight median 48 s (39-67)
First upgrade      median 7.9 s   target < 15 s
Winning run        median 10.6 min of play
Standing still     loses Level 1 10/10 (100%)   target 100%
```

The autopilot has slow, clumsy reactions on purpose: about a fifth of a second between decision and movement, one decision in six
is random, and it notices warnings late. It picks upgrades at random. **It is not a person.** The numbers say the curve is
sensible; only real players can say whether it feels right.
