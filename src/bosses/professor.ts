import { PALETTE } from '../data/palette.ts';
import { hurtPlayer } from '../game/combat.ts';
import { clamp, dist } from '../game/geometry.ts';
import type { Run } from '../game/run.ts';
import type { PuddleKind } from '../game/types.ts';
import { Boss, BOSS_GRACE } from './boss.ts';

export interface TestCircle { name: string; color: string; shape: 'heart' | 'square' | 'triangle'; x: number; y: number; r: number }

const ANSWERS = [
  { name: 'PINK', color: PALETTE.pink, shape: 'heart' },
  { name: 'BLUE', color: PALETTE.sky, shape: 'square' },
  { name: 'YELLOW', color: PALETTE.marigold, shape: 'triangle' },
] as const;

const MIXES: readonly { kind: PuddleKind; a: string; b: string; color: string }[] = [
  { kind: 'slippery', a: PALETTE.sky, b: PALETTE.marigold, color: PALETTE.green },
  { kind: 'slow', a: PALETTE.red, b: PALETTE.sky, color: PALETTE.violet },
  { kind: 'burst', a: PALETTE.red, b: PALETTE.marigold, color: '#FF7A1A' },
];

export const TEST_TIME = 2.9;

/** Level 3. Mixes colours into puddles, sets a surprise test, then trips over his own potion. */
export class ProfessorPakkaRang extends Boss {
  test: { circles: TestCircle[]; answer: number; t: number } | null = null;
  grown = false;
  private throws = 0;
  private side = 1;

  constructor(_run: Run, x: number, y: number) {
    super('professor', x, y);
    this.addPart('main', 40);
  }

  protected think(run: Run, dt: number): void {
    const p = run.player;
    const main = this.parts[0]!;
    this.face = p.x >= this.x ? 1 : -1;
    if (!this.grown && this.share <= 0.4 && !this.test) {
      this.grown = true;
      this.scale = 1.6;
      main.r = 58;
      this.weak = false;
      run.emit({ t: 'text', x: this.x, y: this.y - 120, text: 'GLUG GLUG! Lure him over ORANGE!', color: '#FF7A1A' });
      run.emit({ t: 'shake', power: 8 });
      run.sound('boss');
      this.go('walk');
    }

    switch (this.state) {
      case 'enter':
        if (this.t > BOSS_GRACE) this.go('walk');
        break;
      case 'walk':
        this.wander(run, dt);
        if (this.t > (this.grown ? 0.75 : 1.15)) {
          if (this.throws >= (this.grown ? 6 : 4)) {
            this.throws = 0;
            this.startTest(run);
          } else {
            this.throws++;
            this.beakers(run);
            this.go('walk');
          }
        }
        break;
      case 'test':
        this.runTest(run, dt);
        break;
      case 'marking':
        // Weak moment: head down, marking papers.
        this.weak = this.t < 2.2;
        if (!this.weak) this.go('walk');
        break;
      case 'tripped':
        this.weak = this.t < 2;
        if (!this.weak) this.go('walk');
        break;
    }
    if (this.grown && this.state === 'walk') {
      const slip = run.puddles.findIndex((q) => q.kind === 'burst' && dist(q.x, q.y, this.x, this.y) < q.r + 22);
      if (slip >= 0) {
        run.puddles.splice(slip, 1);
        run.emit({ t: 'text', x: this.x, y: this.y - 120, text: 'WHOOPS!', color: '#FF7A1A' });
        run.emit({ t: 'freeze', ms: 60 });
        run.sound('slam');
        this.go('tripped');
        this.weak = true;
      }
    }
    main.x = this.x;
    main.y = this.y;
  }

  private wander(run: Run, dt: number): void {
    const p = run.player;
    const a = run.level.arena;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = this.grown ? 60 : 215;
    const v = this.grown ? 105 : 80;
    const toward = clamp((d - want) / 60, -1, 1);
    if (run.rng.chance(dt * 0.4)) this.side *= -1;
    this.x += ((dx / d) * toward + (-dy / d) * 0.5 * this.side) * v * dt;
    this.y += ((dy / d) * toward + (dx / d) * 0.5 * this.side) * v * dt;
    this.x = clamp(this.x, a.x + 50, a.x + a.w - 50);
    this.y = clamp(this.y, a.y + 90, a.y + a.h - 50);
  }

  private beakers(run: Run): void {
    const p = run.player;
    // When grown he throws mostly orange, so there is always a trap to lure him into.
    const mix = this.grown && run.rng.chance(0.5) ? MIXES[2]! : run.rng.pick(MIXES);
    const lead = run.rng.range(0.1, 0.6);
    const tx = p.x + p.vx * lead + run.rng.range(-40, 40);
    const ty = p.y + p.vy * lead + run.rng.range(-40, 40);
    for (const [i, color] of [mix.a, mix.b].entries()) {
      const b = run.shoot('balloon', this.x, this.y - 30, 0, 0);
      const off = i === 0 ? -26 : 26;
      Object.assign(b, { color, ax: this.x + off, ay: this.y - 40, bx: tx + off * 0.6, by: ty, life: 1, damage: 0 });
    }
    run.warnCircle(tx, ty, 62, 1, 12 * run.level.dmgMul, mix.color, 'a beaker', () => {
      run.paintEnemy(tx, ty, 62, mix.color);
      run.puddles.push({ kind: mix.kind, x: tx, y: ty, r: 58, age: 0, life: mix.kind === 'burst' ? 1.5 : 6 });
      run.sound('splash');
    });
    run.sound('enemyShot');
  }

  private startTest(run: Run): void {
    const a = run.level.arena;
    const p = run.player;
    const answer = run.rng.int(3);
    const base = run.rng.angle();
    const circles = ANSWERS.map((o, i): TestCircle => {
      // Always within reach of the player before the blast.
      const ang = base + (i / 3) * Math.PI * 2;
      return {
        ...o, r: 74,
        x: clamp(p.x + Math.cos(ang) * 230, a.x + 90, a.x + a.w - 90),
        y: clamp(p.y + Math.sin(ang) * 230, a.y + 90, a.y + a.h - 90),
      };
    });
    // Clamping near a wall can overlap circles: fall back to a fixed layout.
    if (circles.some((c, i) => circles.some((o, j) => j > i && dist(c.x, c.y, o.x, o.y) < 170))) {
      const cx = clamp(p.x, a.x + 260, a.x + a.w - 260);
      const cy = clamp(p.y, a.y + 100, a.y + a.h - 100);
      circles.forEach((c, i) => {
        c.x = cx + (i - 1) * 190;
        c.y = cy;
      });
    }
    this.test = { circles, answer, t: 0 };
    this.go('test');
    run.sound('warn');
  }

  private runTest(run: Run, dt: number): void {
    const test = this.test;
    if (!test) return;
    test.t += dt;
    if (test.t < TEST_TIME) return;
    const safe = test.circles[test.answer]!;
    const p = run.player;
    run.emit({ t: 'flash', color: safe.color, power: 0.4 });
    run.emit({ t: 'shake', power: 8 });
    run.sound('boom');
    if (dist(p.x, p.y, safe.x, safe.y) > safe.r + 4) hurtPlayer(run, 22 * run.level.dmgMul, 'a Surprise Test', true);
    else run.emit({ t: 'text', x: p.x, y: p.y - 60, text: 'CORRECT!', color: PALETTE.green });
    this.test = null;
    this.go('marking');
  }
}
