import { describe, expect, it } from 'vitest';
import { ENEMIES, MAX_ENEMY_SHOT_SPEED } from '../src/data/enemies.ts';
import { LEVELS, WORLD } from '../src/data/levels.ts';
import { dist, inRect } from '../src/game/geometry.ts';
import { newBuild, Run } from '../src/game/run.ts';
import { MIN_SPAWN_DISTANCE, spawnChoices, spawnPoint, spawnRate } from '../src/game/spawner.ts';
import { Autopilot } from './autopilot.ts';
import { DT } from './helpers.ts';

describe('spawner', () => {
  it('ramps from the start rate to the end rate', () => {
    for (const l of LEVELS) {
      expect(spawnRate(l, 0)).toBe(l.spawn[0]);
      expect(spawnRate(l, 1)).toBe(l.spawn[1]);
      expect(spawnRate(l, 0.5)).toBeGreaterThan(l.spawn[0]);
    }
  });

  it('introduces enemies over time', () => {
    expect(spawnChoices(LEVELS[0]!, 0).map((e) => e.kind)).toEqual(['chhotu']);
    expect(spawnChoices(LEVELS[0]!, 1)).toHaveLength(3);
  });

  it('spawns off-screen, on the map, away from the player and off buildings', () => {
    for (let level = 0; level < LEVELS.length; level++) {
      for (const view of [{ w: 1280, h: 720 }, { w: 520, h: 1130 }, { w: 1130, h: 520 }]) {
        const run = new Run({ seed: level + 1, build: { ...newBuild(), level } });
        run.view = view;
        for (const [x, y] of [[WORLD.w / 2, WORLD.h / 2], [80, 80], [WORLD.w - 100, WORLD.h - 100]] as const) {
          run.player.x = x;
          run.player.y = y;
          for (let i = 0; i < 60; i++) {
            const p = spawnPoint(run);
            expect(dist(p.x, p.y, x, y)).toBeGreaterThanOrEqual(MIN_SPAWN_DISTANCE);
            expect(inRect({ x: 0, y: 0, ...WORLD }, p.x, p.y)).toBe(true);
            expect(run.obstacles.some((o) => inRect(o, p.x, p.y))).toBe(false);
          }
        }
      }
    }
  });

  it('respects the enemy cap and keeps every enemy shot slow enough to dodge', () => {
    const run = new Run({ seed: 9, build: { ...newBuild(), level: 4 }, maxEnemies: 40 });
    const pilot = new Autopilot(9);
    let fastest = 0;
    for (let i = 0; i < 60 * 60; i++) {
      run.player.hp = 100;
      run.player.weapons = [];
      if (!pilot.menus(run)) run.step(DT, pilot.input(run));
      run.events.length = 0;
      // The golden balloon of a street event is the one guest allowed on top of a full crowd.
      expect(run.enemies.items.filter((e) => e.kind !== 'gold').length).toBeLessThanOrEqual(40);
      for (const s of run.shots.items) if (!s.friendly) fastest = Math.max(fastest, Math.hypot(s.vx, s.vy));
    }
    expect(fastest).toBeGreaterThan(0);
    expect(fastest).toBeLessThan(MAX_ENEMY_SHOT_SPEED);
  });

  it('makes bigger kids tougher', () => {
    const order = (['chhotu', 'pinky', 'bablu', 'bhai', 'pehelwan'] as const).map((k) => ENEMIES[k]);
    for (let i = 1; i < order.length; i++) {
      expect(order[i]!.size).toBeGreaterThan(order[i - 1]!.size);
      expect(order[i]!.hp).toBeGreaterThan(order[i - 1]!.hp);
    }
  });
});
