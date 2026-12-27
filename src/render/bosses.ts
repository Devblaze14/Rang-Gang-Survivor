import { BalloonBunty } from '../bosses/balloonBunty.ts';
import type { Boss } from '../bosses/boss.ts';
import { DjDhamaka } from '../bosses/djDhamaka.ts';
import { ProfessorPakkaRang } from '../bosses/professor.ts';
import { Safedi9000 } from '../bosses/safedi9000.ts';
import { TankerChachi } from '../bosses/tankerChachi.ts';
import { SAFEDI_ARMOUR, type BossId } from '../data/bosses.ts';
import { PALETTE } from '../data/palette.ts';
import type { Run } from '../game/run.ts';
import { dizzy, drawKid, shadow, type KidLook } from './characters.ts';
import { box, circle, heartPath, ink, line, oval, poly, TAU, tint, type Ctx } from './draw.ts';

const { ink: INK, white, pink, marigold, sky, violet, green, red } = PALETTE;

const BUNTY: KidLook = { skin: '#C98A5B', hair: 'quiff', accent: green, mouth: 'smirk' };
const DJ: KidLook = { skin: '#A5673F', hair: 'messy', accent: violet, glasses: 'sun', mouth: 'open' };
const PROF: KidLook = { skin: '#D9A06E', hair: 'messy', accent: sky, glasses: 'goggles', mouth: 'open', hairColor: '#F4F1FA' };
const CHACHI: KidLook = { skin: '#B87848', hair: 'bun', accent: marigold, mouth: 'smirk' };
const NEPHEW: KidLook = { skin: '#C98A5B', hair: 'tuft', accent: sky, mouth: 'open' };

const hitColor = (flash: number, color: string): string => (flash > 0 ? white : color);

function balloon(c: Ctx, r: number, wobble: number, color: string): void {
  oval(c, 0, 0, r * (1 + wobble), r * (1 - wobble));
  ink(c, color, 4.5);
  oval(c, -r * 0.36, -r * 0.4, r * 0.14, r * 0.28, 0.6);
  ink(c, 'rgba(255,255,255,.75)', 0);
  c.beginPath();
  c.arc(0, 0, r * 0.78, 0.4, 1.5);
  ink(c, null, 5, 'rgba(255,255,255,.35)');
}

function drawBunty(c: Ctx, b: BalloonBunty, time: number): void {
  if (b.minis.length > 0) {
    for (const m of [...b.minis].sort((p, q) => p.part.y - q.part.y)) {
      const { x, y, r, flash } = m.part;
      shadow(c, x, y + r * 0.9, r);
      c.save();
      c.translate(x, y - m.lift);
      balloon(c, r, Math.sin(time * 9 + r + x * 0.01) * 0.07, hitColor(flash, green));
      c.translate(0, -r * 1.15);
      // The real one is the one in sunglasses.
      drawKid(c, 20, m.real ? { ...BUNTY, glasses: 'sun' } : BUNTY);
      c.restore();
    }
    return;
  }
  const part = b.parts[0];
  if (!part) return;
  const r = 60;
  shadow(c, b.x, b.y + r * 0.85, r * (1 - b.lift / 420), 0.28);
  c.save();
  c.translate(b.x, b.y - b.lift);
  const stretch = b.state === 'bounce' ? -0.12 : b.state === 'dizzy' ? Math.sin(time * 16) * 0.13 : Math.sin(time * 5) * 0.05;
  c.save();
  c.rotate(b.state === 'roll' ? b.roll : 0);
  balloon(c, r, stretch, hitColor(part.flash, green));
  c.restore();
  c.translate(0, -r * (1 - stretch) - 22);
  c.rotate(Math.sin(time * 6) * 0.1);
  c.scale(b.face, 1);
  drawKid(c, 28, BUNTY);
  if (b.weak) dizzy(c, 0, -62, 30, time);
  c.restore();
}

function speaker(c: Ctx, x: number, y: number, flash: number, pulse: number): void {
  shadow(c, x, y + 48, 44, 0.24);
  c.save();
  c.translate(x, y);
  for (const oy of [6, -52]) {
    box(c, -36, oy - 14, 72, 58, 9); ink(c, hitColor(flash, '#4A2B73'), 4);
    circle(c, 0, oy + 15, 21 + pulse * 3); ink(c, '#2A1230', 0);
    circle(c, 0, oy + 15, 14 + pulse * 4); ink(c, pink, 3);
    circle(c, 0, oy + 15, 5); ink(c, white, 0);
  }
  c.restore();
}

