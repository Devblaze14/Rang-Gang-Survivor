import { ELITE, ENEMIES, ENEMY_RADIUS, type EnemyKind } from '../data/enemies.ts';
import { PALETTE } from '../data/palette.ts';
import type { Enemy } from '../game/types.ts';
import type { HeroId } from '../data/heroes.ts';
import { box, circle, ink, line, noise, oval, poly, sprite, stamp, stampAt, starPath, sticker, TAU, type Ctx, type Sprite } from './draw.ts';

const { ink: INK, white, pink, marigold, sky, violet, green, red } = PALETTE;
const DARK_HAIR = '#3A1D2E';
const SKINS = ['#DDA273', '#C68A58', '#EDBB8C', '#A86E45'] as const;
const CLOTH = '#FFFDF8';

type Hair = 'tuft' | 'pigtails' | 'cap' | 'quiff' | 'band' | 'messy' | 'bun' | 'ponytail' | 'curls' | 'none';
type Outfit = 'kurta' | 'dress' | 'jacket' | 'singlet' | 'overalls';
type Extra = (c: Ctx, u: number, lw: number) => void;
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
  outfit?: Outfit;
  /** Size of the head, and how much longer the body is than a small kid's (in body radii). */
  head?: number;
  tall?: number;
  arms?: 'down' | 'up' | 'flex' | 'front';
  /** Things worn or carried: behind the body, in front of it, and on the head (drawn around the head's middle). */
  behind?: Extra;
  front?: Extra;
  hat?: Extra;
}

/** Arms are what makes a pose readable at this size. `x` is the shoulder. */
function drawArms(c: Ctx, u: number, k: KidLook, x: number, y: number, lw: number): void {
  const sleeve = k.outfit === 'singlet' ? k.skin : k.outfit === 'jacket' || k.outfit === 'overalls' ? k.accent : (k.cloth ?? CLOTH);
  const thick = (k.outfit === 'singlet' ? 0.46 : 0.3) * u;
  for (const s of [-1, 1]) {
    // Shoulder, elbow, hand.
    const [ex, ey, hx, hy] = k.arms === 'up' ? [0.5, -0.1, 0.62, -0.62] : k.arms === 'flex' ? [0.62, 0.12, 0.6, -0.6] : k.arms === 'front' ? [0.3, 0.42, -0.1, 0.5] : [0.22, 0.36, 0.2, 0.66];
    const path = (): void => {
      c.beginPath();
      c.moveTo(s * x, y);
      c.quadraticCurveTo(s * (x + ex * u), y + ey * u, s * (x + hx * u), y + hy * u);
    };
    path(); ink(c, null, thick + lw * 1.7);
    path(); ink(c, null, thick, sleeve);
    circle(c, s * (x + hx * u), y + hy * u, thick * 0.62);
    ink(c, k.skin, lw * 0.8);
  }
}

