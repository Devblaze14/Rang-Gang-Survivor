import { Safedi9000 } from '../src/bosses/safedi9000.ts';
import { ProfessorPakkaRang } from '../src/bosses/professor.ts';
import { TankerChachi } from '../src/bosses/tankerChachi.ts';
import type { HeroId } from '../src/data/heroes.ts';
import { angleDiff, dist, distToSegment, inRect } from '../src/game/geometry.ts';
import { GROUND } from '../src/game/territory.ts';
import { Run, type RunOptions } from '../src/game/run.ts';
import type { StepInput } from '../src/game/types.ts';
import { Rng } from '../src/systems/rng.ts';

export const DT = 1 / 60;
const DIRS = Array.from({ length: 17 }, (_, i) =>
  i === 16 ? { x: 0, y: 0 } : { x: Math.cos((i / 16) * Math.PI * 2), y: Math.sin((i / 16) * Math.PI * 2) });

/** How far from perfect the bot plays. These stand in for a new player on a phone. */
const HUMAN = {
  /** Frames between decisions, and frames before a decision reaches the thumb. */
  every: 14, delay: 13,
  /** Chance of simply reading the situation wrong. */
  slip: 0.16,
  /** Seconds before a warning on the floor is noticed. */
  notice: 0.35,
} as const;

/**
 * A simple player for balance runs. It scores 17 directions a few times a second: stay out of warnings,
 * away from enemies and shots, near pickups, and at a comfortable shooting distance.
 */
export class Autopilot {
  private readonly rng: Rng;
  private dir = { x: 0, y: 0 };
  private next = { x: 0, y: 0 };
  private think = 0;
  private wait = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed ^ 0x5f3759df);
  }

  input(run: Run): StepInput {
    if (--this.think <= 0) {
      this.think = HUMAN.every;
      this.next = this.rng.chance(HUMAN.slip) ? this.rng.pick(DIRS) : this.decide(run);
      this.wait = HUMAN.delay;
    }
    if (this.wait > 0 && --this.wait === 0) this.dir = this.next;
    const p = run.player;
    let close = 0;
    run.targetsNear(p.x, p.y, 165, (t) => (close += t.isPart ? 4 : 1));
    return { ...this.dir, blast: close >= 4, helper: run.phase === 'boss' || (p.hp < 40 && close > 5) };
  }

  /** Handles cards, shop and map. Returns true if it did something. */
  menus(run: Run): boolean {
    if (run.cards) {
      run.choose(this.rng.int(run.cards.length));
      return true;
    }
    if (run.phase === 'shop') {
      for (let i = 0; i < run.shop.length; i++) run.buy(i);
      run.leaveShop();
      return true;
    }
    if (run.phase === 'map') {
      run.nextLevel(this.rng.pick(run.build.beaten));
      return true;
    }
    return false;
  }

  private decide(run: Run): { x: number; y: number } {
    const p = run.player;
    let best = DIRS[16]!;
    let bestScore = -Infinity;
    for (const d of DIRS) {
      let score = d === this.dir ? 0.6 : 0;
      for (const t of [0.2, 0.5]) {
        const x = p.x + d.x * p.stat('speed') * t;
        const y = p.y + d.y * p.stat('speed') * t;
        score -= this.danger(run, x, y, t);
      }
      const x = p.x + d.x * 90;
      const y = p.y + d.y * 90;
      score += this.want(run, x, y);
      if (score > bestScore) {
        bestScore = score;
        best = d;
      }
    }
    return best;
  }

  private danger(run: Run, x: number, y: number, t: number): number {
    let bad = 0;
    const p = run.player;
    const b = run.bounds;
    if (!inRect(b, x, y, -26)) bad += 5;
    for (const o of run.obstacles) if (inRect(o, x, y, 14)) bad += 6;
    run.grid.near(x, y, 95, (e) => {
      const gap = dist(x, y, e.x, e.y) - e.r - p.r;
      bad += gap < 6 ? 9 : 3 * Math.max(0, 1 - gap / 75);
    });
    for (const s of run.shots.items) {
      if (s.friendly || s.kind === 'balloon') continue;
      const d = dist(x, y, s.x + s.vx * t, s.y + s.vy * t) - s.r - p.r;
      if (d < 26) bad += d < 6 ? 9 : 4;
    }
    for (const z of run.zones) {
      if (z.friendly || z.t < HUMAN.notice) continue;
      const d = z.shape === 'circle' ? dist(x, y, z.x, z.y) : distToSegment(x, y, z.x, z.y, z.x2, z.y2);
      if (d < z.r + p.r + 8) bad += 8 + (z.r + p.r - d) * 0.05;
    }
    for (const g of run.rings) {
      if (g.friendly || g.done) continue;
      const d = dist(x, y, g.x, g.y);
      if (Math.abs(d - (g.r + g.speed * t)) < 60) {
        const off = Math.abs(angleDiff(Math.atan2(y - g.y, x - g.x), g.gap));
        if (off > g.gapHalf * 0.8) bad += 4 + off * 3;
      } else if (d > g.r) {
        bad += Math.max(0, Math.abs(angleDiff(Math.atan2(y - g.y, x - g.x), g.gap)) - g.gapHalf * 0.5) * 1.5;
      }
    }
    const boss = run.phase === 'boss' ? run.boss : null;
    if (boss) {
      for (const part of boss.parts) {
        const gap = dist(x, y, part.x, part.y) - part.r - p.r;
        if (part.alive && gap < 45) bad += gap < 8 ? 9 : 4;
      }
      if (boss instanceof TankerChachi && boss.state === 'hose') {
        const end = boss.hoseEnd(run.obstacles);
        if (distToSegment(x, y, boss.x, boss.y, end.x, end.y) < 70) bad += 8;
      }
      if (boss instanceof ProfessorPakkaRang && boss.test) {
        const c = boss.test.circles[boss.test.answer]!;
        bad += Math.max(0, dist(x, y, c.x, c.y) - 40) * 0.08;
      }
    }
    for (const q of run.puddles) if (dist(x, y, q.x, q.y) < q.r + 20) bad += q.kind === 'burst' ? 6 : 1.5;
    return bad;
  }

  private want(run: Run, x: number, y: number): number {
    const p = run.player;
    let good = 0;
    for (const k of run.pickups.items) {
      const d = dist(x, y, k.x, k.y);
      if (d < 360) good += (k.kind === 'xp' ? 0.35 : 1.5) * (1 - d / 360);
    }
    const ground = run.territory.at(x, y);
    if (ground === GROUND.enemy) good -= 0.4;
    if (ground === GROUND.pink && !(run.boss instanceof Safedi9000)) good += 0.3;
    // Stay loosely in the middle of the map and in range of whatever we are fighting.
    const a = run.bounds;
    good -= dist(x, y, a.x + a.w / 2, a.y + a.h / 2) / (run.boss ? 700 : 900);
    const boss = run.phase === 'boss' ? run.boss : null;
    if (boss) {
      let near = Infinity;
      for (const part of boss.parts) if (part.alive) near = Math.min(near, dist(x, y, part.x, part.y) - part.r);
      const reach = p.stat('range') * 0.8;
      if (near > reach) good -= (near - reach) * 0.03;
      if (boss instanceof Safedi9000) {
        // Painting is attacking: head for the least pink part of the floor.
        if (ground !== GROUND.pink) good += 0.9;
      }
    }
    return Math.min(good, 6);
  }
}

