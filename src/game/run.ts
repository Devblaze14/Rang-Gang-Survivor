import type { Boss } from '../bosses/boss.ts';
import { createBoss } from '../bosses/index.ts';
import type { BossId } from '../data/bosses.ts';
import { BOSSES } from '../data/bosses.ts';
import { HEROES, RULES, type HeroId } from '../data/heroes.ts';
import { LEVELS, WORLD, type LevelDef, type Obstacle, type Rect } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import { PLAYER, xpForLevel } from '../data/player.ts';
import { noPicks } from '../data/upgrades.ts';
import { FUSIONS, MAX_WEAPON_LEVEL, type FusionId, type WeaponId } from '../data/weapons.ts';
import { Rng } from '../systems/rng.ts';
import { splash } from './combat.ts';
import { newEnemy, spawnEnemy, updateEnemies } from './enemies.ts';
import { StreetEvents } from './events.ts';
import { updateFeatures } from './features.ts';
import { dist } from './geometry.ts';
import { updateHazards } from './hazards.ts';
import { callHelper, updateHelpers, type HelperAct } from './helpers.ts';
import { ColourLoop } from './loop.ts';
import { collectAll, drop, laddoo, newPickup, updatePickups } from './pickups.ts';
import { Player } from './player.ts';
import { Pool } from './pool.ts';
import { newProjectile, updateProjectiles } from './projectiles.ts';
import { SpatialGrid } from './spatialGrid.ts';
import { spawnPoint, Spawner } from './spawner.ts';
import { GROUND, Territory } from './territory.ts';
import type {
  Build, Card, Enemy, Feature, GameEvent, Phase, Pickup, Projectile, Puddle, Ring, ShopOffer, ShotKind, SoundId,
  StepInput, Target, Zone,
} from './types.ts';
import { rollCards, rollShop } from './upgrades.ts';
import { updateWeapons } from './weapons.ts';

const WHOLE_WORLD: Rect = { x: 0, y: 0, w: WORLD.w, h: WORLD.h };
const BOSS_INTRO = 2.6;
const BOSS_DEFEAT = 3.2;
const FINAL_JAM = 1.8;
const ENDING = 9;
const BOSS_COINS = 8;

export function newBuild(hero: HeroId = 'chintu'): Build {
  const h = HEROES[hero];
  return {
    hero, level: 0, stats: noPicks(), weapons: [{ id: h.weapon, level: 1 }], xpLevel: 0, xp: 0, coins: 0, hp: PLAYER.hp + h.hp,
    rerolls: 1, beaten: [], kills: 0, time: 0, damageBy: {},
  };
}

export const cloneBuild = (b: Build): Build => structuredClone(b);

export interface RunOptions {
  seed: number;
  build?: Build;
  maxEnemies?: number;
  helper?: BossId | null;
}

/** One playthrough. Holds the world and advances it in fixed steps; knows nothing about the browser. */
export class Run {
  readonly rng: Rng;
  build: Build;
  /** Build as it was when this level began, for retry and continue. */
  snapshot: Build;
  levelIndex = 0;
  level: LevelDef = LEVELS[0]!;
  phase: Phase = 'wave';
  phaseTime = 0;
  /** Clock for animation and orbits; never stops for phase changes. */
  time = 0;
  player: Player;
  readonly enemies = new Pool<Enemy>(newEnemy);
  readonly shots = new Pool<Projectile>(newProjectile);
  readonly pickups = new Pool<Pickup>(newPickup);
  readonly grid = new SpatialGrid(WORLD.w, WORLD.h);
  territory = new Territory(WORLD.w, WORLD.h);
  zones: Zone[] = [];
  rings: Ring[] = [];
  puddles: Puddle[] = [];
  features: Feature[] = [];
  helperActs: HelperAct[] = [];
  obstacles: Obstacle[] = [];
  bounds: Rect = WHOLE_WORLD;
  readonly loop = new ColourLoop();
  readonly streets = new StreetEvents();
  private trailed = 0;
  boss: Boss | null = null;
  helper: BossId | null = null;
  helperUsed = false;
  cards: Card[] | null = null;
  /** Upgrades still to be offered. */
  pendingCards = 0;
  freeReroll = true;
  shop: ShopOffer[] = [];
  lostTo = '';
  /** A player can get back up once per attempt at a level. */
  revived = false;
  private lostIn: { phase: Phase; time: number } | null = null;
  damageTaken = 0;
  events: GameEvent[] = [];
  view = { w: 1110, h: 624 };
  maxEnemies: number;
  train = { state: 'away' as 'away' | 'warning' | 'crossing', t: 0, x: 0, dir: 1 };
  jetTimer = 4;
  bubbleTimer = 2;
  onBeat = false;
  /** Peak pink share of this level, for the results screen. */
  painted = 0;
  bossTime = 0;
  private beatClock = 0;
  private beatCount = 0;
  private spawner = new Spawner();
  private minionTimer = 0;
  private rainbowDone = false;

