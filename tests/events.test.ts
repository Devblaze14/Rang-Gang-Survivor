import { describe, expect, it } from 'vitest';
import { FUSION_IDS, FUSIONS, WEAPON_IDS } from '../src/data/weapons.ts';
import { defeat } from '../src/game/combat.ts';
import { EVENTS } from '../src/game/events.ts';
import { newBuild, Run } from '../src/game/run.ts';
import { GROUND } from '../src/game/territory.ts';
import { rollCards } from '../src/game/upgrades.ts';
import { Rng } from '../src/systems/rng.ts';
import { advance, arena, dummy } from './helpers.ts';

const chests = (run: Run): number => run.pickups.items.filter((p) => p.kind === 'chest').length;

describe('street events', () => {
  it('one comes in every wave', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const run = new Run({ seed, maxEnemies: 0 });
      let seen = 0;
      for (let t = 0; t < run.level.time && run.phase === 'wave'; t += 1) {
        const before = run.streets.now;
        advance(run, 1);
        if (run.streets.now && !before) seen++;
      }
      expect(seen).toBe(1);
    }
  });

  it('the golden balloon runs away, and catching it pays a chest', () => {
    const run = arena();
    run.player.weapons = [];
    run.streets.start(run, 'chase');
    const gold = run.enemies.items.find((e) => e.kind === 'gold')!;
    const gap = Math.hypot(gold.x - run.player.x, gold.y - run.player.y);
    advance(run, 1);
    expect(Math.hypot(gold.x - run.player.x, gold.y - run.player.y)).toBeGreaterThan(gap);
    expect(run.player.hp).toBe(run.player.stat('maxHp'));
    defeat(run, gold);
    expect(chests(run)).toBe(1);
    advance(run, 0.1);
    expect(run.streets.now).toBeNull();
  });

  it('painting the square pays, and running out of time does not', () => {
    for (const paint of [true, false]) {
      const run = arena();
      run.player.weapons = [];
      run.streets.start(run, 'square');
      const { x, y, w, h } = run.streets.now!.area!;
      if (paint) run.territory.paint(x + w / 2, y + h / 2, 230, GROUND.pink);
      advance(run, paint ? 0.05 : EVENTS.square.dur + 0.1);
      expect(chests(run)).toBe(paint ? 1 : 0);
      expect(run.streets.now).toBeNull();
    }
  });
});

describe('fusions', () => {
  it.each(FUSION_IDS)('%s is offered when both parts are gold, frees a slot and hits', (id) => {
    const parts = FUSIONS[id];
    const build = newBuild();
    build.weapons = parts.map((p) => ({ id: p, level: 4 }));
    expect(rollCards(new Rng(1), build)[0]).toEqual({ type: 'fusion', weapon: id });
    build.weapons[1]!.level = 3;
    expect(rollCards(new Rng(1), build).some((c) => c.type === 'fusion')).toBe(false);

    const run = arena(parts[0], 4);
    run.giveWeapon(parts[1]);
    run.cards = [{ type: 'fusion', weapon: id }];
    run.choose(0);
    expect(run.build.weapons).toEqual([{ id, level: 4 }]);
    expect(run.player.weapons.map((w) => w.id)).toEqual([id]);
    const e = dummy(run, 115, 0);
    e.kind = 'pehelwan';
    e.cd = 1e9;
    advance(run, 5);
    expect(e.hp).toBeLessThan(1e6);
    // The melted parts never come back on a card.
    for (let i = 0; i < 200; i++) {
      for (const c of rollCards(run.rng, run.build)) if (c.type === 'weapon') expect(parts).not.toContain(c.weapon);
    }
  });

  it('uses only weapons that can be found', () => {
    for (const id of FUSION_IDS) for (const p of FUSIONS[id]) expect(WEAPON_IDS).toContain(p);
  });
});
