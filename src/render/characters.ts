import { ENEMIES, type EnemyKind } from '../data/enemies.ts';
import { PALETTE } from '../data/palette.ts';
import type { Enemy } from '../game/types.ts';
import { box, circle, ink, line, noise, oval, poly, sprite, stamp, starPath, TAU, type Ctx, type Sprite } from './draw.ts';

const { ink: INK, white, pink, marigold, sky, violet, green, red } = PALETTE;
const DARK_HAIR = '#3A1D2E';
const SKINS = ['#DDA273', '#C68A58', '#EDBB8C', '#A86E45'] as const;
const CLOTH = '#FFFDF8';

type Hair = 'tuft' | 'pigtails' | 'cap' | 'quiff' | 'band' | 'messy' | 'bun';
export interface KidLook {
  skin: string;
  hair: Hair;
  accent: string;
  /** Body width compared with a small kid. */
  wide?: number;
  glasses?: 'sun' | 'goggles';
  moustache?: boolean;
  mouth?: 'grin' | 'smirk' | 'open';
  cloth?: string;
  hairColor?: string;
}

/**
 * One chunky sticker kid. Units: `u` is the body radius, the origin is the body centre,
 * feet stand at y = 0.9u and the head reaches about y = -1.9u.
 */
export function drawKid(c: Ctx, u: number, k: KidLook): void {
  const lw = Math.max(2, u * 0.13);
  const w = k.wide ?? 1;
  const cloth = k.cloth ?? CLOTH;
  const HAIR = k.hairColor ?? DARK_HAIR;

  // Kurta, with the team colour as a scarf and hem.
  c.beginPath();
  c.moveTo(-0.45 * u * w, -0.5 * u);
  c.quadraticCurveTo(-0.8 * u * w, 0, -0.72 * u * w, 0.72 * u);
  c.quadraticCurveTo(0, 0.88 * u, 0.72 * u * w, 0.72 * u);
  c.quadraticCurveTo(0.8 * u * w, 0, 0.45 * u * w, -0.5 * u);
  c.closePath();
  ink(c, cloth, lw);
  c.save();
  c.clip();
  c.fillStyle = 'rgba(42,18,48,.08)';
  c.fillRect(0.2 * u * w, -u, u * 2, u * 2);
  poly(c, [[-0.7 * u * w, -0.35 * u], [-0.35 * u * w, -0.6 * u], [0.75 * u * w, 0.5 * u], [0.55 * u * w, 0.8 * u]]);
  ink(c, k.accent, lw * 0.7);
  c.restore();
  line(c, 0, -0.2 * u, 0, 0.1 * u, lw * 0.6, 'rgba(42,18,48,.35)');

  const hy = -1.02 * u;
  const hr = 0.86 * u;
  if (k.hair === 'pigtails') {
    for (const s of [-1, 1]) {
      oval(c, s * 1.02 * u, hy + 0.25 * u, 0.24 * u, 0.46 * u, -s * 0.35);
      ink(c, HAIR, lw);
      circle(c, s * 0.86 * u, hy - 0.12 * u, 0.17 * u);
      ink(c, k.accent, lw * 0.8);
    }
  }
  if (k.hair === 'bun') {
    circle(c, 0, hy - 0.95 * u, 0.36 * u);
    ink(c, HAIR, lw);
  }
  for (const s of [-1, 1]) {
    circle(c, s * hr * 0.97, hy + 0.12 * u, 0.17 * u);
    ink(c, k.skin, lw * 0.8);
  }
  circle(c, 0, hy, hr);
  ink(c, k.skin, lw);

  // Hair sits on the head and follows its outline.
  c.save();
  circle(c, 0, hy, hr);
  c.clip();
  c.beginPath();
  if (k.hair === 'cap') c.rect(-u, hy - u, 2 * u, 0.62 * u);
  else {
    c.moveTo(-u, hy - u);
    c.lineTo(u, hy - u);
    c.lineTo(u, hy - 0.05 * u);
    c.quadraticCurveTo(0.72 * u, hy - 0.42 * u, 0.3 * u, hy - 0.36 * u);
    c.quadraticCurveTo(-0.3 * u, hy - 0.3 * u, -0.62 * u, hy - 0.4 * u);
    c.quadraticCurveTo(-0.8 * u, hy - 0.2 * u, -u, hy);
  }
  c.closePath();
  ink(c, k.hair === 'cap' ? k.accent : HAIR, lw * 0.8);
  if (k.hair === 'band') {
    c.fillStyle = k.accent;
    c.fillRect(-u, hy - 0.5 * u, 2 * u, 0.24 * u);
    line(c, -u, hy - 0.5 * u, u, hy - 0.5 * u, lw * 0.7);
    line(c, -u, hy - 0.26 * u, u, hy - 0.26 * u, lw * 0.7);
  }
  c.restore();
  circle(c, 0, hy, hr);
  ink(c, null, lw);

  if (k.hair === 'tuft') {
    poly(c, [[-0.2 * u, hy - 0.8 * u], [-0.32 * u, hy - 1.16 * u], [0, hy - 0.98 * u], [0.14 * u, hy - 1.26 * u], [0.26 * u, hy - 0.8 * u]]);
    ink(c, HAIR, lw);
  } else if (k.hair === 'messy') {
    poly(c, [
      [-0.72 * u, hy - 0.48 * u], [-0.98 * u, hy - 0.78 * u], [-0.52 * u, hy - 0.8 * u], [-0.5 * u, hy - 1.16 * u], [-0.1 * u, hy - 0.96 * u],
      [0.16 * u, hy - 1.28 * u], [0.32 * u, hy - 0.92 * u], [0.74 * u, hy - 1.02 * u], [0.62 * u, hy - 0.68 * u], [0.94 * u, hy - 0.52 * u], [0.3 * u, hy - 0.42 * u],
    ]);
    ink(c, HAIR, lw);
  } else if (k.hair === 'quiff') {
    c.beginPath();
    c.moveTo(-0.6 * u, hy - 0.62 * u);
    c.quadraticCurveTo(-0.3 * u, hy - 1.36 * u, 0.66 * u, hy - 1.06 * u);
    c.quadraticCurveTo(0.5 * u, hy - 0.72 * u, 0.66 * u, hy - 0.5 * u);
    c.closePath();
    ink(c, HAIR, lw);
  } else if (k.hair === 'cap') {
    box(c, -0.1 * u, hy - 0.5 * u, 1.15 * u, 0.22 * u, 0.1 * u);
    ink(c, k.accent, lw);
  }

  // Face looks slightly to the right; sprites are mirrored to face left.
  const ex = 0.12 * u;
  if (k.glasses) {
    const lens = k.glasses === 'sun' ? '#22142B' : '#BDEBFF';
    line(c, -0.8 * u, hy - 0.02 * u, 0.85 * u, hy - 0.02 * u, lw);
    for (const s of [-1, 1]) {
      box(c, ex + s * 0.36 * u - 0.28 * u, hy - 0.2 * u, 0.56 * u, 0.42 * u, 0.15 * u);
      ink(c, lens, lw);
      line(c, ex + s * 0.36 * u - 0.14 * u, hy + 0.06 * u, ex + s * 0.36 * u, hy - 0.1 * u, lw * 0.7, k.glasses === 'sun' ? '#8D6AA8' : white);
    }
  } else {
    for (const s of [-1, 1]) {
      oval(c, ex + s * 0.32 * u, hy + 0.02 * u, 0.16 * u, 0.21 * u);
      ink(c, white, lw * 0.6);
      circle(c, ex + s * 0.32 * u + 0.05 * u, hy + 0.05 * u, 0.09 * u);
      ink(c, INK, 0);
    }
    line(c, ex - 0.5 * u, hy - 0.26 * u, ex - 0.2 * u, hy - 0.2 * u, lw * 0.8);
    line(c, ex + 0.5 * u, hy - 0.26 * u, ex + 0.2 * u, hy - 0.2 * u, lw * 0.8);
  }
  for (const s of [-1, 1]) {
    oval(c, ex + s * 0.54 * u, hy + 0.34 * u, 0.13 * u, 0.08 * u);
    ink(c, 'rgba(240,80,80,.35)', 0);
  }
  if (k.moustache) {
    c.beginPath();
    c.moveTo(ex, hy + 0.28 * u);
    c.quadraticCurveTo(ex + 0.3 * u, hy + 0.2 * u, ex + 0.52 * u, hy + 0.4 * u);
    c.quadraticCurveTo(ex + 0.25 * u, hy + 0.46 * u, ex, hy + 0.36 * u);
    c.quadraticCurveTo(ex - 0.25 * u, hy + 0.46 * u, ex - 0.52 * u, hy + 0.4 * u);
    c.quadraticCurveTo(ex - 0.3 * u, hy + 0.2 * u, ex, hy + 0.28 * u);
    ink(c, HAIR, lw * 0.4);
  }
  c.beginPath();
  const my = hy + (k.moustache ? 0.52 : 0.4) * u;
  if (k.mouth === 'open') {
    c.arc(ex, my - 0.04 * u, 0.24 * u, 0, Math.PI);
    c.closePath();
    ink(c, '#8E2440', lw * 0.7);
  } else if (k.mouth === 'smirk') {
    c.moveTo(ex - 0.2 * u, my + 0.06 * u);
    c.quadraticCurveTo(ex + 0.1 * u, my + 0.12 * u, ex + 0.28 * u, my - 0.08 * u);
    ink(c, null, lw * 0.8);
  } else {
    c.arc(ex, my - 0.1 * u, 0.24 * u, 0.25, Math.PI - 0.25);
    ink(c, null, lw * 0.8);
  }
}

