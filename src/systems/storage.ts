import { STAT_IDS } from '../data/upgrades.ts';
import { WEAPON_IDS } from '../data/weapons.ts';
import { LEVELS } from '../data/levels.ts';
import type { Build } from '../game/types.ts';

export interface Settings {
  music: number;
  effects: number;
  muted: boolean;
  vibration: boolean;
  calm: boolean;
}

export interface Save {
  version: 1;
  /** Build at the start of the highest level reached. */
  progress: Build | null;
  best: { level: number; time: number | null; kills: number };
  settings: Settings;
}

const KEY = 'rang-gang-save';

export const emptySave = (): Save => ({
  version: 1,
  progress: null,
  best: { level: 0, time: null, kills: 0 },
  settings: { music: 0.6, effects: 0.8, muted: false, vibration: true, calm: false },
});

/** A damaged or edited save must never crash the game: anything odd falls back to a fresh one. */
export function parseSave(text: string | null): Save {
  const fresh = emptySave();
  if (!text) return fresh;
  try {
    const raw = JSON.parse(text) as Partial<Save>;
    if (raw.version !== 1) return fresh;
    return {
      version: 1,
      progress: validBuild(raw.progress) ? raw.progress : null,
      best: { ...fresh.best, ...raw.best },
      settings: { ...fresh.settings, ...raw.settings },
    };
  } catch {
    return fresh;
  }
}

function validBuild(b: Build | null | undefined): b is Build {
  return !!b
    && Number.isInteger(b.level) && b.level >= 0 && b.level < LEVELS.length
    && !!b.stats && STAT_IDS.every((s) => Number.isFinite(b.stats[s]))
    && Array.isArray(b.weapons) && b.weapons.length > 0 && b.weapons.every((w) => WEAPON_IDS.includes(w.id) && w.level >= 1 && w.level <= 4)
    && Array.isArray(b.beaten)
    && [b.hp, b.xp, b.xpLevel, b.coins, b.rerolls, b.kills, b.time].every((n) => Number.isFinite(n))
    && !!b.damageBy;
}

export function loadSave(): Save {
  try {
    return parseSave(localStorage.getItem(KEY));
  } catch {
    // Private windows may refuse storage; the game still works without it.
    return emptySave();
  }
}

export function writeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Nothing useful to do: progress simply is not kept.
  }
}
