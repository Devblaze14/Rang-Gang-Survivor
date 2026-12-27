import { WORLD } from '../data/levels.ts';
import { clamp } from '../game/geometry.ts';

/** World area shown on a big screen and on a phone, in square world pixels. */
const VIEW_AREA = { pc: 1110 * 624, phone: 540_000 };

export class Camera {
  x = WORLD.w / 2;
  y = WORLD.h / 2;
  zoom = 1;
  /** Screen size in CSS pixels. */
  sw = 1280;
  sh = 720;
  private power = 0;
  private lookX = 0;
  private lookY = 0;
  shakeX = 0;
  shakeY = 0;

  resize(sw: number, sh: number, phone: boolean): void {
    this.sw = sw;
    this.sh = sh;
    const area = phone ? VIEW_AREA.phone : VIEW_AREA.pc;
    this.zoom = Math.sqrt((sw * sh) / area);
    // Never show past the edge of the map on very wide windows.
    this.zoom = Math.max(this.zoom, sw / WORLD.w, sh / WORLD.h);
  }

  get viewW(): number {
    return this.sw / this.zoom;
  }

  get viewH(): number {
    return this.sh / this.zoom;
  }

  shake(power: number): void {
    this.power = Math.min(18, Math.max(this.power, power));
  }

  snap(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.lookX = 0;
    this.lookY = 0;
    this.clampToWorld();
  }

  follow(x: number, y: number, vx: number, vy: number, dt: number, shakeScale: number): void {
    const k = 1 - Math.exp(-3 * dt);
    this.lookX += (vx * 0.22 - this.lookX) * k;
    this.lookY += (vy * 0.22 - this.lookY) * k;
    const f = 1 - Math.exp(-11 * dt);
    this.x += (x + this.lookX - this.x) * f;
    this.y += (y + this.lookY - this.y) * f;
    this.clampToWorld();
    this.power *= Math.exp(-7 * dt);
    const p = this.power * shakeScale;
    const t = performance.now() / 1000;
    this.shakeX = Math.sin(t * 91) * p;
    this.shakeY = Math.cos(t * 77) * p;
  }

  private clampToWorld(): void {
    const hw = this.viewW / 2;
    const hh = this.viewH / 2;
    this.x = clamp(this.x, hw, WORLD.w - hw);
    this.y = clamp(this.y, hh, WORLD.h - hh);
  }

  toScreen(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.x) * this.zoom + this.sw / 2, y: (y - this.y) * this.zoom + this.sh / 2 };
  }

  sees(x: number, y: number, pad: number): boolean {
    return Math.abs(x - this.x) < this.viewW / 2 + pad && Math.abs(y - this.y) < this.viewH / 2 + pad;
  }
}
