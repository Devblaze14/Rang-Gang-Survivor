import { LEVELS, WORLD, type LevelDef, type Obstacle } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import { TAP, TRAIN } from '../game/features.ts';
import type { Run } from '../game/run.ts';
import type { Feature } from '../game/types.ts';
import type { Camera } from './camera.ts';
import { box, circle, ink, line, makeCanvas, noise, oval, poly, sprite, stamp, TAU, tint, type Ctx, type Sprite } from './draw.ts';

const { ink: INK, white, pink, marigold, sky, violet, green, red, shade } = PALETTE;

/** Wall height of tall props; the roof is drawn this far above the footprint. */
const HEIGHT: Partial<Record<Obstacle['kind'], number>> = {
  house: 78, shop: 64, classroom: 84, tank: 96, station: 70, teaStall: 58, washer: 74, pillar: 74, carriage: 58,
};
const GROUND_COLOR = [PALETTE.cream, '#FBF1E0', '#F1F4E2', '#F4F0EE', '#F6FBFF'];
const JOINT = ['#F0E4CF', '#EDDDC2', '#E1E8CB', '#E3DBDC', '#DDEAF5'];

/** Scenery and the paint on the ground. */
export class WorldView {
  private ground: HTMLCanvasElement | null = null;
  private groundLevel = -1;
  private readonly paint: HTMLCanvasElement;
  private readonly paintCtx: Ctx;
  private readonly paintScale: number;
  private readonly groundScale: number;
  private readonly splats: Map<string, HTMLCanvasElement[]> = new Map();
  private n = 0;

  constructor(phone: boolean) {
    this.paintScale = phone ? 0.5 : 1;
    this.groundScale = phone ? 1 : 1.25;
    const { canvas, ctx } = makeCanvas(WORLD.w * this.paintScale, WORLD.h * this.paintScale);
    this.paint = canvas;
    this.paintCtx = ctx;
    this.paintCtx.scale(this.paintScale, this.paintScale);
  }

  reset(levelIndex: number): void {
    this.paintCtx.clearRect(0, 0, WORLD.w, WORLD.h);
    if (this.groundLevel !== levelIndex) {
      const { canvas, ctx } = makeCanvas(WORLD.w * this.groundScale, WORLD.h * this.groundScale);
      ctx.scale(this.groundScale, this.groundScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawGround(ctx, LEVELS[levelIndex]!, levelIndex);
      this.ground = canvas;
      this.groundLevel = levelIndex;
    }
  }

  splat(x: number, y: number, r: number, color: string): void {
    const set = this.splatSet(color);
    const img = set[this.n++ % set.length]!;
    const c = this.paintCtx;
    const s = r * 2.7;
    c.save();
    c.translate(x, y);
    c.rotate(this.n * 2.4);
    c.drawImage(img, -s / 2, -s / 2, s, s);
    c.restore();
  }

  erase(x: number, y: number, r: number): void {
    const c = this.paintCtx;
    c.globalCompositeOperation = 'destination-out';
    circle(c, x, y, r);
    c.fill();
    c.globalCompositeOperation = 'source-over';
  }

  private splatSet(color: string): HTMLCanvasElement[] {
    let set = this.splats.get(color);
    if (!set) {
      const shades = [color, tint(color, 0.13), color, tint(color, -0.07), tint(color, 0.06)];
      set = shades.map((s, i) => makeSplat(s, i + 1));
      this.splats.set(color, set);
    }
    return set;
  }

  drawGround(c: Ctx, cam: Camera): void {
    const pad = 24;
    const x = Math.max(0, cam.x - cam.viewW / 2 - pad);
    const y = Math.max(0, cam.y - cam.viewH / 2 - pad);
    const w = Math.min(WORLD.w - x, cam.viewW + pad * 2);
    const h = Math.min(WORLD.h - y, cam.viewH + pad * 2);
    const g = this.groundScale;
    const p = this.paintScale;
    if (this.ground) c.drawImage(this.ground, x * g, y * g, w * g, h * g, x, y, w, h);
    c.drawImage(this.paint, x * p, y * p, w * p, h * p, x, y, w, h);
  }
}

function makeSplat(color: string, seed: number): HTMLCanvasElement {
  const { canvas, ctx: c } = makeCanvas(192, 192);
  const r = noise(seed * 17);
  c.fillStyle = color;
  c.translate(96, 96);
  c.beginPath();
  const lobes = 11;
  for (let i = 0; i <= lobes * 4; i++) {
    const a = (i / (lobes * 4)) * TAU;
    const d = 60 + Math.sin(a * lobes + seed) * 6 + Math.sin(a * 3 + seed * 2) * 6;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.fill();
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = 62 + r() * 24;
    circle(c, Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 6);
    c.fill();
  }
  c.globalAlpha = 0.16;
  c.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) {
    const a = r() * TAU;
    const d = r() * 45;
    circle(c, Math.cos(a) * d, Math.sin(a) * d, 3 + r() * 8);
    c.fill();
  }
  return canvas;
}

