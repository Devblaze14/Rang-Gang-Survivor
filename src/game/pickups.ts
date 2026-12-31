import { ENEMIES } from '../data/enemies.ts';
import { RULES } from '../data/heroes.ts';
import { PALETTE } from '../data/palette.ts';
import { PLAYER } from '../data/player.ts';
import type { Run } from './run.ts';
import type { Enemy, Pickup, PickupKind } from './types.ts';

const MAX_ORBS = 160;

export const newPickup = (): Pickup => ({
  alive: false, kind: 'xp', x: 0, y: 0, vx: 0, vy: 0, value: 0, age: 0, pulled: false,
});

export function drop(run: Run, kind: PickupKind, x: number, y: number, value = 1): void {
  if (kind === 'xp' && run.pickups.items.length > MAX_ORBS) {
    // Too many on the ground: grow an existing drop so no XP is lost.
    const old = run.pickups.items.find((p) => p.alive && p.kind === 'xp');
    if (old) {
      old.value += value;
      return;
    }
  }
  const p = run.pickups.spawn();
  const a = run.rng.angle();
  const v = run.rng.range(40, 130);
  Object.assign(p, { kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, value, age: 0, pulled: false });
}

export function dropLoot(run: Run, e: Enemy): void {
  const def = ENEMIES[e.kind];
  let xp = def.xp + e.extraXp;
  if (e.elite) xp *= 2;
  while (xp > 0) {
    const v = xp >= 10 ? 5 : xp >= 5 ? 3 : 1;
    drop(run, 'xp', e.x, e.y, v);
    xp -= v;
  }
  for (let i = 0; i < def.coins; i++) drop(run, 'coin', e.x, e.y);
  if (def.coins === 0 && run.rng.chance(0.04)) drop(run, 'coin', e.x, e.y);
  if (e.elite) drop(run, 'chest', e.x, e.y);
  if (e.kind === 'pehelwan' || run.rng.chance(0.015)) drop(run, 'laddoo', e.x, e.y);
  else if (run.rng.chance(0.007)) drop(run, 'thandai', e.x, e.y);
  else if (run.rng.chance(0.005)) drop(run, 'magnet', e.x, e.y);
}

/** What a laddoo that heals `amount` is worth to this hero. */
export const laddoo = (run: Run, amount: number): number => amount * (run.build.hero === 'nani' ? RULES.laddoo : 1);

export function collectAll(run: Run): void {
  for (const p of run.pickups.items) p.pulled = true;
}

export function updatePickups(run: Run, dt: number): void {
  const pl = run.player;
  const magnet = pl.stat('magnet');
  for (const p of run.pickups.items) {
    p.age += dt;
    const dx = pl.x - p.x;
    const dy = pl.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < magnet && p.age > 0.25) p.pulled = true;
    if (p.pulled) {
      const v = 260 + p.age * 60 + Math.min(500, d);
      p.x += (dx / d) * Math.min(d, v * dt);
      p.y += (dy / d) * Math.min(d, v * dt);
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 6 * dt;
      p.vy *= 1 - 6 * dt;
    }
    if (d < pl.r + 12) take(run, p);
  }
}

function take(run: Run, p: Pickup): void {
  p.alive = false;
  const pl = run.player;
  switch (p.kind) {
    case 'xp':
      run.gainXp(p.value);
      run.sound('xp');
      break;
    case 'coin':
      run.build.coins += p.value;
      run.sound('coin');
      run.emit({ t: 'puff', x: p.x, y: p.y, r: 10, color: PALETTE.marigold, count: 4 });
      break;
    case 'laddoo':
      pl.heal(laddoo(run, PLAYER.laddooHeal));
      run.sound('heal');
      run.emit({ t: 'text', x: pl.x, y: pl.y - 50, text: `+${laddoo(run, PLAYER.laddooHeal)}`, color: PALETTE.green });
      break;
    case 'thandai':
      pl.thandai = PLAYER.thandai.seconds;
      run.sound('heal');
      run.emit({ t: 'text', x: pl.x, y: pl.y - 50, text: 'THANDAI! Faster!', color: PALETTE.green });
      break;
    case 'magnet':
      collectAll(run);
      run.sound('levelUp');
      break;
    case 'chest':
      run.pendingCards++;
      run.sound('chest');
      break;
  }
}
