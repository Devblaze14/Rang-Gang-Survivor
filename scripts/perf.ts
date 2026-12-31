/**
 * What a frame costs in the test build with a full crowd: `npm run build:e2e && node scripts/perf.ts`.
 *
 * Processor time per frame is measured for the page and for Chrome's graphics process over a fixed number of
 * frames, so it stays comparable while other programs use the computer. Frame rate and the longest gaps are
 * printed too, but only mean something on an idle computer.
 *
 * `--dir <folder>` measures another build. `--vs <folder>` compares two builds in turns.
 * `--off a,b` switches parts of the picture off (see OFF) to find out what they cost.
 * `--profile` lists where the script time goes; build with `--minify false` first to see readable names.
 */
import { spawn } from 'node:child_process';
import { chromium, devices } from '@playwright/test';

const PORT = 4198;
const arg = (name: string): string => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1]! : '');
const DIRS = [arg('--dir') || 'dist-e2e', arg('--vs')].filter(Boolean);
const PROFILE = process.argv.includes('--profile');
/** Parts of the picture that `--off` can remove. */
const OFF = {
  path: 'renderer.drawPath', air: 'renderer.fx.drawAir', dancers: 'renderer.fx.drawDancers', standing: 'renderer.drawStanding',
  ground: 'renderer.world.drawGround', splat: 'renderer.world.splat', hud: 'hud.update',
};
const off = arg('--off').split(',').filter(Boolean).map((k) => OFF[k as keyof typeof OFF]);
/** Turns per build, frames before measuring (pictures are being prepared) and frames measured. */
const TURNS = DIRS.length > 1 ? 3 : 2;
const WARM = 150;
const FRAMES = 300;
const CASES = [
  { name: 'PC 1920x1080', size: { width: 1920, height: 1080 }, phone: false, crowd: 110 },
  { name: 'Phone 390x844', size: { width: 390, height: 844 }, phone: true, crowd: 75 },
];

interface Turn { page: number; graphics: number; fps: number; worst: number; start: number; enemies: number; load: number }

const servers = DIRS.map((dir, i) => spawn(process.execPath, ['scripts/serve.ts', dir, String(PORT - i), '/'], { stdio: 'inherit' }));

async function turn(dir: number, c: (typeof CASES)[number]): Promise<Turn> {
  // No window, but the real graphics card.
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({ viewport: c.size, isMobile: c.phone, hasTouch: c.phone, deviceScaleFactor: c.phone ? 3 : 1, ...(c.phone && { userAgent: devices['Pixel 7'].userAgent }) });
    const page = await context.newPage();
    // The same chance in every turn.
    await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
    const system = await browser.newBrowserCDPSession();
    const cpu = async (): Promise<{ page: number; graphics: number }> => {
      const { processInfo } = await system.send('SystemInfo.getProcessInfo');
      const of = (type: string): number => processInfo.filter((p) => p.type === type).reduce((sum, p) => sum + p.cpuTime * 1000, 0);
      return { page: of('renderer'), graphics: of('GPU') };
    };
    const began = Date.now();
    await page.goto(`http://localhost:${PORT - dir}/`);
    await page.waitForFunction(() => !!(window as any).__game, undefined, { timeout: 60_000 });
    const load = Date.now() - began;
    const cdp = await context.newCDPSession(page);
    await page.evaluate(({ crowd, paths }) => {
      const g = (window as any).__game;
      for (const path of paths) {
        const names = path.split('.');
        const last = names.pop()!;
        names.reduce((o, n) => o[n], g)[last] = () => {};
      }
      const weapons = ['pichkari', 'mortar', 'gujiya', 'drum', 'shotgun', 'hose'].map((id) => ({ id, level: 4 }));
      const frame = g.frame.bind(g);
      g.newRun({ ...JSON.parse(JSON.stringify(g.run.build)), level: 4, weapons });
      const { run } = g;
      run.phaseTime = 5;
      const log = ((window as any).perf = { gaps: [] as number[], enemies: 0 });
      let last = performance.now();
      let clock = last;
      g.frame = (): void => {
        const now = performance.now();
        log.gaps.push(now - last);
        last = now;
        run.player.hp = 100;
        run.pendingCards = 0;
        run.cards = null;
        run.phaseTime = Math.min(run.phaseTime, 60);
        if (run.enemies.items.length < crowd) run.spawner.credit += 5;
        // Every frame moves the game by 1/60 s, however long it really took.
        frame((clock += 1000 / 60));
        log.enemies = Math.max(log.enemies, run.enemies.items.length);
      };
    }, { crowd: c.crowd, paths: off });
    const reach = (n: number) => page.waitForFunction((k) => (window as any).perf.gaps.length >= k, n, { timeout: 90_000, polling: 50 });
    await reach(WARM);
    if (PROFILE) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.start');
    }
    const at = await page.evaluate(() => (window as any).perf.gaps.length as number);
    const before = await cpu();
    await reach(at + FRAMES);
    const after = await cpu();
    const { gaps, enemies } = await page.evaluate(() => (window as any).perf as { gaps: number[]; enemies: number });
    if (PROFILE) {
      const { profile } = await cdp.send('Profiler.stop');
      const own = new Map<number, number>();
      profile.samples!.forEach((id, i) => own.set(id, (own.get(id) ?? 0) + profile.timeDeltas![i]!));
      const names = new Map<string, number>();
      for (const n of profile.nodes) {
        const key = `${n.callFrame.functionName || '(anonymous)'}:${n.callFrame.lineNumber + 1}`;
        names.set(key, (names.get(key) ?? 0) + (own.get(n.id) ?? 0) / 1000);
      }
      for (const [name, ms] of [...names].sort((a, b) => b[1] - a[1]).slice(0, 26)) console.log(`    ${ms.toFixed(0).padStart(6)} ms  ${name}`);
    }
    const n = gaps.length - at;
    const fight = gaps.slice(at);
    return {
      page: (after.page - before.page) / n, graphics: (after.graphics - before.graphics) / n, load, enemies,
      fps: (1000 * n) / fight.reduce((a, b) => a + b, 0), worst: Math.max(...fight), start: Math.max(...gaps.slice(2, WARM)),
    };
  } finally {
    await browser.close();
  }
}

try {
  for (const c of CASES) {
    const all: Turn[][] = DIRS.map(() => []);
    for (let i = 0; i < TURNS; i++) for (const d of DIRS.keys()) all[d]!.push(await turn(d, c));
    for (const [d, turns] of all.entries()) {
      // The lowest turn is the one that was disturbed least.
      const low = (k: keyof Turn): string => Math.min(...turns.map((t) => t[k])).toFixed(1);
      const list = (k: keyof Turn): string => turns.map((t) => t[k].toFixed(0)).join(' ');
      console.log(`${c.name.padEnd(14)} ${DIRS[d]!.slice(-26).padEnd(27)} processor ms per frame: page ${low('page')}, graphics ${low('graphics')}`
        + ` | fps ${list('fps')} | longest gap at the start ${list('start')}, in the fight ${list('worst')} ms | title ${list('load')} ms | ${turns[0]!.enemies} enemies`);
    }
  }
} finally {
  for (const s of servers) s.kill();
}
