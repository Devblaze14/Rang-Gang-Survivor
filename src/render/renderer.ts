import { ProfessorPakkaRang, TEST_TIME } from '../bosses/professor.ts';
import { TankerChachi } from '../bosses/tankerChachi.ts';
import { ELITE, ENEMIES, ENEMY_RADIUS, type EnemyKind } from '../data/enemies.ts';
import type { Obstacle } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import type { Run } from '../game/run.ts';
import { LOOP } from '../game/loop.ts';
import type { Enemy, Feature, Pickup, Projectile, Puddle, Ring, Zone } from '../game/types.ts';
import { HALO, haloPosition, HOSE, hoseHeads, hosePosition, hoseScale, weaponSlot } from '../game/weapons.ts';
import { chappal, drawBoss, drawBossKid, drawFountain } from './bosses.ts';
import { Camera } from './camera.ts';
import { drawDancer, drawEnemy, drawHero, shadow, warmEnemy, warmHero, warmProps } from './characters.ts';
import { box, circle, digits, dot, heartPath, makeCanvas, ink, label, line, oval, poly, sprite, stamp, TAU, tint, type Ctx } from './draw.ts';
import { Effects } from './effects.ts';
import { drawSymbol, drawToy } from './icons.ts';
import { drawArena, drawFeature, drawObstacle, drawTrain, WorldView } from './world.ts';

const { ink: INK, white, pink, marigold } = PALETTE;

/** Seconds between the player being hit and the end of the red tint. */
const HURT_TINT = 0.12;

/** One thing standing on the street. Entries are reused, because there are over a hundred in every frame. */
interface Standing { y: number; prop: Obstacle | null; feature: Feature | null; enemy: Enemy | null; draw: (() => void) | null }

/** Picture sizes to fall back to when the device is too slow, sharpest first. */
const STEPS = [2, 1.5, 1.25, 1] as const;

export class Renderer {
  readonly cam = new Camera();
  readonly world: WorldView;
  readonly fx: Effects;
  readonly canvas: HTMLCanvasElement;
  private readonly c: Ctx;
  private readonly phone: boolean;
  private dpr = 1;
  /** Upper limit for the sharpness, lowered by `watch`. */
  private sharp: number;
  private readonly standing: Standing[] = [];
  private readonly order: Standing[] = [];
  /** Pictures still to prepare. */
  private jobs: (() => void)[] = [];
  /** Frames left in which every kind of drawing is used once, see `prime`. */
  private priming = 3;
  private readonly pace = { played: 0, sum: 0, n: 0, before: 0, done: false };
  private time = 0;
  /** Where the player sits on screen, as a share of the view away from the middle. */
  offset = { x: 0, y: 0 };
  /** 0 turns shake off and softens flashes. */
  motion = 1;

