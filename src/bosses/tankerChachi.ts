import type { Obstacle } from '../data/levels.ts';
import { hurtPlayer } from '../game/combat.ts';
import { clamp, distToSegment, segmentRect } from '../game/geometry.ts';
import type { Run } from '../game/run.ts';
import { Boss, BOSS_GRACE } from './boss.ts';

const HOSE_LENGTH = 620;
const HOSE_WARN = 1;
const HOSE_TIME = 3;

/** Level 4. Charges in lanes, sweeps a hose you hide from, and throws an enormous slipper. */
export class TankerChachi extends Boss {
  hoseAngle = 0;
  heading = 0;
  onRoof = false;
  private spin = 1;
  private attack = 0;
  private toX = 0;
  private toY = 0;
  private fromX = 0;
  private fromY = 0;
  private crashAt = -1;

  constructor(_run: Run, x: number, y: number) {
    super('chachi', x, y);
    this.addPart('main', 60);
  }

  get hoseOn(): boolean {
    return this.state === 'hose' && this.t > HOSE_WARN;
  }

  /** Where the jet stops: at full length or at the first pillar or carriage. */
  hoseEnd(obstacles: readonly Obstacle[]): { x: number; y: number } {
    const ex = this.x + Math.cos(this.hoseAngle) * HOSE_LENGTH;
    const ey = this.y + Math.sin(this.hoseAngle) * HOSE_LENGTH;
    let k = 1;
    for (const o of obstacles) {
      if (o.low) continue;
      const hit = segmentRect(this.x, this.y, ex, ey, o);
      if (hit > 0.02 && hit < k) k = hit;
    }
    return { x: this.x + (ex - this.x) * k, y: this.y + (ey - this.y) * k };
  }

  protected think(run: Run, dt: number): void {
    const main = this.parts[0]!;
    if (!this.onRoof && this.share <= 0.5) {
      this.onRoof = true;
      run.emit({ t: 'text', x: this.x, y: this.y - 120, text: 'Beta, YOU drive!', color: this.def.color });
      run.sound('horn');
    }
    switch (this.state) {
      case 'enter':
        if (this.t > BOSS_GRACE) this.go('idle');
        break;
      case 'idle':
        if (this.t > 0.7) {
          const next = this.attack++ % 4;
          if (next === 0 || next === 2) this.lineUp(run);
          else if (next === 1) this.throwChappals(run);
          else this.startHose(run);
        }
        break;
      case 'lineup': {
        // Drive to the edge of the arena first, then switch the headlights on.
        const k = Math.min(1, this.t / 0.7);
        this.x = this.fromX + (this.toX - this.fromX) * k;
        this.y = this.fromY + (this.toY - this.fromY) * k;
        if (k >= 1) this.headlights(run);
        break;
      }
      case 'lights':
        if (this.t > 1.05) {
          run.sound('scooty');
          this.go('charge');
        }
        break;
      case 'charge': {
        const len = Math.hypot(this.toX - this.fromX, this.toY - this.fromY) || 1;
        const k = Math.min(1, (this.t * 760) / len);
        const wobble = this.onRoof ? Math.sin(this.t * 9) * 26 : 0;
        this.x = this.fromX + (this.toX - this.fromX) * k - Math.sin(this.heading) * wobble;
        this.y = this.fromY + (this.toY - this.fromY) * k + Math.cos(this.heading) * wobble;
        if (run.rng.chance(0.35)) run.paintEnemy(this.x, this.y, 44, this.def.color);
        if (this.crashAt >= 0 && k >= this.crashAt) {
          run.emit({ t: 'text', x: this.x, y: this.y - 110, text: 'CRUNCH! She is stuck!', color: '#FF2E88' });
          run.emit({ t: 'shake', power: 12 });
          run.emit({ t: 'freeze', ms: 80 });
          run.sound('slam');
          this.weak = true;
          this.go('stuck');
        } else if (k >= 1) this.go('idle');
        break;
      }
      case 'stuck':
        if (this.t > 3) {
          this.weak = false;
          this.go('idle');
        }
        break;
      case 'hose': {
        if (this.t < HOSE_WARN) break;
        this.hoseAngle += this.spin * 1.25 * dt;
        const end = this.hoseEnd(run.obstacles);
        if (distToSegment(run.player.x, run.player.y, this.x, this.y, end.x, end.y) < 26) {
          hurtPlayer(run, 13 * run.level.dmgMul, 'the Hose Sweep');
        }
        if (run.rng.chance(0.5)) run.paintEnemy(end.x, end.y, 28, this.def.color);
        if (this.t > HOSE_WARN + HOSE_TIME) {
          // The tank is empty for a moment: a smaller window to punish.
          this.weak = true;
          this.go('refill');
        }
        break;
      }
      case 'refill':
        if (this.t > 1.4) {
          this.weak = false;
          this.go('idle');
        }
        break;
      case 'throw':
        if (this.t > 1.5) this.go('idle');
        break;
    }
    main.x = this.x;
    main.y = this.y;
    this.touching = this.state !== 'lineup';
  }

