import { PALETTE } from '../data/palette.ts';
import { isFusion, WEAPONS, weaponDamage } from '../data/weapons.ts';
import { splash } from './combat.ts';
import { blockedLine, dist, TAU } from './geometry.ts';
import type { Run } from './run.ts';
import type { OwnedWeapon, Target } from './types.ts';

export const HOSE = { orbit: 85, radius: 27, spin: 3.6 } as const;
export const DRUM_RADIUS = 150;
export const HALO = { count: 3, orbit: 118, r: 34, spin: 2.7 } as const;
const STORM = { jets: 5, speed: 560, reach: 0.95 } as const;

export function haloPosition(run: Run, i: number): { x: number; y: number } {
  const a = run.time * HALO.spin + (i / HALO.count) * TAU;
  return { x: run.player.x + Math.cos(a) * HALO.orbit, y: run.player.y + Math.sin(a) * HALO.orbit };
}

/** Where weapon `i` floats around the player. Shared with the renderer so shots leave the right place. */
export function weaponSlot(run: Run, i: number): { x: number; y: number } {
  const n = Math.max(1, run.player.weapons.length);
  const a = (i / n) * TAU - Math.PI / 2 + run.time * 0.5;
  return { x: run.player.x + Math.cos(a) * 36, y: run.player.y - 12 + Math.sin(a) * 26 };
}

export const hoseHeads = (w: OwnedWeapon): number => (w.level >= 4 ? 2 : 1);
export const hoseScale = (w: OwnedWeapon): number => (w.level >= 3 ? 1.25 : 1);

export function hosePosition(run: Run, w: OwnedWeapon, head: number): { x: number; y: number } {
  const a = run.time * HOSE.spin + (head / hoseHeads(w)) * TAU;
  const orbit = HOSE.orbit * hoseScale(w);
  return { x: run.player.x + Math.cos(a) * orbit, y: run.player.y + Math.sin(a) * orbit };
}

export function updateWeapons(run: Run, dt: number): void {
  const pl = run.player;
  const rate = pl.attackSpeed;
  pl.weapons.forEach((w, i) => {
    w.cd -= dt * rate * (w.id === pl.hero.weapon ? pl.hero.mastery : 1);
    if (w.cd > 0) return;
    if (fire(run, w, i)) w.cd += WEAPONS[w.id].interval;
    if (w.cd < 0) w.cd = 0;
  });
}

const FUSION_SOUND = { storm: 'pichkari', comet: 'mortar', thunder: 'drum', halo: 'hose' } as const;

/** Reused by every search, because this runs many times a second. */
const near: Target[] = [];

function nearestTarget(run: Run, range: number, needsSight: boolean): Target | null {
  const { x, y } = run.player;
  near.length = 0;
  run.targetsNear(x, y, range, (t) => near.push(t));
  // Usually the closest one is in sight, so look for the smallest instead of sorting the crowd.
  for (let tries = needsSight ? 6 : 1; tries > 0 && near.length > 0; tries--) {
    let best = 0;
    let d = Infinity;
    for (let i = 0; i < near.length; i++) {
      const t = near[i]!;
      const gap = dist(x, y, t.x, t.y) - t.r;
      if (gap < d) {
        d = gap;
        best = i;
      }
    }
    const t = near[best]!;
    if (!needsSight || !blockedLine(run.obstacles, x, y, t.x, t.y)) return t;
    near.splice(best, 1);
  }
  return null;
}

