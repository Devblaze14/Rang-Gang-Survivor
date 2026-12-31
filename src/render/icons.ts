import { PALETTE } from '../data/palette.ts';
import { HERO_IDS, type HeroId } from '../data/heroes.ts';
import { STAT_IDS, STATS } from '../data/upgrades.ts';
import { isFusion, WEAPONS, type WeaponId } from '../data/weapons.ts';
import { HERO_LOOKS } from './characters.ts';
import { box, circle, heartPath, ink, line, oval, poly, sprite, stamp, starPath, TAU, type Ctx } from './draw.ts';

const { ink: INK, pink, marigold, sky, violet, green, red, white } = PALETTE;
const GOLD = '#FFC933';

/** Water toys, drawn pointing right around the origin, about 44 px long. */
const TOYS: Record<WeaponId, (c: Ctx, gold: boolean) => void> = {
  pichkari(c, gold) {
    box(c, -20, -3, 12, 6, 3); ink(c, white, 2.5);
    box(c, -11, -7, 22, 14, 5); ink(c, gold ? GOLD : pink, 2.5);
    box(c, 11, -4, 10, 8, 3); ink(c, gold ? '#FFF3C4' : marigold, 2.5);
    line(c, -5, -3, 5, -3, 2.5, 'rgba(255,255,255,.75)');
    line(c, -22, -7, -22, 7, 4);
  },
  shotgun(c, gold) {
    box(c, -18, -8, 20, 16, 6); ink(c, gold ? GOLD : violet, 2.5);
    poly(c, [[2, -6], [20, -13], [20, 13], [2, 6]]); ink(c, gold ? '#FFF3C4' : marigold, 2.5);
    for (const y of [-6, 0, 6]) { circle(c, 16, y, 2.4); ink(c, pink, 0); }
    line(c, -12, -3, -3, -3, 2.5, 'rgba(255,255,255,.7)');
  },
  mortar(c, gold) {
    box(c, -14, -2, 26, 14, 6); ink(c, gold ? GOLD : green, 2.5);
    circle(c, 3, -8, 11); ink(c, pink, 2.5);
    poly(c, [[3, -22], [-1, -18], [7, -18]]); ink(c, pink, 2);
    oval(c, -1, -12, 2.5, 4, 0.5); ink(c, 'rgba(255,255,255,.8)', 0);
  },
  hose(c, gold) {
    circle(c, -4, 0, 13); ink(c, gold ? GOLD : green, 2.5);
    circle(c, -4, 0, 6); ink(c, white, 2.5);
    box(c, 7, -4, 14, 8, 2); ink(c, marigold, 2.5);
  },
  drum(c, gold) {
    box(c, -17, -11, 34, 22, 9); ink(c, gold ? GOLD : red, 2.5);
    oval(c, -16, 0, 5, 11); ink(c, white, 2.5);
    oval(c, 16, 0, 5, 11); ink(c, white, 2.5);
    c.beginPath();
    for (const [i, x] of [-11, -5, 1, 7, 12].entries()) c.lineTo(x, i % 2 ? 9 : -9);
    ink(c, null, 2.2, white);
  },
  gujiya(c, gold) {
    c.beginPath();
    c.arc(0, 6, 19, Math.PI, TAU);
    c.quadraticCurveTo(0, 12, -19, 6);
    c.closePath();
    ink(c, gold ? GOLD : '#E9A84C', 2.5);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + ((i + 0.5) / 6) * Math.PI;
      line(c, Math.cos(a) * 13, 6 + Math.sin(a) * 13, Math.cos(a) * 18, 6 + Math.sin(a) * 18, 2, '#9C5B1C');
    }
    circle(c, -4, 0, 2); ink(c, green, 0);
    circle(c, 4, 1, 2); ink(c, pink, 0);
  },
  rocket(c, gold) {
    poly(c, [[-20, -11], [-7, -6], [-7, 6], [-20, 11]]); ink(c, marigold, 2.5);
    c.beginPath();
    c.moveTo(-10, -8); c.lineTo(6, -8); c.quadraticCurveTo(18, -6, 22, 0); c.quadraticCurveTo(18, 6, 6, 8); c.lineTo(-10, 8);
    c.closePath();
    ink(c, gold ? GOLD : sky, 2.5);
    circle(c, 5, 0, 4); ink(c, white, 2.2);
  },
  storm(c) {
    // A round tank with barrels all around.
    for (let i = 0; i < 5; i++) {
      c.save(); c.rotate((i / 5) * TAU); box(c, 8, -4.5, 14, 9, 3); ink(c, pink, 2.5); c.restore();
    }
    circle(c, 0, 0, 12.5); ink(c, GOLD, 2.8);
    circle(c, 0, 0, 5.5); ink(c, '#BDEBFF', 2.4);
  },
  comet(c) {
    for (const [y, col] of [[-7, marigold], [0, violet], [7, sky]] as const) { poly(c, [[-22, y], [2, y - 5], [2, y + 5]]); ink(c, col, 2.2); }
    circle(c, 7, 0, 13); ink(c, GOLD, 2.8);
    starPath(c, 7, 0, 7.5); ink(c, pink, 2);
  },
  thunder(c) {
    box(c, -18, -12, 36, 24, 9); ink(c, GOLD, 2.8);
    for (const x of [-17, 17]) { oval(c, x, 0, 5, 12); ink(c, white, 2.5); }
    poly(c, [[3, -16], [-8, 2], [-1, 2], [-4, 16], [9, -3], [1, -3]]); ink(c, violet, 2.4);
  },
  halo(c) {
    oval(c, 0, 0, 20, 15); ink(c, null, 6.5, INK);
    oval(c, 0, 0, 20, 15); ink(c, null, 2.8, pink);
    for (const [x, y] of [[-14, -9], [15, -7], [0, 14]] as const) {
      c.beginPath(); c.arc(x, y + 3, 8.5, Math.PI, TAU); c.quadraticCurveTo(x, y + 7, x - 8.5, y + 3); c.closePath(); ink(c, GOLD, 2.4);
    }
  },
};

