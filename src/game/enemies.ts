import { ELITE, ENEMIES, ENEMY_RADIUS, type EnemyKind } from '../data/enemies.ts';
import { WORLD } from '../data/levels.ts';
import { PALETTE } from '../data/palette.ts';
import { hurtPlayer } from './combat.ts';
import { angleDiff, dist, resolveObstacles } from './geometry.ts';
import type { Run } from './run.ts';
import type { Enemy } from './types.ts';

let nextId = 1;
/** Shared by enemies and boss parts, so a projectile can remember what it already hit. */
export const newTargetId = (): number => nextId++;

export const newEnemy = (): Enemy => ({
  isPart: false, id: 0, alive: false, x: 0, y: 0, r: 0, hp: 0, maxHp: 0, flash: 0, kind: 'chhotu', speed: 0,
  damage: 0, elite: false, state: 0, t: 0, cd: 0, face: 0, dirX: 0, dirY: 0, pushX: 0, pushY: 0, slow: 0, stun: 0,
  detour: 0, detourX: 0, detourY: 0, stains: 0, lift: 0, fromX: 0, fromY: 0, life: 0, extraXp: 0,
  stainColor: PALETTE.pink,
});

export function spawnEnemy(run: Run, kind: EnemyKind, x: number, y: number, elite = false): Enemy {
  const def = ENEMIES[kind];
  const e = run.enemies.spawn();
  const hp = def.hp * run.level.hpMul * (elite ? ELITE.hp : 1);
  const { rng } = run;
  Object.assign(e, newEnemy(), {
    alive: true, id: newTargetId(), x, y, kind, elite, hp, maxHp: hp,
    r: ENEMY_RADIUS * def.size * (elite ? ELITE.size : 1),
    speed: def.speed * rng.range(0.9, 1.1), damage: def.damage * run.level.dmgMul,
    cd: def.every * rng.range(0.4, 1), face: Math.atan2(run.player.y - y, run.player.x - x),
    life: kind === 'sock' ? 9 : Infinity,
  });
  return e;
}

export function enemyShot(
  run: Run, x: number, y: number, angle: number, speed: number, damage: number, color: string, cause: string, r = 8,
): void {
  const s = run.shoot('drop', x, y, angle, speed);
  s.r = r;
  s.damage = damage;
  s.color = color;
  s.cause = cause;
  s.life = 560 / speed;
}

export function updateEnemies(run: Run, dt: number): void {
  const { player: pl } = run;
  for (const e of run.enemies.items) {
    if (!e.alive) continue;
    e.flash = Math.max(0, e.flash - dt);
    e.x += e.pushX * dt;
    e.y += e.pushY * dt;
    const drag = Math.exp(-7 * dt);
    e.pushX *= drag;
    e.pushY *= drag;
    e.life -= dt;
    if (e.life <= 0) {
      e.alive = false;
      continue;
    }
    if (e.stun > 0) {
      e.stun -= dt;
      collide(run, e, dt, 0, 0);
      continue;
    }
    e.slow = Math.max(0, e.slow - dt);
    const slow = e.slow > 0 ? 0.55 : 1;
    const dx = pl.x - e.x;
    const dy = pl.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.cd -= dt * slow;
    behave(run, e, dt, dx / d, dy / d, d, slow);
    if (e.alive && e.lift === 0 && e.kind !== 'gold' && d < e.r * 0.85 + pl.r) hurtPlayer(run, e.damage, ENEMIES[e.kind].name);
  }
}

