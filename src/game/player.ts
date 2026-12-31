import { HEROES, type HeroDef } from '../data/heroes.ts';
import type { Obstacle, Rect } from '../data/levels.ts';
import { PLAYER } from '../data/player.ts';
import { statValue, type StatId } from '../data/upgrades.ts';
import { clamp, resolveObstacles } from './geometry.ts';
import { GROUND, type Territory } from './territory.ts';
import type { Build, OwnedWeapon, Puddle, StepInput } from './types.ts';

export class Player {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  readonly r = PLAYER.radius;
  hp: number;
  inv = 0;
  blastCd = 0;
  thandai = 0;
  /** Seconds left inside a soap bubble. */
  trapped = 0;
  onPink = false;
  onEnemyPaint = false;
  walk = 0;
  stillFor = 0;
  weapons: OwnedWeapon[];
  readonly build: Build;
  readonly hero: HeroDef;

  constructor(build: Build) {
    this.build = build;
    this.hero = HEROES[build.hero];
    this.hp = build.hp;
    this.weapons = build.weapons.map((w) => ({ ...w, cd: 0.2, angle: 0 }));
  }

  stat(id: StatId): number {
    const value = statValue(id, this.build.stats[id]);
    return id === 'maxHp' ? value + this.hero.hp : id === 'speed' ? value * this.hero.speed : value;
  }

  get attackSpeed(): number {
    return this.stat('attackSpeed') * (this.thandai > 0 ? PLAYER.thandai.attackSpeed : 1);
  }

  heal(amount: number): void {
    this.hp = Math.min(this.stat('maxHp'), this.hp + amount);
  }

  update(
    dt: number, input: StepInput, territory: Territory, obstacles: readonly Obstacle[],
    bounds: Rect, puddles: readonly Puddle[],
  ): void {
    this.inv = Math.max(0, this.inv - dt);
    this.blastCd = Math.max(0, this.blastCd - dt);
    this.thandai = Math.max(0, this.thandai - dt);

    const ground = territory.at(this.x, this.y);
    this.onPink = ground === GROUND.pink;
    this.onEnemyPaint = ground === GROUND.enemy;
    if (this.onPink) this.heal(PLAYER.pinkRegen * dt);

    const len = Math.hypot(input.x, input.y);
    const push = Math.min(1, len);
    let speed = this.stat('speed') * push;
    if (this.onPink) speed *= this.hero.pinkSpeed;
    if (this.onEnemyPaint && this.hero.id !== 'bubbles') speed *= PLAYER.enemyPaintSpeed;

    let { grip } = this.hero;
    for (const p of puddles) {
      if (Math.hypot(p.x - this.x, p.y - this.y) > p.r) continue;
      if (p.kind === 'slippery') grip = 1.8;
      if (p.kind === 'slow') speed *= 0.6;
    }
    if (this.trapped > 0) {
      // Pushing against the bubble pops it sooner.
      this.trapped = Math.max(0, this.trapped - dt * (push > 0.3 ? 2 : 1));
      speed = 0;
    }
    const tx = len > 0.01 ? (input.x / len) * speed : 0;
    const ty = len > 0.01 ? (input.y / len) * speed : 0;
    const k = 1 - Math.exp(-grip * dt);
    this.vx += (tx - this.vx) * k;
    this.vy += (ty - this.vy) * k;
    this.move(this.vx * dt, this.vy * dt, obstacles, bounds);

    const v = Math.hypot(this.vx, this.vy);
    this.walk += v * dt * 0.055;
    this.stillFor = v < 12 ? this.stillFor + dt : 0;
  }

  move(dx: number, dy: number, obstacles: readonly Obstacle[], bounds: Rect): void {
    this.x += dx;
    this.y += dy;
    resolveObstacles(this, this.r, obstacles);
    this.x = clamp(this.x, bounds.x + this.r, bounds.x + bounds.w - this.r);
    this.y = clamp(this.y, bounds.y + this.r, bounds.y + bounds.h - this.r);
  }
}