function drawBody(c: Ctx, u: number, k: KidLook, w: number, top: number, lw: number): void {
  const cloth = k.cloth ?? CLOTH;
  c.beginPath();
  if (k.outfit === 'dress') {
    // Narrow at the neck, a wide bell at the hem.
    c.moveTo(-0.36 * u * w, top);
    c.quadraticCurveTo(-0.5 * u * w, 0.1 * u, -1.12 * u * w, 0.66 * u);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo((-0.84 + i * 0.56) * u * w, 0.98 * u, (-0.56 + i * 0.56) * u * w, 0.7 * u);
    c.quadraticCurveTo(0.5 * u * w, 0.1 * u, 0.36 * u * w, top);
    c.closePath();
    ink(c, k.accent, lw);
    line(c, -0.86 * u * w, 0.5 * u, 0.86 * u * w, 0.5 * u, lw, 'rgba(255,255,255,.75)');
    return;
  }
  if (k.outfit === 'singlet') {
    // All shoulders.
    c.moveTo(-0.95 * u * w, top + 0.05 * u);
    c.quadraticCurveTo(-1.02 * u * w, 0.15 * u, -0.5 * u * w, 0.72 * u);
    c.quadraticCurveTo(0, 0.86 * u, 0.5 * u * w, 0.72 * u);
    c.quadraticCurveTo(1.02 * u * w, 0.15 * u, 0.95 * u * w, top + 0.05 * u);
    c.quadraticCurveTo(0, top - 0.25 * u, -0.95 * u * w, top + 0.05 * u);
    c.closePath();
    ink(c, k.skin, lw);
    c.save();
    c.clip();
    poly(c, [[-0.62 * u * w, top - 0.3 * u], [-0.36 * u * w, top - 0.3 * u], [-0.2 * u * w, 0.02 * u], [0.2 * u * w, 0.02 * u], [0.36 * u * w, top - 0.3 * u], [0.62 * u * w, top - 0.3 * u], [0.72 * u * w, u], [-0.72 * u * w, u]]);
    ink(c, k.accent, lw * 0.8);
    box(c, -u * w, 0.34 * u, 2 * u * w, 0.22 * u, 0);
    ink(c, CLOTH, lw * 0.7);
    c.restore();
    return;
  }
  c.moveTo(-0.45 * u * w, top);
  c.quadraticCurveTo(-0.8 * u * w, 0, -0.72 * u * w, 0.72 * u);
  c.quadraticCurveTo(0, 0.88 * u, 0.72 * u * w, 0.72 * u);
  c.quadraticCurveTo(0.8 * u * w, 0, 0.45 * u * w, top);
  c.closePath();
  ink(c, k.outfit === 'jacket' ? k.accent : cloth, lw);
  c.save();
  c.clip();
  if (k.outfit === 'jacket') {
    // An open jacket over a white shirt.
    poly(c, [[-0.2 * u, top - 0.1 * u], [0.3 * u, top - 0.1 * u], [0.34 * u, u], [-0.1 * u, u]]);
    ink(c, CLOTH, lw * 0.8);
  } else if (k.outfit === 'overalls') {
    box(c, -u * w, 0.08 * u, 2 * u * w, u, 0);
    ink(c, k.accent, lw * 0.8);
    for (const s of [-1, 1]) line(c, s * 0.34 * u * w, top, s * 0.3 * u * w, 0.12 * u, lw * 1.7, k.accent);
    for (const s of [-1, 1]) { circle(c, s * 0.3 * u * w, 0.16 * u, 0.09 * u); ink(c, '#FFC933', lw * 0.5); }
  }
  c.fillStyle = 'rgba(42,18,48,.08)';
  c.fillRect(0.2 * u * w, -2 * u, u * 2, u * 3);
  if (!k.outfit || k.outfit === 'kurta') {
    // The team colour as a scarf and hem.
    poly(c, [[-0.7 * u * w, top + 0.15 * u], [-0.35 * u * w, top - 0.1 * u], [0.75 * u * w, 0.5 * u], [0.55 * u * w, 0.8 * u]]);
    ink(c, k.accent, lw * 0.7);
  }
  c.restore();
  if (!k.outfit || k.outfit === 'kurta') line(c, 0, -0.2 * u, 0, 0.1 * u, lw * 0.6, 'rgba(42,18,48,.35)');
}

/**
 * One chunky sticker kid. Units: `u` is the body radius, the origin is the body centre,
 * feet stand at y = 0.9u and the head reaches about y = -1.9u.
 */
export function drawKid(c: Ctx, u: number, k: KidLook): void {
  const lw = Math.max(2, u * 0.13);
  const w = k.wide ?? 1;
  const HAIR = k.hairColor ?? DARK_HAIR;
  const top = -(0.5 + (k.tall ?? 0)) * u;

  k.behind?.(c, u, lw);
  drawBody(c, u, k, w, top, lw);
  if (k.arms) drawArms(c, u, k, (k.outfit === 'singlet' ? 0.86 : k.outfit === 'dress' ? 0.3 : 0.48) * u * w, top + 0.22 * u, lw);
  k.front?.(c, u, lw);
  c.save();
  // The head grows and moves from the neck.
  c.translate(0, top + 0.2 * u);
  c.scale(k.head ?? 1, k.head ?? 1);
  c.translate(0, 0.3 * u);
  drawHead(c, u, k, HAIR, lw);
  c.restore();
}