// ---- ground pictures ----

function drawGround(c: Ctx, level: LevelDef, index: number): void {
  const r = noise(index + 5);
  c.fillStyle = GROUND_COLOR[index]!;
  c.fillRect(0, 0, WORLD.w, WORLD.h);
  const joint = JOINT[index]!;
  if (index === 2) grass(c, r);
  else if (index === 4) tiles(c, joint, 100);
  else paving(c, joint, r);

  if (index === 0) {
    for (const [x, y, s] of [[1400, 1000, 1.5], [620, 960, 0.8], [2180, 940, 0.8], [1080, 600, 0.6], [1720, 1420, 0.6], [820, 1330, 0.55]] as const) rangoli(c, x, y, s);
  } else if (index === 1) {
    for (const [x, y] of [[1400, 1000], [900, 640], [1900, 1360]] as const) rug(c, x, y);
  } else if (index === 2) pitch(c);
  else if (index === 3) tracks(c, level.trainY ?? 1000);
  else factory(c);

  // Soft shadows under everything that stands on the ground.
  for (const o of [...level.obstacles]) {
    box(c, o.x + 8, o.y + 10, o.w + 10, o.h + 8, 10);
    c.fillStyle = 'rgba(42,18,48,.13)';
    c.fill();
  }
  c.strokeStyle = shade;
  c.lineWidth = 26;
  c.strokeRect(0, 0, WORLD.w, WORLD.h);
}

function paving(c: Ctx, color: string, r: () => number): void {
  c.strokeStyle = color;
  c.lineWidth = 3;
  for (let y = 0; y < WORLD.h; y += 64) {
    for (let x = (y / 64) % 2 ? -48 : 0; x < WORLD.w; x += 96) {
      box(c, x + 5, y + 5, 86, 54, 12);
      if (r() < 0.12) {
        c.fillStyle = color;
        c.globalAlpha = 0.45;
        c.fill();
        c.globalAlpha = 1;
      }
      c.stroke();
    }
  }
}

function tiles(c: Ctx, color: string, s: number): void {
  for (let y = 0; y < WORLD.h; y += s) {
    for (let x = 0; x < WORLD.w; x += s) {
      if ((x / s + y / s) % 2) {
        c.fillStyle = color;
        c.globalAlpha = 0.42;
        c.fillRect(x, y, s, s);
        c.globalAlpha = 1;
      }
    }
  }
}

function grass(c: Ctx, r: () => number): void {
  c.fillStyle = '#E7EDD2';
  for (let x = 0; x < WORLD.w; x += 240) c.fillRect(x, 0, 120, WORLD.h);
  for (let i = 0; i < 900; i++) {
    const x = r() * WORLD.w;
    const y = r() * WORLD.h;
    line(c, x, y, x - 3, y - 8, 2.4, '#CFDAB2');
    line(c, x + 4, y, x + 7, y - 7, 2.4, '#CFDAB2');
  }
}

/** Dotted powder pattern in pale tones: decoration, not paint. */
function rangoli(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const tones = ['#F3D9C9', '#EBDDB9', '#DCE5CE', '#E1D7EC'];
  for (let ring = 0; ring < 4; ring++) {
    const n = 8 + ring * 4;
    for (let i = 0; i < n; i++) {
      c.save();
      c.rotate((i / n) * TAU);
      c.translate(0, -34 - ring * 32);
      oval(c, 0, 0, 9 + ring * 1.5, 19);
      ink(c, tones[ring % 4]!, 3, '#E2CDB0');
      c.restore();
    }
  }
  circle(c, 0, 0, 17);
  ink(c, '#F3D9C9', 3, '#E2CDB0');
  c.restore();
}

