import { ENEMIES } from '../data/enemies.ts';
import { RULES } from '../data/heroes.ts';
import { PALETTE } from '../data/palette.ts';
import { PLAYER } from '../data/player.ts';
import type { WeaponId } from '../data/weapons.ts';
import { dropLoot } from './pickups.ts';
import type { Run } from './run.ts';
import { GROUND } from './territory.ts';
import type { BossPart, Enemy, Target } from './types.ts';

export interface HitOptions {
  weapon?: WeaponId | null;
  /** Direction the hit travels, used for push and for the bucket shield. */
  dx?: number;
  dy?: number;
  push?: number;
  slow?: number;
  stun?: number;
  /** Flying shots can be stopped by a shield; splashes and rings cannot. */
  direct?: boolean;
  /** Skip the player's damage and crit stats. */
  raw?: boolean;
}

/** Applies one hit. Returns false when a shield or boss armour stopped it. */
export function hitTarget(run: Run, target: Target, base: number, o: HitOptions = {}): boolean {
  if (!target.alive) return false;
  const crit = !o.raw && run.rng.chance(run.player.stat('crit'));
  let amount = base * (o.raw ? 1 : run.player.stat('damage')) * (crit ? PLAYER.critMultiplier : 1);

  if (target.isPart) {
    const before = amount;
    amount = run.boss?.takeHit(run, target as BossPart, amount) ?? 0;
    if (amount <= 0) {
      if (run.rng.chance(0.3)) run.emit({ t: 'text', x: target.x, y: target.y - target.r, text: 'BLOCKED', color: PALETTE.ink });
      return before <= 0;
    }
  } else {
    const e = target as Enemy;
    const dx = o.dx ?? 0;
    const dy = o.dy ?? 0;
    if (o.direct && e.kind === 'dabba' && Math.cos(e.face) * dx + Math.sin(e.face) * dy < -0.35) {
      e.flash = 0.04;
      run.sound('block');
      return false;
    }
    e.hp -= amount;
    e.flash = 0.04;
    e.stains = Math.min(4, Math.ceil((1 - e.hp / e.maxHp) * 4));
    const push = (o.push ?? 60) * (1 - ENEMIES[e.kind].heavy);
    e.pushX += dx * push;
    e.pushY += dy * push;
    if (o.slow) e.slow = Math.max(e.slow, o.slow);
    if (o.stun) e.stun = Math.max(e.stun, o.stun);
    if (e.hp <= 0) defeat(run, e);
  }
  if (o.weapon) run.build.damageBy[o.weapon] = (run.build.damageBy[o.weapon] ?? 0) + amount;
  run.emit({ t: 'hit', x: target.x, y: target.y - target.r, amount, crit, color: PALETTE.pink });
  run.sound(crit ? 'crit' : 'hit');
  return true;
}

export function defeat(run: Run, e: Enemy): void {
  if (!e.alive) return;
  e.alive = false;
  run.build.kills++;
  if (run.build.hero === 'bijli' && run.territory.at(e.x, e.y) === GROUND.pink) run.player.blastCd = Math.max(0, run.player.blastCd - RULES.recharge);
  run.paintPink(e.x, e.y, 26 + e.r);
  run.emit({ t: 'defeat', x: e.x, y: e.y, r: e.r, kind: e.kind, color: ENEMIES[e.kind].color, elite: e.elite });
  run.sound(e.r > 26 ? 'bigBurst' : 'burst');
  if (e.kind === 'pehelwan' || e.elite) {
    run.emit({ t: 'freeze', ms: 80 });
    run.emit({ t: 'shake', power: 7 });
  }
  if (e.kind === 'gold') run.streets.win(run, e.x, e.y, 0);
  dropLoot(run, e);
}

/** Damages everything in a circle once. */
export function splash(run: Run, x: number, y: number, r: number, damage: number, o: HitOptions = {}): void {
  run.targetsNear(x, y, r, (t) => {
    const d = Math.hypot(t.x - x, t.y - y) || 1;
    hitTarget(run, t, damage, { ...o, dx: (t.x - x) / d, dy: (t.y - y) / d });
  });
}

export function hurtPlayer(run: Run, damage: number, cause: string, ignoreInvulnerable = false): boolean {
  const p = run.player;
  if (!run.fighting || (p.inv > 0 && !ignoreInvulnerable)) return false;
  p.hp -= damage * p.stat('armour');
  p.inv = PLAYER.invulnerable;
  run.damageTaken += damage;
  run.emit({ t: 'hurt' });
  run.emit({ t: 'shake', power: 5 });
  run.sound('hurt');
  if (p.hp <= 0) {
    p.hp = 0;
    run.lose(cause);
  }
  return true;
}