function drawHead(c: Ctx, u: number, k: KidLook, HAIR: string, lw: number): void {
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
  if (k.hair === 'ponytail') {
    c.beginPath();
    c.moveTo(-0.5 * u, hy - 0.62 * u);
    c.quadraticCurveTo(-1.7 * u, hy - 0.95 * u, -1.5 * u, hy + 0.34 * u);
    c.quadraticCurveTo(-1.16 * u, hy + 0.1 * u, -0.7 * u, hy - 0.05 * u);
    c.closePath();
    ink(c, HAIR, lw);
  }
  if (k.hair === 'curls') {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1 + i / 6);
      circle(c, Math.cos(a) * 0.82 * u, hy - 0.12 * u + Math.sin(a) * 0.8 * u, 0.3 * u);
      ink(c, HAIR, lw);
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
  if (k.hair === 'none') c.rect(0, 0, 0, 0);
  else if (k.hair === 'cap') c.rect(-u, hy - u, 2 * u, 0.62 * u);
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
  if (k.hair === 'band' || k.hair === 'ponytail') {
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

  k.hat?.(c, u, lw);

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

const LOOKS: Record<Exclude<EnemyKind, 'scooty' | 'sock' | 'gold'>, KidLook> = {
  // Smallest: all head, a party hat and arms in the air.
  chhotu: {
    skin: SKINS[1], hair: 'tuft', accent: marigold, mouth: 'open', head: 1.12, arms: 'up',
    hat(c, u, lw) {
      poly(c, [[-0.5 * u, -1.62 * u], [0.1 * u, -2.75 * u], [0.52 * u, -1.68 * u]]); ink(c, marigold, lw);
      line(c, -0.3 * u, -2.0 * u, 0.36 * u, -2.06 * u, lw * 1.5, white);
      circle(c, 0.1 * u, -2.75 * u, 0.2 * u); ink(c, red, lw * 0.8);
    },
  },
  // A bell: wide dress, wide pigtails.
  pinky: { skin: SKINS[2], hair: 'pigtails', accent: violet, mouth: 'smirk', outfit: 'dress' },
  // Round, with the next balloons tied to the back.
  bablu: {
    skin: SKINS[0], hair: 'cap', accent: sky, wide: 1.5, outfit: 'overalls', arms: 'down', mouth: 'grin',
    behind(c, u, lw) {
      for (const [x, y, col] of [[-1.35, -1.5, red], [-0.75, -2.25, green], [-1.5, -2.45, marigold]] as const) {
        line(c, -0.5 * u, 0, x * u, (y + 0.4) * u, lw * 0.7);
        oval(c, x * u, y * u, 0.42 * u, 0.5 * u); ink(c, col, lw);
        oval(c, (x - 0.14) * u, (y - 0.18) * u, 0.08 * u, 0.15 * u, 0.5); ink(c, 'rgba(255,255,255,.85)', 0);
      }
    },
  },
  // Tall and narrow, collar up.
  bhai: {
    skin: SKINS[1], hair: 'quiff', accent: green, tall: 0.42, head: 0.88, mouth: 'smirk', glasses: 'sun', outfit: 'jacket', arms: 'down',
    front(c, u, lw) {
      for (const s of [-1, 1]) { poly(c, [[s * 0.12 * u, -0.62 * u], [s * 0.74 * u, -1.16 * u], [s * 0.56 * u, -0.5 * u]]); ink(c, green, lw); }
      c.beginPath(); c.arc(0.05 * u, -0.6 * u, 0.32 * u, 0.3, Math.PI - 0.3); ink(c, null, lw * 1.5, '#FFC933');
    },
  },
  // A wall of shoulders under a small head.
  pehelwan: { skin: SKINS[0], hair: 'band', accent: red, wide: 1.36, moustache: true, head: 0.7, outfit: 'singlet', arms: 'flex' },
  // The second bucket is the helmet.
  dabba: {
    skin: SKINS[3], hair: 'none', accent: sky, mouth: 'open', arms: 'down',
    hat(c, u, lw) {
      poly(c, [[-0.98 * u, -1.24 * u], [-0.72 * u, -2.3 * u], [0.72 * u, -2.3 * u], [0.98 * u, -1.24 * u]]); ink(c, sky, lw);
      line(c, -0.84 * u, -1.72 * u, 0.84 * u, -1.72 * u, lw * 1.3, white);
      c.beginPath(); c.arc(0, -1.2 * u, 0.98 * u, 0.16, 0.72); ink(c, null, lw * 0.9);
      c.beginPath(); c.arc(0, -1.2 * u, 0.98 * u, Math.PI - 0.72, Math.PI - 0.16); ink(c, null, lw * 0.9);
    },
  },
};

type Feet = 'shoes' | 'skates' | 'none';
interface HeroLook { feet: Feet; shoe: string; draw: (c: Ctx, u: number) => void }

const kid = (k: KidLook) => (c: Ctx, u: number): void => drawKid(c, u, k);

const CHINTU: KidLook = { skin: SKINS[0], hair: 'messy', accent: pink, glasses: 'sun', mouth: 'smirk', arms: 'down' };

const TARA: KidLook = {
  skin: SKINS[3], hair: 'ponytail', accent: marigold, mouth: 'grin', outfit: 'jacket', arms: 'up', wide: 0.9,
  // The scarf flies behind.
  behind(c, u, lw) {
    c.beginPath();
    c.moveTo(-0.1 * u, -0.62 * u);
    c.quadraticCurveTo(-1.1 * u, -0.9 * u, -1.5 * u, -0.3 * u);
    c.quadraticCurveTo(-1.8 * u, 0, -2.25 * u, -0.25 * u);
    c.lineTo(-2.1 * u, 0.3 * u);
    c.quadraticCurveTo(-1.5 * u, 0.5 * u, -1.2 * u, 0.02 * u);
    c.quadraticCurveTo(-0.9 * u, -0.4 * u, 0, -0.2 * u);
    c.closePath();
    ink(c, pink, lw);
    line(c, -2.02 * u, -0.1 * u, -1.94 * u, 0.24 * u, lw, white);
  },
  front(c, u, lw) {
    box(c, -0.52 * u, -0.66 * u, 1.04 * u, 0.34 * u, 0.16 * u); ink(c, pink, lw);
  },
};

const DHOLU: KidLook = {
  skin: SKINS[1], hair: 'curls', accent: green, wide: 1.55, mouth: 'open', outfit: 'kurta', cloth: '#FFF1C9',
  front(c, u, lw) {
    // The drum sits on the belly, both sticks ready.
    line(c, -0.8 * u, -0.5 * u, -0.5 * u, 0.1 * u, lw * 1.4, INK);
    line(c, 0.8 * u, -0.5 * u, 0.5 * u, 0.1 * u, lw * 1.4, INK);
    box(c, -0.92 * u, -0.12 * u, 1.84 * u, 0.94 * u, 0.36 * u); ink(c, red, lw);
    c.beginPath();
    for (let i = 0; i < 7; i++) c.lineTo((-0.6 + i * 0.2) * u, (i % 2 ? 0.7 : 0.02) * u);
    ink(c, null, lw * 0.8, '#FFC933');
    for (const s of [-1, 1]) {
      oval(c, s * 0.92 * u, 0.35 * u, 0.24 * u, 0.5 * u); ink(c, white, lw);
      line(c, s * 1.5 * u, -0.5 * u, s * 1.02 * u, 0.2 * u, lw * 2.4);
      line(c, s * 1.5 * u, -0.5 * u, s * 1.02 * u, 0.2 * u, lw * 1.1, '#E9C48E');
      circle(c, s * 1.42 * u, -0.32 * u, 0.2 * u); ink(c, SKINS[1], lw * 0.8);
    }
  },
};

const BIJLI: KidLook = {
  skin: SKINS[2], hair: 'pigtails', accent: sky, mouth: 'grin', outfit: 'overalls', arms: 'down', cloth: '#FFE27A', hairColor: '#6A2C1E',
  behind(c, u, lw) {
    for (const s of [-1, 1]) {
      box(c, s * 0.62 * u - 0.34 * u, -1.2 * u, 0.68 * u, 1.6 * u, 0.3 * u); ink(c, s < 0 ? pink : sky, lw);
      box(c, s * 0.62 * u - 0.14 * u, -1.42 * u, 0.28 * u, 0.26 * u, 2); ink(c, '#C9C3D1', lw * 0.8);
    }
  },
  hat(c, u, lw) {
    // Goggles pushed up on the forehead.
    line(c, -0.86 * u, -1.42 * u, 0.86 * u, -1.42 * u, lw * 2.2);
    for (const s of [-1, 1]) { circle(c, (0.08 + s * 0.35) * u, -1.5 * u, 0.32 * u); ink(c, '#BDEBFF', lw * 1.2); line(c, (s * 0.35 - 0.04) * u, -1.44 * u, (s * 0.35 + 0.12) * u, -1.62 * u, lw * 0.7, white); }
  },
};

const NANI: KidLook = {
  skin: SKINS[2], hair: 'bun', hairColor: '#F2EEF4', accent: violet, mouth: 'grin', cloth: '#C9A6FF',
  hat(c, u, lw) {
    // Thin round reading glasses, drawn under the face's own eyes.
    for (const s of [-1, 1]) { circle(c, (0.12 + s * 0.34) * u, -0.98 * u, 0.3 * u); ink(c, 'rgba(255,255,255,.75)', lw * 0.8, violet); }
  },
};

function drawNani(c: Ctx, u: number): void {
  const lw = Math.max(2, u * 0.13);
  c.save();
  c.translate(-0.3 * u, -0.5 * u);
  c.scale(0.86, 0.86);
  drawKid(c, u, NANI);
  c.restore();
  for (const x of [-0.86, 0.98]) { circle(c, x * u, 0.7 * u, 0.32 * u); ink(c, INK, 0); circle(c, x * u, 0.7 * u, 0.13 * u); ink(c, white, 0); }
  c.beginPath();
  c.moveTo(-1.28 * u, 0.42 * u);
  c.quadraticCurveTo(-1.3 * u, -0.12 * u, -0.7 * u, -0.08 * u);
  c.lineTo(0.2 * u, 0);
  c.quadraticCurveTo(0.36 * u, 0.34 * u, 0.56 * u, 0.3 * u);
  c.lineTo(0.82 * u, -0.7 * u);
  c.lineTo(1.12 * u, -0.66 * u);
  c.quadraticCurveTo(1.12 * u, 0.1 * u, 1.36 * u, 0.46 * u);
  c.lineTo(0.7 * u, 0.66 * u);
  c.lineTo(-0.6 * u, 0.66 * u);
  c.closePath();
  ink(c, violet, lw);
  line(c, -0.96 * u, 0.14 * u, 0, 0.2 * u, lw, 'rgba(255,255,255,.75)');
  line(c, 0.6 * u, -0.8 * u, 1.14 * u, -0.8 * u, lw * 1.9);
  circle(c, 1.12 * u, -0.42 * u, 0.15 * u); ink(c, '#FFF2B0', lw * 0.8);
  // The whistle: exhaust in pink.
  for (const [x, y, q] of [[-1.55, 0.35, 0.15], [-1.85, 0.2, 0.2]] as const) { circle(c, x * u, y * u, q * u); ink(c, pink, lw * 0.7); }
}

function drawBubbles(c: Ctx, u: number): void {
  const lw = Math.max(2, u * 0.13);
  // Little rubber gloves.
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * 0.95 * u, -0.5 * u); c.quadraticCurveTo(s * 1.45 * u, -0.5 * u, s * 1.4 * u, -1.05 * u);
    ink(c, null, 0.42 * u);
    c.beginPath(); c.moveTo(s * 0.95 * u, -0.5 * u); c.quadraticCurveTo(s * 1.45 * u, -0.5 * u, s * 1.4 * u, -1.05 * u);
    ink(c, null, 0.22 * u, '#C9D6E2');
    circle(c, s * 1.4 * u, -1.15 * u, 0.26 * u); ink(c, marigold, lw);
  }
  box(c, -1.02 * u, -1.72 * u, 2.04 * u, 2.44 * u, 0.36 * u); ink(c, white, lw);
  c.save();
  c.clip();
  c.fillStyle = green;
  c.fillRect(-1.1 * u, -1.8 * u, 2.2 * u, 0.56 * u);
  c.fillStyle = 'rgba(42,18,48,.08)';
  c.fillRect(0.72 * u, -2 * u, u, 3 * u);
  c.restore();
  line(c, -1.02 * u, -1.24 * u, 1.02 * u, -1.24 * u, lw * 0.8);
  circle(c, -0.62 * u, -1.5 * u, 0.15 * u); ink(c, '#FFC933', lw * 0.7);
  box(c, 0.02 * u, -1.61 * u, 0.7 * u, 0.22 * u, 0.1 * u); ink(c, white, lw * 0.7);
  // The door is the face, half full of pink water.
  circle(c, 0, -0.32 * u, 0.8 * u); ink(c, '#C9D6E2', lw);
  circle(c, 0, -0.32 * u, 0.62 * u); ink(c, '#DFF4FF', lw * 0.8);
  c.save();
  c.clip();
  c.beginPath(); c.moveTo(-u, 0); c.quadraticCurveTo(-0.3 * u, -0.26 * u, 0, -0.04 * u); c.quadraticCurveTo(0.4 * u, 0.16 * u, u, -0.1 * u); c.lineTo(u, u); c.lineTo(-u, u); c.closePath();
  ink(c, pink, lw * 0.6);
  c.restore();
  for (const s of [-1, 1]) {
    oval(c, (0.08 + s * 0.24) * u, -0.46 * u, 0.11 * u, 0.17 * u); ink(c, INK, 0);
    circle(c, (0.11 + s * 0.24) * u, -0.52 * u, 0.045 * u); ink(c, white, 0);
  }
  c.beginPath(); c.arc(0.08 * u, -0.28 * u, 0.2 * u, 0.2, Math.PI - 0.2); ink(c, null, lw * 0.8);
}