function drawDj(c: Ctx, b: DjDhamaka, run: Run, time: number): void {
  const beat = 1 - Math.min(1, ((run.time / run.beatLength) % 1) * 1.6);
  for (const p of b.parts) if (p.alive && p.name !== 'main') speaker(c, p.x, p.y, p.flash, beat);
  const main = b.parts[0]!;
  shadow(c, b.x, b.y + 60, 100, 0.26);
  c.save();
  c.translate(b.x, b.y);
  c.save();
  c.translate(0, -52 - beat * 6);
  c.rotate(Math.sin(time * 8) * 0.09);
  drawKid(c, 32, DJ);
  // Headphones.
  c.beginPath(); c.arc(0, -34, 31, Math.PI * 1.02, TAU * 0.99); ink(c, null, 7, INK);
  for (const s of [-1, 1]) { box(c, s * 30 - 7, -40, 14, 22, 6); ink(c, pink, 3); }
  c.restore();
  for (const s of [-1, 1]) { circle(c, s * 60, 52, 17); ink(c, INK, 0); circle(c, s * 60, 52, 7); ink(c, '#C9C3D1', 0); }
  box(c, -92, -18, 184, 66, 12); ink(c, hitColor(main.flash, violet), 4.5);
  for (const s of [-1, 1]) {
    circle(c, s * 46, 14, 21); ink(c, '#2A1230', 3);
    c.save(); c.translate(s * 46, 14); c.rotate(time * 3 * s); line(c, 0, 0, 15, 0, 3, marigold); c.restore();
    circle(c, s * 46, 14, 5); ink(c, marigold, 0);
  }
  for (let i = 0; i < 5; i++) {
    const h = 8 + Math.abs(Math.sin(time * 9 + i * 1.7)) * 20;
    box(c, -17 + i * 7.5, 30 - h, 5, h, 1);
    ink(c, [pink, marigold, green, sky, white][i]!, 0);
  }
  if (b.weak) {
    for (let i = 0; i < 6; i++) {
      const t = (time * 0.8 + i / 6) % 1;
      circle(c, -60 + i * 24 + Math.sin(i + time * 3) * 8, -20 - t * 90, 9 + t * 18);
      c.fillStyle = `rgba(110,95,125,${0.5 * (1 - t)})`;
      c.fill();
    }
  }
  c.restore();
  if (b.shielded) {
    c.setLineDash([16, 12]);
    c.lineDashOffset = -time * 40;
    circle(c, b.x, b.y - 12, 104);
    ink(c, 'rgba(122,60,255,.12)', 5, violet);
    c.setLineDash([]);
    c.lineDashOffset = 0;
  }
}

function drawProfessor(c: Ctx, b: ProfessorPakkaRang, time: number): void {
  const u = 30 * b.scale;
  const main = b.parts[0]!;
  shadow(c, b.x, b.y + u * 0.9, u, 0.26);
  c.save();
  c.translate(b.x, b.y + u * 0.9);
  if (b.state === 'tripped') c.rotate(b.face * 1.25);
  else c.rotate(Math.sin(time * 5) * 0.05);
  const sq = Math.sin(time * 8) * 0.03;
  c.scale(b.face * (1 + sq), 1 - sq);
  c.translate(0, -u * 0.9);
  // Wild white hair behind the head.
  c.beginPath();
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * 0.95 + (i / 22) * Math.PI * 1.1;
    const d = u * (i % 2 ? 1.05 : 1.55 + Math.sin(time * 6 + i) * 0.05);
    c.lineTo(Math.cos(a) * d, -1.02 * u + Math.sin(a) * d);
  }
  c.closePath();
  ink(c, '#F4F1FA', 3.5);
  drawKid(c, u, { ...PROF, cloth: b.grown ? '#DDF6D8' : '#FFFFFF' });
  poly(c, [[u * 0.7, u * 0.1], [u * 0.98, u * 0.1], [u * 1.18, u * 0.66], [u * 0.5, u * 0.66]]);
  ink(c, b.grown ? '#FF7A1A' : [pink, sky, marigold][Math.floor(time * 2) % 3]!, 3);
  if (main.flash > 0) {
    c.globalAlpha = 0.6;
    circle(c, 0, -u * 0.5, u * 1.2); ink(c, white, 0);
    c.globalAlpha = 1;
  }
  c.restore();
  if (b.weak) dizzy(c, b.x, b.y - u * 2.2, u, time);
  if (b.state === 'marking') {
    c.save(); c.translate(b.x + 34, b.y - u * 1.9);
    box(c, 0, 0, 40, 30, 4); ink(c, white, 3);
    line(c, 8, 10, 32, 10, 3, red); line(c, 8, 19, 26, 19, 3, red);
    c.restore();
  }
}