function rug(c: Ctx, x: number, y: number): void {
  box(c, x - 150, y - 90, 300, 180, 12); ink(c, '#F1E1CB', 5, '#DFC9A8');
  box(c, x - 128, y - 68, 256, 136, 8); ink(c, null, 4, '#DFC9A8');
  for (let i = -3; i <= 3; i++) {
    poly(c, [[x + i * 34, y - 24], [x + i * 34 + 14, y], [x + i * 34, y + 24], [x + i * 34 - 14, y]]);
    ink(c, i % 2 ? '#EAD6DA' : '#EBDDB9', 0);
  }
}

function pitch(c: Ctx): void {
  oval(c, 1400, 1000, 640, 440); ink(c, null, 7, '#FFFFFF');
  box(c, 1340, 780, 120, 440, 8); ink(c, '#EFE3C4', 4, '#DCCB9F');
  for (const y of [830, 1170]) line(c, 1350, y, 1450, y, 5, white);
}

function tracks(c: Ctx, y: number): void {
  c.fillStyle = '#E6DFDE';
  c.fillRect(0, y - 62, WORLD.w, 124);
  for (let x = 0; x < WORLD.w; x += 44) {
    box(c, x, y - 46, 20, 92, 4);
    ink(c, '#D6C7BC', 2.5, '#C4B2A8');
  }
  for (const o of [-28, 28]) {
    line(c, 0, y + o, WORLD.w, y + o, 11, '#A9A0B0');
    line(c, 0, y + o - 2, WORLD.w, y + o - 2, 4, '#D9D3E0');
  }
  for (const o of [-84, 84]) {
    for (let x = 0; x < WORLD.w; x += 60) {
      box(c, x, y + o - 5, 34, 10, 4);
      ink(c, '#F2D98B', 0);
    }
  }
}

function factory(c: Ctx): void {
  for (const y of [560, 1440]) {
    c.fillStyle = '#E3EFF8';
    c.fillRect(0, y - 26, WORLD.w, 52);
    for (let x = 0; x < WORLD.w; x += 70) poly(c, [[x, y - 14], [x + 24, y], [x, y + 14]]), ink(c, '#CFE2F1', 0);
  }
  circle(c, 1400, 1000, 360); ink(c, null, 12, '#DCEBF7');
  circle(c, 1400, 1000, 250); ink(c, null, 6, '#DCEBF7');
}

// ---- props ----

const wall = (c: Ctx, w: number, h: number, H: number, roof: string, front: string, r = 6): void => {
  box(c, 0, h - H, w, H, r); ink(c, front, 4);
  box(c, 0, -H, w, h, r); ink(c, roof, 4);
};

function windowAt(c: Ctx, x: number, y: number, w = 26, h = 28): void {
  box(c, x, y, w, h, 4); ink(c, '#CFE0EA', 3);
  line(c, x + w / 2, y, x + w / 2, y + h, 2.4);
  line(c, x, y + h / 2, x + w, y + h / 2, 2.4);
}

