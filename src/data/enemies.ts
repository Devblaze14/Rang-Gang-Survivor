import { PALETTE } from './palette.ts';

export type EnemyKind =
  | 'chhotu' | 'pinky' | 'bablu' | 'scooty' | 'bhai' | 'pehelwan' | 'dabba' | 'sock' | 'gold';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  size: number;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  coins: number;
  /** 0 = flies back when hit, 1 = cannot be pushed. */
  heavy: number;
  /** Preferred distance for shooters; 0 walks into you. */
  range: number;
  /** Seconds between attacks. */
  every: number;
  color: string;
}

export const ENEMY_RADIUS = 15;

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  chhotu: { kind: 'chhotu', name: 'Chhotu', size: 1, hp: 14, speed: 95, damage: 6, xp: 1, coins: 0, heavy: 0, range: 0, every: 0, color: PALETTE.marigold },
  pinky: { kind: 'pinky', name: 'Pistol Pinky', size: 1.1, hp: 20, speed: 75, damage: 7, xp: 2, coins: 0, heavy: 0, range: 220, every: 2, color: PALETTE.violet },
  bablu: { kind: 'bablu', name: 'Balloon Bablu', size: 1.2, hp: 28, speed: 65, damage: 12, xp: 3, coins: 0, heavy: 0.1, range: 270, every: 2.8, color: PALETTE.sky },
  scooty: { kind: 'scooty', name: 'Scooty Sisters', size: 1.4, hp: 40, speed: 230, damage: 12, xp: 4, coins: 0, heavy: 0.5, range: 340, every: 1.6, color: PALETTE.red },
  bhai: { kind: 'bhai', name: 'Bada Bhai', size: 1.9, hp: 130, speed: 50, damage: 16, xp: 9, coins: 1, heavy: 0.9, range: 230, every: 2.4, color: PALETTE.green },
  pehelwan: { kind: 'pehelwan', name: 'Pehelwan', size: 2.7, hp: 380, speed: 42, damage: 24, xp: 22, coins: 4, heavy: 1, range: 0, every: 3.4, color: PALETTE.marigold },
  dabba: { kind: 'dabba', name: 'Dabba Kid', size: 1.3, hp: 60, speed: 60, damage: 8, xp: 5, coins: 0, heavy: 0.4, range: 190, every: 2.6, color: PALETTE.sky },
  sock: { kind: 'sock', name: 'Runaway Sock', size: 0.8, hp: 10, speed: 150, damage: 7, xp: 1, coins: 0, heavy: 0, range: 0, every: 0, color: PALETTE.bleach },
  // Runs away instead of attacking; see events.ts.
  gold: { kind: 'gold', name: 'Golden Balloon', size: 1.5, hp: 55, speed: 165, damage: 0, xp: 5, coins: 5, heavy: 0.8, range: 0, every: 0, color: '#FFC933' },
};

export const ELITE = { chance: 0.03, size: 1.4, hp: 3 } as const;
/** Every enemy shot must stay under this so it can be read and dodged. */
export const MAX_ENEMY_SHOT_SPEED = 260;