export function drawToy(c: Ctx, id: WeaponId, gold: boolean): void {
  stamp(c, sprite(`toy-${id}-${gold}`, 60, 60, 30, 30, 3, (o) => TOYS[id](o, gold)));
}

const SYMBOLS: Record<string, (c: Ctx) => void> = {
  heart(c) { heartPath(c, 0, 0, 15); ink(c, pink, 3); },
  shoe(c) {
    oval(c, 0, 4, 19, 8, -0.15); ink(c, marigold, 3);
    c.beginPath(); c.arc(4, 1, 9, Math.PI, TAU); ink(c, null, 4.5, INK);
    c.beginPath(); c.arc(4, 1, 9, Math.PI, TAU); ink(c, null, 2, sky);
  },
  range(c) {
    circle(c, 0, 0, 16); ink(c, white, 3);
    circle(c, 0, 0, 9); ink(c, sky, 2.5);
    circle(c, 0, 0, 2.5); ink(c, INK, 0);
  },
  drop(c) {
    c.beginPath(); c.moveTo(0, -18); c.bezierCurveTo(14, -2, 14, 15, 0, 15); c.bezierCurveTo(-14, 15, -14, -2, 0, -18); c.closePath();
    ink(c, pink, 3);
    oval(c, -5, 4, 2.5, 5, 0.3); ink(c, 'rgba(255,255,255,.8)', 0);
  },
  bolt(c) { poly(c, [[4, -18], [-12, 3], [-2, 3], [-5, 18], [12, -4], [2, -4]]); ink(c, marigold, 3); },
  magnet(c) {
    c.beginPath(); c.arc(0, -1, 11, 0, Math.PI, false); c.lineTo(-11, -13); ink(c, null, 12, INK);
    c.beginPath(); c.moveTo(11, -13); c.lineTo(11, -1); c.arc(0, -1, 11, 0, Math.PI, false); c.lineTo(-11, -13); ink(c, null, 12, INK);
    c.beginPath(); c.moveTo(11, -12); c.lineTo(11, -1); c.arc(0, -1, 11, 0, Math.PI, false); c.lineTo(-11, -12); ink(c, null, 7, red);
    line(c, 11, -13, 11, -9, 7, white); line(c, -11, -13, -11, -9, 7, white);
  },
  shield(c) {
    c.beginPath(); c.moveTo(0, -17); c.lineTo(15, -11); c.quadraticCurveTo(15, 9, 0, 17); c.quadraticCurveTo(-15, 9, -15, -11); c.closePath();
    ink(c, green, 3);
    line(c, -6, 0, -1, 5, 3.5, white); line(c, -1, 5, 7, -5, 3.5, white);
  },
  star(c) { starPath(c, 0, 1, 18); ink(c, marigold, 3); },
  coin(c) {
    circle(c, 0, 0, 14); ink(c, GOLD, 3);
    circle(c, 0, 0, 8.5); ink(c, null, 2, '#C98500');
  },
  laddoo(c) {
    circle(c, 0, 0, 13); ink(c, marigold, 3);
    for (const [x, y] of [[-5, -4], [3, -6], [6, 2], [-2, 4], [-7, 4], [1, -1]] as const) { circle(c, x, y, 1.8); ink(c, '#D97E00', 0); }
    circle(c, 0, -8, 2.6); ink(c, green, 0);
  },
  thandai(c) {
    poly(c, [[-9, -12], [9, -12], [6, 14], [-6, 14]]); ink(c, '#D8F3C9', 3);
    line(c, 3, -8, 8, -20, 3, pink);
    circle(c, -3, -12, 2.4); ink(c, green, 0); circle(c, 3, -12, 2.4); ink(c, marigold, 0);
  },
  chest(c) {
    box(c, -17, -5, 34, 19, 3); ink(c, violet, 3);
    c.beginPath(); c.arc(0, -4, 17, Math.PI, TAU); c.closePath(); ink(c, '#9C6BFF', 3);
    box(c, -4, -8, 8, 9, 2); ink(c, GOLD, 2.5);
  },
  reroll(c) {
    c.beginPath(); c.arc(0, 0, 11, 0.6, 5.6); ink(c, null, 5, INK);
    poly(c, [[13, -13], [13, 0], [2, -4]]); ink(c, INK, 1);
  },
};

