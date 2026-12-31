import { PALETTE } from '../data/palette.ts';

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return { canvas, ctx: canvas.getContext('2d')! };
}

/**
 * A picture drawn once and stamped many times. It lies on a sheet at `sx`, `sy`, `sw`, `sh` (pixels).
 * `w`, `h` is its size in the world and `ox`, `oy` is where its origin sits.
 */
export interface Sprite { sheet: HTMLCanvasElement; sx: number; sy: number; sw: number; sh: number; ox: number; oy: number; w: number; h: number }

/**
 * All sprites share a few large sheets. The graphics card draws hundreds of pictures from one sheet almost
 * as cheaply as one, while hundreds of separate canvases are slow to create and to switch between.
 */
const SHEET = 2048;
/** Clear pixels between two sprites, so neighbours never bleed into each other. */
const GAP = 2;
let sheet: { canvas: HTMLCanvasElement; ctx: Ctx; x: number; y: number; row: number } | null = null;

/** Finds free space, filling the sheet in rows. */
function reserve(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx; x: number; y: number } {
  if (sheet && sheet.x + w + GAP > SHEET) {
    sheet.x = 0;
    sheet.y += sheet.row;
    sheet.row = 0;
  }
  if (!sheet || sheet.y + h + GAP > SHEET) sheet = { ...makeCanvas(SHEET, SHEET), x: 0, y: 0, row: 0 };
  const at = { canvas: sheet.canvas, ctx: sheet.ctx, x: sheet.x, y: sheet.y };
  sheet.x += w + GAP;
  sheet.row = Math.max(sheet.row, h + GAP);
  return at;
}

/** Two canvases in memory where sprites are prepared before they go on a sheet. */
const desks: Ctx[] = [];
function desk(i: 0 | 1, w: number, h: number): Ctx {
  if (!desks[i]) desks[i] = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const c = desks[i];
  // Setting the size also clears the canvas and all its settings.
  c.canvas.width = w;
  c.canvas.height = h;
  return c;
}

const cache = new Map<string, Sprite>();

/** Cuts off the empty border, because clear pixels cost as much to draw as coloured ones. */
function store(key: string, c: Ctx, pw: number, ph: number, ox: number, oy: number, density: number): Sprite {
  const px = new Uint32Array(c.getImageData(0, 0, pw, ph).data.buffer);
  let [x0, y0, x1, y1] = [pw, ph, 0, 0];
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      if (px[y * pw + x] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  x0 = Math.max(0, Math.min(x0, x1) - 1);
  y0 = Math.max(0, Math.min(y0, y1) - 1);
  const sw = Math.min(pw, x1 + 2) - x0;
  const sh = Math.min(ph, y1 + 2) - y0;
  const at = reserve(sw, sh);
  at.ctx.drawImage(c.canvas, x0, y0, sw, sh, at.x, at.y, sw, sh);
  const s = { sheet: at.canvas, sx: at.x, sy: at.y, sw, sh, ox: ox - x0 / density, oy: oy - y0 / density, w: sw / density, h: sh / density };
  cache.set(key, s);
  return s;
}

function paintOn(i: 0 | 1, w: number, h: number, ox: number, oy: number, density: number, paint: (c: Ctx) => void): Ctx {
  const c = desk(i, Math.ceil(w * density), Math.ceil(h * density));
  c.scale(density, density);
  c.translate(ox, oy);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  paint(c);
  c.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}

/** Draws `paint` once, covering [-ox, w-ox] x [-oy, h-oy]. */
export function sprite(key: string, w: number, h: number, ox: number, oy: number, density: number, paint: (c: Ctx) => void): Sprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = paintOn(0, w, h, ox, oy, density, paint);
  return store(key, c, c.canvas.width, c.canvas.height, ox, oy, density);
}

/**
 * A sprite with a white rim, like a cut-out sticker, so it stands out on any paint.
 * The rim is made of copies of the picture itself, so it follows every outline.
 */
export function sticker(key: string, w: number, h: number, ox: number, oy: number, density: number, rim: number, paint: (c: Ctx) => void): Sprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const pic = paintOn(0, w, h, ox, oy, density, paint).canvas;
  const c = desk(1, pic.width, pic.height);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    c.drawImage(pic, Math.cos(a) * rim * density, Math.sin(a) * rim * density);
  }
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#FFFDF8';
  c.fillRect(0, 0, pic.width, pic.height);
  c.globalCompositeOperation = 'source-over';
  c.drawImage(pic, 0, 0);
  return store(key, c, pic.width, pic.height, ox, oy, density);
}

export const stamp = (c: Ctx, s: Sprite): void => c.drawImage(s.sheet, s.sx, s.sy, s.sw, s.sh, -s.ox, -s.oy, s.w, s.h);

/** Stamps with the origin at `x`, `y`, `k` times as large, without touching the transform. */
export const stampAt = (c: Ctx, s: Sprite, x: number, y: number, k: number): void =>
  c.drawImage(s.sheet, s.sx, s.sy, s.sw, s.sh, x - s.ox * k, y - s.oy * k, s.w * k, s.h * k);

const dots = new Map<string, Sprite>();
/** A filled circle. Stamping a small picture is much cheaper than filling a path for every drop. */
export function dot(c: Ctx, x: number, y: number, r: number, color: string): void {
  let pic = dots.get(color);
  if (!pic) {
    pic = sprite(`dot-${color}`, 48, 48, 24, 24, 1, (d) => { circle(d, 0, 0, 23); d.fillStyle = color; d.fill(); });
    dots.set(color, pic);
  }
  stampAt(c, pic, x, y, r / 23);
}

const GLYPH = 40;
const glyphs = new Map<string, { pics: Sprite[]; wide: number[] }>();
/** A whole number in the same style as `label`, put together from pictures of the ten digits. */
export function digits(c: Ctx, text: string, x: number, y: number, size: number, color: string): void {
  let set = glyphs.get(color);
  if (!set) {
    const wide: number[] = [];
    const pics = Array.from({ length: 10 }, (_, i) => sprite(`digit-${i}-${color}`, GLYPH * 1.4, GLYPH * 1.6, GLYPH * 0.7, GLYPH * 0.8, 1, (d) => {
      label(d, String(i), 0, 0, GLYPH, color);
      wide.push(d.measureText(String(i)).width / GLYPH);
    }));
    set = { pics, wide };
    glyphs.set(color, set);
  }
  let total = 0;
  for (let i = 0; i < text.length; i++) total += set.wide[text.charCodeAt(i) - 48]! * size;
  let at = x - total / 2;
  for (let i = 0; i < text.length; i++) {
    const n = text.charCodeAt(i) - 48;
    const w = set.wide[n]! * size;
    stampAt(c, set.pics[n]!, at + w / 2, y, size / GLYPH);
    at += w;
  }
}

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
