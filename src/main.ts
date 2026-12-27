import './style.css';
import { AudioEngine } from './audio/engine.ts';
import { SoundEffects } from './audio/effects.ts';
import { Music } from './audio/music.ts';
import type { BossId } from './data/bosses.ts';
import { LEVELS } from './data/levels.ts';
import { cloneBuild, Run } from './game/run.ts';
import type { Build } from './game/types.ts';
import { Hud } from './render/hud.ts';
import { Renderer } from './render/renderer.ts';
import { Screens } from './render/screens.ts';
import { createDemo, demoInput, keepDemoGoing } from './systems/demo.ts';
import { Input } from './systems/input.ts';
import { loadSave, writeSave, type Settings } from './systems/storage.ts';

const STEP = 1 / 60;
/** After a long stall the game slows down instead of jumping ahead. */
const MAX_FRAME = 0.1;

const isPhone = (): boolean =>
  matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) < 820;

/** Ties the rules, the picture, the sound and the menus together. */
class Game {
  private readonly save = loadSave();
  private readonly phone = isPhone();
  private readonly canvas = document.querySelector<HTMLCanvasElement>('#game')!;
  private readonly renderer = new Renderer(this.canvas, this.phone);
  private readonly input = new Input(this.canvas);
  private readonly hud = new Hud(document.querySelector('#hud')!, this.input, () => this.togglePause());
  private readonly screens = new Screens(document.querySelector('#screen')!, (n, v) => this.act(n, v));
  private readonly audio = new AudioEngine(this.save.settings);
  private readonly sounds = new SoundEffects(this.audio);
  private readonly music = new Music(this.audio);
  private readonly maxEnemies = this.phone ? 75 : 110;
  private run = createDemo(this.maxEnemies);
  private demo = true;
  private paused = false;
  private helper: BossId = 'bunty';
  private carry = 0;
  private last = performance.now();
  private prevX = 0;
  private prevY = 0;
  private endDelay = 0;
  /** Where "Done" on settings and help goes back to. */
  private under: 'title' | 'pause' = 'title';

