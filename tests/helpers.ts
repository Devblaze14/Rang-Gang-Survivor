import { Run, newBuild } from '../src/game/run.ts';
import { spawnEnemy } from '../src/game/enemies.ts';
import type { EnemyKind } from '../src/data/enemies.ts';
import type { WeaponId } from '../src/data/weapons.ts';
import type { StepInput } from '../src/game/types.ts';

export const IDLE: StepInput = { x: 0, y: 0, blast: false, helper: false };
export const DT = 1 / 60;

export function advance(run: Run, seconds: number, input: StepInput = IDLE): void {
  for (let i = 0; i < seconds * 60; i++) {
    run.step(DT, input);
    run.events.length = 0;
  }
}

/** An empty first level with one chosen weapon. */
export function arena(weapon: WeaponId = 'pichkari', level = 1, seed = 1): Run {
  const build = newBuild();
  build.weapons = [{ id: weapon, level }];
  const run = new Run({ seed, build, maxEnemies: 0 });
  run.enemies.clear();
  run.obstacles = [];
  run.features = [];
  return run;
}

/** A target that stands still and never gives up. */
export function dummy(run: Run, dx: number, dy: number, kind: EnemyKind = 'chhotu') {
  const e = spawnEnemy(run, kind, run.player.x + dx, run.player.y + dy);
  Object.assign(e, { hp: 1e6, maxHp: 1e6, speed: 0, damage: 0 });
  return e;
}

export function toBoss(level: number, seed = 1): Run {
  const run = new Run({ seed, build: { ...newBuild(), level } });
  run.phaseTime = run.level.time;
  run.player.inv = 1e9;
  advance(run, 0.1);
  run.cards = null;
  run.pendingCards = 0;
  return run;
}
