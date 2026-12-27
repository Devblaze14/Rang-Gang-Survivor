/** Frame times in the test build with a full crowd. Run it alone: `npm run build:e2e && node scripts/perf.ts`. */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const CASES = [
  { name: 'PC 1920x1080', size: { width: 1920, height: 1080 }, phone: false, slow: 1, crowd: 110 },
  { name: 'Phone 390x844, CPU 4x slower', size: { width: 390, height: 844 }, phone: true, slow: 4, crowd: 75 },
];
const server = spawn(process.execPath, ['scripts/serve.ts', 'dist-e2e', '4198', '/'], { stdio: 'inherit' });
// A visible window uses the real graphics card, unlike headless mode.
const browser = await chromium.launch({ channel: 'chrome', headless: false });
for (const c of CASES) {
  const context = await browser.newContext({ viewport: c.size, isMobile: c.phone, hasTouch: c.phone, deviceScaleFactor: c.phone ? 3 : 1 });
  const page = await context.newPage();
  await page.goto('http://localhost:4198/');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: c.slow });
  const r = await page.evaluate(async (crowd) => {
    const g = (window as any).__game;
    const w = ['pichkari', 'mortar', 'gujiya', 'drum', 'shotgun', 'hose'].map((id) => ({ id, level: 4 }));
    g.newRun({ ...JSON.parse(JSON.stringify(g.run.build)), level: 4, weapons: w });
    const { run } = g;
    run.phaseTime = 5;
    const work: number[] = [];
    const gaps: number[] = [];
    let seen = 0;
    const frame = g.frame.bind(g);
    let last = performance.now();
    g.frame = (t: number): void => {
      const a = performance.now();
      gaps.push(a - last);
      last = a;
      run.player.hp = 100;
      run.pendingCards = 0;
      run.cards = null;
      run.phaseTime = Math.min(run.phaseTime, 60);
      if (run.enemies.items.length < crowd) run.spawner.credit += 5;
      frame(t);
      work.push(performance.now() - a);
      seen = Math.max(seen, run.enemies.items.length);
    };
    await new Promise((ok) => setTimeout(ok, 12_000));
    const at = (v: number[], k: number): number => v.slice(120).sort((a, b) => a - b)[Math.floor((v.length - 120) * k)]!;
    return { fps: 1000 / (gaps.slice(120).reduce((a, b) => a + b, 0) / (gaps.length - 120)), gap95: at(gaps, 0.95), work50: at(work, 0.5), work95: at(work, 0.95), seen };
  }, c.crowd);
  console.log(`${c.name}: ${r.fps.toFixed(0)} fps, 95% of frames within ${r.gap95.toFixed(1)} ms; script ${r.work50.toFixed(1)} ms typical, ${r.work95.toFixed(1)} ms slow; up to ${r.seen} enemies`);
  await context.close();
}
await browser.close();
server.kill();