export function drawSymbol(c: Ctx, id: string): void {
  stamp(c, sprite(`sym-${id}`, 48, 48, 24, 24, 3, SYMBOLS[id] ?? SYMBOLS['star']!));
}

export const isToy = (id: string): id is WeaponId => id in TOYS;

/** Paints in memory instead of on the graphics card, because reading a picture back from there is slow. */
function picture(size: number, x: number, y: number, scale: number, paint: (c: Ctx) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.translate(x, y);
  c.scale(scale, scale);
  paint(c);
  return canvas.toDataURL();
}

const urls = new Map<string, string>();
/** Icon as an image URL for the DOM screens. */
export function iconUrl(id: string, gold = false): string {
  const key = `${id}-${gold}`;
  let url = urls.get(key);
  if (!url) {
    url = picture(144, 72, 72, 3.05, (c) => {
      if (isToy(id)) TOYS[id](c, gold);
      else (SYMBOLS[id] ?? SYMBOLS['star']!)(c);
    });
    urls.set(key, url);
  }
  return url;
}

/** The whole hero, standing still. */
export function heroUrl(id: HeroId): string {
  const key = `hero-${id}`;
  let url = urls.get(key);
  if (!url) urls.set(key, (url = picture(200, 104, 126, 2, (c) => HERO_LOOKS[id].draw(c, 21))));
  return url;
}

/** Prepares every icon during loading, a few at a time, so none is made in the middle of a fight. */
export async function warmIcons(): Promise<void> {
  const jobs = [
    ...(Object.keys(WEAPONS) as WeaponId[]).flatMap((id) => [() => iconUrl(id, isFusion(id)), () => iconUrl(id, true)]),
    ...['coin', 'star', 'drop', 'laddoo', 'reroll', ...STAT_IDS.map((id) => STATS[id].icon)].map((id) => () => iconUrl(id)),
    ...HERO_IDS.map((id) => () => heroUrl(id)),
  ];
  for (let start = performance.now(); jobs.length > 0; ) {
    jobs.pop()!();
    if (performance.now() - start < 12) continue;
    await new Promise((go) => setTimeout(go));
    start = performance.now();
  }
}
