import { describe, expect, it } from 'vitest';
import { crossing, inPolygon, LOOP, polygonArea } from '../src/game/loop.ts';
import { GROUND } from '../src/game/territory.ts';
import type { Run } from '../src/game/run.ts';
import { advance, arena, DT, dummy } from './helpers.ts';

/** Runs a circle of radius `r` around the start, `turns` times. */
function circle(run: Run, r: number, turns = 1.15): { x: number; y: number } {
  const { player: p } = run;
  const c = { x: p.x, y: p.y };
  p.weapons = [];
  const speed = 200;
  const steps = Math.ceil((turns * 2 * Math.PI * r) / speed / DT);
  for (let i = 0; i <= steps; i++) {
    const a = ((i / steps) * turns * 2 * Math.PI);
    p.x = c.x + Math.cos(a) * r;
    p.y = c.y + Math.sin(a) * r;
    run.time += DT;
    run.loop.update(run, DT);
  }
  return c;
}

describe('Colour Loop', () => {
  it('knows crossings, areas and insides', () => {
    expect(crossing({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 })).toEqual({ x: 5, y: 5 });
    expect(crossing({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 })).toBeNull();
    const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(polygonArea(square)).toBe(100);
    expect(inPolygon(square, 5, 5)).toBe(true);
    expect(inPolygon(square, 15, 5)).toBe(false);
  });

  it('paints the inside and splashes only who is inside', () => {
    const run = arena();
    const inside = dummy(run, 20, 0);
    const outside = dummy(run, 260, 0);
    run.step(DT, { x: 0, y: 0, blast: false, helper: false });
    const c = circle(run, 100);
    expect(run.loop.closed).toBe(1);
    expect(inside.hp).toBeLessThan(1e6);
    expect(outside.hp).toBe(1e6);
    expect(run.territory.at(c.x, c.y)).toBe(GROUND.pink);
    expect(run.territory.at(c.x, c.y + 170)).toBe(GROUND.none);
  });

  it('closes on a near miss, and not when running back along the trail', () => {
    for (const [offset, closes] of [[18, 1], [60, 0]] as const) {
      const run = arena();
      run.player.weapons = [];
      const { x, y } = run.player;
      // Around a square, passing the start at some distance.
      const corners = [[0, 0], [170, 0], [170, 170], [-offset, 170], [-offset, -10]] as const;
      for (let c = 1; c < corners.length; c++) {
        for (let k = 1; k <= 40; k++) {
          run.player.x = x + corners[c - 1]![0] + ((corners[c]![0] - corners[c - 1]![0]) * k) / 40;
          run.player.y = y + corners[c - 1]![1] + ((corners[c]![1] - corners[c - 1]![1]) * k) / 40;
          run.time += DT;
          run.loop.update(run, DT);
        }
      }
      expect(run.loop.closed).toBe(closes);
    }
    const run = arena();
    run.player.weapons = [];
    advance(run, 1.2, { x: 1, y: 0, blast: false, helper: false });
    advance(run, 1.2, { x: -1, y: 0, blast: false, helper: false });
    expect(run.loop.closed).toBe(0);
  });

  it('ignores tiny circles, and huge ones whose start has dried', () => {
    for (const r of [35, 260]) {
      const run = arena();
      circle(run, r);
      expect(run.loop.closed).toBe(0);
    }
  });

  it('clears enemy shots inside', () => {
    const run = arena();
    const s = run.shoot('drop', run.player.x, run.player.y, 0, 0, null);
    s.friendly = false;
    circle(run, 100);
    expect(s.alive).toBe(false);
  });

  it('waits before the next one, and shows no trail meanwhile', () => {
    const run = arena();
    circle(run, 100, 2.4);
    expect(run.loop.closed).toBe(1);
    expect(run.loop.path).toHaveLength(0);
    advance(run, LOOP.cooldown);
    circle(run, 100);
    expect(run.loop.closed).toBe(2);
  });
});
