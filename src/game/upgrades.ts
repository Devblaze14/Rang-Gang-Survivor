import { PLAYER } from '../data/player.ts';
import { STAT_IDS, STATS } from '../data/upgrades.ts';
import { FUSION_IDS, FUSIONS, isFusion, MAX_WEAPON_LEVEL, WEAPON_IDS, type FusionId } from '../data/weapons.ts';
import type { Rng } from '../systems/rng.ts';
import type { Build, Card, ShopOffer } from './types.ts';

type StatCard = Extract<Card, { type: 'stat' }>;
type WeaponCard = Extract<Card, { type: 'weapon' }>;

export function availableStats(build: Build): StatCard[] {
  return STAT_IDS.filter((s) => build.stats[s] < STATS[s].max).map((stat) => ({
    type: 'stat', stat, picks: build.stats[stat] + 1,
  }));
}

/** Fusions whose two parts are both gold. */
export const availableFusions = (build: Build): FusionId[] =>
  FUSION_IDS.filter((id) => FUSIONS[id].every((part) => build.weapons.some((w) => w.id === part && w.level >= MAX_WEAPON_LEVEL)));

export function availableWeapons(build: Build): WeaponCard[] {
  const full = build.weapons.length >= PLAYER.slots;
  const cards: WeaponCard[] = [];
  const melted = new Set(build.weapons.flatMap((w) => (isFusion(w.id) ? FUSIONS[w.id] : [])));
  for (const weapon of WEAPON_IDS) {
    if (melted.has(weapon)) continue;
    const owned = build.weapons.find((w) => w.id === weapon);
    if (owned ? owned.level < MAX_WEAPON_LEVEL : !full) {
      cards.push({ type: 'weapon', weapon, level: (owned?.level ?? 0) + 1 });
    }
  }
  return cards;
}

const take = <T>(rng: Rng, from: T[]): T | undefined => from.splice(rng.int(from.length), 1)[0];

/** Three different cards: a fusion if one is ready, then at least one stat and one weapon while any are left. */
export function rollCards(rng: Rng, build: Build): Card[] {
  const stats = availableStats(build);
  const weapons = availableWeapons(build);
  const cards: Card[] = [];
  const fusions = availableFusions(build);
  if (fusions.length > 0) cards.push({ type: 'fusion', weapon: rng.pick(fusions) });
  const stat = take(rng, stats);
  const weapon = take(rng, weapons);
  if (stat) cards.push(stat);
  if (weapon) cards.push(weapon);
  while (cards.length < 3) {
    const wantWeapon = weapons.length > 0 && (stats.length === 0 || rng.chance(0.5));
    const next = wantWeapon ? take(rng, weapons) : take(rng, stats);
    if (!next) break;
    cards.push(next);
  }
  for (const treat of ['heal', 'coins'] as const) {
    if (cards.length < 3) cards.push({ type: 'treat', treat });
  }
  // Shuffle so the weapon is not always in the same place.
  for (let i = cards.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [cards[i], cards[j]] = [cards[j] as Card, cards[i] as Card];
  }
  return cards;
}

/** Mithai Shop: one stat, one weapon and one treat, 5 to 14 coins. */
export function rollShop(rng: Rng, build: Build): ShopOffer[] {
  const treat = (): ShopOffer => ({
    type: 'treat', treat: rng.chance(0.6) ? 'heal' : 'reroll', price: 5 + rng.int(3), sold: false,
  });
  const stat = take(rng, availableStats(build));
  const weapon = take(rng, availableWeapons(build));
  return [
    stat ? { type: 'stat', stat: stat.stat, price: 7 + rng.int(4), sold: false } : treat(),
    weapon
      ? { type: 'weapon', weapon: weapon.weapon, level: weapon.level, price: 10 + rng.int(5), sold: false }
      : treat(),
    treat(),
  ];
}
