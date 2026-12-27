import { PALETTE } from '../data/palette.ts';
import { WORLD } from '../data/levels.ts';
import { defeat, hurtPlayer, splash } from './combat.ts';
import { dist } from './geometry.ts';
import type { Run } from './run.ts';
import type { Feature } from './types.ts';

const PILE_FUSE = 0.16;
export const TAP = { reach: 62, hold: 2, heal: 35, recharge: 25 } as const;
export const TRAIN = { every: 19, warning: 2.5, half: 46, speed: 1500, length: 900 } as const;

/** A shot reached a water drum or powder pile. */
export function burstFeature(run: Run, f: Feature): void {
  f.alive = false;
  if (f.kind === 'drum') {
    splash(run, f.x, f.y, 140, 30, { push: 260, raw: true });
    run.paintPink(f.x, f.y, 150);
    run.emit({ t: 'puff', x: f.x, y: f.y, r: 140, color: PALETTE.pink, count: 26 });
  } else {
    splash(run, f.x, f.y, 125, 50, { push: 260, raw: true });
    run.paintPink(f.x, f.y, 125);
    run.emit({ t: 'puff', x: f.x, y: f.y, r: 125, color: PALETTE.marigold, count: 26 });
    for (const o of run.features) {
      if (o.alive && o.kind === 'pile' && o.t <= 0 && dist(o.x, o.y, f.x, f.y) < 185) o.t = PILE_FUSE;
    }
  }
  run.emit({ t: 'shake', power: 5 });
  run.sound('boom');
}

export function updateFeatures(run: Run, dt: number): void {
  for (const f of run.features) {
    if (!f.alive) continue;
    if (f.kind === 'pile' && f.t > 0) {
      f.t -= dt;
      if (f.t <= 0) burstFeature(run, f);
    } else if (f.kind === 'tap') {
      f.t = Math.max(0, f.t - dt);
      const near = dist(run.player.x, run.player.y, f.x, f.y) < TAP.reach;
      f.charge = near && f.t <= 0 && run.player.stillFor > 0 ? f.charge + dt : 0;
      if (f.charge >= TAP.hold) {
        f.charge = 0;
        f.t = TAP.recharge;
        run.player.heal(TAP.heal);
        run.sound('heal');
        run.emit({ t: 'text', x: f.x, y: f.y - 60, text: `+${TAP.heal}`, color: PALETTE.green });
      }
    }
  }
  if (run.level.trainY !== undefined && run.phase === 'wave') updateTrain(run, dt, run.level.trainY);
  if (run.level.bleached && run.phase === 'wave') updateFactory(run, dt);
}

function updateTrain(run: Run, dt: number, y: number): void {
  const tr = run.train;
  tr.t += dt;
  if (tr.state === 'away' && tr.t > TRAIN.every - TRAIN.warning) {
    tr.state = 'warning';
    tr.t = 0;
    tr.dir = run.rng.chance(0.5) ? 1 : -1;
    run.sound('train');
    run.warnLine(0, y, WORLD.w, y, TRAIN.half, TRAIN.warning, PALETTE.red, 'the train');
  } else if (tr.state === 'warning' && tr.t > TRAIN.warning) {
    tr.state = 'crossing';
    tr.t = 0;
    tr.x = tr.dir > 0 ? 0 : WORLD.w;
    run.emit({ t: 'shake', power: 9 });
  } else if (tr.state === 'crossing') {
    tr.x += tr.dir * TRAIN.speed * dt;
    const a = tr.dir > 0 ? tr.x - TRAIN.length : tr.x;
    const b = a + TRAIN.length;
    for (const e of run.enemies.items) {
      if (e.alive && e.lift === 0 && Math.abs(e.y - y) < TRAIN.half + e.r * 0.5 && e.x > a && e.x < b) defeat(run, e);
    }
    const p = run.player;
    if (Math.abs(p.y - y) < TRAIN.half + 6 && p.x > a && p.x < b) {
      if (hurtPlayer(run, 40, 'the express train')) p.move(0, p.y < y ? -70 : 70, run.obstacles, run.bounds);
    }
    if (a > WORLD.w || b < 0) {
      tr.state = 'away';
      tr.t = 0;
    }
  }
}

/** White Factory: jets wash paint away and soap bubbles drift in. */
function updateFactory(run: Run, dt: number): void {
  run.jetTimer -= dt;
  if (run.jetTimer <= 0) {
    run.jetTimer = 5.5;
    const { rng, player: p } = run;
    const vertical = rng.chance(0.5);
    const off = rng.range(-120, 120);
    const [x1, y1, x2, y2] = vertical
      ? [p.x + off, p.y - 700, p.x + off, p.y + 700]
      : [p.x - 900, p.y + off, p.x + 900, p.y + off];
    run.warnLine(x1, y1, x2, y2, 34, 1.2, PALETTE.sky, 'a bleach jet', 14, () => {
      for (let i = 0; i <= 30; i++) run.erase(x1 + ((x2 - x1) * i) / 30, y1 + ((y2 - y1) * i) / 30, 40);
      run.sound('splash');
    });
  }
  run.bubbleTimer -= dt;
  if (run.bubbleTimer <= 0) {
    run.bubbleTimer = 1.6;
    const a = run.rng.angle();
    const x = run.player.x + Math.cos(a) * 520;
    const y = run.player.y + Math.sin(a) * 520;
    const b = run.shoot('bubble', x, y, a + Math.PI + run.rng.range(-0.4, 0.4), 85);
    Object.assign(b, { r: 18, damage: 5, life: 9, color: PALETTE.bleach, cause: 'soap bubbles', trail: a });
  }
}
