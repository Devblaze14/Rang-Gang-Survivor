import type { Obstacle, Rect } from '../data/levels.ts';

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);

/** Signed difference a - b wrapped to [-PI, PI]. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : clamp(((px - x1) * dx + (py - y1) * dy) / len, 0, 1);
  return dist(px, py, x1 + dx * t, y1 + dy * t);
}

export const inRect = (r: Rect, x: number, y: number, pad = 0): boolean =>
  x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;

/** Where a segment enters a rectangle, 0 to 1, or -1 if it misses. */
export function segmentRect(x1: number, y1: number, x2: number, y2: number, r: Rect): number {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, d, lo, hi] of [[x1, dx, r.x, r.x + r.w], [y1, dy, r.y, r.y + r.h]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return -1;
      continue;
    }
    const a = (lo - p) / d;
    const b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return -1;
  }
  return t0;
}

export function blockedLine(obstacles: readonly Obstacle[], x1: number, y1: number, x2: number, y2: number): boolean {
  for (const o of obstacles) if (!o.low && segmentRect(x1, y1, x2, y2, o) >= 0) return true;
  return false;
}

export interface Body { x: number; y: number }

/** Pushes a circle out of every obstacle. Returns the wall normal axis it touched, if any. */
export function resolveObstacles(b: Body, r: number, obstacles: readonly Obstacle[]): 'x' | 'y' | null {
  let hit: 'x' | 'y' | null = null;
  for (const o of obstacles) {
    if (!inRect(o, b.x, b.y, r)) continue;
    const nx = clamp(b.x, o.x, o.x + o.w);
    const ny = clamp(b.y, o.y, o.y + o.h);
    const dx = b.x - nx;
    const dy = b.y - ny;
    const d = Math.hypot(dx, dy);
    if (d > 0) {
      if (d >= r) continue;
      b.x = nx + (dx / d) * r;
      b.y = ny + (dy / d) * r;
      hit = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    } else {
      // Centre is inside: leave through the nearest side.
      const left = b.x - o.x;
      const right = o.x + o.w - b.x;
      const top = b.y - o.y;
      const bottom = o.y + o.h - b.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) b.x = o.x - r;
      else if (m === right) b.x = o.x + o.w + r;
      else if (m === top) b.y = o.y - r;
      else b.y = o.y + o.h + r;
      hit = m === left || m === right ? 'x' : 'y';
    }
  }
  return hit;
}
