import { PALETTE } from '../data/palette.ts';

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return { canvas, ctx: canvas.getContext('2d')! };
}

/** A picture drawn once and stamped many times. `ox`, `oy` is where its origin sits. */
export interface Sprite { canvas: HTMLCanvasElement; ox: number; oy: number; w: number; h: number }

const cache = new Map<string, Sprite>();

/** Draws `paint` once into an offscreen canvas covering [-ox, w-ox] x [-oy, h-oy]. */
export function sprite(key: string, w: number, h: number, ox: number, oy: number, density: number, paint: (c: Ctx) => void): Sprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const { canvas, ctx } = makeCanvas(w * density, h * density);
  ctx.scale(density, density);
  ctx.translate(ox, oy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paint(ctx);
  const s = { canvas, ox, oy, w, h };
  cache.set(key, s);
  return s;
}

export const stamp = (c: Ctx, s: Sprite): void => c.drawImage(s.canvas, -s.ox, -s.oy, s.w, s.h);

/** Fill then thick plum outline: the sticker look. */
export function ink(c: Ctx, fill: string | null, width = 3, stroke: string = PALETTE.ink): void {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (width > 0) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}

export function circle(c: Ctx, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
}

export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

export function box(c: Ctx, x: number, y: number, w: number, h: number, r = 4): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

export function poly(c: Ctx, points: readonly (readonly [number, number])[]): void {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

export function line(c: Ctx, x1: number, y1: number, x2: number, y2: number, width: number, color: string = PALETTE.ink): void {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

export function starPath(c: Ctx, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
}

export function heartPath(c: Ctx, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.1, x, y - r * 0.35);
  c.bezierCurveTo(x + r * 0.8, y - r * 1.1, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  c.closePath();
}

/** Outlined text that stays readable over any paint. */
export function label(c: Ctx, text: string, x: number, y: number, size: number, fill: string, outline: string = PALETTE.ink, align: CanvasTextAlign = 'center'): void {
  c.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = size * 0.26;
  c.strokeStyle = outline;
  c.strokeText(text, x, y);
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

/** Lightens (k > 0) or darkens (k < 0) a hex colour. */
export function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = k > 0 ? 255 : 0;
  const m = Math.abs(k);
  const f = (v: number): number => Math.round(v + (to - v) * m);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Deterministic noise for scenery, so a map always looks the same. */
export function noise(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}