const PROPS: Record<Obstacle['kind'], (c: Ctx, w: number, h: number, H: number, r: () => number) => void> = {
  house(c, w, h, H, r) {
    wall(c, w, h, H, '#FBF4E6', '#EFE3CF');
    box(c, 14, -H + 12, w - 28, h - 26, 4); ink(c, '#F4EAD8', 3, '#D9C8AC');
    // Rooftop: water tank and a clothes line, always white washing.
    box(c, w - 66, -H + 22, 40, 34, 10); ink(c, '#D8D0DA', 3);
    line(c, 34, -H + 40, w * 0.55, -H + 40, 2.4);
    for (let x = 46; x < w * 0.55 - 20; x += 32) { box(c, x, -H + 40, 20, 22 + r() * 10, 2); ink(c, white, 2.2); }
    const door = w * (0.35 + r() * 0.2);
    box(c, door, h - 48, 32, 48, 4); ink(c, ['#D9B99A', '#C9BFD6', '#BFD0C0'][Math.floor(r() * 3)]!, 3);
    circle(c, door + 25, h - 22, 2.5); ink(c, INK, 0);
    for (let x = 22; x < w - 40; x += 62) if (Math.abs(x + 13 - door - 16) > 40) windowAt(c, x, h - 52);
  },
  shop(c, w, h, H, r) {
    wall(c, w, h, H, '#F7EBD6', '#E9D9BE');
    const bowls = [pink, marigold, green, violet, sky];
    box(c, 8, h - 30, w - 16, 26, 4); ink(c, '#D9BE96', 3);
    const n = Math.floor((w - 30) / 38);
    for (let i = 0; i < n; i++) {
      const x = 30 + i * 38;
      c.beginPath(); c.moveTo(x - 14, h - 28); c.quadraticCurveTo(x, h - 58, x + 14, h - 28); c.closePath();
      // Washed-out powders: the bazaar waits for you to bring the colour.
      ink(c, tint(bowls[(i + Math.floor(r() * 5)) % 5]!, 0.55), 2.6);
    }
    const stripes = Math.ceil(w / 30);
    for (let i = 0; i < stripes; i++) {
      const x = (i * w) / stripes;
      c.beginPath();
      c.moveTo(x, h - H - 8);
      c.lineTo(x + w / stripes, h - H - 8);
      c.lineTo(x + w / stripes, h - H + 14);
      c.arc(x + w / stripes / 2, h - H + 14, w / stripes / 2, 0, Math.PI);
      c.closePath();
      ink(c, i % 2 ? '#FFFDF6' : '#E8D3B4', 2.8);
    }
  },
  classroom(c, w, h, H) {
    wall(c, w, h, H, '#F6F0E2', '#EADFC9');
    box(c, 12, -H + 12, w - 24, h - 24, 4); ink(c, '#EFE6D3', 3, '#D9C8AC');
    for (let x = 24; x < w - 44; x += 74) windowAt(c, x, h - 60, 44, 32);
    if (w > 300) { box(c, w / 2 - 60, h - H - 6, 120, 24, 5); ink(c, '#CBD8C2', 3); c.fillStyle = INK; c.font = '800 17px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText('SCHOOL', w / 2, h - H + 12); }
  },
  tank(c, w, h, H) {
    for (const x of [18, w - 30]) { box(c, x, h - 60, 12, 60, 3); ink(c, '#C9BFD0', 3); }
    box(c, 6, -H, w - 12, h + 20, 34); ink(c, '#E5EEF2', 4);
    oval(c, w / 2, -H + 26, w / 2 - 12, 24); ink(c, '#F6FBFD', 4);
    line(c, 24, -H + 80, w - 24, -H + 80, 4, '#B9CBD4');
  },
  station(c, w, h, H) {
    wall(c, w, h, H, '#EDE6EA', '#DDD2DA');
    for (let x = 30; x < w - 20; x += 90) { box(c, x, h - H + 8, 12, H - 8, 3); ink(c, '#C5B7C6', 3); }
    box(c, w / 2 - 84, h - H + 4, 168, 34, 6); ink(c, '#F6DE8D', 3.5);
    c.fillStyle = INK; c.font = '800 21px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText('RANGPUR', w / 2, h - H + 28);
  },
  teaStall(c, w, h, H) {
    wall(c, w, h, H, '#EFE2CC', '#DDCBAE');
    box(c, 12, h - 34, w - 24, 30, 4); ink(c, '#CFB48C', 3);
    for (let x = 34; x < w - 60; x += 24) { poly(c, [[x, h - 46], [x + 13, h - 46], [x + 10, h - 33], [x + 3, h - 33]]); ink(c, '#E3B27C', 2.2); }
    oval(c, w - 44, h - 45, 17, 13); ink(c, '#C9C3D1', 3);
    c.fillStyle = INK; c.font = '800 20px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText('CHAI', w / 2, -H + 40);
  },
  washer(c, w, h, H) {
    wall(c, w, h, H, '#FFFFFF', '#EDF5FB', 14);
    box(c, 14, -H + 14, w - 28, 26, 8); ink(c, '#DDEBF6', 3);
    circle(c, w - 34, -H + 27, 7); ink(c, '#A9D5F2', 2.6);
    circle(c, w / 2, h - H / 2 - 8, H * 0.44); ink(c, '#CDE6F7', 4);
    circle(c, w / 2, h - H / 2 - 8, H * 0.3); ink(c, '#A7D3EF', 3);
    c.beginPath(); c.arc(w / 2, h - H / 2 - 8, H * 0.22, 3.4, 4.6); ink(c, null, 4, white);
  },
  pillar(c, w, h, H) {
    box(c, 4, -H + 8, w - 8, H + h - 12, 6); ink(c, '#E9DFE6', 4);
    box(c, -4, -H - 4, w + 8, 20, 6); ink(c, '#F7F1F5', 4);
    box(c, -4, h - 16, w + 8, 16, 5); ink(c, '#CFC1CE', 4);
  },
  carriage(c, w, h, H) {
    for (const x of [36, w - 60]) { circle(c, x + 12, h - 4, 14); ink(c, INK, 0); circle(c, x + 12, h - 4, 6); ink(c, '#B9AFC2', 0); }
    box(c, 0, h - H - 8, w, H, 10); ink(c, '#D8CFE3', 4);
    box(c, 0, -H, w, h, 14); ink(c, '#EFEAF4', 4);
    for (let x = 20; x < w - 40; x += 48) { box(c, x, h - H + 2, 32, 24, 5); ink(c, '#BFDCEB', 3); }
    line(c, 6, h - 20, w - 6, h - 20, 5, '#B7A6CC');
  },
  cart(c, w, h) {
    for (const x of [18, w - 18]) { circle(c, x, h - 4, 14); ink(c, '#D9C5A2', 3.4); circle(c, x, h - 4, 4); ink(c, INK, 0); }
    box(c, 0, -12, w, h - 6, 5); ink(c, '#E9D6B4', 3.6);
    for (let i = 0; i < 4; i++) { circle(c, 16 + i * 19, -10 - (i % 2) * 5, 11); ink(c, ['#F0D7C0', '#EDE3B8', '#D9E3C8', '#E5DAEE'][i]!, 2.6); }
  },
  crates(c, w, h) {
    for (const [x, y] of [[0, 0], [w - 38, 4], [w / 2 - 19, -26]] as const) {
      box(c, x, y, 38, h - 14, 4); ink(c, '#E6CDA3', 3.4);
      line(c, x + 4, y + 12, x + 34, y + 12, 2.4, '#B99A6B');
      line(c, x + 4, y + 24, x + 34, y + 24, 2.4, '#B99A6B');
    }
  },
  bench(c, w, h) {
    for (const x of [8, w - 16]) { box(c, x, h - 14, 8, 16, 2); ink(c, INK, 0); }
    box(c, 0, h - 26, w, 14, 5); ink(c, '#DCC59C', 3.4);
    box(c, 0, -6, w, 12, 5); ink(c, '#E9D6B4', 3.4);
  },
  planter(c, w, h) {
    for (const [x, y] of [[14, -6], [w - 14, -6], [w / 2, -18]] as const) { circle(c, x, y, 17); ink(c, '#CBDDB9', 3.2); }
    box(c, 0, 4, w, h - 4, 6); ink(c, '#E1C6AE', 3.6);
  },
  basket(c, w, h) {
    for (let i = 0; i < 4; i++) { oval(c, 16 + i * 16, -2 - (i % 2) * 7, 15, 12); ink(c, i % 2 ? '#F1F7FB' : white, 2.8); }
    poly(c, [[0, 2], [w, 2], [w - 8, h], [8, h]]); ink(c, '#C7DDED', 3.6);
    for (let x = 16; x < w - 8; x += 14) line(c, x, 8, x, h - 6, 2.4, '#9DBFD6');
  },
};

function propSprite(o: Obstacle): Sprite {
  const H = HEIGHT[o.kind] ?? 0;
  const up = H + 46;
  return sprite(`p-${o.kind}-${o.x}-${o.y}-${o.w}`, o.w + 40, o.h + up + 34, 20, up, 1.5, (c) => {
    PROPS[o.kind](c, o.w, o.h, H, noise(o.x + o.y));
  });
}

export function drawObstacle(c: Ctx, o: Obstacle, run: Run): void {
  const H = HEIGHT[o.kind] ?? 0;
  const p = run.player;
  // Fade buildings that would hide the player.
  const hides = H > 0 && p.x > o.x - 20 && p.x < o.x + o.w + 20 && p.y < o.y + 4 && p.y > o.y - H - 30;
  c.save();
  c.translate(o.x, o.y);
  if (hides) c.globalAlpha = 0.55;
  stamp(c, propSprite(o));
  c.restore();
}

export function drawFeature(c: Ctx, f: Feature, time: number): void {
  c.save();
  c.translate(f.x, f.y);
  if (f.kind === 'drum') {
    oval(c, 0, 18, 24, 9); ink(c, 'rgba(42,18,48,.16)', 0);
    box(c, -20, -26, 40, 44, 9); ink(c, sky, 3.4);
    line(c, -19, -9, 19, -9, 3, tint(sky, -0.3)); line(c, -19, 6, 19, 6, 3, tint(sky, -0.3));
    oval(c, 0, -26, 20, 9); ink(c, '#BDEBFF', 3.4);
    oval(c, Math.sin(time * 2) * 4, -26, 8, 3); ink(c, white, 0);
  } else if (f.kind === 'pile') {
    const fuse = f.t > 0 ? 1 + Math.sin(time * 60) * 0.12 : 1;
    c.scale(fuse, fuse);
    const color = [marigold, violet, green, red][Math.abs(Math.round(f.x / 10)) % 4]!;
    oval(c, 0, 16, 30, 11); ink(c, 'rgba(42,18,48,.16)', 0);
    c.beginPath(); c.moveTo(-28, 14); c.quadraticCurveTo(-8, -10, 0, -30); c.quadraticCurveTo(8, -10, 28, 14); c.quadraticCurveTo(0, 24, -28, 14); c.closePath();
    ink(c, color, 3.4);
    line(c, -7, -4, -12, 6, 3, 'rgba(255,255,255,.65)');
  } else {
    const ready = f.t <= 0;
    circle(c, 0, 6, TAP.reach);
    c.setLineDash([10, 9]);
    ink(c, ready ? 'rgba(15,155,255,.12)' : 'rgba(120,110,130,.08)', 3, ready ? sky : '#B9AFC0');
    c.setLineDash([]);
    if (f.charge > 0) {
      c.beginPath(); c.arc(0, 6, TAP.reach, -Math.PI / 2, -Math.PI / 2 + (f.charge / TAP.hold) * TAU);
      ink(c, null, 8, green);
    }
    box(c, -7, -34, 14, 48, 4); ink(c, '#C9C3D1', 3.2);
    box(c, -4, -38, 26, 11, 4); ink(c, '#C9C3D1', 3.2);
    line(c, -12, -44, 12, -44, 5, ready ? red : '#A79CB0');
    if (ready) { circle(c, 18, -18 + ((time * 40) % 26), 4); ink(c, sky, 2); }
  }
  c.restore();
}

export function drawTrain(c: Ctx, run: Run, y: number): void {
  const tr = run.train;
  if (tr.state !== 'crossing') return;
  const cars = 4;
  const len = TRAIN.length / cars;
  for (let i = 0; i < cars; i++) {
    const x = tr.dir > 0 ? tr.x - (i + 1) * len : tr.x + i * len;
    c.save();
    c.translate(x, y);
    box(c, 2, 14, len - 6, 36, 6); ink(c, INK, 0);
    box(c, 0, -80, len - 4, 112, 16); ink(c, i === 0 ? red : '#5B6EE1', 4);
    box(c, 8, -74, len - 20, 40, 12); ink(c, tint(i === 0 ? red : '#5B6EE1', 0.25), 3);
    for (let k = 16; k < len - 44; k += 48) { box(c, k, -24, 34, 26, 5); ink(c, '#FFF2B0', 3); }
    line(c, 6, 14, len - 12, 14, 6, marigold);
    c.restore();
  }
}

/** Bunting fence around the boss arena. */
export function drawArena(c: Ctx, run: Run): void {
  if (!run.boss) return;
  const { x, y, w, h } = run.level.arena;
  c.lineJoin = 'round';
  box(c, x - 6, y - 6, w + 12, h + 12, 20);
  ink(c, null, 9, INK);
  box(c, x - 6, y - 6, w + 12, h + 12, 20);
  ink(c, null, 4, white);
  const flags = [pink, marigold, green, violet, sky];
  const step = 46;
  let n = 0;
  const flag = (fx: number, fy: number): void => {
    poly(c, [[fx, fy], [fx + 22, fy], [fx + 11, fy + 20]]);
    ink(c, flags[n++ % 5]!, 2.4);
  };
  for (let fx = x + 12; fx < x + w - 20; fx += step) { flag(fx, y - 6); flag(fx, y + h + 4); }
  for (let fy = y + 26; fy < y + h - 20; fy += step) { flag(x - 17, fy); flag(x + w - 5, fy); }
}

