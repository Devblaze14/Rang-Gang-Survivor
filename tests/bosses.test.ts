import { describe, expect, it } from 'vitest';
import { BalloonBunty } from '../src/bosses/balloonBunty.ts';
import { DjDhamaka } from '../src/bosses/djDhamaka.ts';
import { ProfessorPakkaRang } from '../src/bosses/professor.ts';
import { Safedi9000 } from '../src/bosses/safedi9000.ts';
import { TankerChachi } from '../src/bosses/tankerChachi.ts';
import { BOSSES, safediDamageMultiplier, type BossId } from '../src/data/bosses.ts';
import { OUT, LEVELS } from '../src/data/levels.ts';
import { callHelper } from '../src/game/helpers.ts';
import type { Run } from '../src/game/run.ts';
import { GROUND } from '../src/game/territory.ts';
import { advance, arena, DT, dummy, IDLE, toBoss } from './helpers.ts';

/** Steps until `done`, keeping the player safe and unarmed. */
function until(run: Run, done: () => boolean, seconds = 60): boolean {
  for (let i = 0; i < seconds * 60; i++) {
    run.player.weapons = [];
    run.player.inv = 1e9;
    run.cards = null;
    run.pendingCards = 0;
    run.step(DT, IDLE);
    run.events.length = 0;
    if (done()) return true;
  }
  return false;
}

const hit = (run: Run, name: string, amount: number): number => {
  const part = run.boss!.parts.find((p) => p.name === name)!;
  return run.boss!.takeHit(run, part, amount);
};

describe('every boss', () => {
  it.each(LEVELS.map((l, i) => [l.boss, i] as const))('%s enters, can be beaten and moves the run on', (id, level) => {
    const run = toBoss(level);
    expect(run.boss?.def.id).toBe(id);
    expect(until(run, () => run.phase === 'boss')).toBe(true);
    advance(run, 2);
    run.boss!.hp = 1;
    // Any shared part finishes the boss.
    const finish = (): boolean => {
      for (const p of [...run.boss!.parts]) if (p.alive) run.boss!.takeHit(run, p, 5000);
      return run.phase === 'bossDefeat';
    };
    if (id === 'safedi') run.territory.fill(GROUND.pink);
    expect(until(run, finish, 20)).toBe(true);
    expect(run.build.beaten).toContain(id);
    if (id === 'safedi') {
      expect(until(run, () => run.phase === 'won', 20)).toBe(true);
      expect(run.territory.pinkShare).toBe(1);
    } else {
      // Free upgrade first, then the shop, then the map.
      let offered = false;
      for (let i = 0; i < 600 && run.phase !== 'shop'; i++) {
        if (run.cards) {
          offered = true;
          run.choose(0);
        }
        run.step(DT, IDLE);
      }
      expect(offered).toBe(true);
      expect(run.phase).toBe('shop');
      run.leaveShop();
      run.nextLevel(id);
      expect(run.levelIndex).toBe(level + 1);
      expect(run.helper).toBe(id);
      expect(run.phase).toBe('wave');
    }
  });
});

describe('Balloon Bunty', () => {
  it('splits in three below half, and only the real one takes double', () => {
    const run = toBoss(0);
    const b = run.boss as BalloonBunty;
    // Landing leaves him dizzy: the weak moment.
    expect(until(run, () => b.weak)).toBe(true);
    b.hp = b.maxHp * 0.49;
    expect(until(run, () => b.minis.length === 3)).toBe(true);
    expect(b.minis.filter((m) => m.real)).toHaveLength(1);
    expect(hit(run, 'real', 10)).toBe(20);
    expect(hit(run, b.minis.find((m) => !m.real)!.part.name, 10)).toBe(10);
  });
});

describe('DJ Dhamaka', () => {
  it('is protected by his speakers, rebuilds them once and is open after the drop', () => {
    const run = toBoss(1);
    const b = run.boss as DjDhamaka;
    until(run, () => run.phase === 'boss');
    expect(hit(run, 'main', 10)).toBe(0);
    hit(run, 'stackL', 1e5);
    hit(run, 'stackR', 1e5);
    expect(b.shielded).toBe(false);
    expect(hit(run, 'main', 10)).toBeGreaterThan(0);
    expect(until(run, () => b.weak)).toBe(true);
    expect(hit(run, 'main', 10)).toBe(20);
    b.hp = b.maxHp * 0.4;
    until(run, () => b.shielded);
    expect(b.shielded).toBe(true);
  });

  it('always leaves a gap in his rings', () => {
    const run = toBoss(1);
    until(run, () => run.rings.length > 0);
    expect(run.rings[0]!.gapHalf).toBeGreaterThan(0.3);
  });
});

