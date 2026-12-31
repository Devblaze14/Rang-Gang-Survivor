import { WORLD, type Rect } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import { spawnEnemy } from './enemies.ts';
import { clamp } from './geometry.ts';
import { drop } from './pickups.ts';
import type { Run } from './run.ts';
import { spawnPoint } from './spawner.ts';

export type StreetEventKind = 'chase' | 'square' | 'rush';

export interface StreetEvent {
  kind: StreetEventKind;
  t: number;
  dur: number;
  /** The square to paint. */
  area: Rect | null;
  share: number;
  goldId: number;
  timer: number;
}

export const EVENTS = {
  /** Share of the wave after which the surprise comes. */
  from: 0.32, to: 0.5,
  chase: { dur: 16, coins: 5 },
  square: { dur: 18, w: 380, h: 280, need: 0.7, coins: 4 },
  rush: { dur: 12, every: 0.9, group: 3 },
} as const;

/** One surprise in the middle of every wave. */
export class StreetEvents {
  now: StreetEvent | null = null;
  private due = -1;

  /** No surprise for the rest of this wave. */
  stop(): void {
    this.now = null;
    this.due = -1;
  }

  reset(run: Run): void {
    this.now = null;
    this.due = run.level.time * run.rng.range(EVENTS.from, EVENTS.to);
  }

  /** `kind` picks the event; otherwise chance does. */
  start(run: Run, kind: StreetEventKind = run.rng.pick(['chase', 'square', 'rush'] as const)): void {
    const e: StreetEvent = { kind, t: 0, dur: EVENTS[kind].dur, area: null, share: 0, goldId: 0, timer: 0 };
    this.due = -1;
    const { player: p } = run;
    if (kind === 'chase') {
      const a = run.rng.angle();
      const g = spawnEnemy(run, 'gold', clamp(p.x + Math.cos(a) * 230, 60, WORLD.w - 60), clamp(p.y + Math.sin(a) * 190, 60, WORLD.h - 60));
      g.life = e.dur;
      e.goldId = g.id;
      run.emit({ t: 'banner', title: 'Golden Balloon!', text: 'Catch it before it floats away.', color: PALETTE.marigold, small: true });
    } else if (kind === 'square') {
      e.area = this.place(run);
      run.emit({ t: 'banner', title: 'Paint the square!', text: 'Fill it with pink for a prize.', color: PALETTE.pink, small: true });
    } else run.emit({ t: 'banner', title: 'Rush hour!', text: 'Everyone is coming. Double drops!', color: PALETTE.violet, small: true });
    this.now = e;
    run.sound('jingle');
  }

  /** The free spot near the player that is covered least by buildings. */
  private place(run: Run): Rect {
    const { w, h } = EVENTS.square;
    let best: Rect = { x: WORLD.w / 2 - w / 2, y: WORLD.h / 2 - h / 2, w, h };
    let least = Infinity;
    for (let i = 0; i < 14; i++) {
      const a = run.rng.angle();
      const x = clamp(run.player.x + Math.cos(a) * 260 - w / 2, 40, WORLD.w - w - 40);
      const y = clamp(run.player.y + Math.sin(a) * 210 - h / 2, 40, WORLD.h - h - 40);
      let covered = run.territory.pinkShareIn({ x, y, w, h }) * w * h;
      for (const o of run.obstacles) {
        covered += 3 * Math.max(0, Math.min(x + w, o.x + o.w) - Math.max(x, o.x)) * Math.max(0, Math.min(y + h, o.y + o.h) - Math.max(y, o.y));
      }
      if (covered < least) {
        least = covered;
        best = { x, y, w, h };
      }
    }
    return best;
  }

  update(run: Run, dt: number): void {
    if (this.due >= 0 && run.phaseTime >= this.due) this.start(run);
    const e = this.now;
    if (!e) return;
    e.t += dt;
    if (e.kind === 'square' && e.area) {
      e.share = run.territory.pinkShareIn(e.area) / EVENTS.square.need;
      if (e.share >= 1) {
        const { x, y, w, h } = e.area;
        this.win(run, x + w / 2, y + h / 2, EVENTS.square.coins);
        return;
      }
    } else if (e.kind === 'rush') {
      e.timer -= dt;
      if (e.timer <= 0) {
        e.timer = EVENTS.rush.every;
        const at = spawnPoint(run);
        for (let i = 0; i < EVENTS.rush.group && run.enemies.items.length < run.maxEnemies; i++) {
          spawnEnemy(run, 'chhotu', at.x + i * 22, at.y).extraXp = 1;
        }
      }
    } else if (e.kind === 'chase') {
      const gold = run.enemies.items.find((g) => g.id === e.goldId);
      if (!gold?.alive) this.now = null;
    }
    if (this.now && e.t >= e.dur) this.now = null;
  }

  /** The prize lies on the ground where it was earned. */
  win(run: Run, x: number, y: number, coins: number): void {
    this.now = null;
    drop(run, 'chest', x, y);
    for (let i = 0; i < coins; i++) drop(run, 'coin', x, y);
    run.emit({ t: 'puff', x, y, r: 90, color: PALETTE.marigold, count: 30 });
    run.emit({ t: 'text', x, y: y - 40, text: 'PRIZE!', color: PALETTE.marigold });
    run.sound('win');
  }
}
