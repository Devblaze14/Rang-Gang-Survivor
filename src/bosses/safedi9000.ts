import { safediDamageMultiplier, BOSSES, type BossId } from '../data/bosses.ts';
import { PALETTE } from '../data/palette.ts';
import { hurtPlayer } from '../game/combat.ts';
import { enemyShot, spawnEnemy } from '../game/enemies.ts';
import { clamp, dist } from '../game/geometry.ts';
import { callHelper } from '../game/helpers.ts';
import type { Run } from '../game/run.ts';
import type { BossPart } from '../game/types.ts';
import { Boss, BOSS_GRACE } from './boss.ts';

export interface BleachedFriend { id: BossId; part: BossPart; freed: boolean; x: number; y: number; t: number; seed: number }

const FIELD_REACH = 520;

/** Level 5. Bleaches the arena; its armour depends on how much of the floor is pink. */
export class Safedi9000 extends Boss {
  stage: 1 | 2 | 3 = 1;
  pink = 0;
  /** Current radius of the spreading white circle, 0 when resting. */
  field = 0;
  pulling = false;
  friends: BleachedFriend[] = [];
  private fieldTimer = 5;
  private fanTimer = 1.5;
  private sockTimer = 4;
  private pinkTimer = 0;
  private fans = 0;

  constructor(run: Run, x: number, y: number) {
    super('safedi', x, y);
    this.y = run.level.arena.y + 260;
    this.addPart('main', 96);
    // It enters by bleaching its own arena, so every pink patch in the fight is one you made.
    const { arena } = run.level;
    run.erase(arena.x + arena.w / 2, arena.y + arena.h / 2, 760);
  }

  get armour(): number {
    return safediDamageMultiplier(this.pink);
  }

  protected override multiplier(part: BossPart): number {
    if (part.name !== 'main') return 1;
    return this.armour * (this.weak ? 1.5 : 1);
  }

  protected think(run: Run, dt: number): void {
    const main = this.parts[0]!;
    main.x = this.x;
    main.y = this.y;
    this.pinkTimer -= dt;
    if (this.pinkTimer <= 0) {
      this.pinkTimer = 0.2;
      this.pink = run.territory.pinkShareIn(run.level.arena);
    }
    if (this.t < BOSS_GRACE && this.state === 'enter') return;
    if (this.state === 'enter') this.go('wash');

    if (this.stage === 1 && this.share <= 0.66) this.startSpin(run);
    if (this.stage === 2 && this.share <= 0.33) this.startFullLoad(run);

    this.bleach(run, dt);
    if (this.stage === 1) this.wash(run, dt, 2.3);
    else if (this.stage === 2) this.spin(run, dt);
    else {
      this.wash(run, dt, 3.4);
      this.fullLoad(run, dt);
    }
  }

  private bleach(run: Run, dt: number): void {
    if (this.field > 0) {
      this.field += 150 * dt;
      run.erase(this.x, this.y, this.field);
      if (this.field > FIELD_REACH) this.field = 0;
      return;
    }
    this.fieldTimer -= dt;
    if (this.fieldTimer <= 0) {
      this.fieldTimer = 6;
      this.field = 100;
      run.sound('jingle');
    }
  }

  private wash(run: Run, dt: number, every: number): void {
    this.fanTimer -= dt;
    if (this.fanTimer <= 0) {
      this.fanTimer = every;
      const aim = Math.atan2(run.player.y - this.y, run.player.x - this.x);
      const n = this.fans++ % 2 ? 6 : 5;
      for (let i = 0; i < n; i++) {
        const s = run.shoot('bubble', this.x, this.y + 20, aim + (i - (n - 1) / 2) * 0.3, 145);
        Object.assign(s, { r: 17, damage: 6 * run.level.dmgMul, life: 5.5, color: PALETTE.bleach, cause: 'soap bubbles', trail: i });
      }
      run.sound('bubble');
    }
    this.sockTimer -= dt;
    if (this.sockTimer <= 0) {
      this.sockTimer = this.stage === 1 ? 5.5 : 7;
      for (const off of [-50, 0, 50]) spawnEnemy(run, 'sock', this.x + off, this.y + 110);
      run.sound('enemyShot');
    }
  }

