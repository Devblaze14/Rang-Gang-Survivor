import { STAT_IDS } from '../data/upgrades.ts';
import { HERO_IDS, type HeroId } from '../data/heroes.ts';
import { WEAPONS } from '../data/weapons.ts';
import { LEVELS } from '../data/levels.ts';
import type { Build } from '../game/types.ts';
import { platform } from './platform.ts';

export interface Settings {
  music: number;
  effects: number;
  muted: boolean;
  vibration: boolean;
  calm: boolean;
}

export interface Save {
  version: 1;
  hero: HeroId;
  /** Build at the start of the highest level reached. */
  progress: Build | null;
  best: { level: number; time: number | null; kills: number };
  settings: Settings;
}

const KEY = 'splat-gang-save';
/** Changes this close together, such as a moving volume slider, are written once. */
const WRITE_DELAY = 400;

export const emptySave = (): Save => ({
  version: 1,
  hero: 'chintu',
  progress: null,
  best: { level: 0, time: null, kills: 0 },
  settings: { music: 0.6, effects: 0.8, muted: false, vibration: true, calm: false },
});

/** A damaged or edited save must never crash the game: anything odd falls back to a fresh one. */
export function parseSave(stored: unknown): Save {
  const fresh = emptySave();
  if (!stored) return fresh;
  try {
    // Some platforms hand JSON back already parsed.
    const raw = (typeof stored === 'string' ? JSON.parse(stored) : stored) as Partial<Save>;
    if (raw.version !== 1) return fresh;
    return {
      version: 1,
      hero: knownHero(raw.hero),
      // Runs saved before there were heroes belong to Chintu.
      progress: validBuild(raw.progress) ? { ...raw.progress, hero: knownHero(raw.progress.hero) } : null,
      best: { ...fresh.best, ...raw.best },
      settings: { ...fresh.settings, ...raw.settings },
    };
  } catch {
    return fresh;
  }
}

const knownHero = (id: HeroId | undefined): HeroId => (id && HERO_IDS.includes(id) ? id : 'chintu');

function validBuild(b: Build | null | undefined): b is Build {
  return !!b
    && Number.isInteger(b.level) && b.level >= 0 && b.level < LEVELS.length
    && !!b.stats && STAT_IDS.every((s) => Number.isFinite(b.stats[s]))
    && Array.isArray(b.weapons) && b.weapons.length > 0 && b.weapons.every((w) => w.id in WEAPONS && w.level >= 1 && w.level <= 4)
    && Array.isArray(b.beaten)
    && [b.hp, b.xp, b.xpLevel, b.coins, b.rerolls, b.kills, b.time].every((n) => Number.isFinite(n))
    && !!b.damageBy;
}

export const loadSave = async (): Promise<Save> => parseSave(await platform.read(KEY));

let pending: Save | null = null;
let timer = 0;
let failures = 0;
/** A save the site refuses is tried again a few times, a little later each time. */
const MAX_RETRIES = 5;

export function writeSave(save: Save): void {
  pending = save;
  clearTimeout(timer);
  timer = window.setTimeout(flushSave, WRITE_DELAY);
}

/** Writes a waiting save at once, for when the page may be about to close. */
export function flushSave(): void {
  if (!pending) return;
  clearTimeout(timer);
  const save = pending;
  pending = null;
  void platform.write(KEY, JSON.stringify(save)).then((kept) => {
    if (kept) failures = 0;
    // A newer save that is already waiting contains everything this one did.
    else if (!pending && failures++ < MAX_RETRIES) {
      pending = save;
      timer = window.setTimeout(flushSave, 1000 * failures);
    }
  });
}
