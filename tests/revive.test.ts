import { describe, expect, it } from 'vitest';
import { advance, arena, dummy, toBoss } from './helpers.ts';

/** Past the boss's entrance, into the fight. */
function fight(level: number) {
  const run = toBoss(level);
  advance(run, 3);
  expect(run.phase).toBe('boss');
  return run;
}

describe('getting back up', () => {
  it('returns once to the same moment of the same fight, with half the HP and a moment of safety', () => {
    const run = fight(1);
    const { boss, phase, phaseTime } = run;
    const hp = boss!.hp;
    run.player.hp = 0;
    run.lose('DJ Dhamaka');
    advance(run, 2);
    expect(run.canRevive).toBe(true);
    run.revive();
    expect(run.phase).toBe(phase);
    expect(run.phaseTime).toBe(phaseTime);
    expect(run.boss).toBe(boss);
    expect(run.boss!.hp).toBeLessThanOrEqual(hp);
    expect(run.player.hp).toBe(run.player.stat('maxHp') / 2);
    expect(run.player.inv).toBeGreaterThan(2);
    expect(run.player.blastCd).toBe(0);
    run.lose('DJ Dhamaka');
    expect(run.canRevive).toBe(false);
    run.revive();
    expect(run.phase).toBe('lost');
  });

  it('does nothing while the fight is still on', () => {
    const run = arena();
    dummy(run, 200, 0);
    run.player.hp = 7;
    run.revive();
    expect(run.revived).toBe(false);
    expect(run.player.hp).toBe(7);
  });

  it('is possible again at the next level', () => {
    const run = fight(0);
    run.lose('Balloon Bunty');
    run.revive();
    run.boss!.hp = 0;
    run.bossBeaten();
    for (let i = 0; i < 40 && run.phase !== 'shop'; i++) { advance(run, 0.5); if (run.cards) run.choose(0); }
    expect(run.phase).toBe('shop');
    const next = run.nextBuild();
    expect(next.level).toBe(1);
    expect(next.hp).toBe(run.player.hp);
    next.coins += 50;
    expect(run.build.coins).not.toBe(next.coins);
    run.leaveShop();
    expect(run.phase).toBe('map');
  });
});