export interface GameResult {
  seed: number;
  won: boolean;
  /** Levels fully beaten. */
  levels: number;
  lostTo: string;
  phase: string;
  bossTimes: number[];
  firstUpgrade: number;
  minutes: number;
  picks: number;
  log: string[];
  hero: HeroId;
  loops: number;
}

export function playGame(seed: number, options: Partial<RunOptions> & { stand?: boolean; onlyLevel?: boolean } = {}): GameResult {
  const run = new Run({ seed, ...options });
  const pilot = new Autopilot(seed);
  const start = run.levelIndex;
  const bossTimes: number[] = [];
  const log: string[] = [];
  let firstUpgrade = -1;
  let picks = 0;
  let loops = 0;
  let last = run.phase;
  for (let i = 0; i < 60 * 60 * 30; i++) {
    if (run.cards) picks++;
    if (firstUpgrade < 0 && run.cards) firstUpgrade = run.time;
    if (!pilot.menus(run)) run.step(DT, options.stand ? { x: 0, y: 0, blast: false, helper: false } : pilot.input(run));
    for (const e of run.events) if (e.t === 'loop') loops++;
    run.events.length = 0;
    if (last !== run.phase) {
      if (run.phase === 'bossDefeat') bossTimes.push(run.bossTime);
      if (run.phase === 'bossIntro' || run.phase === 'bossDefeat') {
        log.push(`L${run.levelIndex + 1} ${run.phase} hp=${run.player.hp.toFixed(0)} lvl=${run.build.xpLevel} coins=${run.build.coins}`);
      }
      last = run.phase;
    }
    if (run.phase === 'lost') break;
    if (run.phase === 'won' || run.phase === 'ending') break;
    if (options.onlyLevel && run.phase === 'shop') break;
  }
  const won = run.phase === 'won' || run.phase === 'ending';
  return {
    seed, won, levels: start + bossTimes.length, lostTo: run.lostTo, phase: run.phase + (run.boss ? '+boss' : ''),
    bossTimes, firstUpgrade, minutes: run.build.time / 60, picks, log, hero: run.build.hero, loops,
  };
}
