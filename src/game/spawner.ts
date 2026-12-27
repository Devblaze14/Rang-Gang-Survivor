import { ELITE } from '../data/enemies.ts';
import { WORLD, type LevelDef, type SpawnEntry } from '../data/levels.ts';
import { spawnEnemy } from './enemies.ts';
import { clamp, inRect } from './geometry.ts';
import type { Run } from './run.ts';

export const MIN_SPAWN_DISTANCE = 260;

/** Enemies per second at a point in the wave (0 to 1). */
export const spawnRate = (level: LevelDef, progress: number): number =>
  level.spawn[0] + (level.spawn[1] - level.spawn[0]) * clamp(progress, 0, 1);

export const spawnChoices = (level: LevelDef, progress: number): SpawnEntry[] =>
  level.mix.filter((m) => progress >= m.from);

export class Spawner {
  private credit = 0;
  private next: SpawnEntry | null = null;

  update(run: Run, dt: number, progress: number): void {
    this.credit += spawnRate(run.level, progress) * dt;
    this.next ??= run.rng.weighted(spawnChoices(run.level, progress));
    if (this.credit < this.next.group) return;
    this.credit -= this.next.group;
    const { kind, group } = this.next;
    this.next = null;
    const at = spawnPoint(run);
    for (let i = 0; i < group && run.enemies.items.length < run.maxEnemies; i++) {
      const elite = run.levelIndex >= 1 && run.rng.chance(ELITE.chance);
      const a = (i / group) * Math.PI * 2;
      const e = spawnEnemy(run, kind, at.x + Math.cos(a) * 26 * Math.min(1, i), at.y + Math.sin(a) * 26 * Math.min(1, i), elite);
      const d = Math.hypot(e.x - run.player.x, e.y - run.player.y);
      if (d < MIN_SPAWN_DISTANCE) {
        const k = MIN_SPAWN_DISTANCE / (d || 1);
        e.x = run.player.x + (e.x - run.player.x) * k;
        e.y = run.player.y + (e.y - run.player.y) * k;
      }
    }
  }
}

/** A clear spot just outside the view, inside the map and off the buildings. */
export function spawnPoint(run: Run): { x: number; y: number } {
  const { player: p, rng, view } = run;
  // Very tall phone screens would otherwise spawn enemies a long walk away.
  const hw = clamp(view.w / 2, 200, 660) + 50;
  const hh = clamp(view.h / 2, 200, 560) + 50;
  let best = { x: p.x, y: p.y, d: -1 };
  for (let i = 0; i < 24; i++) {
    const side = rng.int(4);
    const k = rng.range(-1, 1);
    const x = p.x + (side === 0 ? -hw : side === 1 ? hw : k * hw);
    const y = p.y + (side === 2 ? -hh : side === 3 ? hh : k * hh);
    const cx = clamp(x, 30, WORLD.w - 30);
    const cy = clamp(y, 30, WORLD.h - 30);
    const d = Math.hypot(cx - p.x, cy - p.y);
    if (run.obstacles.some((o) => inRect(o, cx, cy, 34))) continue;
    if (cx === x && cy === y && d >= MIN_SPAWN_DISTANCE) return { x, y };
    if (d > best.d) best = { x: cx, y: cy, d };
  }
  return best;
}