export const HERO_LOOKS: Record<HeroId, HeroLook> = {
  chintu: { feet: 'shoes', shoe: pink, draw: kid(CHINTU) },
  tara: { feet: 'skates', shoe: marigold, draw: kid(TARA) },
  dholu: { feet: 'shoes', shoe: red, draw: kid(DHOLU) },
  bijli: { feet: 'shoes', shoe: sky, draw: kid(BIJLI) },
  nani: { feet: 'none', shoe: violet, draw: drawNani },
  bubbles: { feet: 'shoes', shoe: green, draw: drawBubbles },
};

/** The golden balloon of the chase event, with a face that is enjoying itself. */
function drawGold(c: Ctx, u: number): void {
  const lw = Math.max(2, u * 0.12);
  c.beginPath(); c.moveTo(0, 0.1 * u); c.quadraticCurveTo(-0.4 * u, 0.5 * u, 0, 0.75 * u); c.quadraticCurveTo(0.3 * u, 0.9 * u, 0, 1.05 * u); ink(c, null, lw * 0.8);
  poly(c, [[-0.22 * u, 0.22 * u], [0, -0.04 * u], [0.22 * u, 0.22 * u]]); ink(c, '#FFC933', lw);
  oval(c, 0, -0.95 * u, 0.95 * u, 1.05 * u); ink(c, '#FFC933', lw);
  oval(c, -0.4 * u, -1.45 * u, 0.16 * u, 0.3 * u, 0.6); ink(c, 'rgba(255,255,255,.9)', 0);
  for (const s of [-1, 1]) { oval(c, (0.14 + s * 0.3) * u, -1.02 * u, 0.12 * u, 0.2 * u); ink(c, INK, 0); circle(c, (0.18 + s * 0.3) * u, -1.09 * u, 0.05 * u); ink(c, white, 0); }
  c.beginPath(); c.arc(0.14 * u, -0.78 * u, 0.28 * u, 0.1, Math.PI - 0.1); c.closePath(); ink(c, '#8E2440', lw * 0.7);
}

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