describe('Professor Pakka Rang', () => {
  it('sets a test with one safe circle that can be reached', () => {
    const run = toBoss(2);
    const b = run.boss as ProfessorPakkaRang;
    expect(until(run, () => b.test !== null)).toBe(true);
    const { circles, answer } = b.test!;
    expect(new Set(circles.map((c) => c.shape)).size).toBe(3);
    const c = circles[answer]!;
    expect(Math.hypot(c.x - run.player.x, c.y - run.player.y)).toBeLessThan(215 * 2.4);
    expect(until(run, () => b.state === 'marking' && b.weak, 5)).toBe(true);
  });

  it('grows below 40% and trips over an orange puddle', () => {
    const run = toBoss(2);
    const b = run.boss as ProfessorPakkaRang;
    until(run, () => run.phase === 'boss' && b.state === 'walk');
    b.hp = b.maxHp * 0.39;
    until(run, () => b.grown);
    expect(b.scale).toBe(1.6);
    run.puddles.push({ kind: 'burst', x: b.x, y: b.y, r: 58, age: 0, life: 1.5 });
    until(run, () => b.state === 'tripped', 1);
    expect(b.weak).toBe(true);
  });
});

describe('Tanker Chachi', () => {
  it('gets stuck when her lane crosses the parked carriage', () => {
    const run = toBoss(3);
    const b = run.boss as TankerChachi;
    until(run, () => run.phase === 'boss');
    const { arena: a } = run.level;
    // Stand behind the carriage so the lane has to cross it.
    const stuck = until(run, () => {
      run.player.x = b.x < a.x + a.w / 2 ? a.x + a.w - 200 : a.x + 200;
      run.player.y = run.level.trainY!;
      return b.state === 'stuck';
    });
    expect(stuck).toBe(true);
    expect(b.weak).toBe(true);
  });

  it('has a hose that stops at pillars', () => {
    const run = toBoss(3);
    const b = run.boss as TankerChachi;
    const pillar = run.obstacles.find((o) => o.kind === 'pillar' && o.x === 1030 + OUT.x && o.y === 740 + OUT.y)!;
    b.x = pillar.x + 300;
    b.y = pillar.y + 20;
    b.hoseAngle = Math.PI;
    expect(b.hoseEnd(run.obstacles).x).toBeGreaterThan(pillar.x);
    expect(b.hoseEnd([]).x).toBeLessThan(pillar.x);
  });
});

describe('SAFEDI 9000', () => {
  it('has armour that depends on how pink the arena is', () => {
    expect(safediDamageMultiplier(0.2)).toBe(0.3);
    expect(safediDamageMultiplier(0.5)).toBe(1);
    expect(safediDamageMultiplier(0.7)).toBe(2);
    const run = toBoss(4);
    const b = run.boss as Safedi9000;
    until(run, () => run.phase === 'boss' && b.state !== 'enter');
    expect(b.pink).toBeLessThan(0.05);
    expect(hit(run, 'main', 100)).toBeCloseTo(30);
    run.territory.fill(GROUND.pink);
    until(run, () => b.pink > 0.9, 1);
    expect(hit(run, 'main', 100)).toBeCloseTo(200);
  });

  it('goes through wash, spin and full load, and coloured friends change sides', () => {
    const run = toBoss(4);
    const b = run.boss as Safedi9000;
    until(run, () => run.phase === 'boss' && b.state !== 'enter');
    b.hp = b.maxHp * 0.6;
    until(run, () => b.stage === 2);
    expect(run.shots.items.some((s) => s.kind === 'garment')).toBe(true);
    b.hp = b.maxHp * 0.3;
    until(run, () => b.stage === 3);
    expect(b.friends).toHaveLength(4);
    for (const f of [...b.friends]) b.takeHit(run, f.part, 1e6);
    expect(b.friends.every((f) => f.freed)).toBe(true);
    expect(until(run, () => run.helperActs.length > 0, 4)).toBe(true);
  });
});

describe('helpers', () => {
  it.each(['bunty', 'dj', 'professor', 'chachi'] as BossId[])('%s hurts a crowd', (id) => {
    const run = arena();
    run.player.weapons = [];
    const crowd = [100, 130, 160].map((dx) => dummy(run, dx, 0));
    advance(run, DT);
    callHelper(run, id);
    advance(run, 4);
    expect(crowd.some((e) => e.hp < 1e6)).toBe(true);
    expect(run.helperActs).toHaveLength(0);
    expect(BOSSES[id].helperName).not.toBe('');
  });
});
