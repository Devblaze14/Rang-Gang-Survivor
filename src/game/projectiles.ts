import { PALETTE } from '../data/palette.ts';
import { hitTarget, hurtPlayer, splash } from './combat.ts';
import { burstFeature } from './features.ts';
import { angleDiff, blockedLine, dist } from './geometry.ts';
import type { Run } from './run.ts';
import type { Projectile } from './types.ts';

export const newProjectile = (): Projectile => ({
  alive: false, friendly: false, kind: 'drop', x: 0, y: 0, vx: 0, vy: 0, r: 8, damage: 0, life: 1, age: 0, pierce: 0,
  color: PALETTE.pink, cause: '', weapon: null, weaponLevel: 1, hits: [], target: null, targetId: 0, ax: 0, ay: 0,
  bx: 0, by: 0, returning: false, trail: 0,
});

export function updateProjectiles(run: Run, dt: number): void {
  // New shots may be added while looping (mortar splits), so read the length each time.
  const list = run.shots.items;
  for (let i = 0; i < list.length; i++) {
    const s = list[i] as Projectile;
    if (!s.alive) continue;
    s.age += dt;
    if (s.friendly) updateFriendly(run, s, dt);
    else updateHostile(run, s, dt);
  }
}

function land(run: Run, s: Projectile, r: number): void {
  s.alive = false;
  if (s.friendly) run.paintPink(s.x, s.y, r);
  else run.paintEnemy(s.x, s.y, r, s.color);
}

function updateFriendly(run: Run, s: Projectile, dt: number): void {
  switch (s.kind) {
    case 'balloon':
    case 'miniBalloon': {
      const k = Math.min(1, s.age / s.life);
      s.x = s.ax + (s.bx - s.ax) * k;
      s.y = s.ay + (s.by - s.ay) * k;
      if (k < 1) return;
      splash(run, s.x, s.y, s.r, s.damage, { weapon: s.weapon, push: 120 });
      land(run, s, s.r);
      hitFeatures(run, s.x, s.y, s.r);
      run.emit({ t: 'puff', x: s.x, y: s.y, r: s.r, color: PALETTE.pink, count: 10 });
      run.sound('splash');
      if (s.kind === 'balloon' && s.weaponLevel >= 4) {
        const base = run.rng.angle();
        for (let n = 0; n < 3; n++) {
          const a = base + (n * Math.PI * 2) / 3;
          const m = run.shoot('miniBalloon', s.x, s.y, 0, 0, s.weapon);
          Object.assign(m, {
            ax: s.x, ay: s.y, bx: s.x + Math.cos(a) * 85, by: s.y + Math.sin(a) * 85, r: 46, life: 0.3, damage: s.damage * 0.5,
          });
        }
      }
      return;
    }
    case 'gujiya': {
      if (s.returning) {
        const a = Math.atan2(run.player.y - s.y, run.player.x - s.x);
        s.vx = Math.cos(a) * 520;
        s.vy = Math.sin(a) * 520;
        if (dist(s.x, s.y, run.player.x, run.player.y) < 24 || s.age > 4) s.alive = false;
      } else if (dist(s.x, s.y, s.ax, s.ay) > s.life) {
        s.returning = true;
        s.hits.length = 0;
      }
      break;
    }
    case 'rocket': {
      const t = s.target;
      if (t && t.alive && t.id === s.targetId) {
        const v = Math.min(560, 220 + s.age * 520);
        const now = Math.atan2(s.vy, s.vx);
        const turn = Math.max(-7 * dt, Math.min(7 * dt, angleDiff(Math.atan2(t.y - s.y, t.x - s.x), now)));
        s.vx = Math.cos(now + turn) * v;
        s.vy = Math.sin(now + turn) * v;
      }
      break;
    }
    default:
      break;
  }

  const ox = s.x;
  const oy = s.y;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  const v = Math.hypot(s.vx, s.vy) || 1;
  s.trail += v * dt;
  if (s.trail > 55) {
    s.trail = 0;
    run.paintPink(s.x, s.y, s.kind === 'pellet' ? 15 : 14);
  }

  if (s.kind === 'stream' || s.kind === 'pellet') {
    if (blockedLine(run.obstacles, ox, oy, s.x, s.y)) {
      s.x = ox;
      s.y = oy;
      land(run, s, 20);
      run.emit({ t: 'puff', x: ox, y: oy, r: 8, color: PALETTE.pink, count: 3 });
      return;
    }
  }
  if (hitFeatures(run, s.x, s.y, s.r) && s.kind !== 'gujiya') {
    land(run, s, 24);
    return;
  }

  run.targetsNear(s.x, s.y, s.r, (t) => {
    if (!s.alive || s.hits.includes(t.id)) return;
    s.hits.push(t.id);
    if (s.kind === 'rocket') {
      const big = s.weaponLevel >= 4;
      splash(run, s.x, s.y, big ? 90 : 34, s.damage, { weapon: s.weapon, push: 160 });
      land(run, s, big ? 90 : 44);
      run.emit({ t: 'puff', x: s.x, y: s.y, r: big ? 90 : 40, color: PALETTE.marigold, count: 14 });
      run.sound('boom');
      return;
    }
    const landed = hitTarget(run, t, s.damage, {
      weapon: s.weapon, dx: s.vx / v, dy: s.vy / v, direct: true,
      push: s.kind === 'pellet' ? 230 : 70,
      slow: s.kind === 'pellet' && s.weaponLevel >= 4 ? 1.6 : 0,
    });
    if (s.kind === 'gujiya') return;
    if (!landed || s.pierce-- <= 0) land(run, s, s.kind === 'pellet' ? 24 : 28);
  });
  if (!s.alive) return;
  if (s.kind !== 'gujiya' && s.age >= s.life) land(run, s, 24);
}