function drawChachi(c: Ctx, b: TankerChachi, run: Run, time: number): void {
  const main = b.parts[0]!;
  shadow(c, b.x, b.y + 50, 92, 0.28);
  if (b.state === 'lights') {
    const g = c.createRadialGradient(b.x, b.y, 20, b.x + Math.cos(b.heading) * 200, b.y + Math.sin(b.heading) * 200, 320);
    g.addColorStop(0, 'rgba(255,240,150,.75)');
    g.addColorStop(1, 'rgba(255,240,150,0)');
    c.save(); c.translate(b.x, b.y); c.rotate(b.heading);
    poly(c, [[40, -26], [420, -100], [420, 100], [40, 26]]);
    c.restore();
    c.fillStyle = g; c.fill();
  }
  c.save();
  c.translate(b.x, b.y);
  c.scale(b.face, 1);
  if (b.state === 'charge') c.rotate(Math.sin(time * 40) * 0.025);
  if (b.state === 'stuck') c.rotate(0.12);
  for (const x of [-56, -14, 56]) { circle(c, x, 44, 18); ink(c, INK, 0); circle(c, x, 44, 8); ink(c, '#C9C3D1', 0); }
  box(c, -96, -34, 128, 72, 32); ink(c, hitColor(main.flash, marigold), 4.5);
  line(c, -74, -18, 10, -18, 6, 'rgba(255,255,255,.6)');
  box(c, -78, -2, 92, 24, 6); ink(c, white, 3);
  c.save(); c.scale(b.face, 1); c.fillStyle = INK; c.font = '800 17px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.fillText('PAANI', -32 * b.face, 16); c.restore();
  box(c, 32, -46, 60, 84, 12); ink(c, hitColor(main.flash, red), 4.5);
  c.save();
  box(c, 42, -38, 42, 36, 7); ink(c, '#BFE6F5', 3.5);
  c.clip();
  c.translate(62, 4);
  drawKid(c, 18, b.onRoof ? NEPHEW : CHACHI);
  c.restore();
  circle(c, 91, 14, 8); ink(c, '#FFF2B0', 3);
  if (b.onRoof) {
    c.save(); c.translate(-30, -62); c.rotate(Math.sin(time * 7) * 0.1);
    drawKid(c, 27, CHACHI);
    c.rotate(-0.6 + Math.sin(time * 9) * 0.3); chappal(c, 34, -34, 0.7, red);
    c.restore();
  }
  c.restore();
  if (b.weak) dizzy(c, b.x, b.y - (b.onRoof ? 135 : 74), 40, time);

  if (b.state === 'hose') {
    const end = b.hoseEnd(run.obstacles);
    if (!b.hoseOn) {
      c.setLineDash([14, 10]);
      line(c, b.x, b.y, end.x, end.y, 5, red);
      c.setLineDash([]);
    } else {
      line(c, b.x, b.y, end.x, end.y, 34, INK);
      line(c, b.x, b.y, end.x, end.y, 26, marigold);
      line(c, b.x, b.y, end.x, end.y, 9, '#FFF2B0');
      circle(c, end.x, end.y, 26 + Math.sin(time * 40) * 5); ink(c, marigold, 4);
    }
  }
}