export const HERO: KidLook = { skin: SKINS[0], hair: 'messy', accent: pink, glasses: 'sun', mouth: 'smirk' };

const LOOKS: Record<Exclude<EnemyKind, 'scooty' | 'sock'>, KidLook> = {
  chhotu: { skin: SKINS[1], hair: 'tuft', accent: marigold, mouth: 'open' },
  pinky: { skin: SKINS[2], hair: 'pigtails', accent: violet, mouth: 'smirk' },
  bablu: { skin: SKINS[0], hair: 'cap', accent: sky, wide: 1.12 },
  bhai: { skin: SKINS[1], hair: 'quiff', accent: green, wide: 1.2, mouth: 'smirk' },
  pehelwan: { skin: SKINS[0], hair: 'band', accent: marigold, wide: 1.34, moustache: true },
  dabba: { skin: SKINS[3], hair: 'messy', accent: sky, mouth: 'open' },
};

function drawScooty(c: Ctx, u: number): void {
  const lw = Math.max(2, u * 0.11);
  for (const x of [-0.95, 0.95]) {
    circle(c, x * u, 0.68 * u, 0.36 * u); ink(c, INK, 0);
    circle(c, x * u, 0.68 * u, 0.15 * u); ink(c, white, 0);
  }
  c.save();
  c.translate(-0.42 * u, -0.35 * u);
  drawKid(c, u * 0.62, { skin: SKINS[2], hair: 'bun', accent: marigold, mouth: 'open' });
  c.translate(0.72 * u, 0.02 * u);
  drawKid(c, u * 0.62, { skin: SKINS[1], hair: 'pigtails', accent: red, glasses: 'sun', mouth: 'grin' });
  c.restore();
  c.beginPath();
  c.moveTo(-1.25 * u, 0.35 * u);
  c.quadraticCurveTo(-1.2 * u, -0.1 * u, -0.6 * u, -0.05 * u);
  c.lineTo(0.35 * u, 0.1 * u);
  c.lineTo(0.72 * u, -0.6 * u);
  c.lineTo(1.02 * u, -0.55 * u);
  c.quadraticCurveTo(1.05 * u, 0.2 * u, 1.3 * u, 0.5 * u);
  c.lineTo(0.7 * u, 0.62 * u);
  c.lineTo(-0.65 * u, 0.62 * u);
  c.closePath();
  ink(c, red, lw);
  line(c, 0.6 * u, -0.72 * u, 1.05 * u, -0.72 * u, lw * 1.6);
  circle(c, 1.05 * u, -0.38 * u, 0.13 * u); ink(c, '#FFF2B0', lw * 0.7);
  line(c, -0.9 * u, 0.2 * u, 0.2 * u, 0.3 * u, lw * 0.8, 'rgba(255,255,255,.7)');
}

