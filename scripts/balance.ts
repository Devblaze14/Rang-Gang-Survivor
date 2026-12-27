/**
 * Balance check: plays full games with the autopilot and prints how far they get.
 * Seeds are independent, so they are shared between a few worker threads.
 *
 *   npm run balance               40 games
 *   npm run balance -- 80         80 games
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { BOSSES } from '../src/data/bosses.ts';
import { LEVELS } from '../src/data/levels.ts';
import { playGame, type GameResult } from '../tests/autopilot.ts';

const STAND = -1000;

if (isMainThread) {
  const games = Number(process.argv[2] ?? 40);
  // Leave some of the machine free.
  const workers = Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2)));
  // Negative seeds are the "stand still" games.
  const queue = [...Array.from({ length: games }, (_, i) => i + 1), ...Array.from({ length: 10 }, (_, i) => STAND - i)];
  const results: GameResult[] = [];
  const started = Date.now();
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: 'player' });
    const next = (): void => {
      const seed = queue.shift();
      if (seed === undefined) void w.terminate().then(() => done());
      else w.postMessage(seed);
    };
    w.on('message', (r: GameResult) => {
      results.push(r);
      next();
    });
    w.on('error', fail);
    next();
  })));
  report(results.filter((r) => r.seed > 0).sort((a, b) => a.seed - b.seed), results.filter((r) => r.seed < 0));
  console.log(`\n${results.length} games in ${((Date.now() - started) / 1000).toFixed(0)} s on ${workers} threads`);
} else if (workerData === 'player') {
  parentPort!.on('message', (seed: number) => {
    parentPort!.postMessage(seed > 0 ? playGame(seed) : { ...playGame(-seed, { stand: true, onlyLevel: true }), seed });
  });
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
