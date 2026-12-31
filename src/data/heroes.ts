import { PALETTE } from './palette.ts';
import type { WeaponId } from './weapons.ts';

export type HeroId = 'chintu' | 'tara' | 'dholu' | 'bijli' | 'nani' | 'bubbles';

/** Heroes play differently; none is meant to be stronger. `npm run balance -- --heroes` compares them. */
export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  /** The special rule, as shown on the hero screen. */
  rule: string;
  weapon: WeaponId;
  /** Added to the starting HP. */
  hp: number;
  speed: number;
  /** How quickly the hero follows the stick; low values slide. */
  grip: number;
  pinkSpeed: number;
  /** Firing speed of the hero's own first weapon. */
  mastery: number;
  color: string;
}

const NORMAL = { hp: 0, speed: 1, grip: 24, pinkSpeed: 1.15, mastery: 1 } as const;

export const HEROES: Record<HeroId, HeroDef> = {
  chintu: {
    ...NORMAL, id: 'chintu', name: 'Chintu', title: 'Cool under any colour', weapon: 'pichkari', color: PALETTE.pink,
    rule: 'Runs even faster on pink ground', pinkSpeed: 1.27, mastery: 1.15,
  },
  tara: {
    ...NORMAL, id: 'tara', name: 'Tara', title: 'Never brakes', weapon: 'gujiya', color: PALETTE.marigold,
    rule: 'Skates leave a pink trail. Less HP', hp: -15, speed: 1.12, grip: 12, mastery: 1.5,
  },
  dholu: {
    ...NORMAL, id: 'dholu', name: 'Dholu', title: 'You hear him first', weapon: 'drum', color: PALETTE.red,
    rule: 'More HP, and his blast stuns. A bit slow', hp: 20, speed: 0.93,
  },
  bijli: {
    ...NORMAL, id: 'bijli', name: 'Bijli', title: 'Built it herself', weapon: 'rocket', color: PALETTE.sky,
    rule: 'Splash kids on pink ground to recharge the blast',
  },
  nani: {
    ...NORMAL, id: 'nani', name: 'Nani Turbo', title: 'Retired from being slow', weapon: 'mortar', color: PALETTE.violet,
    rule: 'Laddoos heal double. Fast, but turns wide', speed: 1.16, grip: 6,
  },
  bubbles: {
    ...NORMAL, id: 'bubbles', name: 'Bubbles', title: 'The nice washing machine', weapon: 'hose', color: PALETTE.green,
    rule: 'Turns enemy paint pink just by walking on it', hp: 20, mastery: 1.6,
  },
};

export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export const RULES = {
  /** Tara: distance between two dabs of her trail, and their size. */
  trail: { every: 26, r: 19 },
  /** Dholu: seconds of stun from his blast. */
  blastStun: 1.2,
  /** Bijli: seconds off the blast for every kid splashed on pink. */
  recharge: 0.12,
  /** Nani: how much more a laddoo heals. */
  laddoo: 2,
  /** Bubbles: size of the cleaned patch. */
  wash: 34,
} as const;