  constructor() {
    document.body.classList.toggle('touch', this.phone);
    this.input.touched = this.phone;
    this.input.onFirst = () => this.audio.start();
    this.input.onPause = () => this.togglePause();
    this.input.onDigit = (n) => {
      if (this.screens.current === 'cards') this.act('card', String(n));
    };
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.audio.hidden(document.hidden);
      if (document.hidden) this.pause();
    });
    this.applySettings();
    this.resize();
    this.toTitle();
    requestAnimationFrame((t) => this.frame(t));
  }

  private resize(): void {
    this.renderer.resize();
    this.run.view = { w: this.renderer.cam.viewW, h: this.renderer.cam.viewH };
  }

  // ---- flow ----

  private begin(run: Run): void {
    this.run = run;
    this.demo = false;
    this.renderer.offset = { x: 0, y: 0 };
    this.paused = false;
    this.endDelay = 0;
    this.carry = 0;
    this.resize();
    this.enterLevel();
  }

  private enterLevel(): void {
    const { run } = this;
    this.renderer.enter(run);
    this.prevX = run.player.x;
    this.prevY = run.player.y;
    this.hud.reset();
    this.input.release();
    this.input.enabled = true;
    this.hud.root.hidden = false;
    this.screens.hide();
    // The save keeps the furthest level, so a new run never wipes older progress.
    if (run.levelIndex > 0 && run.levelIndex >= (this.save.progress?.level ?? 0)) {
      this.save.progress = cloneBuild(run.snapshot);
    }
    this.save.best.level = Math.max(this.save.best.level, run.levelIndex + 1);
    writeSave(this.save);
  }

  private newRun(build?: Build, helper: BossId | null = null): void {
    this.begin(new Run({ seed: Math.floor(Math.random() * 2 ** 31), maxEnemies: this.maxEnemies, helper, ...(build && { build }) }));
  }

  private toTitle(): void {
    this.demo = true;
    this.paused = false;
    this.run = createDemo(this.maxEnemies);
    this.resize();
    this.renderer.enter(this.run);
    // Keep the battle beside the logo on wide screens and between logo and buttons on tall ones.
    this.renderer.offset = window.innerWidth > window.innerHeight ? { x: 0.27, y: 0 } : { x: 0, y: 0.1 };
    this.warmUp(14);
    this.prevX = this.run.player.x;
    this.prevY = this.run.player.y;
    this.input.enabled = false;
    this.hud.root.hidden = true;
    this.screens.title(this.save);
  }

  /** Plays a few seconds of the demo at once, so the title opens on a battle and not an empty street. */
  private warmUp(seconds: number): void {
    const { run, renderer } = this;
    for (let i = 0; i < seconds * 60; i++) {
      keepDemoGoing(run);
      run.step(STEP, demoInput(run));
      for (const e of run.events) if (e.t === 'splat') renderer.fx.handle(e);
      run.events.length = 0;
    }
    renderer.cam.snap(run.player.x - renderer.offset.x * renderer.cam.viewW, run.player.y - renderer.offset.y * renderer.cam.viewH);
  }

  private get canPause(): boolean {
    return !this.demo && !['won', 'lost', 'shop', 'map'].includes(this.run.phase) && !this.run.cards;
  }

  private pause(): void {
    if (!this.canPause || this.paused) return;
    this.paused = true;
    this.input.release();
    this.screens.pause(this.run);
  }

  private togglePause(): void {
    if (this.screens.current === 'settings' || this.screens.current === 'how' || this.screens.current === 'credits') this.act('back', '');
    else if (this.paused) this.act('resume', '');
    else this.pause();
  }

  private act(name: string, value: string): void {
    this.audio.start();
    if (name !== 'set') this.sounds.play('click');
    const { run, save } = this;
    switch (name) {
      case 'play': this.newRun(); break;
      case 'continue': if (save.progress) this.newRun(save.progress, save.progress.beaten.at(-1) ?? null); break;
      case 'retry': this.newRun(run.snapshot, run.helper); break;
      case 'quit': this.toTitle(); break;
      case 'resume':
        this.paused = false;
        this.screens.hide();
        break;
      case 'settings':
        this.under = this.paused ? 'pause' : 'title';
        this.screens.settings(save.settings);
        break;
      case 'how':
      case 'credits':
        this.under = 'title';
        this.screens[name]();
        break;
      case 'back':
        if (this.under === 'pause') this.screens.pause(run);
        else this.screens.title(save);
        break;
      case 'mute':
        save.settings.muted = !save.settings.muted;
        this.applySettings();
        this.screens.title(save);
        break;
      case 'set': this.change(value); break;
      case 'card':
        if (!run.cards?.[Number(value)]) break;
        run.choose(Number(value));
        this.input.release();
        this.screens.hide();
        break;
      case 'reroll':
        run.reroll();
        this.screens.cards(run);
        break;
      case 'buy':
        if (run.buy(Number(value))) this.sounds.play('coin');
        this.screens.shop(run);
        break;
      case 'leaveShop':
        run.leaveShop();
        this.helper = run.build.beaten.at(-1) ?? 'bunty';
        this.screens.map(run, this.helper);
        break;
      case 'helper':
        this.helper = value as BossId;
        this.screens.map(run, this.helper);
        break;
      case 'go':
        run.nextLevel(this.helper);
        this.enterLevel();
        break;
    }
  }

  private change(pair: string): void {
    const [key, value] = pair.split('=') as [keyof Settings, string];
    const s = this.save.settings;
    if (key === 'music' || key === 'effects') s[key] = Number(value);
    else s[key] = value === 'true';
    this.applySettings();
  }

  private applySettings(): void {
    this.audio.apply(this.save.settings);
    this.renderer.motion = this.save.settings.calm ? 0 : 1;
    writeSave(this.save);
  }

  // ---- frame ----

  private frame(now: number): void {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { run, renderer } = this;
    const fx = renderer.fx;
    const waiting = this.paused || !!run.cards || run.phase === 'shop' || run.phase === 'map';

    if (!waiting) {
      if (fx.freeze > 0) fx.freeze -= dt;
      else this.advance(dt);
    }
    const k = Math.min(1, this.carry / STEP);
    const p = run.player;
    // Jumps to a new place (boss arena, spin cycle) must not be smoothed.
    const far = Math.hypot(p.x - this.prevX, p.y - this.prevY) > 60;
    const x = far ? p.x : this.prevX + (p.x - this.prevX) * k;
    const y = far ? p.y : this.prevY + (p.y - this.prevY) * k;
    renderer.draw(run, waiting ? 0 : dt, x, y);
    if (!this.demo) {
      this.hud.update(run, this.input, dt);
      this.showScreens(dt);
    }
    this.playMusic(waiting);
  }

  private advance(dt: number): void {
    const { run, renderer, input } = this;
    this.carry += dt;
    const at = renderer.cam.toScreen(run.player.x, run.player.y);
    while (this.carry >= STEP) {
      this.carry -= STEP;
      this.prevX = run.player.x;
      this.prevY = run.player.y;
      if (this.demo) keepDemoGoing(run);
      run.step(STEP, this.demo ? demoInput(run) : input.read(at.x, at.y));
      for (const e of run.events) {
        renderer.fx.handle(e);
        if (this.demo) continue;
        if (e.t === 'sound') this.sounds.play(e.id);
        else if (e.t === 'beat') this.music.sync(e.n);
        else if (e.t === 'hurt' && this.save.settings.vibration) navigator.vibrate?.(20);
      }
      run.events.length = 0;
      if (run.cards) break;
    }
  }

  private showScreens(dt: number): void {
    const { run, screens } = this;
    if (run.cards) {
      if (screens.current !== 'cards') screens.cards(run);
    } else if (run.phase === 'shop') {
      if (screens.current !== 'shop') screens.shop(run);
    } else if (run.phase === 'lost') {
      // A moment to see who coloured you before the panel covers it.
      this.endDelay += dt;
      if (this.endDelay > 1 && screens.current !== 'lost') {
        this.hud.root.hidden = true;
        this.keepRecords();
        screens.lost(run);
      }
    } else if (run.phase === 'won' && screens.current !== 'won') {
      this.hud.root.hidden = true;
      const best = this.save.best.time;
      const record = best === null || run.build.time < best;
      if (record) this.save.best.time = run.build.time;
      this.keepRecords();
      screens.won(run, this.save, record);
    }
    if (run.phase === 'ending' || run.phase === 'won') this.hud.root.hidden = true;
  }

  private keepRecords(): void {
    this.save.best.kills = Math.max(this.save.best.kills, this.run.build.kills);
    writeSave(this.save);
  }

  private playMusic(waiting: boolean): void {
    const { run, music } = this;
    const bpm = LEVELS[run.levelIndex]!.bpm;
    if (this.demo) music.play(0, 'menu', 92);
    else if (run.phase === 'boss') music.play(run.levelIndex, 'boss', bpm);
    else if (run.phase === 'bossIntro' || run.phase === 'lost') music.play(run.levelIndex, 'off', bpm);
    else if (run.phase === 'bossDefeat' && run.level.boss === 'safedi') music.play(0, 'off', bpm);
    else if (run.phase === 'ending' || run.phase === 'won') music.play(0, 'win', 118);
    else if (run.phase === 'wave') music.play(run.levelIndex, 'wave', bpm);
    else music.play(0, 'menu', 92);
    this.audio.setDuck(waiting && !this.demo ? 0.45 : 1);
    music.update();
  }
}

const game = new Game();
// Browser tests may look inside the game. This branch does not exist in the production build.
if (import.meta.env.MODE === 'e2e') Object.assign(window, { __game: game });
