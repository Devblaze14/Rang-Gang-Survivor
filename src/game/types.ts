import type { BossId } from '../data/bosses.ts';
import type { EnemyKind } from '../data/enemies.ts';
import type { HeroId } from '../data/heroes.ts';
import type { StatId, StatPicks } from '../data/upgrades.ts';
import type { BaseWeaponId, FusionId, WeaponId } from '../data/weapons.ts';

/** Anything player weapons can hit: an enemy or part of a boss. */
export interface Target {
  isPart: boolean;
  id: number;
  alive: boolean;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  flash: number;
}

export interface Enemy extends Target {
  isPart: false;
  kind: EnemyKind;
  speed: number;
  damage: number;
  elite: boolean;
  /** Behaviour state: 0 walking, 1 warning, 2 attacking. */
  state: number;
  t: number;
  cd: number;
  face: number;
  dirX: number;
  dirY: number;
  pushX: number;
  pushY: number;
  slow: number;
  stun: number;
  detour: number;
  detourX: number;
  detourY: number;
  stains: number;
  /** Height above the ground while jumping. */
  lift: number;
  fromX: number;
  fromY: number;
  life: number;
  extraXp: number;
  stainColor: string;
}

export interface BossPart extends Target {
  isPart: true;
  name: string;
  /** Damage goes to the boss's main HP bar instead of the part. */
  shared: boolean;
  mul: number;
}

export type ShotKind =
  | 'stream' | 'pellet' | 'balloon' | 'miniBalloon' | 'gujiya' | 'rocket'
  | 'drop' | 'bubble' | 'note' | 'chappal' | 'garment';

export interface Projectile {
  alive: boolean;
  friendly: boolean;
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  life: number;
  age: number;
  pierce: number;
  color: string;
  cause: string;
  weapon: WeaponId | null;
  weaponLevel: number;
  hits: number[];
  target: Target | null;
  targetId: number;
  /** Start and end of lobbed or returning shots. */
  ax: number;
  ay: number;
  bx: number;
  by: number;
  returning: boolean;
  trail: number;
}

/** A warned area. It is drawn while it fills up and takes effect when `t` reaches `dur`. */
export interface Zone {
  shape: 'circle' | 'line';
  x: number;
  y: number;
  r: number;
  x2: number;
  y2: number;
  t: number;
  dur: number;
  damage: number;
  color: string;
  cause: string;
  /** Friendly zones hurt enemies and are never a threat to the player. */
  friendly: boolean;
  onFire?: () => void;
}

/** Expanding ring. Enemy rings may have one gap to run through. */
export interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  speed: number;
  damage: number;
  gap: number;
  gapHalf: number;
  friendly: boolean;
  stun: number;
  color: string;
  weapon: WeaponId | null;
  hits: number[];
  done: boolean;
  cause: string;
}

export type PuddleKind = 'slippery' | 'slow' | 'burst';
export interface Puddle { kind: PuddleKind; x: number; y: number; r: number; life: number; age: number }

export type PickupKind = 'xp' | 'coin' | 'laddoo' | 'thandai' | 'magnet' | 'chest';
export interface Pickup {
  alive: boolean;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  age: number;
  pulled: boolean;
}

export interface Feature {
  kind: 'drum' | 'pile' | 'tap';
  x: number;
  y: number;
  r: number;
  alive: boolean;
  /** Drums and piles: fuse. Taps: seconds until usable again. */
  t: number;
  charge: number;
}

export interface OwnedWeapon {
  id: WeaponId;
  level: number;
  cd: number;
  angle: number;
}

/** Everything that carries from level to level and is written to storage. */
export interface Build {
  hero: HeroId;
  level: number;
  stats: StatPicks;
  weapons: { id: WeaponId; level: number }[];
  xpLevel: number;
  xp: number;
  coins: number;
  hp: number;
  rerolls: number;
  beaten: BossId[];
  kills: number;
  time: number;
  damageBy: Partial<Record<WeaponId, number>>;
}

export type Card =
  | { type: 'stat'; stat: StatId; picks: number }
  | { type: 'weapon'; weapon: WeaponId; level: number }
  | { type: 'fusion'; weapon: FusionId }
  | { type: 'treat'; treat: 'heal' | 'coins' };

export type ShopOffer =
  | { type: 'stat'; stat: StatId; price: number; sold: boolean }
  | { type: 'weapon'; weapon: WeaponId; level: number; price: number; sold: boolean }
  | { type: 'treat'; treat: 'heal' | 'reroll' | 'coins'; price: number; sold: boolean };

export type SoundId =
  | BaseWeaponId | 'hit' | 'crit' | 'burst' | 'bigBurst' | 'hurt' | 'xp' | 'coin' | 'heal' | 'levelUp' | 'blast'
  | 'splash' | 'warn' | 'slam' | 'enemyShot' | 'scooty' | 'boom' | 'train' | 'bubble' | 'horn' | 'chappal'
  | 'block' | 'boss' | 'win' | 'lose' | 'chest' | 'click' | 'jingle' | 'helper';

/** What happened during a step. Rendering and audio react to these; the rules never depend on them. */
export type GameEvent =
  | { t: 'loop'; points: { x: number; y: number }[]; caught: number }
  | { t: 'splat'; x: number; y: number; r: number; color: string }
  | { t: 'erase'; x: number; y: number; r: number }
  | { t: 'hit'; x: number; y: number; amount: number; crit: boolean; color: string }
  | { t: 'text'; x: number; y: number; text: string; color: string }
  | { t: 'defeat'; x: number; y: number; r: number; kind: EnemyKind; color: string; elite: boolean }
  | { t: 'puff'; x: number; y: number; r: number; color: string; count: number }
  | { t: 'sound'; id: SoundId }
  | { t: 'shake'; power: number }
  | { t: 'freeze'; ms: number }
  | { t: 'flash'; color: string; power: number }
  | { t: 'beat'; n: number }
  | { t: 'hurt' }
  | { t: 'banner'; title: string; text: string; color: string; small?: boolean }
  | { t: 'rainbow'; x: number; y: number };

export interface StepInput {
  /** Move direction, length 0 to 1. */
  x: number;
  y: number;
  blast: boolean;
  helper: boolean;
}

export type Phase =
  | 'wave' | 'bossIntro' | 'boss' | 'bossDefeat' | 'shop' | 'map' | 'ending' | 'won' | 'lost';
