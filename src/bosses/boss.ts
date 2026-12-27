import { BOSSES, type BossDef, type BossId } from '../data/bosses.ts';
import { hurtPlayer } from '../game/combat.ts';
import { newTargetId } from '../game/enemies.ts';
import { dist } from '../game/geometry.ts';
import type { Run } from '../game/run.ts';
import type { BossPart } from '../game/types.ts';

/** Seconds the boss is guaranteed not to attack after entering. */
export const BOSS_GRACE = 0.8;

/**
 * Shared behaviour of all five bosses: one HP bar, hittable parts, warned attacks and weak moments.
 * Each boss is a small state machine; `go` switches state and resets the state clock.
 */
export abstract class Boss {
  readonly def: BossDef;
  x: number;
  y: number;
  hp: number;
  readonly maxHp: number;
  parts: BossPart[] = [];
  state = 'enter';
  t = 0;
  clock = 0;
  /** True while the boss is open to extra damage. */
  weak = false;
  lift = 0;
  scale = 1;
  face = 1;
  touching = true;

  constructor(id: BossId, x: number, y: number) {
    this.def = BOSSES[id];
    this.x = x;
    this.y = y;
    this.maxHp = this.def.hp;
    this.hp = this.maxHp;
  }

  protected abstract think(run: Run, dt: number): void;

  get share(): number {
    return this.hp / this.maxHp;
  }

  protected go(state: string): void {
    this.state = state;
    this.t = 0;
  }

  protected addPart(name: string, r: number, hp = 0): BossPart {
    const part: BossPart = {
      isPart: true, id: newTargetId(), name, alive: true, x: this.x, y: this.y, r, hp: hp || this.hp, maxHp: hp || this.maxHp,
      flash: 0, shared: hp === 0, mul: 1,
    };
    this.parts.push(part);
    return part;
  }

  part(name: string): BossPart | undefined {
    return this.parts.find((p) => p.name === name && p.alive);
  }

  /** Damage multiplier for a part right now; 0 means blocked. */
  protected multiplier(part: BossPart): number {
    return part.mul * (this.weak ? 2 : 1);
  }

  protected onPartBroken(_run: Run, _part: BossPart): void {}

  /** Returns the damage actually dealt. */
  takeHit(run: Run, part: BossPart, amount: number): number {
    if (run.phase !== 'boss' || this.hp <= 0) return 0;
    const dealt = amount * this.multiplier(part);
    if (dealt <= 0) return 0;
    part.flash = 0.04;
    if (part.shared) {
      this.hp = Math.max(0, this.hp - dealt);
      for (const p of this.parts) if (p.shared) p.hp = this.hp;
      if (this.hp <= 0) run.bossBeaten();
    } else {
      part.hp -= dealt;
      if (part.hp <= 0) {
        part.alive = false;
        this.onPartBroken(run, part);
      }
    }
    return dealt;
  }

  update(run: Run, dt: number): void {
    this.t += dt;
    this.clock += dt;
    for (const p of this.parts) p.flash = Math.max(0, p.flash - dt);
    this.think(run, dt);
    if (!this.touching) return;
    for (const p of this.parts) {
      if (p.alive && dist(p.x, p.y, run.player.x, run.player.y) < p.r * 0.85 + run.player.r) {
        hurtPlayer(run, this.def.touch * run.level.dmgMul, this.def.name);
      }
    }
  }
}
