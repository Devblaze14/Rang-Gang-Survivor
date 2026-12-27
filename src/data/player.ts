export const PLAYER = {
  radius: 16,
  hp: 100,
  speed: 215,
  range: 230,
  magnet: 80,
  crit: 0.05,
  critMultiplier: 2,
  invulnerable: 0.45,
  /** Painted-ground rules. */
  pinkSpeed: 1.15,
  pinkRegen: 1,
  enemyPaintSpeed: 0.88,
  blast: { radius: 180, damage: 60, cooldown: 9, push: 340 },
  laddooHeal: 25,
  thandai: { seconds: 6, attackSpeed: 1.5 },
  slots: 6,
} as const;

/** XP needed to go from `level` to the next one. The run starts at level 0. */
export const xpForLevel = (level: number): number => 6 + 5 * level;
