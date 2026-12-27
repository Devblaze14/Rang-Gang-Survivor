import { enemyShot } from '../game/enemies.ts';
import { clamp } from '../game/geometry.ts';
import type { Run } from '../game/run.ts';
import type { BossPart } from '../game/types.ts';
import { Boss, BOSS_GRACE } from './boss.ts';

interface Mini { part: BossPart; real: boolean; t: number; fromX: number; fromY: number; toX: number; toY: number; hop: boolean; lift: number }

/** Level 1. Bounces and rolls on a giant water balloon; below half HP it bursts into three. */
export class BalloonBunty extends Boss {
  private fromX = 0;
  private fromY = 0;
  private toX = 0;
  private toY = 0;
  private lastPaint = 0;
  private attacks = 0;
  roll = 0;
  minis: Mini[] = [];

  constructor(_run: Run, x: number, y: number) {
    super('bunty', x, y);
    this.addPart('main', 58);
  }

  protected think(run: Run, dt: number): void {
    if (this.minis.length > 0) {
      this.thinkMinis(run, dt);
      return;
    }
    const p = run.player;
    const main = this.parts[0]!;
    this.face = p.x >= this.x ? 1 : -1;

    switch (this.state) {
      case 'enter':
        if (this.t > BOSS_GRACE) this.go('idle');
        break;
      case 'idle':
        if (this.share <= 0.5) {
          this.split(run);
          return;
        }
        if (this.t > 0.6) {
          if (this.attacks++ % 3 === 2) this.startRoll(run);
          else this.startBounce(run);
        }
        break;
      case 'bounce': {
        const k = Math.min(1, this.t);
        this.x = this.fromX + (this.toX - this.fromX) * k;
        this.y = this.fromY + (this.toY - this.fromY) * k;
        this.lift = Math.sin(k * Math.PI) * 190;
        if (k >= 1) {
          this.lift = 0;
          this.landShots(run, 10);
          this.go('dizzy');
        }
        break;
      }
      case 'aim':
        if (this.t > 0.75) this.go('roll');
        break;
      case 'roll': {
        const d = Math.hypot(this.toX - this.fromX, this.toY - this.fromY) || 1;
        const k = Math.min(1, (this.t * 470) / d);
        this.x = this.fromX + (this.toX - this.fromX) * k;
        this.y = this.fromY + (this.toY - this.fromY) * k;
        this.roll += dt * 9 * this.face;
        this.lastPaint += dt;
        if (this.lastPaint > 0.07) {
          this.lastPaint = 0;
          run.paintEnemy(this.x, this.y + 12, 46, this.def.color);
        }
        if (k >= 1) this.go('dizzy');
        break;
      }
      case 'dizzy':
        // Weak moment: the balloon wobbles and Bunty holds on.
        this.weak = this.t < 1.5;
        if (this.t > 1.5) this.go('idle');
        break;
    }
    main.x = this.x;
    main.y = this.y - this.lift * 0.4;
    this.touching = this.lift < 20;
  }

  private target(run: Run): { x: number; y: number } {
    const a = run.level.arena;
    return { x: clamp(run.player.x, a.x + 60, a.x + a.w - 60), y: clamp(run.player.y, a.y + 60, a.y + a.h - 60) };
  }

  private startBounce(run: Run): void {
    const to = this.target(run);
    this.fromX = this.x;
    this.fromY = this.y;
    this.toX = to.x;
    this.toY = to.y;
    run.warnCircle(to.x, to.y, 84, 1, 16 * run.level.dmgMul, this.def.color, this.def.name, () => {
      run.paintEnemy(to.x, to.y, 90, this.def.color);
      run.emit({ t: 'shake', power: 9 });
      run.sound('slam');
    });
    this.go('bounce');
  }

  private startRoll(run: Run): void {
    const a = run.level.arena;
    const ang = Math.atan2(run.player.y - this.y, run.player.x - this.x);
    this.fromX = this.x;
    this.fromY = this.y;
    this.toX = clamp(this.x + Math.cos(ang) * 620, a.x + 60, a.x + a.w - 60);
    this.toY = clamp(this.y + Math.sin(ang) * 620, a.y + 60, a.y + a.h - 60);
    run.warnLine(this.x, this.y, this.toX, this.toY, 54, 0.75, this.def.color, this.def.name);
    run.sound('warn');
    this.go('aim');
  }

  private landShots(run: Run, n: number, x = this.x, y = this.y): void {
    const base = run.rng.angle();
    for (let i = 0; i < n; i++) {
      enemyShot(run, x, y, base + (i / n) * Math.PI * 2, 130, 8 * run.level.dmgMul, this.def.color, this.def.name, 10);
    }
  }

  private split(run: Run): void {
    this.weak = false;
    this.lift = 0;
    this.parts = [];
    const real = run.rng.int(3);
    for (let i = 0; i < 3; i++) {
      const part = this.addPart(i === real ? 'real' : `copy${i}`, 34);
      part.mul = i === real ? 2 : 1;
      const a = (i / 3) * Math.PI * 2;
      part.x = this.x + Math.cos(a) * 80;
      part.y = this.y + Math.sin(a) * 80;
      this.minis.push({ part, real: i === real, t: -0.5 - i * 0.4, fromX: part.x, fromY: part.y, toX: 0, toY: 0, hop: false, lift: 0 });
    }
    run.paintEnemy(this.x, this.y, 130, this.def.color);
    run.emit({ t: 'puff', x: this.x, y: this.y, r: 130, color: this.def.color, count: 30 });
    run.emit({ t: 'text', x: this.x, y: this.y - 110, text: 'Hit the one in sunglasses!', color: this.def.color });
    run.emit({ t: 'shake', power: 10 });
    run.sound('boom');
    this.touching = true;
    this.go('split');
  }

  private thinkMinis(run: Run, dt: number): void {
    for (const m of this.minis) {
      m.t += dt;
      if (!m.hop && m.t > 0.55) {
        // Hop towards the player, scattered so the three never stack up.
        const a = run.rng.angle();
        const off = m.real ? 60 : 95;
        const to = this.target(run);
        const dx = to.x + Math.cos(a) * off - m.part.x;
        const dy = to.y + Math.sin(a) * off - m.part.y;
        const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(d, 260);
        Object.assign(m, {
          hop: true, t: 0, fromX: m.part.x, fromY: m.part.y, toX: m.part.x + (dx / d) * reach, toY: m.part.y + (dy / d) * reach,
        });
        run.warnCircle(m.toX, m.toY, 50, 0.9, 11 * run.level.dmgMul, this.def.color, this.def.name, () => {
          run.paintEnemy(m.toX, m.toY, 48, this.def.color);
          run.sound('splash');
        });
      } else if (m.hop) {
        const k = Math.min(1, m.t / 0.9);
        m.part.x = m.fromX + (m.toX - m.fromX) * k;
        m.part.y = m.fromY + (m.toY - m.fromY) * k;
        m.lift = Math.sin(k * Math.PI) * 90;
        if (k >= 1) {
          m.hop = false;
          m.lift = 0;
          m.t = m.real ? -0.7 : -0.2;
          if (m.real) this.landShots(run, 6, m.part.x, m.part.y);
        }
      }
      if (m.real) {
        this.x = m.part.x;
        this.y = m.part.y;
      }
    }
  }
}