export function chappal(c: Ctx, x: number, y: number, s: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  c.ellipse(0, 0, 15, 28, 0, 0, TAU);
  ink(c, color, 4);
  c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(0, -16, 0, -14); c.quadraticCurveTo(0, -16, 12, 2);
  ink(c, null, 6, INK);
  c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(0, -16, 0, -14); c.quadraticCurveTo(0, -16, 12, 2);
  ink(c, null, 3, white);
  c.restore();
}

/** A boss reduced to one kid-sized figure: helpers, and the bleached friends in the last fight. */
export function drawBossKid(c: Ctx, id: BossId, x: number, y: number, u: number, time: number, bleached: boolean): void {
  const looks: Record<BossId, KidLook> = { bunty: BUNTY, dj: DJ, professor: PROF, chachi: CHACHI, safedi: BUNTY };
  const accents: Record<BossId, string> = { bunty: green, dj: violet, professor: sky, chachi: marigold, safedi: white };
  const look = { ...looks[id], cloth: bleached ? '#FFFFFF' : tint(accents[id], 0.35), accent: bleached ? '#DCEBF7' : accents[id], ...(bleached && { skin: '#EEF4F8' }) };
  shadow(c, x, y + u * 0.9, u);
  c.save();
  c.translate(x, y + u * 0.9);
  c.rotate(Math.sin(time * 7 + x * 0.01) * 0.12);
  c.translate(0, -u * 0.9 - Math.abs(Math.sin(time * 6)) * 6);
  drawKid(c, u, look);
  c.restore();
}

function drawSafedi(c: Ctx, b: Safedi9000, run: Run, time: number): void {
  const main = b.parts[0]!;
  const done = b.hp <= 0;
  if (b.field > 0) {
    circle(c, b.x, b.y, b.field);
    ink(c, 'rgba(235,248,255,.35)', 12, white);
    circle(c, b.x, b.y, b.field + 6);
    ink(c, null, 3, '#8FD3FF');
  }
  if (b.pulling) {
    for (let i = 0; i < 14; i++) {
      const t = 1 - ((time * 0.7 + i / 14) % 1);
      const a = i * 2.4 + time * 1.4;
      const d = 110 + t * 330;
      line(c, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.9, b.x + Math.cos(a + 0.12) * (d + 34), b.y + Math.sin(a + 0.12) * (d + 34) * 0.9, 5, `rgba(15,155,255,${0.55 * (1 - t) + 0.1})`);
    }
  }
  shadow(c, b.x, b.y + 108, 120, 0.3);
  c.save();
  c.translate(b.x, b.y);
  const shake = done ? 0 : b.stage === 2 ? 4 : 1.2;
  c.translate(Math.sin(time * 47) * shake, 0);
  c.rotate(Math.sin(time * (b.stage === 2 ? 26 : 3)) * (b.stage === 2 ? 0.03 : 0.012));
  box(c, -112, -140, 224, 252, 26); ink(c, hitColor(main.flash, '#FFFFFF'), 6);
  box(c, -112, -140, 224, 54, 24); ink(c, '#E6F2FB', 5);
  box(c, -94, -128, 74, 30, 8); ink(c, '#2A3A66', 3.5);
  c.fillStyle = '#8FF0FF'; c.font = '800 18px "Baloo 2", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.fillText(done ? 'ERROR' : ['WASH', 'SPIN', 'FULL'][b.stage - 1]!, -57, -106);
  for (const [i, x] of [16, 48, 80].entries()) {
    circle(c, x, -113, 11); ink(c, ['#CFE6F6', '#BFE0F5', red][i]!, 3.5);
    c.save(); c.translate(x, -113); c.rotate(time * (i + 1)); line(c, 0, 0, 0, -7, 3); c.restore();
  }

  // Pink gauge around the eye, with ticks where the armour changes.
  const R = 92;
  const cy = 10;
  c.beginPath(); c.arc(0, cy, R, 0, TAU); ink(c, '#EAF3FA', 5);
  const a0 = -Math.PI / 2;
  if (b.pink > 0) {
    c.beginPath(); c.arc(0, cy, R - 9, a0, a0 + TAU * Math.min(1, b.pink)); ink(c, null, 12, b.pink < SAFEDI_ARMOUR.low ? '#F49ABF' : pink);
  }
  for (const m of [SAFEDI_ARMOUR.low, SAFEDI_ARMOUR.high]) {
    const a = a0 + TAU * m;
    line(c, Math.cos(a) * (R - 18), cy + Math.sin(a) * (R - 18), Math.cos(a) * (R + 3), cy + Math.sin(a) * (R + 3), 5);
  }

  // The door is one giant eye that watches the player.
  circle(c, 0, cy, 70); ink(c, '#DDF1FD', 5);
  c.save();
  circle(c, 0, cy, 66);
  c.clip();
  c.fillStyle = '#A9DBF7';
  c.fillRect(-80, cy + 26 + Math.sin(time * 3) * 5, 160, 80);
  for (let i = 0; i < 5; i++) {
    const a = time * (b.stage === 2 ? 7 : 1.6) + (i / 5) * TAU;
    oval(c, Math.cos(a) * 46, cy + Math.sin(a) * 46, 16, 10, a); ink(c, ['#FFFFFF', '#CFE6F6'][i % 2]!, 3);
  }
  const look = Math.atan2(run.player.y - b.y, run.player.x - b.x);
  const lx = done ? 0 : Math.cos(look) * 18;
  const ly = done ? 0 : Math.sin(look) * 16;
  circle(c, lx, cy + ly, 33); ink(c, white, 4);
  if (done) {
    line(c, -14, cy - 14, 14, cy + 14, 8); line(c, 14, cy - 14, -14, cy + 14, 8);
  } else {
    circle(c, lx * 1.4, cy + ly * 1.4, 18); ink(c, b.weak ? pink : '#2A6BD8', 3.5);
    circle(c, lx * 1.4 - 5, cy + ly * 1.4 - 6, 5); ink(c, white, 0);
  }
  c.restore();
  if (!done) { line(c, -52, cy - 72, -8, cy - 58, 11); line(c, 52, cy - 72, 8, cy - 58, 11); }
  c.restore();
  if (b.weak) dizzy(c, b.x, b.y - 150, 60, time);

  for (const f of b.friends) {
    drawBossKid(c, f.id, f.x, f.y, 25, time, !f.freed);
    if (!f.freed) {
      const w = 60;
      box(c, f.x - w / 2, f.y - 66, w, 8, 4); ink(c, white, 2.4);
      box(c, f.x - w / 2 + 1, f.y - 65, (w - 2) * Math.max(0, 1 - f.part.hp / f.part.maxHp), 6, 3); ink(c, pink, 0);
    } else {
      heartPath(c, f.x, f.y - 66 + Math.sin(time * 5) * 3, 8); ink(c, pink, 2.4);
    }
  }
}