function hitFeatures(run: Run, x: number, y: number, r: number): boolean {
  for (const f of run.features) {
    if (f.alive && f.kind !== 'tap' && f.t <= 0 && dist(x, y, f.x, f.y) < f.r + r) {
      burstFeature(run, f);
      return true;
    }
  }
  return false;
}

function updateHostile(run: Run, s: Projectile, dt: number): void {
  const pl = run.player;
  if (s.kind === 'balloon') {
    // Only the picture flies; the warned circle does the damage.
    const k = Math.min(1, s.age / s.life);
    s.x = s.ax + (s.bx - s.ax) * k;
    s.y = s.ay + (s.by - s.ay) * k;
    if (k >= 1) s.alive = false;
    return;
  }
  if (s.kind === 'garment') {
    // Orbits (ax, ay) at radius bx; `by` is the angular speed.
    const a = Math.atan2(s.y - s.ay, s.x - s.ax) + s.by * dt;
    s.x = s.ax + Math.cos(a) * s.bx;
    s.y = s.ay + Math.sin(a) * s.bx;
  } else if (s.kind === 'chappal') {
    const k = s.age / s.life;
    // Out along the dotted path and back again.
    const out = Math.sin(Math.min(1, k) * Math.PI);
    const side = Math.sin(Math.min(1, k) * Math.PI * 2) * 70;
    const len = dist(s.ax, s.ay, s.bx, s.by) || 1;
    s.x = s.ax + (s.bx - s.ax) * out + (-(s.by - s.ay) / len) * side;
    s.y = s.ay + (s.by - s.ay) * out + ((s.bx - s.ax) / len) * side;
  } else {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.kind === 'bubble') {
      s.x += Math.cos(s.age * 3 + s.trail) * 14 * dt;
      s.y += Math.sin(s.age * 3 + s.trail) * 14 * dt;
    } else if (blockedLine(run.obstacles, s.x - s.vx * dt, s.y - s.vy * dt, s.x, s.y)) {
      s.alive = false;
      return;
    }
  }

  if (dist(s.x, s.y, pl.x, pl.y) < s.r + pl.r * 0.75) {
    const hit = hurtPlayer(run, s.damage, s.cause);
    if (hit && s.kind === 'bubble') {
      pl.trapped = 0.8;
      run.sound('bubble');
    }
    if (hit && s.kind !== 'garment' && s.kind !== 'chappal') {
      land(run, s, 26);
      if (s.kind === 'bubble') run.erase(s.x, s.y, 45);
      return;
    }
  }
  if (s.age >= s.life) {
    if (s.kind === 'drop' || s.kind === 'note') land(run, s, 20);
    else s.alive = false;
    if (s.kind === 'bubble') run.erase(s.x, s.y, 45);
  }
}
