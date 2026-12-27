import type { BossId } from '../data/bosses.ts';
import { PALETTE } from '../data/palette.ts';
import { hitTarget, splash } from './combat.ts';
import { distToSegment } from './geometry.ts';
import type { Run } from './run.ts';
import { GROUND } from './territory.ts';
import type { Target } from './types.ts';

/** A beaten boss acting on your side. The renderer draws whoever is on stage. */
export interface HelperAct {
  id: BossId;
  t: number;
  dur: number;
  x: number;
  y: number;
  dir: number;
  step: number;
  hits: number[];
}

export function callHelper(run: Run, id: BossId, power = 1): void {
  const { player: p } = run;
  const act: HelperAct = { id, t: 0, dur: 1, x: p.x, y: p.y, dir: 1, step: 0, hits: [] };
  const scale = run.level.hpMul * power;
  run.sound('helper');

  if (id === 'bunty') {
    const at = biggestGroup(run, 520);
    act.x = at.x;
    act.y = at.y;
    act.dur = 0.9;
    run.zones.push({
      shape: 'circle', x: at.x, y: at.y, r: 170, x2: 0, y2: 0, t: 0, dur: 0.9, damage: 0,
      color: PALETTE.pink, cause: '', friendly: true,
      onFire: () => {
        splash(run, at.x, at.y, 170, 80 * scale, { push: 420, raw: true, stun: 0.6 });
        run.paintPink(at.x, at.y, 190);
        run.emit({ t: 'puff', x: at.x, y: at.y, r: 170, color: PALETTE.pink, count: 34 });
        run.emit({ t: 'shake', power: 10 });
        run.sound('boom');
      },
    });
  } else if (id === 'dj') {
    act.dur = 4 * run.beatLength;
  } else if (id === 'professor') {
    act.dur = 1.2;
    run.territory.paint(p.x, p.y, 640, GROUND.pink, GROUND.enemy);
    for (let i = 0; i < 46; i++) {
      const a = run.rng.angle();
      const d = Math.sqrt(run.rng.next()) * 560;
      run.paintPink(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 58);
    }
    splash(run, p.x, p.y, 480, 26 * scale, { push: 60, slow: 3, raw: true });
    run.emit({ t: 'flash', color: PALETTE.pink, power: 0.35 });
    run.sound('splash');
  } else if (id === 'chachi') {
    act.dir = run.rng.chance(0.5) ? 1 : -1;
    act.dur = 1.5;
    act.x = p.x - act.dir * 850;
    run.sound('horn');
  }
  run.helperActs.push(act);
}

export function updateHelpers(run: Run, dt: number): void {
  for (let i = 0; i < run.helperActs.length; i++) {
    const h = run.helperActs[i]!;
    h.t += dt;
    const scale = run.level.hpMul;
    if (h.id === 'dj') {
      h.x = run.player.x + 70;
      h.y = run.player.y - 40;
      if (h.t >= h.step * run.beatLength && h.step < 4) {
        h.step++;
        run.addRing({ x: run.player.x, y: run.player.y, max: 320, speed: 700, damage: 14 * scale, friendly: true, stun: 1.1 });
        run.sound('drum');
      }
    } else if (h.id === 'chachi') {
      const x0 = h.x;
      h.x += (h.dir * 1700 * dt) / 1.5;
      run.paintPink(h.x, h.y, 80);
      run.targetsNear(h.x, h.y, 160, (t) => {
        if (h.hits.includes(t.id) || distToSegment(t.x, t.y, x0, h.y, h.x, h.y) > 95 + t.r) return;
        h.hits.push(t.id);
        hitTarget(run, t, 70 * scale, { dx: h.dir * 0.5, dy: Math.sign(t.y - h.y) || 1, push: 480, raw: true });
      });
    }
    if (h.t >= h.dur) run.helperActs.splice(i--, 1);
  }
}

function biggestGroup(run: Run, range: number): { x: number; y: number } {
  const list: Target[] = [];
  run.targetsNear(run.player.x, run.player.y, range, (t) => list.push(t));
  let best = { x: run.player.x, y: run.player.y, n: 0 };
  for (const t of list) {
    let n = t.isPart ? 8 : 0;
    run.targetsNear(t.x, t.y, 150, () => n++);
    if (n > best.n) best = { x: t.x, y: t.y, n };
  }
  return best;
}
