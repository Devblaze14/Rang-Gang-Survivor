import { PALETTE } from '../data/palette.ts';
import { hitTarget } from './combat.ts';
import type { Run } from './run.ts';

export interface Point { x: number; y: number }

export const LOOP = {
  /** Distance between two points of the path, and how long the path stays wet. */
  step: 14, seconds: 4.5,
  /** Coming this close to the path counts as touching it, because a near miss feels like a mistake of the game. */
  reach: 26,
  /** Smaller loops are ignored, so nervous little turns do nothing. */
  minArea: 15_000,
  cooldown: 5,
  damage: 34,
  /** Extra damage for every further kid inside, up to `maxBonus`. */
  bonus: 0.08, maxBonus: 1,
  /** Added for every level, so loops still matter against tough crowds. */
  perLevel: 0.45,
} as const;

/** Where two segments cross, or null. */
export function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}

export function polygonArea(p: readonly Point[]): number {
  let sum = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) sum += p[j]!.x * p[i]!.y - p[i]!.x * p[j]!.y;
  return Math.abs(sum) / 2;
}

export function inPolygon(p: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!;
    const b = p[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * Colour Loop: run around a crowd, and when the path meets itself everything inside turns pink.
 * The path is only laid while a loop is ready, so seeing it means it will work.
 */
export class ColourLoop {
  path: (Point & { at: number })[] = [];
  cd = 0;
  /** Loops closed since the level began. */
  closed = 0;

  reset(): void {
    this.path = [];
    this.cd = 0;
    this.closed = 0;
  }

  update(run: Run, dt: number): void {
    this.cd = Math.max(0, this.cd - dt);
    if (this.cd > 0) return;
    const { path } = this;
    const { x, y } = run.player;
    let old = 0;
    while (old < path.length && run.time - path[old]!.at > LOOP.seconds) old++;
    if (old) path.splice(0, old);
    const last = path[path.length - 1];
    if (!last) {
      path.push({ x, y, at: run.time });
      return;
    }
    const moved = Math.hypot(x - last.x, y - last.y);
    if (moved < LOOP.step) return;
    const now = { x, y, at: run.time };
    // A jump to another place is not a path.
    if (moved > 90) {
      this.path = [now];
      return;
    }
    for (let i = 0; i < path.length - 3; i++) {
      const q = path[i]!;
      const cross = Math.hypot(q.x - x, q.y - y) < LOOP.reach ? { x, y } : crossing(last, now, q, path[i + 1]!);
      if (!cross) continue;
      const shape = [cross, ...path.slice(i + 1).map((p) => ({ x: p.x, y: p.y }))];
      if (polygonArea(shape) < LOOP.minArea) continue;
      this.close(run, shape);
      return;
    }
    path.push(now);
  }

  private close(run: Run, shape: Point[]): void {
    this.path = [];
    this.cd = LOOP.cooldown;
    this.closed++;
    let cx = 0;
    let cy = 0;
    for (const p of shape) {
      cx += p.x / shape.length;
      cy += p.y / shape.length;
    }
    let far = 0;
    for (const p of shape) far = Math.max(far, Math.hypot(p.x - cx, p.y - cy));
    for (const s of run.shots.items) {
      if (!s.friendly && s.kind !== 'garment' && inPolygon(shape, s.x, s.y)) s.alive = false;
    }
    const caught: Parameters<Parameters<Run['targetsNear']>[3]>[0][] = [];
    run.targetsNear(cx, cy, far, (t) => { if (inPolygon(shape, t.x, t.y)) caught.push(t); });
    const damage = LOOP.damage * (1 + LOOP.perLevel * run.levelIndex) * (1 + Math.min(LOOP.maxBonus, LOOP.bonus * Math.max(0, caught.length - 1)));
    // Paint first, so everything that is splashed counts as splashed on pink.
    run.territory.paintShape(shape);
    run.emit({ t: 'loop', points: shape, caught: caught.length });
    for (const t of caught) hitTarget(run, t, damage, { stun: 0.5, push: 0 });
    if (caught.length > 0) run.emit({ t: 'text', x: cx, y: cy - 20, text: caught.length > 1 ? `COLOUR LOOP x${caught.length}!` : 'COLOUR LOOP!', color: PALETTE.pink });
    run.emit({ t: 'shake', power: Math.min(10, 4 + caught.length) });
    run.sound('splash');
    run.sound('jingle');
  }
}