function flashOver(c: Ctx, s: number, color: string): void {
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = color;
  c.fillRect(-s, -s, 2 * s, 2 * s);
  c.globalCompositeOperation = 'source-over';
}

/** Looked up for every kid in every frame, so the key is a number. */
const enemySprites = {} as Record<EnemyKind, Map<number, Sprite>>;

/** `stain` 0 to 4 while fighting, 5 for a fully coloured, happy kid. */
export function enemySprite(kind: EnemyKind, r: number, stain: number, flash: boolean): Sprite {
  const base = Math.round(r);
  const look = flash ? 6 : stain;
  const set = (enemySprites[kind] ??= new Map());
  const hit = set.get(base * 8 + look);
  if (hit) return hit;
  const s = base * 6;
  const made = sticker(`e-${kind}-${base}-${look}`, s, s, s / 2, s * 0.66, Math.min(2, 64 / base), Math.max(1.6, base * 0.09), (c) => {
    if (kind === 'scooty') drawScooty(c, base);
    else if (kind === 'sock') drawSock(c, base);
    else if (kind === 'gold') drawGold(c, base);
    else drawKid(c, base, LOOKS[kind]);
    if (flash) flashOver(c, s, white);
    else if (kind !== 'gold') stains(c, base, stain, kind.length + base);
  });
  set.set(base * 8 + look, made);
  return made;
}

