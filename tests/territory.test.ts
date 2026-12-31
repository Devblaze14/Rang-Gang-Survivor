import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/data/player.ts';
import { HEROES } from '../src/data/heroes.ts';
import { GROUND, Territory } from '../src/game/territory.ts';
import { advance, arena } from './helpers.ts';

describe('territory', () => {
  it('counts pink exactly through painting, overpainting and erasing', () => {
    const t = new Territory(400, 400);
    t.paint(200, 200, 90, GROUND.pink);
    t.paint(230, 200, 60, GROUND.enemy);
    t.paint(160, 200, 40, GROUND.bleached);
    t.paint(200, 200, 30, GROUND.pink);
    const counted = t.pinkShareIn({ x: 0, y: 0, w: 400, h: 400 });
    expect(t.pinkShare).toBeCloseTo(counted, 10);
    expect(counted).toBeGreaterThan(0);
  });

  it('can convert only enemy paint', () => {
    const t = new Territory(400, 400);
    t.paint(100, 100, 50, GROUND.enemy);
    t.paint(200, 200, 400, GROUND.pink, GROUND.enemy);
    expect(t.at(100, 100)).toBe(GROUND.pink);
    expect(t.at(300, 300)).toBe(GROUND.none);
  });

  it('is safe outside the map', () => {
    const t = new Territory(100, 100);
    t.paint(-50, -50, 200, GROUND.pink);
    expect(t.at(-5, 20)).toBe(GROUND.none);
  });

  it('makes you faster and heals you on pink, and slows you on enemy paint', () => {
    const speed = (ground: 0 | 1 | 2): number => {
      const run = arena();
      run.player.weapons = [];
      run.territory.fill(ground);
      const x = run.player.x;
      advance(run, 1, { x: 1, y: 0, blast: false, helper: false });
      return run.player.x - x;
    };
    expect(speed(1) / speed(0)).toBeCloseTo(HEROES.chintu.pinkSpeed, 1);
    expect(speed(2) / speed(0)).toBeCloseTo(PLAYER.enemyPaintSpeed, 1);

    const run = arena();
    run.player.hp = 50;
    run.territory.fill(GROUND.pink);
    advance(run, 3);
    expect(run.player.hp).toBeCloseTo(53, 0);
  });
});
