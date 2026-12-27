import { PALETTE } from '../data/palette.ts';
import { hitTarget, hurtPlayer } from './combat.ts';
import { angleDiff, dist, distToSegment } from './geometry.ts';
import type { Run } from './run.ts';

/** Warned zones, expanding rings and the Professor's puddles. */
export function updateHazards(run: Run, dt: number): void {
  const pl = run.player;
  for (let i = 0; i < run.zones.length; i++) {
    const z = run.zones[i]!;
    z.t += dt;
    if (z.t < z.dur) continue;
    if (!z.friendly && z.damage > 0) {
      const inside = z.shape === 'circle'
        ? dist(pl.x, pl.y, z.x, z.y) < z.r + pl.r * 0.4
        : distToSegment(pl.x, pl.y, z.x, z.y, z.x2, z.y2) < z.r + pl.r * 0.4;
      if (inside) hurtPlayer(run, z.damage, z.cause);
    }
    z.onFire?.();
    run.zones.splice(i--, 1);
  }

  for (let i = 0; i < run.rings.length; i++) {
    const g = run.rings[i]!;
    const before = g.r;
    g.r += g.speed * dt;
    if (g.friendly) {
      run.targetsNear(g.x, g.y, g.r, (t) => {
        if (g.hits.includes(t.id)) return;
        g.hits.push(t.id);
        const d = dist(t.x, t.y, g.x, g.y) || 1;
        hitTarget(run, t, g.damage, {
          weapon: g.weapon, dx: (t.x - g.x) / d, dy: (t.y - g.y) / d, push: 150, stun: g.stun,
        });
      });
    } else if (!g.done) {
      const d = dist(pl.x, pl.y, g.x, g.y);
      if (d >= before - 8 && d <= g.r + 8) {
        const inGap = Math.abs(angleDiff(Math.atan2(pl.y - g.y, pl.x - g.x), g.gap)) < g.gapHalf;
        if (!inGap && hurtPlayer(run, g.damage, g.cause)) g.done = true;
      }
    }
    if (g.r >= g.max) {
      if (g.friendly) {
        for (let n = 0; n < 12; n++) {
          const a = (n / 12) * Math.PI * 2;
          run.paintPink(g.x + Math.cos(a) * g.max * 0.8, g.y + Math.sin(a) * g.max * 0.8, 22);
        }
      }
      run.rings.splice(i--, 1);
    }
  }

  for (let i = 0; i < run.puddles.length; i++) {
    const p = run.puddles[i]!;
    p.age += dt;
    if (p.age < p.life) continue;
    if (p.kind === 'burst') {
      run.paintEnemy(p.x, p.y, p.r + 20, PALETTE.marigold);
      run.emit({ t: 'puff', x: p.x, y: p.y, r: p.r + 20, color: PALETTE.marigold, count: 14 });
      run.sound('splash');
      if (dist(pl.x, pl.y, p.x, p.y) < p.r + 20) hurtPlayer(run, 15 * run.level.dmgMul, 'an orange puddle');
    }
    run.puddles.splice(i--, 1);
  }
}