export function shadow(c: Ctx, x: number, y: number, rx: number, alpha = 0.2): void {
  const pic = sprite('shadow', 128, 50, 64, 25, 1, (d) => { oval(d, 0, 0, 63, 24); d.fillStyle = INK; d.fill(); });
  const before = c.globalAlpha;
  c.globalAlpha = before * alpha;
  stampAt(c, pic, x, y, rx / 63);
  c.globalAlpha = before;
}

function drawFeet(c: Ctx, u: number, phase: number, color: string, kind: Feet = 'shoes'): void {
  if (kind === 'none') return;
  const pic = sprite(`foot-${kind}-${color}`, 40, 40, 20, 20, 2, (d) => {
    oval(d, 0, 0, 12.5, 8.5); ink(d, color, 5);
    if (kind === 'skates') for (const x of [-7, 7]) { circle(d, x, 10, 5); ink(d, white, 4); }
  });
  for (const s of [-1, 1]) {
    // Skates glide apart instead of stepping.
    const k = Math.sin(phase * (kind === 'skates' ? 0.5 : 1) + (s > 0 ? Math.PI : 0));
    const lift = kind === 'skates' ? 0 : Math.max(0, k) * 0.24 * u;
    stampAt(c, pic, s * 0.34 * u + k * (kind === 'skates' ? 0.3 : 0.12) * u, 0.86 * u - lift, 0.02 * u);
  }
}