  constructor(canvas: HTMLCanvasElement, phone: boolean) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.phone = phone;
    this.sharp = phone ? 1.5 : 2;
    this.world = new WorldView(phone);
    this.fx = new Effects(this.world, this.cam, phone);
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.sharp);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.cam.resize(w, h, this.phone);
  }

  /** Forget the last world and look at the new one. */
  enter(run: Run): void {
    this.world.reset(run.levelIndex);
    this.fx.clear();
    this.cam.snap(run.player.x, run.player.y);
    const kinds = new Set<EnemyKind>(run.level.mix.map((m) => m.kind));
    const color = (k: EnemyKind): string => ENEMIES[k].color;
    // Small things are drawn once on a canvas that nobody sees.
    const { ctx } = makeCanvas(1, 1);
    const pickup = (kind: Pickup['kind'], value: number) => () => drawPickup(ctx, { kind, value, x: 0, y: 0, age: 1 } as Pickup, 0);
    this.jobs = [
      ...this.world.warm(pink),
      () => { for (const col of [white, marigold]) digits(ctx, '0', 0, 0, 16, col); },
      () => { for (const col of [pink, white, marigold, PALETTE.sky, PALETTE.green, PALETTE.violet, PALETTE.red, PALETTE.bleach]) dot(ctx, 0, 0, 5, col); },
      ...[1, 3, 5].map((v) => pickup('xp', v)),
      ...(['coin', 'laddoo', 'thandai', 'chest'] as const).map((k) => pickup(k, 1)),
      ...warmProps([...kinds]),
      ...warmHero(run.build.hero, run.player.r + 1),
      ...[...kinds].flatMap((k) => warmEnemy(k, ENEMY_RADIUS * ENEMIES[k].size)),
      ...[...new Set([...kinds].map(color))].flatMap((k) => this.world.warm(k)),
      ...[...kinds].flatMap((k) => warmEnemy(k, ENEMY_RADIUS * ENEMIES[k].size * ELITE.size)),
      ...warmEnemy('gold', ENEMY_RADIUS * ENEMIES.gold.size),
    ].reverse();
  }

  /** Prepares pictures for a few milliseconds. */
  private warm(ms: number): void {
    const start = performance.now();
    while (this.jobs.length > 0 && performance.now() - start < ms) this.jobs.pop()!();
  }

  /**
   * Lowers the picture quality one step when frames keep coming too slowly while playing.
   * If that does not help, the picture was not the reason, so the step is taken back.
   */
  watch(gap: number): void {
    const p = this.pace;
    p.played += gap;
    // The start of a session is always uneven, and a very long gap is a hidden tab or an ad.
    if (p.done || p.played < 10 || gap > 0.25) return;
    p.sum += gap;
    p.n++;
    if (p.sum < 3) return;
    const average = p.sum / p.n;
    p.sum = 0;
    p.n = 0;
    const at = STEPS.findIndex((v) => v <= this.dpr);
    if (p.before > 0 && average > p.before * 0.93) {
      this.sharp = STEPS[Math.max(0, at - 1)]!;
      p.done = true;
    } else if (average > 0.022 && at >= 0 && at < STEPS.length - 1) {
      p.before = average;
      this.sharp = STEPS[at + 1]!;
      this.fx.detail = 0.6;
    } else {
      p.before = 0;
      return;
    }
    this.resize();
  }

  /** `px`, `py`: the player's position smoothed between fixed steps. */
  draw(run: Run, dt: number, px: number, py: number): void {
    this.time += dt;
    this.warm(this.phone ? 3 : 4);
    const { c, cam, fx, time } = this;
    const p = run.player;
    let fx0 = px;
    let fy0 = py;
    if ((run.phase === 'bossIntro' || run.phase === 'bossDefeat' || run.phase === 'ending') && run.boss) {
      // Look between the player and the star of the scene.
      fx0 = (px + run.boss.x * 1.5) / 2.5;
      fy0 = (py + run.boss.y * 1.5) / 2.5;
    } else if (run.boss && run.phase === 'boss') {
      fx0 += Math.max(-190, Math.min(190, (run.boss.x - px) * 0.32));
      fy0 += Math.max(-205, Math.min(205, (run.boss.y - py) * 0.52));
    }
    fx0 -= this.offset.x * cam.viewW;
    fy0 -= this.offset.y * cam.viewH;
    cam.follow(fx0, fy0, p.vx, p.vy, dt, this.motion);
    fx.update(dt);

    const s = this.dpr * cam.zoom;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = PALETTE.sand;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(
      s, 0, 0, s,
      this.canvas.width / 2 - (cam.x + cam.shakeX) * s, this.canvas.height / 2 - (cam.y + cam.shakeY) * s,
    );
    c.lineJoin = 'round';
    c.lineCap = 'round';

    if (this.priming > 0) this.prime(run);
    this.world.drawGround(c, cam);
    for (const q of run.puddles) drawPuddle(c, q, time);
    drawArena(c, run);
    fx.drawLoop(c);
    this.drawPath(run, px, py);
    this.drawSquare(run);
    if (run.boss instanceof ProfessorPakkaRang && run.boss.test) this.drawTest(run.boss);
    for (const z of run.zones) drawZone(c, z, time);
    for (const g of run.rings) drawRing(c, g);
    for (const k of run.pickups.items) if (cam.sees(k.x, k.y, 30)) drawPickup(c, k, time);
    fx.drawDancers(c, time);
    this.drawStanding(run, px, py);
    for (const shot of run.shots.items) if (cam.sees(shot.x, shot.y, 60)) drawShot(c, shot, time);
    this.drawHelpers(run);
    fx.drawAir(c);
    if (run.phase !== 'won' && run.phase !== 'ending') this.drawPointers(run, px, py);

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawOverlay(run);
  }

  /**
   * The graphics card stops for a moment when it meets a new kind of drawing. This uses all of them once
   * behind the title, under the ground picture, so it does not happen in a fight.
   */
  private prime(run: Run): void {
    const { c, cam } = this;
    this.priming--;
    const { x, y } = cam;
    for (const alpha of [1, 0.5]) {
      for (const turn of [0, 0.3]) {
        c.save();
        c.translate(x, y);
        c.rotate(turn);
        c.globalAlpha = alpha;
        dot(c, 0, 0, 9.3, pink);
        digits(c, '12', 0, 0, 17, white);
        drawToy(c, 'pichkari', false);
        label(c, 'x', 0, 0, 24, pink);
        for (const path of [() => circle(c, 3, 4, 50), () => box(c, 0, 0, 60, 40, 9), () => poly(c, [[0, 0], [70, 9], [30, 60]]), () => heartPath(c, 0, 0, 30), () => oval(c, 0, 0, 40, 20, 0.3)]) {
          path(); ink(c, 'rgba(255,46,136,.4)', 6);
          path(); ink(c, pink, 3);
        }
        c.setLineDash([20, 13]);
        box(c, 0, 0, 200, 150, 22); ink(c, null, 9);
        line(c, 0, 0, 90, 30, 6);
        c.setLineDash([]);
        c.fillRect(0, 0, 40, 20);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    drawZone(c, { shape: 'circle', x, y, r: 60, t: 0.5, dur: 1, color: pink } as Zone, 0);
    drawZone(c, { shape: 'line', x, y, x2: x + 90, y2: y + 30, r: 30, t: 0.5, dur: 1, color: pink } as Zone, 0);
    drawRing(c, { x, y, r: 60, max: 90, gap: 0, gapHalf: 0.4, color: pink, friendly: true } as Ring);
    drawDancer(c, 'chhotu', run.player.r, x, y, 0.4, true, false);
  }

  /** The wet trail that becomes a Colour Loop when it crosses itself. */
  private drawPath(run: Run, px: number, py: number): void {
    const { path } = run.loop;
    if (path.length < 3 || run.phase === 'won' || run.phase === 'ending') return;
    const { c } = this;
    // Old parts are thinner, because they are about to dry.
    for (const [width, color] of [[13, INK], [8, white], [3, pink]] as const) {
      c.strokeStyle = color;
      for (let from = 0; from < path.length - 1; from += 8) {
        const age = (run.time - path[from]!.at) / LOOP.seconds;
        c.globalAlpha = Math.min(1, (1 - age) * 2.5) * (color === INK ? 0.5 : 1);
        c.lineWidth = width * Math.min(1, 0.45 + (1 - age));
        c.beginPath();
        for (let i = from; i <= Math.min(from + 8, path.length - 1); i++) c.lineTo(path[i]!.x, path[i]!.y + 14);
        if (from + 8 >= path.length - 1) c.lineTo(px, py + 14);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  /** The square of the painting event. */
  private drawSquare(run: Run): void {
    const e = run.streets.now;
    if (!e?.area) return;
    const { c, time } = this;
    const { x, y, w, h } = e.area;
    box(c, x, y, w, h, 22);
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fill();
    c.setLineDash([26, 16]);
    c.lineDashOffset = -time * 50;
    ink(c, null, 11, INK);
    ink(c, null, 6, e.dur - e.t < 5 && Math.floor(time * 6) % 2 ? PALETTE.red : white);
    c.setLineDash([]);
    c.lineDashOffset = 0;
    label(c, `${Math.min(100, Math.floor(e.share * 100))}%`, x + w / 2, y - 20, 30, white);
  }

  /** Props, kids, boss and player sorted by how far down the screen they stand. */
  private drawStanding(run: Run, px: number, py: number): void {
    const { c, cam, time } = this;
    const list = this.order;
    list.length = 0;
    const add = (y: number): Standing => {
      const s = (this.standing[list.length] ??= { y, prop: null, feature: null, enemy: null, draw: null });
      s.y = y;
      s.prop = s.feature = s.enemy = s.draw = null;
      list.push(s);
      return s;
    };
    for (const o of run.obstacles) {
      if (cam.sees(o.x + o.w / 2, o.y + o.h / 2, Math.max(o.w, o.h) / 2 + 110)) add(o.y + o.h).prop = o;
    }
    for (const f of run.features) if (f.alive && cam.sees(f.x, f.y, 80)) add(f.y + 16).feature = f;
    for (const e of run.enemies.items) if (cam.sees(e.x, e.y, 140)) add(e.y + e.r).enemy = e;
    if (run.boss) {
      const b = run.boss;
      const saved = run.phase === 'ending' || run.phase === 'won';
      if (saved && b.def.id === 'safedi') {
        add(b.y + 90).draw = () => drawFountain(c, b.x, b.y, time);
        this.addCrowd(run, (y, draw) => { add(y).draw = draw; });
      } else if (run.phase === 'bossDefeat' && b.def.id !== 'safedi') {
        add(b.y + 40).draw = () => this.drawBeatenBoss(run);
      } else add(b.y + 50).draw = () => drawBoss(c, b, run, time);
    }
    if (run.level.trainY !== undefined) {
      const y = run.level.trainY;
      add(y + 48).draw = () => drawTrain(c, run, y);
    }
    list.sort((a, b) => a.y - b.y);
    for (const s of list) {
      if (s.enemy) drawEnemy(c, s.enemy, time);
      else if (s.prop) drawObstacle(c, s.prop, run);
      else if (s.feature) drawFeature(c, s.feature, time);
      else s.draw!();
    }
    // The player is always on top so you never lose yourself in a crowd.
    this.drawPlayer(run, px, py);
  }

  private addCrowd(run: Run, add: (y: number, draw: () => void) => void): void {
    const { c, time, fx } = this;
    const b = run.boss!;
    const guests = fx.guests.length > 0 ? fx.guests : (['chhotu', 'pinky', 'bablu', 'dabba', 'chhotu', 'pinky'] as const);
    const n = Math.max(16, guests.length);
    for (let i = 0; i < n; i++) {
      const kind = guests[i % guests.length]!;
      const ring = i % 2;
      const a = (i / n) * TAU + time * 0.35 * (ring ? 1 : -1);
      const x = b.x + Math.cos(a) * (230 + ring * 75);
      const y = b.y + 60 + Math.sin(a) * (150 + ring * 55);
      const r = 15 * Math.min(1.9, ENEMIES[kind].size);
      add(y + r, () => drawDancer(c, kind, r, x, y, time + i, false, Math.sin(a) > 0));
    }
    for (const [i, id] of run.build.beaten.filter((k) => k !== 'safedi').entries()) {
      const x = b.x + (i - 1.5) * 95;
      add(b.y + 170, () => drawBossKid(c, id, x, b.y + 170, 25, time + i, false));
    }
  }

  private drawBeatenBoss(run: Run): void {
    const { c, time } = this;
    const b = run.boss!;
    drawBossKid(c, b.def.id, b.x, b.y, 34, time, false);
    const w = Math.min(330, this.cam.viewW - 40);
    c.font = '800 19px "Baloo 2", system-ui, sans-serif';
    const lines = wrap(c, b.def.defeatLine, w - 40);
    const h = 24 + lines.length * 24;
    const y = b.y - 110 - h;
    box(c, b.x - w / 2, y, w, h, 16); ink(c, white, 4);
    poly(c, [[b.x - 12, y + h - 2], [b.x + 12, y + h - 2], [b.x, y + h + 18]]); ink(c, white, 4);
    c.fillStyle = white;
    c.fillRect(b.x - 10, y + h - 5, 20, 5);
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '800 19px "Baloo 2", system-ui, sans-serif';
    lines.forEach((t, i) => c.fillText(t, b.x, y + 26 + i * 24));
  }

  private drawPlayer(run: Run, px: number, py: number): void {
    const { c, time } = this;
    const p = run.player;
    const dx = px - p.x;
    const dy = py - p.y;
    const lost = run.phase === 'lost';
    // White ring: find yourself instantly on any colour.
    oval(c, px, py + p.r * 0.9, 27, 12);
    ink(c, 'rgba(255,255,255,.4)', 6, INK);
    oval(c, px, py + p.r * 0.9, 27, 12);
    ink(c, null, 3.4, white);

    const target = p.weapons[0];
    const speed = Math.hypot(p.vx, p.vy);
    const left = speed > 30 ? p.vx < 0 : Math.cos(target?.angle ?? 0) < 0;
    const blink = p.inv > 0 && p.inv < 5 && Math.floor(time * 18) % 2 === 0 && !lost;
    c.globalAlpha = blink ? 0.55 : 1;
    const dance = run.phase === 'bossDefeat' || run.phase === 'ending' || run.phase === 'won';
    drawHero(c, run.build.hero, px, py, p.r + 1, {
      walk: p.walk, speed, left, time, hurt: this.fx.hurt - (0.35 - HURT_TINT),
      stain: lost ? 4 : Math.round((1 - p.hp / p.stat('maxHp')) * 4), hop: dance ? Math.abs(Math.sin(time * 9)) * 13 : 0,
    });
    c.globalAlpha = 1;

    if (!lost && !dance) {
      p.weapons.forEach((w, i) => {
        if (w.id === 'hose') {
          for (let h = 0; h < hoseHeads(w); h++) {
            const at = hosePosition(run, w, h);
            const r = HOSE.radius * hoseScale(w);
            const x = at.x + dx;
            const y = at.y + dy;
            circle(c, x, y, r * (0.86 + Math.sin(time * 30) * 0.06));
            ink(c, 'rgba(255,46,136,.32)', 2.5, pink);
            c.save(); c.translate(x, y); c.rotate(time * 9); drawToy(c, 'hose', w.level >= 4); c.restore();
          }
          return;
        }
        if (w.id === 'halo') {
          for (let h = 0; h < HALO.count; h++) {
            const at = haloPosition(run, h);
            c.save(); c.translate(at.x + dx, at.y + dy); c.rotate(time * 11); c.scale(HALO.r / 19, HALO.r / 19); drawToy(c, 'gujiya', true); c.restore();
          }
          return;
        }
        const at = weaponSlot(run, i);
        c.save();
        c.translate(at.x + dx, at.y + dy + Math.sin(time * 4 + i) * 2);
        c.scale(0.68, 0.68);
        if (w.id !== 'drum' && w.id !== 'gujiya' && w.id !== 'thunder') {
          c.rotate(w.angle);
          if (Math.cos(w.angle) < 0) c.scale(1, -1);
        }
        drawToy(c, w.id, w.level >= 4);
        c.restore();
      });
    }
    if (p.trapped > 0) {
      circle(c, px, py - 10, 36 + Math.sin(time * 20) * 2);
      ink(c, 'rgba(190,230,255,.45)', 3.5, '#5FB8EE');
      circle(c, px - 13, py - 24, 6); ink(c, 'rgba(255,255,255,.9)', 0);
    }
    if (p.thandai > 0) { c.save(); c.translate(px + 26, py - 46); c.scale(0.55, 0.55); drawSymbol(c, 'thandai'); c.restore(); }

    if (run.fighting) {
      const by = py - p.r * 2.75 - 14 + Math.sin(time * 5) * 3;
      poly(c, [[px - 8, by - 9], [px + 8, by - 9], [px, by + 2]]);
      ink(c, pink, 2.6);
      const w = 50;
      box(c, px - w / 2, py + p.r + 13, w, 8, 4); ink(c, white, 2.6);
      const k = Math.max(0, p.hp / p.stat('maxHp'));
      box(c, px - w / 2 + 1, py + p.r + 14, (w - 2) * k, 6, 3); ink(c, k > 0.35 ? pink : PALETTE.red, 0);
    }
  }

  private drawHelpers(run: Run): void {
    const { c, time } = this;
    for (const h of run.helperActs) {
      if (h.id === 'bunty') {
        const k = h.t / h.dur;
        const y = h.y - (1 - k * k) * 620;
        shadow(c, h.x, h.y + 30, 120 * k, 0.3);
        circle(c, h.x, y - 60, 92); ink(c, pink, 6);
        oval(c, h.x - 34, y - 96, 13, 26, 0.6); ink(c, 'rgba(255,255,255,.8)', 0);
      } else if (h.id === 'chachi') {
        c.save();
        c.translate(h.x, h.y);
        c.scale(h.dir, 1);
        for (const x of [-56, -14, 56]) { circle(c, x, 44, 18); ink(c, INK, 0); }
        box(c, -96, -34, 128, 72, 32); ink(c, pink, 4.5);
        box(c, 32, -46, 60, 84, 12); ink(c, PALETTE.red, 4.5);
        box(c, 44, -36, 38, 32, 7); ink(c, '#BFE6F5', 3.5);
        c.restore();
      } else drawBossKid(c, h.id, h.id === 'dj' ? h.x : run.player.x - 60, h.id === 'dj' ? h.y : run.player.y - 40, 24, time, false);
    }
  }

  /** Arrows at the screen edge towards elites and the boss. */
  private drawPointers(run: Run, px: number, py: number): void {
    const { c, cam, time } = this;
    const mark = (x: number, y: number, color: string, size: number): void => {
      if (cam.sees(x, y, -20)) return;
      const hw = cam.viewW / 2 - 34;
      const hh = cam.viewH / 2 - 76;
      const dx = x - cam.x;
      const dy = y - cam.y;
      const k = Math.min(hw / Math.abs(dx || 1), hh / Math.abs(dy || 1));
      c.save();
      c.translate(cam.x + dx * k, cam.y + dy * k);
      c.rotate(Math.atan2(y - py, x - px));
      const s = size * (1 + Math.sin(time * 8) * 0.08);
      poly(c, [[s, 0], [-s * 0.7, -s * 0.8], [-s * 0.3, 0], [-s * 0.7, s * 0.8]]);
      ink(c, color, 3.4);
      c.restore();
    };
    for (const e of run.enemies.items) if (e.elite || e.kind === 'gold') mark(e.x, e.y, '#FFC933', e.kind === 'gold' ? 21 : 15);
    const sq = run.streets.now?.area;
    if (sq) mark(sq.x + sq.w / 2, sq.y + sq.h / 2, pink, 21);
    if (run.boss && (run.phase === 'boss' || run.phase === 'bossIntro')) mark(run.boss.x, run.boss.y, run.boss.def.color, 21);
    for (const k of run.pickups.items) if (k.kind === 'chest') mark(k.x, k.y, PALETTE.violet, 15);
  }

  private drawTest(b: ProfessorPakkaRang): void {
    const { c, time } = this;
    const t = b.test!;
    for (const o of t.circles) {
      circle(c, o.x, o.y, o.r);
      ink(c, 'rgba(255,255,255,.88)', 8, INK);
      circle(c, o.x, o.y, o.r);
      ink(c, null, 4.5, o.color);
      circle(c, o.x, o.y, o.r * (t.t / TEST_TIME));
      c.fillStyle = tint(o.color, 0.6);
      c.fill();
      shape(c, o.shape, o.x, o.y, 30 + Math.sin(time * 6) * 2, o.color);
    }
  }

  // ---- screen space ----

  private drawOverlay(run: Run): void {
    const { c, cam, fx } = this;
    const { sw, sh } = cam;
    if (fx.hurt > 0) {
      // A stretched picture: a gradient of its own would make the graphics card stop at the first hit.
      const edge = sprite('hurt', 128, 128, 0, 0, 1, (d) => {
        const g = d.createRadialGradient(64, 64, 30, 64, 64, 88);
        g.addColorStop(0, 'rgba(240,67,47,.004)');
        g.addColorStop(1, 'rgba(240,67,47,1)');
        d.fillStyle = g;
        d.fillRect(0, 0, 128, 128);
      });
      c.globalAlpha = fx.hurt * (this.motion ? 1.3 : 0.6);
      c.drawImage(edge.sheet, edge.sx, edge.sy, edge.sw, edge.sh, 0, 0, sw, sh);
      c.globalAlpha = 1;
    }
    if (fx.flash.a > 0) {
      c.globalAlpha = fx.flash.a * (this.motion ? 1 : 0.35);
      c.fillStyle = fx.flash.color;
      c.fillRect(0, 0, sw, sh);
      c.globalAlpha = 1;
    }
    if (run.phase === 'bossIntro') this.drawWipe(run.phaseTime, run.boss?.def.color ?? pink);
    const b = run.boss;
    if (b instanceof ProfessorPakkaRang && b.test && run.phase === 'boss') {
      const o = b.test.circles[b.test.answer]!;
      const size = Math.min(38, sw / 12);
      const y = Math.max(135, sh * (sw < sh ? 0.28 : 0.24));
      const w = Math.min(sw - 24, size * 10.5);
      box(c, sw / 2 - w / 2, y - size * 0.95, w, size * 1.9, 18); ink(c, white, 5);
      label(c, `Stand on ${o.name}!`, sw / 2 - size * 0.7, y + 2, size, o.color);
      shape(c, o.shape, sw / 2 + w / 2 - size, y, size * 0.58, o.color);
    }
    if (b instanceof TankerChachi && b.state === 'hose' && !b.hoseOn) label(c, 'Hide behind a pillar!', sw / 2, Math.max(135, sh * (sw < sh ? 0.28 : 0.24)), Math.min(26, sw / 16), marigold);
    this.drawBanner();
  }

  /** Three bands of colour sweep over the cut to the boss arena. */
  private drawWipe(t: number, color: string): void {
    const { c } = this;
    const { sw, sh } = this.cam;
    const k = t / 0.75;
    if (k > 1.7) return;
    for (const [i, col] of [pink, marigold, color].entries()) {
      const head = Math.min(1, Math.max(0, 1 - (k - 0.25 - i * 0.12)));
      if (head <= 0) continue;
      const w = (sw + 240) * head;
      poly(c, [[sw + 240 - w, 0], [sw + 240, 0], [sw + 240, sh], [sw + 120 - w, sh]]);
      c.fillStyle = col;
      c.fill();
    }
  }

  private drawBanner(): void {
    const b = this.fx.banner;
    if (!b) return;
    const { c } = this;
    const { sw, sh } = this.cam;
    const slide = Math.min(1, b.t / 0.25) * Math.min(1, (2.6 - b.t) / 0.25);
    const e = 1 - (1 - slide) ** 3;
    // Banners in the middle of a fight stay small and high, so they hide nobody.
    const size = Math.min(b.small ? 30 : 54, sw / (b.title.length * 0.62));
    const h = size * 2.3;
    const y = b.small ? Math.max(170, sh * 0.24) : sh * 0.3;
    c.save();
    c.translate(sw / 2 + (1 - e) * (b.t < 1 ? -sw : sw), y);
    c.rotate(-0.025);
    c.fillStyle = INK;
    c.fillRect(-sw, -h / 2 - 5, sw * 2, h + 10);
    c.fillStyle = b.color;
    c.fillRect(-sw, -h / 2, sw * 2, h);
    label(c, b.title, 0, -size * 0.28, size, white);
    c.font = `900 ${Math.max(13, size * 0.36)}px "Nunito", system-ui, sans-serif`;
    c.textAlign = 'center';
    c.lineWidth = 5;
    c.strokeStyle = INK;
    c.strokeText(b.text, 0, size * 0.62, sw - 24);
    c.fillStyle = white;
    c.fillText(b.text, 0, size * 0.62, sw - 24);
    c.restore();
  }
}

function wrap(c: Ctx, text: string, w: number): string[] {
  const lines: string[] = [];
  let now = '';
  for (const word of text.split(' ')) {
    const next = now ? `${now} ${word}` : word;
    if (c.measureText(next).width > w && now) {
      lines.push(now);
      now = word;
    } else now = next;
  }
  return [...lines, now];
}

function shape(c: Ctx, kind: 'heart' | 'square' | 'triangle', x: number, y: number, r: number, color: string): void {
  if (kind === 'heart') heartPath(c, x, y, r);
  else if (kind === 'square') box(c, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, 5);
  else poly(c, [[x, y - r], [x + r, y + r * 0.8], [x - r, y + r * 0.8]]);
  ink(c, color, 4);
}

function drawZone(c: Ctx, z: Zone, time: number): void {
  const k = Math.min(1, z.t / z.dur);
  const urgent = k > 0.7 && Math.floor(time * 14) % 2 === 0;
  if (z.shape === 'circle') {
    circle(c, z.x, z.y, z.r);
    c.globalAlpha = 0.25;
    c.fillStyle = z.color;
    c.fill();
    c.globalAlpha = 0.5;
    circle(c, z.x, z.y, z.r * k);
    c.fill();
    c.globalAlpha = 1;
    circle(c, z.x, z.y, z.r);
    ink(c, null, 7, urgent ? white : INK);
    circle(c, z.x, z.y, z.r);
    ink(c, null, 3.2, z.friendly ? pink : z.color);
    return;
  }
  const a = Math.atan2(z.y2 - z.y, z.x2 - z.x);
  const len = Math.hypot(z.x2 - z.x, z.y2 - z.y);
  c.save();
  c.translate(z.x, z.y);
  c.rotate(a);
  c.globalAlpha = 0.24;
  c.fillStyle = z.color;
  c.fillRect(0, -z.r, len, z.r * 2);
  c.globalAlpha = 0.34;
  c.fillRect(0, -z.r, len * k, z.r * 2);
  c.globalAlpha = 1;
  for (const y of [-z.r, z.r]) {
    c.setLineDash([20, 13]);
    c.lineDashOffset = -time * 60;
    line(c, 0, y, len, y, 6.5, urgent ? white : INK);
    line(c, 0, y, len, y, 3, z.color);
  }
  c.setLineDash([]);
  c.lineDashOffset = 0;
  c.restore();
}

function drawRing(c: Ctx, g: Ring): void {
  const fade = g.friendly ? Math.max(0.15, 1 - g.r / g.max) : 1;
  c.globalAlpha = fade;
  c.beginPath();
  if (g.gapHalf > 0) c.arc(g.x, g.y, g.r, g.gap + g.gapHalf, g.gap - g.gapHalf + TAU);
  else c.arc(g.x, g.y, g.r, 0, TAU);
  c.lineWidth = g.friendly ? 15 : 19;
  c.strokeStyle = INK;
  c.stroke();
  c.lineWidth = g.friendly ? 9 : 12;
  c.strokeStyle = g.color;
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(255,255,255,.8)';
  c.stroke();
  c.globalAlpha = 1;
}

function drawPuddle(c: Ctx, p: Puddle, time: number): void {
  const color = p.kind === 'slippery' ? PALETTE.green : p.kind === 'slow' ? PALETTE.violet : '#FF7A1A';
  const pulse = p.kind === 'burst' ? 1 + Math.sin(time * 18) * 0.05 * (p.age / p.life) : 1;
  const show = Math.min(1, p.age * 6, (p.life - p.age) * 3 + 0.2);
  oval(c, p.x, p.y, p.r * 1.06 * pulse * show, p.r * 0.94 * pulse * show);
  ink(c, color, 4);
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + time * (p.kind === 'slippery' ? 1.6 : 0.4);
    circle(c, p.x + Math.cos(a) * p.r * 0.5, p.y + Math.sin(a) * p.r * 0.45, 5 + (i % 2) * 3);
    c.fill();
  }
  if (p.kind === 'burst') label(c, '!', p.x, p.y, 34, white);
}

function drawPickup(c: Ctx, k: Pickup, time: number): void {
  const pop = Math.min(1, k.age * 6);
  const bob = Math.sin(time * 5 + k.x) * 2.5;
  if (k.kind === 'xp') {
    const r = (k.value >= 5 ? 9.5 : k.value >= 3 ? 7.5 : 5.8) * pop;
    // Rang drops are sky blue so they stand out on pink paint.
    const s = sprite(`xp-${k.value >= 5 ? 3 : k.value >= 3 ? 2 : 1}`, 32, 36, 16, 20, 2, (d) => {
      const q = k.value >= 5 ? 9.5 : k.value >= 3 ? 7.5 : 5.8;
      d.beginPath();
      d.moveTo(0, -q * 1.7);
      d.bezierCurveTo(q * 1.4, -q * 0.2, q, q, 0, q);
      d.bezierCurveTo(-q, q, -q * 1.4, -q * 0.2, 0, -q * 1.7);
      d.closePath();
      ink(d, k.value >= 5 ? '#FFC933' : k.value >= 3 ? '#4CE0C3' : '#5CC4FF', 2.6);
      circle(d, -q * 0.3, q * 0.1, q * 0.25); ink(d, white, 0);
    });
    if (r <= 0) return;
    c.save(); c.translate(k.x, k.y + bob); c.scale(pop, pop); stamp(c, s); c.restore();
    return;
  }
  shadow(c, k.x, k.y + 14, 12);
  c.save();
  c.translate(k.x, k.y + bob);
  const s = (k.kind === 'coin' ? 0.62 : 0.95) * pop;
  c.scale(k.kind === 'coin' ? s * Math.max(0.25, Math.abs(Math.cos(time * 4 + k.y))) : s, s);
  if (k.kind !== 'coin') { circle(c, 0, 0, 23); ink(c, 'rgba(255,255,255,.55)', 0); }
  drawSymbol(c, k.kind);
  c.restore();
}

function drawShot(c: Ctx, s: Projectile, time: number): void {
  const a = Math.atan2(s.vy, s.vx);
  switch (s.kind) {
    case 'stream':
    case 'pellet': {
      c.save();
      c.translate(s.x, s.y);
      c.rotate(a);
      stamp(c, sprite(`shot-${s.kind}`, 60, 30, 42, 15, 2, (d) => {
        if (s.kind === 'stream') {
          d.beginPath(); d.moveTo(-36, 0); d.quadraticCurveTo(-8, -8, 3, -7); d.arc(3, 0, 7, -Math.PI / 2, Math.PI / 2); d.quadraticCurveTo(-8, 8, -36, 0); d.closePath();
          ink(d, pink, 2.4); circle(d, 3, -2, 2.6); ink(d, white, 0);
        } else {
          for (const [x, y, r] of [[-12, 3, 5], [-7, -4, 6], [1, 1, 9]] as const) { circle(d, x, y, r); ink(d, pink, 2); }
          circle(d, 0, 0, 5); ink(d, '#FF8DBE', 0);
        }
      }));
      c.restore();
      return;
    }
    case 'balloon':
    case 'miniBalloon': {
      const k = Math.min(1, s.age / s.life);
      const lift = Math.sin(k * Math.PI) * (s.kind === 'balloon' ? 90 : 36);
      const r = s.kind === 'balloon' ? 12 : 8;
      shadow(c, s.x, s.y + 6, r, 0.22);
      c.save();
      c.translate(s.x, s.y - lift);
      c.rotate(k * 5);
      oval(c, 0, 0, r, r * 1.15); ink(c, s.color, 3);
      oval(c, -r * 0.35, -r * 0.4, r * 0.18, r * 0.32, 0.5); ink(c, 'rgba(255,255,255,.85)', 0);
      c.restore();
      return;
    }
    case 'gujiya':
      c.save(); c.translate(s.x, s.y); c.rotate(time * 15); c.scale(s.r / 19, s.r / 19); drawToy(c, 'gujiya', s.weaponLevel >= 4); c.restore();
      return;
    case 'rocket':
      c.save(); c.translate(s.x, s.y); c.rotate(a);
      poly(c, [[-18, -6], [-30 - Math.sin(time * 50) * 8, 0], [-18, 6]]); ink(c, marigold, 2);
      drawToy(c, 'rocket', s.weaponLevel >= 4); c.restore();
      return;
    case 'bubble':
      circle(c, s.x, s.y, s.r + Math.sin(time * 6 + s.trail) * 1.5);
      ink(c, 'rgba(200,236,255,.6)', 4, INK);
      circle(c, s.x, s.y, s.r - 2); ink(c, null, 2.5, '#7CCBF5');
      circle(c, s.x - s.r * 0.35, s.y - s.r * 0.35, s.r * 0.2); ink(c, white, 0);
      return;
    case 'chappal': {
      // Dotted path first, slipper on top.
      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const len = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < 40; i++) {
        const k = i / 40;
        const out = Math.sin(k * Math.PI);
        const side = Math.sin(k * TAU) * 70;
        circle(c, s.ax + dx * out - (dy / len) * side, s.ay + dy * out + (dx / len) * side, 3.4);
        ink(c, k < s.age / s.life ? 'rgba(42,18,48,.18)' : INK, 0);
      }
      c.save(); c.translate(s.x, s.y); c.rotate(time * 13); chappal(c, 0, 0, 1.05, PALETTE.red); c.restore();
      return;
    }
    case 'garment': {
      const turn = Math.atan2(s.y - s.ay, s.x - s.ax);
      c.save(); c.translate(s.x, s.y); c.rotate(turn + Math.sin(time * 5 + s.trail) * 0.4);
      if (s.trail % 2) { poly(c, [[-15, -9], [-7, -14], [7, -14], [15, -9], [11, -1], [8, -3], [8, 14], [-8, 14], [-8, -3], [-11, -1]]); ink(c, s.color, 3.4); }
      else { poly(c, [[-9, -14], [9, -14], [12, 14], [2, 14], [0, -3], [-2, 14], [-12, 14]]); ink(c, s.color, 3.4); }
      c.restore();
      return;
    }
    case 'note':
      c.save(); c.translate(s.x, s.y); c.rotate(Math.sin(time * 9) * 0.3);
      line(c, 6, 4, 6, -16, 7); line(c, 6, -16, 14, -11, 7); circle(c, 0, 5, 9); ink(c, s.color, 3.6);
      c.restore();
      return;
    case 'drop': {
      // Dark outline and pale core, so every enemy shot reads against any paint.
      const pulse = 1 + Math.sin(time * 14) * 0.08;
      circle(c, s.x, s.y, s.r * pulse + 1); ink(c, s.color, 4);
      circle(c, s.x, s.y, s.r * 0.45); ink(c, white, 0);
    }
  }
}