function drawSock(c: Ctx, u: number): void {
  const lw = 2.4;
  c.beginPath();
  c.moveTo(-0.6 * u, -1.5 * u);
  c.lineTo(0.35 * u, -1.5 * u);
  c.lineTo(0.35 * u, -0.1 * u);
  c.quadraticCurveTo(1.35 * u, 0, 1.25 * u, 0.6 * u);
  c.quadraticCurveTo(1.1 * u, 0.95 * u, 0.2 * u, 0.85 * u);
  c.quadraticCurveTo(-0.65 * u, 0.8 * u, -0.6 * u, -0.2 * u);
  c.closePath();
  ink(c, white, lw);
  box(c, -0.72 * u, -1.75 * u, 1.2 * u, 0.4 * u, 3); ink(c, sky, lw);
  for (const x of [-0.25, 0.12]) { circle(c, x * u, -0.75 * u, 0.13 * u); ink(c, INK, 0); }
}

const COLORS = [pink, marigold, green, violet, sky];

/** Splashes clipped to whatever has been drawn already. */
function stains(c: Ctx, u: number, level: number, seed: number): void {
  if (level <= 0) return;
  c.globalCompositeOperation = 'source-atop';
  const r = noise(seed + 3);
  if (level >= 5) {
    c.globalAlpha = 0.62;
    c.fillStyle = pink;
    c.fillRect(-4 * u, -4 * u, 8 * u, 8 * u);
    c.globalAlpha = 0.9;
  }
  const n = level >= 5 ? 12 : level * 3;
  for (let i = 0; i < n; i++) {
    circle(c, (r() - 0.5) * 2 * u, (r() - 0.72) * 2.7 * u, (0.12 + r() * 0.2) * u);
    c.fillStyle = level >= 5 ? COLORS[i % 5]! : pink;
    c.fill();
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}

/** `stain` 0 to 4 while fighting, 5 for a fully coloured, happy kid. */
export function enemySprite(kind: EnemyKind, r: number, stain: number, flash: boolean): Sprite {
  const base = Math.round(r);
  const key = `e-${kind}-${base}-${flash ? 'f' : stain}`;
  const s = base * 5;
  return sprite(key, s, s, s / 2, s * 0.62, 2, (c) => {
    if (kind === 'scooty') drawScooty(c, base);
    else if (kind === 'sock') drawSock(c, base);
    else drawKid(c, base, LOOKS[kind]);
    if (flash) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = white;
      c.fillRect(-s, -s, 2 * s, 2 * s);
      c.globalCompositeOperation = 'source-over';
    } else stains(c, base, stain, kind.length + base);
  });
}