/** Big plastic water toy held by shooters. */
const blaster = (len: number, color: string): Sprite => sprite(`blaster-${Math.round(len)}-${color}`, len * 1.4, len, len * 0.4, len * 0.55, 3, (c) => {
  box(c, -len * 0.25, -len * 0.16, len * 0.75, len * 0.32, len * 0.1); ink(c, color, 2.4);
  box(c, len * 0.5, -len * 0.09, len * 0.3, len * 0.18, 2); ink(c, white, 2.2);
  circle(c, len * 0.05, -len * 0.26, len * 0.18); ink(c, '#BDEBFF', 2.2);
});

const bucket = (u: number, color: string): Sprite => sprite(`bucket-${Math.round(u)}-${color}`, u * 2, u * 2, u, u, 3, (c) => {
  poly(c, [[-0.72 * u, -0.7 * u], [0.72 * u, -0.7 * u], [0.55 * u, 0.7 * u], [-0.55 * u, 0.7 * u]]);
  ink(c, color, 3);
  line(c, -0.66 * u, -0.35 * u, 0.66 * u, -0.35 * u, 3, 'rgba(255,255,255,.75)');
});

const crown = (): Sprite => sprite('crown', 40, 34, 20, 20, 3, (c) => {
  poly(c, [[-11, 4], [-12.4, -8], [-5, -2], [0, -11], [5, -2], [12.4, -8], [11, 4]]);
  ink(c, '#FFC933', 2.6);
});

const balloon = (color: string): Sprite => sprite(`ball-${color}`, 44, 44, 22, 22, 2, (c) => { circle(c, 0, 0, 18); ink(c, color, 4); oval(c, -6, -7, 3, 5, 0.5); ink(c, 'rgba(255,255,255,.85)', 0); });

/** How far above the body's middle the hats end, for crowns and bars. */
const TOP: Partial<Record<EnemyKind, number>> = { chhotu: 2.75, bhai: 2.6, dabba: 2.45, pehelwan: 1.75, bablu: 2.5 };

export function drawEnemy(c: Ctx, e: Enemy, time: number): void {
  const def = ENEMIES[e.kind];
  const u = e.r;
  const top = TOP[e.kind] ?? 2.1;
  const left = Math.cos(e.face) < 0;
  const phase = time * (7 + e.speed * 0.05) + e.id;
  const moving = e.stun <= 0;
  const bob = e.kind === 'gold' ? (Math.sin(time * 6) + 1.4) * u * 0.2 : moving ? Math.abs(Math.sin(phase)) * u * 0.14 : 0;

  shadow(c, e.x, e.y + u * 0.9, u * (1 - e.lift / 300) * 0.95);
  c.save();
  c.translate(e.x, e.y - e.lift);
  if (e.kind !== 'scooty' && e.kind !== 'sock' && e.kind !== 'gold') drawFeet(c, u, moving ? phase : 0, SKINS[1]);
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
    stamp(c, blaster(u * (e.kind === 'bhai' ? 1.15 : 1.05), def.color));
    c.restore();
  } else if (e.kind === 'bablu') {
    // The next throw swells up in the hand.
    const q = u * (0.3 + 0.3 * Math.max(0, 1 - e.cd / def.every)) * 1.22;
    stampAt(c, balloon(def.color), (left ? -1 : 1) * u * 1.05, -u * 0.1 - bob, q / 22);
  } else if (e.kind === 'dabba') {
    // The bucket always faces the way it blocks.
    c.save();
    c.translate(Math.cos(e.face) * u * 0.85, Math.sin(e.face) * u * 0.5 - u * 0.05);
    c.scale(0.78 + 0.22 * Math.abs(Math.sin(e.face)), 1);
    stamp(c, bucket(u, e.flash > 0 ? white : def.color));
    c.restore();
  }
  if (e.elite) {
    c.save();
    c.translate(0, -u * top - bob);
    c.scale(u / 20, u / 20);
    stamp(c, crown());
    c.restore();
  }
  if (e.stun > 0) dizzy(c, 0, -u * 2, u, time);
  c.restore();
  if (e.elite || u > 25) {
    // Big kids show how much is left.
    const w = u * 1.7;
    const y = e.y - e.lift - u * top - (e.elite ? u * 0.75 : u * 0.2) - 4;
    c.fillStyle = INK;
    c.fillRect(e.x - w / 2 - 2, y - 2, w + 4, 9);
    c.fillStyle = white;
    c.fillRect(e.x - w / 2, y, w, 5);
    c.fillStyle = def.color;
    c.fillRect(e.x - w / 2, y, Math.max(0, w * (e.hp / e.maxHp)), 5);
  }
}

