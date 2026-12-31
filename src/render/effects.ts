import type { EnemyKind } from '../data/enemies.ts';
import { PALETTE } from '../data/palette.ts';
import type { GameEvent } from '../game/types.ts';
import type { Camera } from './camera.ts';
import { drawDancer } from './characters.ts';
import { digits, dot, label, TAU, type Ctx } from './draw.ts';
import type { WorldView } from './world.ts';

interface Drop { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; life: number; age: number; color: string; dust: boolean }
interface Num { x: number; y: number; vx: number; age: number; life: number; text: string; color: string; size: number; digits: boolean }
interface Dancer { x: number; y: number; kind: EnemyKind; r: number; t: number; dir: number; colored: boolean }

export interface Banner { title: string; text: string; color: string; t: number; small: boolean }

const DANCE = 1;
const RUN_OFF = 1.5;

/** Everything that is only for show: splashes, numbers, dancing kids, flashes. Fed by game events. */
export class Effects {
  private readonly drops: Drop[];
  private cursor = 0;
  private nums: Num[] = [];
  dancers: Dancer[] = [];
  flash = { color: '#fff', a: 0 };
  hurt = 0;
  freeze = 0;
  banner: Banner | null = null;
  rainbow: { x: number; y: number; t: number } | null = null;
  /** The shape of a Colour Loop that has just closed. */
  loop: { points: { x: number; y: number }[]; t: number } | null = null;
  /** Share of the drops that are used; lowered when the device is slow. */
  detail = 1;
  /** Kinds coloured during the run, invited to the ending. */
  readonly guests: EnemyKind[] = [];
  private readonly world: WorldView;
  private readonly cam: Camera;

  constructor(world: WorldView, cam: Camera, phone: boolean) {
    this.world = world;
    this.cam = cam;
    this.drops = Array.from({ length: phone ? 180 : 520 }, () => ({
      on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 3, life: 1, age: 0, color: '#fff', dust: false,
    }));
  }

  clear(): void {
    for (const d of this.drops) d.on = false;
    this.nums = [];
    this.dancers = [];
    this.banner = null;
    this.rainbow = null;
    this.loop = null;
    this.hurt = 0;
    this.flash.a = 0;
    this.freeze = 0;
  }

  private drop(x: number, y: number, speed: number, color: string, dust: boolean): void {
    if (this.detail < 1 && Math.random() > this.detail) return;
    const d = this.drops[this.cursor]!;
    this.cursor = (this.cursor + 1) % this.drops.length;
    const a = Math.random() * TAU;
    const v = speed * (0.35 + Math.random() * 0.8);
    Object.assign(d, {
      on: true, x, y, z: 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.75, vz: 90 + Math.random() * 190,
      r: dust ? 9 + Math.random() * 14 : 2.5 + Math.random() * 4, life: dust ? 0.7 : 0.6 + Math.random() * 0.3, age: 0, color, dust,
    });
  }

  handle(e: GameEvent): void {
    switch (e.t) {
      case 'splat':
        this.world.splat(e.x, e.y, e.r, e.color);
        break;
      case 'loop':
        this.world.fillShape(e.points, PALETTE.pink);
        this.loop = { points: e.points, t: 0 };
        for (let i = 0; i < e.points.length; i++) for (let k = 0; k < 2; k++) this.drop(e.points[i]!.x, e.points[i]!.y, 150, PALETTE.pink, k === 0);
        break;
      case 'erase':
        this.world.erase(e.x, e.y, e.r);
        break;
      case 'hit': {
        if (!this.cam.sees(e.x, e.y, 60)) break;
        for (let i = 0; i < 3; i++) this.drop(e.x, e.y + 12, 110, e.color, false);
        if (this.nums.length < 60) {
          this.nums.push({
            x: e.x + (Math.random() - 0.5) * 18, y: e.y, vx: (Math.random() - 0.5) * 40, age: 0, life: 0.6,
            text: String(Math.max(1, Math.round(e.amount))), color: e.crit ? PALETTE.marigold : PALETTE.white, size: e.crit ? 25 : 16, digits: true,
          });
        }
        break;
      }
      case 'text':
        this.nums.push({ x: e.x, y: e.y, vx: 0, age: 0, life: 1.7, text: e.text, color: e.color === PALETTE.ink ? PALETTE.white : e.color, size: e.text === 'BLOCKED' ? 16 : 24, digits: false });
        break;
      case 'defeat': {
        const colored = e.color !== PALETTE.white;
        if (colored) {
          for (let i = 0; i < 6 + e.r * 0.4; i++) this.drop(e.x, e.y, 190, i % 3 ? PALETTE.pink : e.color, i % 4 === 0);
          if (this.guests.length < 28 && e.kind !== 'sock' && e.kind !== 'gold' && Math.random() < 0.2) this.guests.push(e.kind);
        }
        if (e.kind !== 'sock' && e.kind !== 'gold' && this.dancers.length < 36) {
          this.dancers.push({ x: e.x, y: e.y, kind: e.kind, r: e.r, t: colored ? 0 : DANCE, dir: e.x < this.cam.x ? -1 : 1, colored });
        }
        break;
      }
      case 'puff':
        for (let i = 0; i < e.count; i++) this.drop(e.x + (Math.random() - 0.5) * e.r, e.y + (Math.random() - 0.5) * e.r, 60 + e.r * 1.7, e.color, i % 3 === 0);
        break;
      case 'shake':
        this.cam.shake(e.power);
        break;
      case 'freeze':
        this.freeze = Math.max(this.freeze, e.ms / 1000);
        break;
      case 'flash':
        this.flash = { color: e.color, a: e.power };
        break;
      case 'hurt':
        this.hurt = 0.35;
        break;
      case 'banner':
        this.banner = { title: e.title, text: e.text, color: e.color, t: 0, small: !!e.small };
        break;
      case 'rainbow':
        this.rainbow = { x: e.x, y: e.y, t: 0 };
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    for (const d of this.drops) {
      if (!d.on) continue;
      d.age += dt;
      if (d.age > d.life) { d.on = false; continue; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.dust) {
        d.vx *= 1 - 3 * dt;
        d.vy *= 1 - 3 * dt;
        d.z += 22 * dt;
      } else {
        d.vz -= 620 * dt;
        d.z += d.vz * dt;
        if (d.z < 0) d.on = false;
      }
    }
    let keep = 0;
    for (const n of this.nums) {
      n.age += dt;
      n.x += n.vx * dt;
      if (n.age < n.life) this.nums[keep++] = n;
    }
    this.nums.length = keep;
    keep = 0;
    for (const d of this.dancers) {
      d.t += dt;
      if (d.t > DANCE) d.x += d.dir * 330 * dt;
      if (d.t < DANCE + RUN_OFF) this.dancers[keep++] = d;
    }
    this.dancers.length = keep;
    this.flash.a = Math.max(0, this.flash.a - dt * 1.3);
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.banner && (this.banner.t += dt) > 2.6) this.banner = null;
    if (this.loop && (this.loop.t += dt) > 0.45) this.loop = null;
    if (this.rainbow) {
      const before = this.rainbow.t;
      this.rainbow.t += dt;
      this.paintRainbow(this.rainbow.x, this.rainbow.y, before, this.rainbow.t);
      if (this.rainbow.t > 3) this.rainbow = null;
    }
  }