export function shadow(c: Ctx, x: number, y: number, rx: number, alpha = 0.2): void {
  oval(c, x, y, rx, rx * 0.38);
  c.fillStyle = `rgba(42,18,48,${alpha})`;
  c.fill();
}

function feet(c: Ctx, u: number, phase: number, color: string): void {
  for (const s of [-1, 1]) {
    const k = Math.sin(phase + (s > 0 ? Math.PI : 0));
    oval(c, s * 0.34 * u + k * 0.12 * u, 0.86 * u - Math.max(0, k) * 0.24 * u, 0.25 * u, 0.17 * u);
    ink(c, color, Math.max(1.6, u * 0.1));
  }
}

/** Big plastic water toy held by shooters. */
function blaster(c: Ctx, len: number, color: string): void {
  box(c, -len * 0.25, -len * 0.16, len * 0.75, len * 0.32, len * 0.1); ink(c, color, 2.4);
  box(c, len * 0.5, -len * 0.09, len * 0.3, len * 0.18, 2); ink(c, white, 2.2);
  circle(c, len * 0.05, -len * 0.26, len * 0.18); ink(c, '#BDEBFF', 2.2);
}

export function drawEnemy(c: Ctx, e: Enemy, time: number): void {
  const def = ENEMIES[e.kind];
  const u = e.r;
  const left = Math.cos(e.face) < 0;
  const phase = time * (7 + e.speed * 0.05) + e.id;
  const moving = e.stun <= 0;
  const bob = moving ? Math.abs(Math.sin(phase)) * u * 0.14 : 0;

  shadow(c, e.x, e.y + u * 0.9, u * (1 - e.lift / 300) * 0.95);
  c.save();
  c.translate(e.x, e.y - e.lift);
  if (e.kind !== 'scooty' && e.kind !== 'sock') feet(c, u, moving ? phase : 0, SKINS[1]);
  if (e.state === 1) c.translate(Math.sin(time * 70) * 2, 0);
  c.save();
  c.translate(0, u * 0.9);
  const sq = moving ? Math.sin(phase * 2) * 0.045 : Math.sin(time * 24) * 0.05;
  c.rotate(moving ? Math.sin(phase) * 0.07 : 0);
  c.scale((left ? -1 : 1) * (1 + sq), 1 - sq);
  c.translate(0, -u * 0.9 - bob);
  stamp(c, enemySprite(e.kind, u, e.stains, e.flash > 0));
  c.restore();

  if (e.kind === 'pinky' || e.kind === 'bhai') {
    c.save();
    c.translate(0, u * 0.15 - bob);
    c.rotate(e.face);
    c.translate(u * 0.55, 0);
    if (left) c.scale(1, -1);
    blaster(c, u * (e.kind === 'bhai' ? 1.15 : 1.05), def.color);
    c.restore();
  } else if (e.kind === 'bablu') {
    const ready = Math.max(0, 1 - e.cd / def.every);
    circle(c, (left ? -1 : 1) * u * 0.7, -u * 0.1 - bob, u * (0.3 + 0.3 * ready));
    ink(c, def.color, 2.4);
  } else if (e.kind === 'dabba') {
    // The bucket always faces the way it blocks.
    c.save();
    c.translate(Math.cos(e.face) * u * 0.85, Math.sin(e.face) * u * 0.5 - u * 0.05);
    const wide = 0.5 + 0.5 * Math.abs(Math.sin(e.face));
    c.scale(0.55 + 0.45 * wide, 1);
    poly(c, [[-0.72 * u, -0.7 * u], [0.72 * u, -0.7 * u], [0.55 * u, 0.7 * u], [-0.55 * u, 0.7 * u]]);
    ink(c, e.flash > 0 ? white : def.color, 3);
    line(c, -0.66 * u, -0.35 * u, 0.66 * u, -0.35 * u, 3, 'rgba(255,255,255,.75)');
    c.restore();
  }
  if (e.elite) {
    c.save();
    c.translate(0, -u * 2.15 - bob);
    poly(c, [[-0.55 * u, 0.2 * u], [-0.62 * u, -0.4 * u], [-0.25 * u, -0.1 * u], [0, -0.55 * u], [0.25 * u, -0.1 * u], [0.62 * u, -0.4 * u], [0.55 * u, 0.2 * u]]);
    ink(c, '#FFC933', 2.6);
    c.restore();
  }
  if (e.stun > 0) dizzy(c, 0, -u * 2, u, time);
  c.restore();
  if (e.elite || u > 25) {
    // Big kids show how much is left.
    const w = u * 1.7;
    box(c, e.x - w / 2, e.y - u * 2.35 - e.lift - (e.elite ? u * 0.5 : 0), w, 6, 3);
    ink(c, 'rgba(255,255,255,.9)', 2);
    box(c, e.x - w / 2 + 1, e.y - u * 2.35 - e.lift - (e.elite ? u * 0.5 : 0) + 1, Math.max(0, (w - 2) * (e.hp / e.maxHp)), 4, 2);
    c.fillStyle = def.color;
    c.fill();
  }
}