export function drawBoss(c: Ctx, b: Boss, run: Run, time: number): void {
  if (b instanceof BalloonBunty) drawBunty(c, b, time);
  else if (b instanceof DjDhamaka) drawDj(c, b, run, time);
  else if (b instanceof ProfessorPakkaRang) drawProfessor(c, b, time);
  else if (b instanceof TankerChachi) drawChachi(c, b, run, time);
  else if (b instanceof Safedi9000) drawSafedi(c, b, run, time);
}

/** SAFEDI after the rainbow: a fountain everyone dances around. */
export function drawFountain(c: Ctx, x: number, y: number, time: number): void {
  shadow(c, x, y + 96, 150, 0.25);
  c.save();
  c.translate(x, y);
  oval(c, 0, 92, 150, 44); ink(c, '#CFE6F6', 5);
  oval(c, 0, 86, 130, 33); ink(c, pink, 4);
  c.rotate(-0.06);
  box(c, -84, -90, 168, 178, 22); ink(c, white, 6);
  circle(c, 0, 0, 54); ink(c, '#DDF1FD', 5);
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 20, -6, 10, Math.PI, TAU); ink(c, null, 5); }
  c.beginPath(); c.arc(0, 8, 20, 0.2, Math.PI - 0.2); ink(c, null, 5);
  const colors = [pink, marigold, green, violet, sky];
  for (let i = 0; i < 40; i++) {
    const t = (time * 0.75 + i * 0.137) % 1;
    const a = (i * 2.399) % TAU;
    const d = 130 * t;
    circle(c, Math.cos(a) * d, -92 - Math.sin(t * Math.PI) * 130 + t * t * 150, 7 - t * 3);
    ink(c, colors[i % 5]!, 1.6);
  }
  c.restore();
}
