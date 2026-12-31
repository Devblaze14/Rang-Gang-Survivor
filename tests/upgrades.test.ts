import { describe, expect, it } from 'vitest';
import { PLAYER, xpForLevel } from '../src/data/player.ts';
import { STAT_IDS, STATS, statValue } from '../src/data/upgrades.ts';
import { MAX_WEAPON_LEVEL, WEAPON_IDS } from '../src/data/weapons.ts';
import { newBuild, Run } from '../src/game/run.ts';
import { rollCards, rollShop } from '../src/game/upgrades.ts';
import { Rng } from '../src/systems/rng.ts';

const key = (c: object): string => JSON.stringify(c);

describe('upgrade cards', () => {
  it('always offers three different cards with at least one stat and one weapon', () => {
    const rng = new Rng(1);
    const build = newBuild();
    for (let i = 0; i < 500; i++) {
      const cards = rollCards(rng, build);
      expect(cards).toHaveLength(3);
      expect(new Set(cards.map(key)).size).toBe(3);
      expect(cards.some((c) => c.type === 'stat')).toBe(true);
      expect(cards.some((c) => c.type === 'weapon')).toBe(true);
    }
  });

  it('never offers a seventh weapon', () => {
    const build = newBuild();
    build.weapons = WEAPON_IDS.slice(0, PLAYER.slots).map((id) => ({ id, level: 1 }));
    const last = WEAPON_IDS[PLAYER.slots];
    const rng = new Rng(2);
    for (let i = 0; i < 300; i++) {
      for (const c of rollCards(rng, build)) if (c.type === 'weapon') expect(c.weapon).not.toBe(last);
    }
  });

  it('falls back to treats when everything is maxed', () => {
    const build = newBuild();
    for (const s of STAT_IDS) build.stats[s] = STATS[s].max;
    // Six weapons with nothing left to melt together.
    build.weapons = (['storm', 'comet', 'thunder', 'gujiya'] as const).map((id) => ({ id, level: MAX_WEAPON_LEVEL }));
    const cards = rollCards(new Rng(3), build);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.type === 'treat')).toBe(true);
  });

  it('applies every stat upgrade up to its limit', () => {
    for (const id of STAT_IDS) {
      const run = new Run({ seed: 4 });
      for (let i = 0; i < STATS[id].max; i++) {
        run.cards = [{ type: 'stat', stat: id, picks: i + 1 }];
        run.choose(0);
      }
      expect(run.build.stats[id]).toBe(STATS[id].max);
      expect(run.player.stat(id)).toBeCloseTo(statValue(id, STATS[id].max));
      expect(run.player.stat(id)).not.toBe(statValue(id, 0));
    }
  });

  it('gives one free reroll per level', () => {
    const run = new Run({ seed: 5 });
    run.cards = rollCards(run.rng, run.build);
    expect(run.canReroll).toBe(true);
    run.reroll();
    expect(run.canReroll).toBe(false);
  });

  it('follows the XP curve and queues one choice per level-up', () => {
    const run = new Run({ seed: 6 });
    run.gainXp(xpForLevel(0) + xpForLevel(1));
    expect(run.build.xpLevel).toBe(2);
    expect(run.pendingCards).toBe(2);
  });
});

describe('mithai shop', () => {
  it('prices three offers between 5 and 14 coins and charges for them', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 200; i++) {
      const shop = rollShop(rng, newBuild());
      expect(shop.map((o) => o.type)).toEqual(['stat', 'weapon', 'treat']);
      for (const o of shop) {
        expect(o.price).toBeGreaterThanOrEqual(5);
        expect(o.price).toBeLessThanOrEqual(14);
      }
    }
    const run = new Run({ seed: 8 });
    run.shop = rollShop(rng, run.build);
    run.build.coins = 0;
    expect(run.buy(0)).toBe(false);
    run.build.coins = 50;
    expect(run.buy(1)).toBe(true);
    expect(run.buy(1)).toBe(false);
    const bought = run.shop[1]!;
    if (bought.type !== 'weapon') throw new Error('second offer should be a weapon');
    for (const list of [run.build.weapons, run.player.weapons]) {
      expect(list.find((w) => w.id === bought.weapon)?.level).toBe(bought.level);
    }
  });
});