  /** The final burst repaints the real ground, ring by ring. */
  private paintRainbow(x: number, y: number, from: number, to: number): void {
    const colors = [PALETTE.pink, PALETTE.marigold, PALETTE.green, PALETTE.sky, PALETTE.violet];
    const speed = 900;
    for (let ring = Math.floor((from * speed) / 60); ring < Math.floor((to * speed) / 60); ring++) {
      const d = ring * 60;
      const n = Math.max(6, Math.floor((d * TAU) / 95));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring;
        this.world.splat(x + Math.cos(a) * d, y + Math.sin(a) * d, 62, colors[(Math.floor(ring / 3) + (i % 9 === 0 ? 1 : 0)) % 5]!);
      }
    }
  }

  drawDancers(c: Ctx, time: number): void {
    for (const d of this.dancers) {
      if (!this.cam.sees(d.x, d.y, 80)) continue;
      const running = d.t > DANCE;
      c.globalAlpha = running ? Math.max(0, 1 - (d.t - DANCE - RUN_OFF * 0.6) / (RUN_OFF * 0.4)) : 1;
      if (c.globalAlpha > 1) c.globalAlpha = 1;
      drawDancer(c, d.kind, d.r, d.x, d.y, time + d.r, running, d.dir < 0, d.colored);
    }
    c.globalAlpha = 1;
  }

  drawLoop(c: Ctx): void {
    if (!this.loop) return;
    const k = 1 - this.loop.t / 0.45;
    c.beginPath();
    for (const p of this.loop.points) c.lineTo(p.x, p.y);
    c.closePath();
    c.globalAlpha = k * 0.75;
    c.fillStyle = PALETTE.white;
    c.fill();
    c.globalAlpha = k;
    c.lineWidth = 8 + (1 - k) * 26;
    c.strokeStyle = PALETTE.white;
    c.stroke();
    c.globalAlpha = 1;
  }

  drawAir(c: Ctx): void {
    for (const d of this.drops) {
      if (!d.on || !this.cam.sees(d.x, d.y, 40)) continue;
      const k = 1 - d.age / d.life;
      if (d.dust) {
        c.globalAlpha = 0.42 * k;
        dot(c, d.x, d.y - d.z, d.r * (1.7 - k * 0.7), d.color);
      } else {
        c.globalAlpha = Math.min(1, k * 2.5);
        dot(c, d.x, d.y - d.z, d.r * (0.6 + k * 0.4), d.color);
      }
    }
    c.globalAlpha = 1;
    for (const n of this.nums) {
      const k = n.age / n.life;
      const pop = Math.min(1, 0.5 + n.age * 7);
      c.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1;
      if (n.digits) {
        digits(c, n.text, n.x, n.y - 12 - k * 34, n.size * pop, n.color);
        continue;
      }
      // Long call-outs stay inside the view.
      const half = n.text.length * n.size * 0.25;
      const x = n.text.length > 6 ? Math.min(Math.max(n.x, this.cam.x - this.cam.viewW / 2 + half + 8), this.cam.x + this.cam.viewW / 2 - half - 8) : n.x;
      label(c, n.text, x, n.y - 12 - k * 34, n.size * pop, n.color);
    }
    c.globalAlpha = 1;
  }
}