  private lineUp(run: Run): void {
    const a = run.level.arena;
    const p = run.player;
    this.fromX = this.x;
    this.fromY = this.y;
    // Line up with the player, on whichever short side is closer.
    const left = this.x < a.x + a.w / 2;
    this.toX = left ? a.x + 70 : a.x + a.w - 70;
    this.toY = clamp(p.y, a.y + 70, a.y + a.h - 70);
    this.go('lineup');
  }

  private headlights(run: Run): void {
    const a = run.level.arena;
    const p = run.player;
    this.fromX = this.x;
    this.fromY = this.y;
    this.heading = Math.atan2(p.y - this.y, p.x - this.x);
    // Aim through the player to the far wall.
    const dir = this.x < a.x + a.w / 2 ? 1 : -1;
    if (Math.sign(Math.cos(this.heading)) !== dir) this.heading = dir > 0 ? 0 : Math.PI;
    const far = dir > 0 ? a.x + a.w - 70 : a.x + 70;
    const slope = clamp(Math.tan(this.heading), -1.2, 1.2);
    this.toX = far;
    this.toY = clamp(this.y + slope * (far - this.x), a.y + 70, a.y + a.h - 70);
    this.heading = Math.atan2(this.toY - this.fromY, this.toX - this.fromX);
    this.face = dir;
    this.crashAt = -1;
    const car = run.obstacles.find((o) => o.kind === 'carriage');
    if (car) {
      const pad = { x: car.x - 40, y: car.y - 34, w: car.w + 80, h: car.h + 68 };
      this.crashAt = segmentRect(this.fromX, this.fromY, this.toX, this.toY, pad);
    }
    const k = this.crashAt >= 0 ? this.crashAt : 1;
    run.warnLine(
      this.fromX, this.fromY, this.fromX + (this.toX - this.fromX) * k, this.fromY + (this.toY - this.fromY) * k,
      58, 1.05, this.def.color, this.def.name,
    );
    run.sound('horn');
    this.go('lights');
  }

  private startHose(run: Run): void {
    this.spin = run.rng.chance(0.5) ? 1 : -1;
    const aim = Math.atan2(run.player.y - this.y, run.player.x - this.x);
    this.hoseAngle = aim - this.spin * 1.1;
    run.sound('warn');
    this.go('hose');
  }

  private throwChappals(run: Run): void {
    const aim = Math.atan2(run.player.y - this.y, run.player.x - this.x);
    const n = this.onRoof ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * 0.5;
      const s = run.shoot('chappal', this.x, this.y, 0, 0);
      Object.assign(s, {
        ax: this.x, ay: this.y, bx: this.x + Math.cos(a) * 480, by: this.y + Math.sin(a) * 480, life: 3.4, r: 24,
        damage: 14 * run.level.dmgMul, color: this.def.color, cause: 'the Flying Chappal',
      });
    }
    run.sound('chappal');
    this.go('throw');
  }
}
