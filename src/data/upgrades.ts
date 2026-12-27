import { PLAYER } from './player.ts';

export type StatId =
  | 'maxHp' | 'speed' | 'range' | 'damage' | 'attackSpeed' | 'magnet' | 'armour' | 'crit';

export interface StatDef {
  id: StatId;
  name: string;
  text: string;
  icon: string;
  max: number;
}

export const STATS: Record<StatId, StatDef> = {
  maxHp: { id: 'maxHp', name: 'Extra Kurta', text: '+20 max HP and heal 20', icon: 'heart', max: 6 },
  speed: { id: 'speed', name: 'Quick Chappals', text: '+8% move speed', icon: 'shoe', max: 5 },
  range: { id: 'range', name: 'Long Nozzle', text: '+12% attack range', icon: 'range', max: 5 },
  damage: { id: 'damage', name: 'Pakka Rang', text: '+15% damage', icon: 'drop', max: 8 },
  attackSpeed: { id: 'attackSpeed', name: 'Pump Faster', text: '+12% attack speed', icon: 'bolt', max: 6 },
  magnet: { id: 'magnet', name: 'Sticky Fingers', text: '+35% pickup reach', icon: 'magnet', max: 4 },
  armour: { id: 'armour', name: 'Coconut Oil', text: '8% less damage taken', icon: 'shield', max: 5 },
  crit: { id: 'crit', name: 'Lucky Splash', text: '+7% chance of double damage', icon: 'star', max: 5 },
};

export const STAT_IDS = Object.keys(STATS) as StatId[];
export type StatPicks = Record<StatId, number>;

export const noPicks = (): StatPicks => ({
  maxHp: 0, speed: 0, range: 0, damage: 0, attackSpeed: 0, magnet: 0, armour: 0, crit: 0,
});

/** Final value of a stat after `picks` upgrades. */
export function statValue(id: StatId, picks: number): number {
  switch (id) {
    case 'maxHp': return PLAYER.hp + 20 * picks;
    case 'speed': return PLAYER.speed * (1 + 0.08 * picks);
    case 'range': return PLAYER.range * (1 + 0.12 * picks);
    case 'damage': return 1 + 0.15 * picks;
    case 'attackSpeed': return 1 + 0.12 * picks;
    case 'magnet': return PLAYER.magnet * (1 + 0.35 * picks);
    case 'armour': return 1 - 0.08 * picks;
    case 'crit': return PLAYER.crit + 0.07 * picks;
  }
}