  private startSpin(run: Run): void {
    this.stage = 2;
    this.go('pull');
    run.emit({ t: 'text', x: this.x, y: this.y - 160, text: 'SPIN CYCLE! Run against it!', color: PALETTE.sky });
    run.emit({ t: 'shake', power: 10 });
    run.sound('boss');
    for (const [radius, n, speed] of [[205, 9, 0.75], [345, 14, -0.5]] as const) {
      for (let i = 0; i < n; i++) {
        // Leave a third of each ring open as a gap.
        const a = (i / n) * Math.PI * 1.35;
        const s = run.shoot('garment', this.x + Math.cos(a) * radius, this.y + Math.sin(a) * radius, 0, 0);
        Object.assign(s, {
          ax: this.x, ay: this.y, bx: radius, by: speed, r: 15, life: 999, damage: 9 * run.level.dmgMul,
          color: [PALETTE.sky, PALETTE.violet, PALETTE.marigold][i % 3], cause: 'flying laundry', trail: i,
        });
      }
    }
  }

  private spin(run: Run, dt: number): void {
    const p = run.player;
    if (this.state === 'pull') {
      this.pulling = this.t > 0.7;
      if (this.pulling) {
        const d = dist(p.x, p.y, this.x, this.y) || 1;
        p.move(((this.x - p.x) / d) * 92 * dt, ((this.y - p.y) / d) * 92 * dt, run.obstacles, run.bounds);
        if (d < 118) this.swallow(run);
      }
      if (this.t > 5) {
        this.pulling = false;
        this.weak = true;
        this.go('unbalanced');
      }
    } else if (this.t > 2.8) {
      this.weak = false;
      this.go('pull');
      run.sound('warn');
    }
  }

  private swallow(run: Run): void {
    const p = run.player;
    const a = run.level.arena;
    if (!hurtPlayer(run, 25, 'the spin cycle')) return;
    p.x = clamp(this.x + run.rng.range(-160, 160), a.x + 40, a.x + a.w - 40);
    p.y = clamp(this.y + 380, a.y + 40, a.y + a.h - 40);
    p.inv = 1.4;
    run.erase(p.x, p.y, 150);
    run.emit({ t: 'text', x: p.x, y: p.y - 60, text: 'Squeaky clean!', color: PALETTE.sky });
    run.sound('bubble');
  }

  private startFullLoad(run: Run): void {
    this.stage = 3;
    this.weak = false;
    this.pulling = false;
    this.go('full');
    for (const s of run.shots.items) if (s.kind === 'garment') s.alive = false;
    const ids = Object.keys(BOSSES).filter((id) => id !== 'safedi') as BossId[];
    ids.forEach((id, i) => {
      const part = this.addPart(`friend-${id}`, 34, 300 * run.level.hpMul * 0.45);
      part.x = this.x + (i - 1.5) * 170;
      part.y = this.y + 190;
      this.friends.push({ id, part, freed: false, x: part.x, y: part.y, t: 1 + i * 0.6, seed: i * 1.7 });
    });
    run.emit({ t: 'text', x: this.x, y: this.y - 160, text: 'FULL LOAD! Colour your friends back!', color: PALETTE.pink });
    run.emit({ t: 'shake', power: 12 });
    run.sound('boss');
  }

  protected override onPartBroken(run: Run, part: BossPart): void {
    const f = this.friends.find((o) => o.part === part);
    if (!f) return;
    f.freed = true;
    f.t = 1.5;
    run.paintPink(f.x, f.y, 130);
    run.emit({ t: 'puff', x: f.x, y: f.y, r: 120, color: BOSSES[f.id].color, count: 30 });
    run.emit({ t: 'text', x: f.x, y: f.y - 70, text: `${BOSSES[f.id].name} is back!`, color: BOSSES[f.id].color });
    run.emit({ t: 'freeze', ms: 80 });
    run.sound('levelUp');
  }

  private fullLoad(run: Run, dt: number): void {
    const a = run.level.arena;
    const p = run.player;
    for (const f of this.friends) {
      f.t -= dt;
      const sway = this.clock * 0.7 + f.seed;
      if (f.freed) {
        // Friends keep close to you and help every few seconds.
        const tx = p.x + Math.cos(sway + f.seed) * 120;
        const ty = p.y + Math.sin(sway + f.seed) * 90;
        f.x += (tx - f.x) * 1.6 * dt;
        f.y += (ty - f.y) * 1.6 * dt;
        if (f.t <= 0) {
          f.t = 6.5;
          callHelper(run, f.id, 0.4);
        }
      } else {
        f.x = clamp(f.x + Math.cos(sway) * 60 * dt, a.x + 40, a.x + a.w - 40);
        f.y = clamp(f.y + Math.sin(sway * 1.3) * 50 * dt, a.y + 40, a.y + a.h - 40);
        if (f.t <= 0) {
          f.t = 2.8;
          enemyShot(run, f.x, f.y, Math.atan2(p.y - f.y, p.x - f.x), 160, 7 * run.level.dmgMul, '#BFE6FF', `bleached ${BOSSES[f.id].name}`, 10);
        }
      }
      f.part.x = f.x;
      f.part.y = f.y;
    }
  }
}
