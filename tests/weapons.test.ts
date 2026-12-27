import { describe, expect, it } from 'vitest';
import { WEAPON_IDS, WEAPONS, weaponDamage } from '../src/data/weapons.ts';
import { advance, arena, dummy } from './helpers.ts';

/** Average damage per second over ten seconds against one still target. */
function dps(weapon: (typeof WEAPON_IDS)[number], level: number, dx = 90): number {
  const run = arena(weapon, level);
  const e = dummy(run, dx, 0);
  e.kind = 'pehelwan'; // cannot be pushed away
  e.cd = 1e9;
  advance(run, 10);
  return (1e6 - e.hp) / 10;
}

describe('weapons', () => {
  it.each(WEAPON_IDS)('%s hits by itself and grows with every level', (id) => {
    const values = [1, 2, 3, 4].map((l) => dps(id, l));
    expect(values[0]).toBeGreaterThan(0);
    expect(values[3]!).toBeGreaterThan(values[0]! * 1.6);
  });

  it('adds 35% damage per level', () => {
    expect(weaponDamage('rocket', 1)).toBe(WEAPONS.rocket.damage);
    expect(weaponDamage('rocket', 3)).toBeCloseTo(WEAPONS.rocket.damage * 1.7);
  });

  it('does not fire at enemies out of range', () => {
    const run = arena('pichkari');
    const e = dummy(run, 420, 0);
    advance(run, 2);
    expect(e.hp).toBe(1e6);
  });

  it('gold Pichkari pierces: it reaches the second kid in line', () => {
    for (const [level, reaches] of [[1, false], [4, true]] as const) {
      const run = arena('pichkari', level);
      dummy(run, 90, 0).kind = 'pehelwan';
      const back = dummy(run, 122, 0);
      for (const e of run.enemies.items) e.cd = 1e9;
      advance(run, 1);
      expect(back.hp < 1e6).toBe(reaches);
    }
  });

  it('gold shotgun slows and gold drum stuns', () => {
    const a = arena('shotgun', 4);
    const slowed = dummy(a, 80, 0);
    let slow = 0;
    for (let i = 0; i < 90; i++) {
      advance(a, 1 / 60);
      slow = Math.max(slow, slowed.slow);
    }
    expect(slow).toBeGreaterThan(0);

    const b = arena('drum', 4);
    const stunned = dummy(b, 80, 0);
    let stun = 0;
    for (let i = 0; i < 150; i++) {
      advance(b, 1 / 60);
      stun = Math.max(stun, stunned.stun);
    }
    expect(stun).toBeGreaterThan(0);
  });

  it('a bucket shield stops shots from the front but not a splash', () => {
    const run = arena('pichkari');
    const front = dummy(run, 100, 0, 'dabba');
    front.cd = 1e9;
    advance(run, 2);
    expect(front.hp).toBe(1e6);

    const lob = arena('mortar');
    const splashed = dummy(lob, 100, 0, 'dabba');
    splashed.cd = 1e9;
    advance(lob, 3);
    expect(splashed.hp).toBeLessThan(1e6);
  });

  it('Gulal Blast clears shots, hurts enemies, paints and goes on cooldown', () => {
    const run = arena();
    const e = dummy(run, 120, 0);
    const shot = run.shoot('drop', run.player.x + 100, run.player.y + 60, 0, 0);
    shot.life = 9;
    advance(run, 1 / 60, { x: 0, y: 0, blast: true, helper: false });
    expect(shot.alive).toBe(false);
    expect(e.hp).toBeLessThanOrEqual(1e6 - 60);
    expect(run.territory.pinkShare).toBeGreaterThan(0.01);
    expect(run.player.blastCd).toBeGreaterThan(8);
  });
});