export function dizzy(c: Ctx, x: number, y: number, r: number, time: number): void {
  for (let i = 0; i < 3; i++) {
    const a = time * 5 + (i / 3) * TAU;
    starPath(c, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.25, Math.max(4, r * 0.2));
    ink(c, '#FFC933', 1.8);
  }
}

export function drawHero(
  c: Ctx, x: number, y: number, u: number, o: { walk: number; speed: number; left: boolean; time: number; hurt: number; stain: number; hop?: number },
): void {
  const run = Math.min(1, o.speed / 200);
  const bob = Math.abs(Math.sin(o.walk)) * 3.4 * run;
  shadow(c, x, y + u * 0.9, u, 0.26);
  c.save();
  c.translate(x, y - (o.hop ?? 0));
  feet(c, u, o.walk, pink);
  c.translate(0, u * 0.9);
  const breathe = Math.sin(o.time * 4) * 0.02;
  const sq = Math.sin(o.walk * 2) * 0.05 * run + breathe;
  c.rotate((o.left ? -1 : 1) * 0.09 * run + Math.sin(o.walk) * 0.05 * run);
  c.scale((o.left ? -1 : 1) * (1 + sq), 1 - sq);
  c.translate(0, -u * 0.9 - bob);
  const s = u * 5;
  const level = Math.max(0, Math.min(4, o.stain));
  stamp(c, sprite(`hero-${u}-${o.hurt > 0 ? 'f' : level}`, s, s, s / 2, s * 0.62, 3, (d) => {
    drawKid(d, u, HERO);
    if (o.hurt > 0) {
      d.globalCompositeOperation = 'source-atop';
      d.fillStyle = 'rgba(255,120,120,.75)';
      d.fillRect(-s, -s, 2 * s, 2 * s);
      d.globalCompositeOperation = 'source-over';
    } else if (level > 0) {
      // Enemy colours pile up on the white kurta as HP drops.
      d.globalCompositeOperation = 'source-atop';
      const r = noise(level + 11);
      for (let i = 0; i < level * 4; i++) {
        circle(d, (r() - 0.5) * 2 * u, (r() - 0.66) * 2.6 * u, (0.12 + r() * 0.2) * u);
        d.fillStyle = [marigold, sky, green, violet][i % 4]!;
        d.fill();
      }
      d.globalCompositeOperation = 'source-over';
    }
  }));
  c.restore();
}

/** Coloured-in kid celebrating, used after defeats and in the ending. */
export function drawDancer(c: Ctx, kind: EnemyKind, r: number, x: number, y: number, t: number, running: boolean, left: boolean, colored = true): void {
  shadow(c, x, y + r * 0.9, r * 0.9);
  c.save();
  c.translate(x, y + r * 0.9);
  const hop = Math.abs(Math.sin(t * (running ? 13 : 9))) * r * (running ? 0.35 : 0.7);
  c.translate(0, -hop);
  c.rotate(running ? (left ? -0.18 : 0.18) : Math.sin(t * 9) * 0.28);
  c.scale((left ? -1 : 1) * (1 + Math.sin(t * 18) * 0.06), 1 - Math.sin(t * 18) * 0.06);
  c.translate(0, -r * 0.9);
  stamp(c, enemySprite(kind, r, colored ? 5 : 0, false));
  c.restore();
}
