export type WeaponId = 'pichkari' | 'shotgun' | 'mortar' | 'hose' | 'drum' | 'gujiya' | 'rocket';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  /** Seconds between shots before attack-speed upgrades. */
  interval: number;
  blurb: string;
  level3: string;
  level4: string;
}

export const MAX_WEAPON_LEVEL = 4;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pichkari: {
    id: 'pichkari', name: 'Pichkari', damage: 9, interval: 0.45,
    blurb: 'Fast single stream', level3: 'Second stream', level4: 'GOLD: streams pierce 2',
  },
  shotgun: {
    id: 'shotgun', name: 'Gulal Shotgun', damage: 6, interval: 1.1,
    blurb: 'Short, wide powder cone that pushes back', level3: 'One more puff', level4: 'GOLD: powder slows',
  },
  mortar: {
    id: 'mortar', name: 'Balloon Mortar', damage: 26, interval: 1.5,
    blurb: 'Lobs a balloon into the thickest crowd', level3: 'Second balloon', level4: 'GOLD: splits in three',
  },
  hose: {
    id: 'hose', name: 'Spinning Hose', damage: 7, interval: 0.2,
    blurb: 'Circles you and soaks everyone close', level3: '25% bigger', level4: 'GOLD: two hoses',
  },
  drum: {
    id: 'drum', name: 'Dhol Drum', damage: 16, interval: 1.6,
    blurb: 'A colour ring that booms on the beat', level3: '25% bigger ring', level4: 'GOLD: stuns for 0.4 s',
  },
  gujiya: {
    id: 'gujiya', name: 'Gujiya Boomerang', damage: 14, interval: 1.2,
    blurb: 'Flies through everyone and comes back', level3: 'Second gujiya', level4: 'GOLD: 60% bigger',
  },
  rocket: {
    id: 'rocket', name: 'Rang Rocket', damage: 45, interval: 2.4,
    blurb: 'Homes in on the toughest enemy', level3: 'Second rocket', level4: 'GOLD: 90 px explosion',
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

export const weaponDamage = (id: WeaponId, level: number): number =>
  WEAPONS[id].damage * (1 + 0.35 * (level - 1));

/** What the next level of a weapon gives, for the upgrade card. */
export function weaponLevelText(id: WeaponId, level: number): string {
  const def = WEAPONS[id];
  if (level === 1) return def.blurb;
  if (level === 3) return `+35% damage. ${def.level3}`;
  if (level === 4) return `+35% damage. ${def.level4}`;
  return '+35% damage';
}
