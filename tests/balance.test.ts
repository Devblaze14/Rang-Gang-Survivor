import { describe, expect, it } from 'vitest';
import { newBuild, Run } from '../src/game/run.ts';
import { playGame } from './autopilot.ts';

/** Quick guards. The full 40-game check is `npm run balance`. */
describe('balance guards', () => {
  it('standing still loses Level 1', () => {
    for (let seed = 1; seed <= 4; seed++) {
      expect(playGame(seed, { stand: true, onlyLevel: true }).levels).toBe(0);
    }
  });

  it('a moving player usually beats Level 1 and gets an early first upgrade', () => {
    const games = [1, 2, 3, 4, 5, 6].map((seed) => playGame(seed, { onlyLevel: true }));
    expect(games.filter((g) => g.levels === 1).length).toBeGreaterThanOrEqual(4);
    for (const g of games) expect(g.firstUpgrade).toBeLessThan(15);
  });

  it('the same seed plays out exactly the same', () => {
    expect(playGame(11, { onlyLevel: true })).toEqual(playGame(11, { onlyLevel: true }));
  });

  it('retry restores the build from the start of the level', () => {
    const build = { ...newBuild(), level: 2, xpLevel: 9, coins: 7 };
    const run = new Run({ seed: 1, build });
    run.gainXp(500);
    run.build.coins = 99;
    const again = new Run({ seed: 2, build: run.snapshot });
    expect(again.levelIndex).toBe(2);
    expect(again.build).toEqual(run.snapshot);
    expect(again.build.coins).toBe(7);
  });
});