function behave(run: Run, e: Enemy, dt: number, nx: number, ny: number, d: number, slow: number): void {
  const def = ENEMIES[e.kind];
  const turn = e.kind === 'dabba' ? 1.6 * dt : 9 * dt;
  const diff = angleDiff(Math.atan2(ny, nx), e.face);
  e.face += Math.max(-turn, Math.min(turn, diff));
  const v = e.speed * slow;

  switch (e.kind) {
    case 'gold': {
      // Flees in a curve and turns inwards near the edge of the map, so it can be cornered.
      const sway = Math.sin(run.time * 1.7) * 0.8;
      let fx = -nx - ny * sway;
      let fy = -ny + nx * sway;
      if (e.x < 160) fx += 2;
      if (e.x > WORLD.w - 160) fx -= 2;
      if (e.y < 160) fy += 2;
      if (e.y > WORLD.h - 160) fy -= 2;
      const f = Math.hypot(fx, fy) || 1;
      walk(run, e, dt, fx / f, fy / f, d < 420 ? v : v * 0.25);
      return;
    }

    case 'chhotu':
    case 'sock':
      walk(run, e, dt, nx, ny, v);
      return;

    case 'pinky':
    case 'bablu':
    case 'bhai':
    case 'dabba': {
      // Close in to the preferred distance, back off a little if crowded, otherwise hold and shoot.
      if (d > def.range) walk(run, e, dt, nx, ny, v);
      else if (d < def.range * 0.55 && e.kind !== 'dabba') walk(run, e, dt, -nx, -ny, v * 0.6);
      else collide(run, e, dt, 0, 0);
      if (e.cd <= 0 && d < def.range + 70) {
        e.cd = def.every * run.rng.range(0.9, 1.15);
        attack(run, e);
      }
      return;
    }

    case 'scooty': {
      if (e.state === 0) {
        walk(run, e, dt, nx, ny, v * 0.65);
        if (e.cd <= 0 && d < def.range) {
          e.state = 1;
          e.t = 0.7;
          e.dirX = nx;
          e.dirY = ny;
          run.warnLine(e.x, e.y, e.x + nx * 720, e.y + ny * 720, e.r + 4, 0.7, def.color, def.name);
          run.sound('scooty');
        }
      } else if (e.state === 1) {
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 2;
          e.t = 1.45;
        }
      } else {
        e.t -= dt;
        e.x += e.dirX * e.speed * 2.1 * dt;
        e.y += e.dirY * e.speed * 2.1 * dt;
        if (run.rng.chance(0.2)) run.paintEnemy(e.x, e.y, 16, def.color);
        const hit = resolveObstacles(e, e.r, run.obstacles);
        if (hit || e.t <= 0) {
          e.state = 0;
          e.cd = def.every;
          if (hit) e.stun = 0.8;
        }
      }
      return;
    }

    case 'pehelwan': {
      if (e.state === 0) {
        walk(run, e, dt, nx, ny, v);
        if (e.cd <= 0 && d < 340) {
          e.state = 2;
          e.t = 0;
          e.fromX = e.x;
          e.fromY = e.y;
          e.dirX = run.player.x;
          e.dirY = run.player.y;
          run.warnCircle(e.dirX, e.dirY, 95, 1, e.damage, def.color, def.name, () => {
            run.paintEnemy(e.dirX, e.dirY, 80, def.color);
            run.emit({ t: 'shake', power: 8 });
            run.sound('slam');
          });
        }
      } else {
        e.t += dt;
        const k = Math.min(1, e.t);
        e.x = e.fromX + (e.dirX - e.fromX) * k;
        e.y = e.fromY + (e.dirY - e.fromY) * k;
        e.lift = Math.sin(k * Math.PI) * 130;
        if (k >= 1) {
          e.state = 0;
          e.lift = 0;
          e.cd = def.every;
          e.stun = 0.7;
          resolveObstacles(e, e.r, run.obstacles);
        }
      }
      return;
    }
  }
}

function attack(run: Run, e: Enemy): void {
  const def = ENEMIES[e.kind];
  const aim = Math.atan2(run.player.y - e.y, run.player.x - e.x);
  const x = e.x + Math.cos(aim) * e.r;
  const y = e.y + Math.sin(aim) * e.r;
  if (e.kind === 'bablu') {
    const tx = run.player.x + run.player.vx * 0.35;
    const ty = run.player.y + run.player.vy * 0.35;
    run.warnCircle(tx, ty, 56, 0.9, e.damage, def.color, def.name, () => {
      run.paintEnemy(tx, ty, 56, def.color);
      run.sound('splash');
    });
    const b = run.shoot('balloon', e.x, e.y - e.r, 0, 0);
    Object.assign(b, { color: def.color, ax: e.x, ay: e.y - e.r, bx: tx, by: ty, life: 0.9, damage: 0 });
  } else if (e.kind === 'bhai') {
    for (const off of [-0.24, 0, 0.24]) enemyShot(run, x, y, aim + off, 165, e.damage, def.color, def.name, 10);
  } else {
    enemyShot(run, x, y, aim, e.kind === 'dabba' ? 170 : 185, e.damage, def.color, def.name);
  }
  run.sound('enemyShot');
}

/** Walk towards a direction, sliding around buildings when they are in the way. */
function walk(run: Run, e: Enemy, dt: number, nx: number, ny: number, v: number): void {
  let mx = nx;
  let my = ny;
  if (e.detour > 0) {
    e.detour -= dt;
    mx = e.detourX;
    my = e.detourY;
  }
  collide(run, e, dt, mx * v, my * v);
}

function collide(run: Run, e: Enemy, dt: number, vx: number, vy: number): void {
  // Gentle crowding so a group reads as several kids instead of one blob.
  let sx = 0;
  let sy = 0;
  run.grid.near(e.x, e.y, e.r * 0.7, (o) => {
    if (o === e) return;
    const d = dist(e.x, e.y, o.x, o.y) || 1;
    const over = (e.r + o.r) * 0.9 - d;
    if (over > 0) {
      const share = o.r / (o.r + e.r);
      sx += ((e.x - o.x) / d) * over * share;
      sy += ((e.y - o.y) / d) * over * share;
    }
  });
  e.x += vx * dt + sx * 8 * dt;
  e.y += vy * dt + sy * 8 * dt;
  const wall = resolveObstacles(e, e.r * 0.8, run.obstacles);
  if (wall && e.detour <= 0 && (vx !== 0 || vy !== 0)) {
    const pl = run.player;
    e.detour = 0.7;
    if (wall === 'y') {
      e.detourX = Math.abs(pl.x - e.x) > 30 ? Math.sign(pl.x - e.x) : e.id % 2 ? 1 : -1;
      e.detourY = 0;
    } else {
      e.detourX = 0;
      e.detourY = Math.abs(pl.y - e.y) > 30 ? Math.sign(pl.y - e.y) : e.id % 2 ? 1 : -1;
    }
  }
}