  constructor(o: RunOptions) {
    this.rng = new Rng(o.seed);
    this.maxEnemies = o.maxEnemies ?? 110;
    this.build = cloneBuild(o.build ?? newBuild());
    this.snapshot = cloneBuild(this.build);
    this.player = new Player(this.build);
    this.startLevel(this.build.level, o.helper ?? null);
  }

  // ---- level flow ----

  startLevel(index: number, helper: BossId | null): void {
    this.levelIndex = index;
    this.level = LEVELS[index]!;
    this.build.level = index;
    this.build.hp = this.player.hp;
    this.snapshot = cloneBuild(this.build);
    this.player = new Player(this.build);
    this.player.x = WORLD.w / 2;
    this.player.y = WORLD.h / 2 + (this.level.trainY === undefined ? 0 : 150);
    this.territory = new Territory(WORLD.w, WORLD.h, this.level.bleached ? GROUND.bleached : GROUND.none);
    this.enemies.clear();
    this.pickups.clear();
    this.clearHazards();
    this.helperActs = [];
    this.obstacles = [...this.level.obstacles];
    this.features = this.level.features.map((f) => ({ ...f, r: f.kind === 'pile' ? 24 : 22, alive: true, t: 0, charge: 0 }));
    this.bounds = WHOLE_WORLD;
    this.boss = null;
    this.helper = helper;
    this.helperUsed = false;
    this.revived = false;
    this.lostIn = null;
    this.freeReroll = true;
    this.train = { state: 'away', t: 6, x: 0, dir: 1 };
    this.spawner = new Spawner();
    this.beatClock = 0;
    this.beatCount = 0;
    this.painted = 0;
    this.loop.reset();
    this.streets.reset(this);
    this.setPhase('wave');
    if (index === 0) {
      // First seconds: four slow kids and nothing else to worry about.
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        const e = spawnEnemy(this, 'chhotu', this.player.x + Math.cos(a) * 330, this.player.y + Math.sin(a) * 300);
        e.speed = 60;
        e.extraXp = 1;
      }
    }
    this.emit({ t: 'banner', title: `${index + 1}. ${this.level.name}`, text: this.level.intro, color: PALETTE.pink });
  }

  private setPhase(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  get fighting(): boolean {
    return this.phase === 'wave' || this.phase === 'boss';
  }

  get timeLeft(): number {
    return this.phase === 'wave' ? Math.max(0, this.level.time - this.phaseTime) : 0;
  }

  get beatLength(): number {
    return 60 / this.level.bpm;
  }

  private beginBoss(): void {
    const { arena } = this.level;
    this.setPhase('bossIntro');
    this.loop.reset();
    this.streets.stop();
    this.enemies.clear();
    this.clearHazards();
    this.features = this.features.filter((f) => f.kind === 'tap');
    this.obstacles = [...this.level.obstacles, ...this.level.bossObstacles];
    this.bounds = arena;
    this.player.x = arena.x + arena.w / 2;
    this.player.y = arena.y + arena.h * 0.74;
    this.player.vx = 0;
    this.player.vy = 0;
    for (const p of this.pickups.items) this.gather(p);
    this.pickups.clear();
    this.boss = createBoss(this, this.level.boss, arena.x + arena.w / 2, arena.y + arena.h * 0.28);
    this.bossTime = 0;
    this.minionTimer = 3;
    this.emit({ t: 'banner', title: this.boss.def.name, text: this.boss.def.title, color: this.boss.def.color });
    this.sound('boss');
  }

  /** Banks what was left on the ground when the scene changes. */
  private gather(p: Pickup): void {
    if (p.kind === 'xp') this.gainXp(p.value);
    else if (p.kind === 'coin') this.build.coins += p.value;
    else if (p.kind === 'laddoo') this.player.heal(laddoo(this, PLAYER.laddooHeal));
    else if (p.kind === 'chest') this.pendingCards++;
  }

  bossBeaten(): void {
    const boss = this.boss;
    if (!boss || this.phase !== 'boss') return;
    this.setPhase('bossDefeat');
    this.clearHazards();
    for (const e of this.enemies.items) this.sendHome(e);
    this.enemies.clear();
    this.build.beaten = [...new Set([...this.build.beaten, boss.def.id])];
    this.emit({ t: 'freeze', ms: 140 });
    this.emit({ t: 'shake', power: 14 });
    if (this.level.boss === 'safedi') {
      this.rainbowDone = false;
      return;
    }
    this.paintPink(boss.x, boss.y, 220);
    this.emit({ t: 'puff', x: boss.x, y: boss.y, r: 200, color: PALETTE.pink, count: 60 });
    this.sound('win');
    this.player.heal(this.player.stat('maxHp') * 0.5);
    for (let i = 0; i < BOSS_COINS; i++) drop(this, 'coin', boss.x, boss.y);
    collectAll(this);
  }

  /** Enemies who are still around when the music stops run off laughing. */
  private sendHome(e: Enemy): void {
    e.alive = false;
    this.emit({ t: 'defeat', x: e.x, y: e.y, r: e.r, kind: e.kind, color: PALETTE.white, elite: false });
  }

  lose(cause: string): void {
    this.lostTo = cause;
    this.lostIn = { phase: this.phase, time: this.phaseTime };
    this.setPhase('lost');
    this.sound('lose');
  }

  get canRevive(): boolean {
    return this.phase === 'lost' && !this.revived && this.lostIn !== null;
  }

  /** Back into the same fight with half the HP, a free blast and a moment of safety. */
  revive(): void {
    if (!this.canRevive || !this.lostIn) return;
    this.revived = true;
    this.phase = this.lostIn.phase;
    this.phaseTime = this.lostIn.time;
    this.player.hp = this.player.stat('maxHp') * 0.5;
    this.gulalBlast();
    this.player.blastCd = 0;
    this.player.inv = 2.5;
  }

  /** The build a new session continues with once this level's boss is beaten. */
  nextBuild(): Build {
    return { ...cloneBuild(this.build), level: this.levelIndex + 1, hp: this.player.hp };
  }

  /** Leaves the shop and waits on the level map for a helper choice. */
  leaveShop(): void {
    if (this.phase === 'shop') this.setPhase('map');
  }

  nextLevel(helper: BossId | null): void {
    if (this.phase === 'map') this.startLevel(this.levelIndex + 1, helper);
  }

  // ---- upgrades and shop ----

  gainXp(amount: number): void {
    const b = this.build;
    b.xp += amount;
    while (b.xp >= xpForLevel(b.xpLevel)) {
      b.xp -= xpForLevel(b.xpLevel);
      b.xpLevel++;
      this.pendingCards++;
      this.sound('levelUp');
    }
  }

  get canReroll(): boolean {
    return this.freeReroll || this.build.rerolls > 1;
  }

  reroll(): void {
    if (!this.cards || !this.canReroll) return;
    if (this.freeReroll) this.freeReroll = false;
    else this.build.rerolls--;
    this.cards = rollCards(this.rng, this.build);
  }

  choose(index: number): void {
    const card = this.cards?.[index];
    if (!card) return;
    this.cards = null;
    if (card.type === 'treat') {
      if (card.treat === 'heal') this.player.heal(laddoo(this, 40));
      else this.build.coins += 5;
    } else this.apply(card);
  }

  private apply(card: Exclude<Card, { type: 'treat' }>): void {
    if (card.type === 'stat') {
      this.build.stats[card.stat]++;
      if (card.stat === 'maxHp') this.player.heal(20);
    } else if (card.type === 'fusion') this.fuse(card.weapon);
    else this.giveWeapon(card.weapon);
  }

  /** Two gold weapons become one fusion, which leaves a slot free. */
  fuse(id: FusionId): void {
    const parts: readonly WeaponId[] = FUSIONS[id];
    this.build.weapons = this.build.weapons.filter((w) => !parts.includes(w.id));
    this.build.weapons.push({ id, level: MAX_WEAPON_LEVEL });
    this.player.weapons = this.player.weapons.filter((w) => !parts.includes(w.id));
    this.player.weapons.push({ id, level: MAX_WEAPON_LEVEL, cd: 0.2, angle: 0 });
    this.sound('chest');
  }

  giveWeapon(id: WeaponId): void {
    const owned = this.build.weapons.find((w) => w.id === id);
    if (owned) owned.level++;
    else this.build.weapons.push({ id, level: 1 });
    const live = this.player.weapons.find((w) => w.id === id);
    if (live) live.level++;
    else this.player.weapons.push({ id, level: 1, cd: 0.2, angle: 0 });
  }

  buy(index: number): boolean {
    const offer = this.shop[index];
    if (!offer || offer.sold || this.build.coins < offer.price) return false;
    this.build.coins -= offer.price;
    offer.sold = true;
    if (offer.type === 'treat') {
      if (offer.treat === 'heal') this.player.heal(laddoo(this, 40));
      else if (offer.treat === 'reroll') this.build.rerolls++;
    } else if (offer.type === 'stat') this.apply({ type: 'stat', stat: offer.stat, picks: 0 });
    else this.giveWeapon(offer.weapon);
    return true;
  }

  // ---- the step ----

  step(dt: number, input: StepInput): void {
    if (this.cards || this.phase === 'shop' || this.phase === 'map' || this.phase === 'won') return;
    this.time += dt;
    this.phaseTime += dt;
    this.tickBeat(dt);

    switch (this.phase) {
      case 'wave':
        this.build.time += dt;
        this.spawner.update(this, dt, this.phaseTime / this.level.time);
        this.streets.update(this, dt);
        this.stepWorld(dt, input);
        if (this.phase === 'wave' && this.phaseTime >= this.level.time) {
          for (const e of this.enemies.items) this.sendHome(e);
          this.beginBoss();
        }
        break;
      case 'bossIntro':
        if (this.phaseTime >= BOSS_INTRO) this.setPhase('boss');
        break;
      case 'boss':
        this.build.time += dt;
        this.bossTime += dt;
        this.minions(dt);
        this.boss?.update(this, dt);
        this.stepWorld(dt, input);
        break;
      case 'bossDefeat':
        this.stepWorld(dt, input);
        this.stepDefeat();
        break;
      case 'ending':
        this.player.update(dt, input, this.territory, this.obstacles, this.bounds, this.puddles);
        if (this.phaseTime >= ENDING) this.setPhase('won');
        break;
      case 'lost':
        updateHelpers(this, dt);
        break;
    }
    this.enemies.sweep();
    this.shots.sweep();
    this.pickups.sweep();
    if (this.pendingCards > 0 && this.fighting) this.offerCards();
  }

  private offerCards(): void {
    this.pendingCards--;
    this.cards = rollCards(this.rng, this.build);
  }

  private stepDefeat(): void {
    if (this.level.boss === 'safedi') {
      // Comic pause, then the whole world gets its colour back.
      if (this.phaseTime >= FINAL_JAM && !this.rainbowDone) {
        this.rainbowDone = true;
        this.territory.fill(GROUND.pink);
        this.emit({ t: 'rainbow', x: this.boss?.x ?? this.player.x, y: this.boss?.y ?? this.player.y });
        this.emit({ t: 'shake', power: 18 });
        this.sound('win');
      }
      if (this.phaseTime >= FINAL_JAM + 2.4) this.setPhase('ending');
      return;
    }
    if (this.phaseTime < BOSS_DEFEAT) return;
    if (!this.bossRewarded) {
      this.bossRewarded = true;
      this.pendingCards++;
    }
    if (this.pendingCards > 0) {
      this.offerCards();
      return;
    }
    this.bossRewarded = false;
    this.shop = rollShop(this.rng, this.build);
    this.setPhase('shop');
  }

  private bossRewarded = false;

  private stepWorld(dt: number, input: StepInput): void {
    this.grid.rebuild(this.enemies.items);
    this.player.update(dt, input, this.territory, this.obstacles, this.bounds, this.puddles);
    if (this.fighting) {
      this.heroSteps(Math.hypot(this.player.vx, this.player.vy) * dt);
      this.loop.update(this, dt);
      if (input.blast && this.player.blastCd <= 0) this.gulalBlast();
      if (input.helper) this.useHelper();
      updateWeapons(this, dt);
    }
    updateEnemies(this, dt);
    updateProjectiles(this, dt);
    updateHazards(this, dt);
    updateFeatures(this, dt);
    updateHelpers(this, dt);
    updatePickups(this, dt);
    if (this.fighting) this.painted = Math.max(this.painted, this.territory.pinkShare);
  }

  /** Heroes whose feet change the ground. */
  private heroSteps(moved: number): void {
    const { player: p } = this;
    const { trail, wash } = RULES;
    if (p.hero.id === 'tara') {
      this.trailed += moved;
      if (this.trailed < trail.every) return;
      this.trailed = 0;
      this.paintPink(p.x, p.y + p.r * 0.6, trail.r);
    } else if (p.hero.id === 'bubbles' && p.onEnemyPaint) this.paintPink(p.x, p.y, wash);
  }

  private tickBeat(dt: number): void {
    this.onBeat = false;
    this.beatClock += dt;
    if (this.beatClock >= this.beatLength) {
      this.beatClock -= this.beatLength;
      this.onBeat = true;
      this.emit({ t: 'beat', n: this.beatCount++ });
    }
  }

  /** A trickle of small kids keeps XP and crowd weapons useful during boss fights. */
  private minions(dt: number): void {
    this.minionTimer -= dt;
    if (this.minionTimer > 0 || this.enemies.items.length >= 8) return;
    this.minionTimer = 3.2;
    const at = spawnPoint(this);
    for (let i = 0; i < 2; i++) spawnEnemy(this, 'chhotu', at.x + i * 24, at.y);
  }

  private gulalBlast(): void {
    const p = this.player;
    const { radius, damage, cooldown, push } = PLAYER.blast;
    p.blastCd = cooldown;
    for (const s of this.shots.items) {
      if (!s.friendly && s.kind !== 'garment' && dist(s.x, s.y, p.x, p.y) < radius + s.r) s.alive = false;
    }
    splash(this, p.x, p.y, radius, damage, { push, stun: p.hero.id === 'dholu' ? RULES.blastStun : 0 });
    p.trapped = 0;
    this.paintPink(p.x, p.y, radius);
    this.emit({ t: 'puff', x: p.x, y: p.y, r: radius, color: PALETTE.pink, count: 44 });
    this.emit({ t: 'shake', power: 8 });
    this.sound('blast');
  }

  private useHelper(): void {
    if (!this.helper || this.helperUsed) return;
    this.helperUsed = true;
    this.emit({ t: 'text', x: this.player.x, y: this.player.y - 80, text: BOSSES[this.helper].helperName, color: BOSSES[this.helper].color });
    callHelper(this, this.helper);
  }

  private clearHazards(): void {
    this.shots.clear();
    this.zones = [];
    this.rings = [];
    this.puddles = [];
  }

  // ---- helpers used by the systems ----

  emit(e: GameEvent): void {
    this.events.push(e);
  }

  sound(id: SoundId): void {
    this.events.push({ t: 'sound', id });
  }

  paintPink(x: number, y: number, r: number): void {
    this.territory.paint(x, y, r, GROUND.pink);
    this.emit({ t: 'splat', x, y, r, color: PALETTE.pink });
  }

  paintEnemy(x: number, y: number, r: number, color: string): void {
    this.territory.paint(x, y, r, GROUND.enemy);
    this.emit({ t: 'splat', x, y, r, color });
  }

  erase(x: number, y: number, r: number): void {
    this.territory.paint(x, y, r, GROUND.bleached);
    this.emit({ t: 'erase', x, y, r });
  }

  shoot(kind: ShotKind, x: number, y: number, angle: number, speed: number, weapon: WeaponId | null = null): Projectile {
    const s = this.shots.spawn();
    const { hits } = s;
    hits.length = 0;
    return Object.assign(s, newProjectile(), {
      alive: true, kind, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, weapon, friendly: weapon !== null, hits,
    });
  }

  warnCircle(
    x: number, y: number, r: number, dur: number, damage: number, color: string, cause: string, onFire?: () => void,
  ): void {
    this.zones.push({ shape: 'circle', x, y, r, x2: 0, y2: 0, t: 0, dur, damage, color, cause, friendly: false, ...(onFire && { onFire }) });
  }

  /** A warned strip. Damage 0 only announces something that moves along it. */
  warnLine(
    x: number, y: number, x2: number, y2: number, half: number, dur: number, color: string, cause: string,
    damage = 0, onFire?: () => void,
  ): void {
    this.zones.push({ shape: 'line', x, y, r: half, x2, y2, t: 0, dur, damage, color, cause, friendly: false, ...(onFire && { onFire }) });
  }

  addRing(o: Partial<Ring> & Pick<Ring, 'x' | 'y' | 'max' | 'speed' | 'damage'>): void {
    this.rings.push({
      r: 10, gap: 0, gapHalf: 0, friendly: false, stun: 0, color: PALETTE.pink, weapon: null, hits: [], done: false, cause: '', ...o,
    });
  }

  /** Visits every enemy and boss part touching a circle. */
  targetsNear(x: number, y: number, r: number, visit: (t: Target) => void): void {
    this.grid.near(x, y, r, (e) => {
      // Mid-jump enemies are out of reach.
      if (e.lift < 40) visit(e);
    });
    if (!this.boss || this.phase !== 'boss') return;
    for (const p of [...this.boss.parts]) if (p.alive && dist(p.x, p.y, x, y) < p.r + r) visit(p);
  }
}