export function dizzy(c: Ctx, x: number, y: number, r: number, time: number): void {
  const pic = sprite('dizzy', 24, 24, 12, 12, 3, (d) => { starPath(d, 0, 0, 9); ink(d, '#FFC933', 2.6); });
  const q = Math.max(4, r * 0.2) * 1.33;
  for (let i = 0; i < 3; i++) {
    const a = time * 5 + (i / 3) * TAU;
    stampAt(c, pic, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.25, q / 12);
  }
}

const HERO_BOX = 6;
/** `level` 0 to 4: how much enemy colour has piled up. 5 is the moment of being hit. */
function heroSprite(id: HeroId, u: number, level: number): Sprite {
  const s = u * HERO_BOX;
  return sticker(`hero-${id}-${u}-${level}`, s, s, s / 2, s * 0.62, 3, 1.8, (d) => {
    HERO_LOOKS[id].draw(d, u);
    if (level === 5) flashOver(d, s, 'rgba(255,120,120,.75)');
    else if (level > 0) {
      d.globalCompositeOperation = 'source-atop';
      const r = noise(level + 11);
      for (let i = 0; i < level * 4; i++) {
        circle(d, (r() - 0.5) * 2 * u, (r() - 0.66) * 2.6 * u, (0.12 + r() * 0.2) * u);
        d.fillStyle = [marigold, sky, green, violet][i % 4]!;
        d.fill();
      }
      d.globalCompositeOperation = 'source-over';
    }
  });
}

/** Prepares pictures that would otherwise be drawn in the middle of a fight. */
export function warmHero(id: HeroId, u: number): (() => void)[] {
  return [0, 1, 2, 3, 4, 5].map((l) => () => { heroSprite(id, u, l); });
}
/** The small things that kids carry or wear. */
export function warmProps(kinds: Iterable<EnemyKind>): (() => void)[] {
  const jobs: (() => void)[] = [() => { crown(); }];
  for (const k of kinds) {
    const { color, size } = ENEMIES[k];
    for (const u of [ENEMY_RADIUS * size, ENEMY_RADIUS * size * ELITE.size]) {
      if (k === 'pinky' || k === 'bhai') jobs.push(() => { blaster(u * (k === 'bhai' ? 1.15 : 1.05), color); });
      if (k === 'bablu') jobs.push(() => { balloon(color); });
      if (k === 'dabba') jobs.push(() => { bucket(u, color); bucket(u, white); });
    }
  }
  return jobs;
}

export function warmEnemy(kind: EnemyKind, r: number): (() => void)[] {
  return [0, 1, 2, 3, 4, 5, 6].map((l) => () => { enemySprite(kind, r, l === 6 ? 0 : l, l === 6); });
}

export function drawHero(
  c: Ctx, id: HeroId, x: number, y: number, u: number, o: { walk: number; speed: number; left: boolean; time: number; hurt: number; stain: number; hop?: number },
): void {
  const { feet, shoe } = HERO_LOOKS[id];
  const run = Math.min(1, o.speed / 200);
  const glide = feet !== 'shoes';
  const bob = glide ? 0 : Math.abs(Math.sin(o.walk)) * 3.4 * run;
  shadow(c, x, y + u * 0.9, u * (id === 'nani' ? 1.3 : 1), 0.26);
  c.save();
  c.translate(x, y - (o.hop ?? 0));
  drawFeet(c, u, o.walk, shoe, feet);
  c.translate(0, u * 0.9);
  const sq = Math.sin(o.walk * 2) * 0.05 * run * (glide ? 0.4 : 1) + Math.sin(o.time * 4) * 0.02;
  c.rotate((o.left ? -1 : 1) * (glide ? 0.16 : 0.09) * run + (glide ? 0 : Math.sin(o.walk) * 0.05 * run));
  c.scale((o.left ? -1 : 1) * (1 + sq), 1 - sq);
  c.translate(0, -u * 0.9 - bob);
  stamp(c, heroSprite(id, u, o.hurt > 0 ? 5 : Math.max(0, Math.min(4, o.stain))));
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
