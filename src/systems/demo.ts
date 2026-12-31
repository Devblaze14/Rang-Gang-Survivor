import type { HeroId } from '../data/heroes.ts';
import { WORLD } from '../data/levels.ts';
import { newBuild, Run } from '../game/run.ts';
import { spawnEnemy } from '../game/enemies.ts';
import { spawnPoint } from '../game/spawner.ts';
import type { StepInput } from '../game/types.ts';

/** The battle behind the title: a strong build that wanders about by itself and cannot lose. */
export function createDemo(maxEnemies: number, hero: HeroId = 'chintu'): Run {
  const build = newBuild(hero);
  build.weapons = [
    { id: 'pichkari', level: 3 }, { id: 'mortar', level: 2 }, { id: 'gujiya', level: 1 },
  ];
  build.level = 1;
  const run = new Run({ seed: 2026, build, maxEnemies: Math.min(60, maxEnemies) });
  run.streets.stop();
  run.phaseTime = 35;
  return run;
}

export function demoInput(run: Run): StepInput {
  const p = run.player;
  p.hp = p.stat('maxHp');
  // Circle the map, leaning away from whoever is closest.
  const t = run.time * 0.35;
  let x = WORLD.w / 2 + Math.cos(t) * 420 - p.x;
  let y = WORLD.h / 2 + Math.sin(t) * 300 - p.y;
  const d = Math.hypot(x, y) || 1;
  x /= d;
  y /= d;
  run.grid.near(p.x, p.y, 90, (e) => {
    const gap = Math.hypot(p.x - e.x, p.y - e.y) || 1;
    x += ((p.x - e.x) / gap) * 0.8;
    y += ((p.y - e.y) / gap) * 0.8;
  });
  return { x, y, blast: run.enemies.items.length > 25, helper: false };
}

/** Keeps the demo on its wave for ever, with a good crowd. */
export function keepDemoGoing(run: Run): void {
  if (run.phaseTime > run.level.time - 5) run.phaseTime = 30;
  if (run.enemies.items.length < 34 && run.rng.chance(0.12)) {
    const at = spawnPoint(run);
    spawnEnemy(run, run.rng.pick(['chhotu', 'chhotu', 'pinky', 'bablu', 'dabba', 'bhai'] as const), at.x, at.y);
  }
  run.pendingCards = 0;
  run.cards = null;
}
