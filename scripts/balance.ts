/**
 * Balance check: plays full games with the autopilot and prints how far they get.
 * Seeds are independent, so they are shared between a few worker threads.
 *
 *   npm run balance               40 games
 *   npm run balance -- 80         80 games
 *   npm run balance -- --heroes   30 games with every hero, compared in one table
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { BOSSES } from '../src/data/bosses.ts';
import { HERO_IDS, HEROES, type HeroId } from '../src/data/heroes.ts';
import { LEVELS } from '../src/data/levels.ts';
import { newBuild } from '../src/game/run.ts';
import { playGame, type GameResult } from '../tests/autopilot.ts';

const STAND = -1000;
interface Job { seed: number; hero: HeroId }

if (isMainThread) {
  const games = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? (process.argv.includes('--heroes') ? 30 : 40));
  const compare = process.argv.includes('--heroes');
  // Leave some of the machine free.
  const workers = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2)));
  // Negative seeds are the "stand still" games.
  const queue: Job[] = (compare ? HERO_IDS : (['chintu'] as const)).flatMap((hero) => [
    ...Array.from({ length: games }, (_, i) => ({ seed: i + 1, hero })),
    ...Array.from({ length: compare ? 4 : 10 }, (_, i) => ({ seed: STAND - i, hero })),
  ]);
  const results: GameResult[] = [];
  const started = Date.now();
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'player' });
    const next = (): void => {
      const job = queue.shift();
      if (!job) void w.terminate().then(() => done());
      else w.postMessage(job);
    };
    w.on('message', (r: GameResult) => {
      results.push(r);
      next();
    });
    w.on('error', fail);
    next();
  })));
  if (compare) heroTable(results);
  else report(results.filter((r) => r.seed > 0).sort((a, b) => a.seed - b.seed), results.filter((r) => r.seed < 0));
  console.log(`\n${results.length} games in ${((Date.now() - started) / 1000).toFixed(0)} s on ${workers} threads`);
} else if (workerData === 'player') {
  parentPort!.on('message', ({ seed, hero }: Job) => {
    const build = newBuild(hero);
    parentPort!.postMessage(seed > 0 ? playGame(seed, { build }) : { ...playGame(-seed, { build, stand: true, onlyLevel: true }), seed });
  });
}

function heroTable(all: GameResult[]): void {
  console.log('Hero         won    levels beaten   median upgrade   loops per game   standing still loses');
  for (const id of HERO_IDS) {
    const g = all.filter((r) => r.hero === id && r.seed > 0);
    const still = all.filter((r) => r.hero === id && r.seed < 0);
    const mean = (f: (r: GameResult) => number): number => g.reduce((s, r) => s + f(r), 0) / g.length;
    console.log(`${HEROES[id].name.padEnd(11)} ${`${Math.round(mean((r) => +r.won) * 100)}%`.padStart(4)}   ${mean((r) => r.levels).toFixed(2).padStart(8)}`
      + `${[...g].map((r) => r.firstUpgrade).sort((a, b) => a - b)[g.length >> 1]!.toFixed(1).padStart(17)} s ${mean((r) => r.loops).toFixed(1).padStart(14)}`
      + `${`${still.filter((r) => r.levels === 0).length}/${still.length}`.padStart(16)}`);
  }
}

function report(games: GameResult[], still: GameResult[]): void {
  const pct = (n: number, of: number): string => `${n}/${of} (${((100 * n) / Math.max(1, of)).toFixed(0)}%)`;
  const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? NaN;
  if (process.argv.includes('-v')) for (const g of games) console.log(g.seed, g.phase, g.lostTo, g.log.join(' | '));
  console.log(`Full game won      ${pct(games.filter((g) => g.won).length, games.length)}   target 25-45%`);
  LEVELS.forEach((l, i) => {
    const reached = games.filter((g) => g.levels >= i);
    const beat = reached.filter((g) => g.levels > i);
    const times = beat.map((g) => g.bossTimes[i]!);
    const inWave = reached.filter((g) => g.levels === i && !g.phase.includes('boss')).length;
    console.log(
      `Level ${i + 1} ${BOSSES[l.boss].name.padEnd(22)} beaten ${pct(beat.length, reached.length).padEnd(13)}`
      + ` lost in wave ${inWave}, to boss ${reached.length - beat.length - inWave}`
      + `   boss fight median ${median(times).toFixed(0)} s (${Math.min(...times).toFixed(0)}-${Math.max(...times).toFixed(0)})`,
    );
  });
  console.log(`First upgrade      median ${median(games.map((g) => g.firstUpgrade)).toFixed(1)} s   target < 15 s`);
  console.log(`Winning run        median ${median(games.filter((g) => g.won).map((g) => g.minutes)).toFixed(1)} min of play`);
  console.log(`Standing still     loses Level 1 ${pct(still.filter((g) => g.levels === 0).length, still.length)}   target 100%`);
  const causes = new Map<string, number>();
  for (const g of games) if (!g.won) causes.set(g.lostTo, (causes.get(g.lostTo) ?? 0) + 1);
  console.log('Lost to            ' + [...causes].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
}