/** Returns true if the weapon fired; otherwise it stays ready. */
function fire(run: Run, w: OwnedWeapon, slot: number): boolean {
  const pl = run.player;
  const range = pl.stat('range');
  const damage = weaponDamage(w.id, w.level);
  const from = weaponSlot(run, slot);
  const extra = w.level >= 3 ? 1 : 0;

  switch (w.id) {
    case 'pichkari':
    case 'shotgun': {
      const reach = w.id === 'pichkari' ? range : range * 0.72;
      const t = nearestTarget(run, reach, true);
      let aim: number;
      if (t) aim = Math.atan2(t.y - from.y, t.x - from.x);
      else {
        // Nobody close: pop a nearby drum or powder pile instead.
        const f = run.features.find((o) => o.alive && o.kind !== 'tap' && dist(o.x, o.y, pl.x, pl.y) < reach * 0.8);
        if (!f || w.id !== 'pichkari') return false;
        aim = Math.atan2(f.y - from.y, f.x - from.x);
      }
      w.angle = aim;
      const count = w.id === 'pichkari' ? 1 + extra : 5 + extra;
      const spread = w.id === 'pichkari' ? 0.11 : 0.17;
      const speed = w.id === 'pichkari' ? 640 : 520;
      for (let i = 0; i < count; i++) {
        const a = aim + (i - (count - 1) / 2) * spread;
        const s = run.shoot(w.id === 'pichkari' ? 'stream' : 'pellet', from.x, from.y, a, speed, w.id);
        s.damage = damage;
        s.r = w.id === 'pichkari' ? 9 : 11;
        s.life = (reach + 30) / speed;
        s.pierce = w.id === 'pichkari' && w.level >= 4 ? 2 : 0;
        s.weaponLevel = w.level;
      }
      break;
    }
    case 'mortar': {
      const spots = crowds(run, range * 1.25, 1 + extra);
      if (spots.length === 0) return false;
      for (const t of spots) {
        const s = run.shoot('balloon', from.x, from.y, 0, 0, w.id);
        Object.assign(s, { ax: from.x, ay: from.y, bx: t.x, by: t.y, r: 70, life: 0.55, damage, weaponLevel: w.level });
      }
      w.angle = Math.atan2(spots[0]!.y - from.y, spots[0]!.x - from.x);
      break;
    }
    case 'hose': {
      const r = HOSE.radius * hoseScale(w);
      for (let h = 0; h < hoseHeads(w); h++) {
        const p = hosePosition(run, w, h);
        splash(run, p.x, p.y, r, damage, { weapon: w.id, push: 45 });
        run.paintPink(p.x, p.y, r * 0.8);
      }
      break;
    }
    case 'drum': {
      if (!nearestTarget(run, DRUM_RADIUS * 1.2, false)) return false;
      // Hold the hit until the next beat so it lands with the music.
      if (!run.onBeat) return false;
      const size = DRUM_RADIUS * (w.level >= 3 ? 1.25 : 1);
      run.addRing({ x: pl.x, y: pl.y, max: size, speed: 520, damage, friendly: true, weapon: w.id, stun: w.level >= 4 ? 0.4 : 0 });
      break;
    }
    case 'gujiya': {
      const t = nearestTarget(run, range * 1.1, false);
      if (!t) return false;
      const aim = Math.atan2(t.y - from.y, t.x - from.x);
      w.angle = aim;
      for (let i = 0; i <= extra; i++) {
        const s = run.shoot('gujiya', from.x, from.y, aim + (i - extra / 2) * 0.6, 460, w.id);
        Object.assign(s, { ax: from.x, ay: from.y, life: range * 1.1, damage, r: w.level >= 4 ? 27 : 17, weaponLevel: w.level });
      }
      break;
    }
    case 'rocket': {
      const list: Target[] = [];
      run.targetsNear(pl.x, pl.y, range * 1.6, (t) => list.push(t));
      if (list.length === 0) return false;
      list.sort((a, b) => b.hp - a.hp);
      for (let i = 0; i <= extra; i++) {
        const t = list[Math.min(i, list.length - 1)]!;
        const s = run.shoot('rocket', from.x, from.y, -Math.PI / 2 + (i ? 0.7 : -0.7), 220, w.id);
        Object.assign(s, { target: t, targetId: t.id, r: 11, life: 2.6, damage, color: PALETTE.marigold, weaponLevel: w.level });
      }
      break;
    }
    case 'storm': {
      if (!nearestTarget(run, range * 1.1, false)) return false;
      w.angle = (w.angle + 0.37) % TAU;
      for (let i = 0; i < STORM.jets; i++) {
        const s = run.shoot('stream', pl.x, pl.y - 6, w.angle + (i / STORM.jets) * TAU, STORM.speed, w.id);
        s.damage = damage;
        s.r = 10;
        s.life = (range * STORM.reach) / STORM.speed;
        s.pierce = 1;
        s.weaponLevel = 1;
      }
      break;
    }
    case 'comet': {
      const spots = crowds(run, range * 1.5, 4);
      if (spots.length === 0) return false;
      for (let i = 0; i < 4; i++) {
        // Without four crowds the rest land around the first ones.
        const t = spots[i % spots.length]!;
        const off = i < spots.length ? 0 : 70;
        const a = run.rng.angle();
        const s = run.shoot('balloon', from.x, from.y, 0, 0, w.id);
        Object.assign(s, { ax: from.x, ay: from.y, bx: t.x + Math.cos(a) * off, by: t.y + Math.sin(a) * off, r: 98, life: 0.5 + i * 0.09, damage, weaponLevel: 3 });
      }
      break;
    }
    case 'thunder': {
      if (!nearestTarget(run, DRUM_RADIUS * 1.5, false) || !run.onBeat) return false;
      run.addRing({ x: pl.x, y: pl.y, max: DRUM_RADIUS * 1.4, speed: 560, damage, friendly: true, weapon: w.id, stun: 0.45 });
      const base = run.rng.angle();
      for (let i = 0; i < 12; i++) {
        const s = run.shoot('pellet', pl.x, pl.y, base + (i / 12) * TAU, 520, w.id);
        s.damage = damage * 0.55;
        s.r = 12;
        s.life = (range * 0.85) / 520;
        s.weaponLevel = 4;
      }
      break;
    }
    case 'halo': {
      for (let i = 0; i < HALO.count; i++) {
        const p = haloPosition(run, i);
        splash(run, p.x, p.y, HALO.r, damage, { weapon: w.id, push: 90 });
        run.paintPink(p.x, p.y, HALO.r * 0.7);
      }
      break;
    }
  }
  // Fusions borrow the sounds of the weapons they are made of.
  run.sound(isFusion(w.id) ? FUSION_SOUND[w.id] : w.id);
  return true;
}

/** The most crowded spots in range, far enough apart that two balloons do not overlap. */
function crowds(run: Run, range: number, count: number): Target[] {
  const list: Target[] = [];
  run.targetsNear(run.player.x, run.player.y, range, (t) => list.push(t));
  const step = Math.max(1, Math.floor(list.length / 14));
  const scored: { t: Target; n: number }[] = [];
  for (let i = 0; i < list.length; i += step) {
    const t = list[i]!;
    let n = t.isPart ? 3 : 0;
    run.targetsNear(t.x, t.y, 70, () => n++);
    scored.push({ t, n });
  }
  scored.sort((a, b) => b.n - a.n);
  const out: Target[] = [];
  for (const s of scored) {
    if (out.length < count && out.every((o) => dist(o.x, o.y, s.t.x, s.t.y) > 70)) out.push(s.t);
  }
  return out;
}
