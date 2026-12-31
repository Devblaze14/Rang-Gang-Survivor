import { describe, expect, it } from 'vitest';
import { HERO_IDS, HEROES } from '../src/data/heroes.ts';
import { PLAYER } from '../src/data/player.ts';
import { defeat } from '../src/game/combat.ts';
import { GROUND } from '../src/game/territory.ts';
import { newBuild, Run } from '../src/game/run.ts';
import type { HeroId } from '../src/data/heroes.ts';
import { advance, dummy } from './helpers.ts';

const RIGHT = { x: 1, y: 0, blast: false, helper: false };

/** An empty first level for one hero, without weapons. */
function street(hero: HeroId): Run {
  const run = new Run({ seed: 1, build: newBuild(hero), maxEnemies: 0 });
  run.enemies.clear();
  run.obstacles = [];
  run.features = [];
  run.player.weapons = [];
  run.streets.stop();
  return run;
}

describe('heroes', () => {
  it.each(HERO_IDS)('%s starts with an own weapon and full HP', (id) => {
    const run = new Run({ seed: 1, build: newBuild(id) });
    expect(run.player.weapons.map((w) => w.id)).toEqual([HEROES[id].weapon]);
    expect(run.player.hp).toBe(run.player.stat('maxHp'));
    expect(run.player.hp).toBe(PLAYER.hp + HEROES[id].hp);
  });

  it('all start with different weapons', () => {
    expect(new Set(HERO_IDS.map((id) => HEROES[id].weapon)).size).toBe(HERO_IDS.length);
  });

  it('only Tara leaves a pink trail', () => {
    for (const id of HERO_IDS) {
      const run = street(id);
      const { x, y } = run.player;
      advance(run, 1.5, RIGHT);
      expect(run.territory.at(x + 80, y + 10) === GROUND.pink).toBe(id === 'tara');
    }
  });

  it('Bubbles washes enemy paint and is not slowed by it', () => {
    const go = (id: HeroId) => {
      const run = street(id);
      run.territory.fill(GROUND.enemy);
      const { x, y } = run.player;
      advance(run, 1, RIGHT);
      return { way: run.player.x - x, ground: run.territory.at(x + 60, y) };
    };
    expect(go('bubbles').ground).toBe(GROUND.pink);
    expect(go('chintu').ground).toBe(GROUND.enemy);
    expect(go('bubbles').way).toBeGreaterThan(go('chintu').way * 1.15);
  });

  it('Bijli recharges the blast by splashing kids on pink, and only there', () => {
    for (const [ground, faster] of [[GROUND.pink, true], [GROUND.none, false]] as const) {
      const run = street('bijli');
      run.territory.fill(ground);
      run.player.blastCd = 10;
      defeat(run, dummy(run, 60, 0));
      expect(run.player.blastCd < 10).toBe(faster);
    }
  });

  it("Dholu's blast stuns", () => {
    for (const id of ['dholu', 'chintu'] as const) {
      const run = street(id);
      const e = dummy(run, 80, 0);
      advance(run, 0.05, { ...RIGHT, x: 0, blast: true });
      expect(e.stun > 0.5).toBe(id === 'dholu');
    }
  });

  it('Nani gets twice as much from a laddoo', () => {
    const healed = (id: HeroId): number => {
      const run = street(id);
      run.player.hp = 10;
      run.cards = [{ type: 'treat', treat: 'heal' }];
      run.choose(0);
      return run.player.hp - 10;
    };
    expect(healed('nani')).toBe(healed('chintu') * 2);
  });
});
