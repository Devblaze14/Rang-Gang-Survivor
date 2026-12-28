/**
 * Takes real screenshots of the test build: `npm run build:e2e && node scripts/shots.ts [out] [name ...]`.
 * Every picture is the game itself, moved to a state and played for a few seconds.
 * `gameplay` makes an animated picture and needs ffmpeg. `social` is the picture in the README.
 * The `cover-` shots have the exact sizes the Playgama catalogue asks for.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, type Page } from '@playwright/test';

const [out = 'docs/screenshots', ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const URL_ = 'http://localhost:4199/';
const PC = { width: 1280, height: 720 };
const TALL = { width: 390, height: 844 };
const WIDE = { width: 844, height: 390 };

interface Shot { name: string; size: { width: number; height: number }; touch?: boolean; scale?: number; go: (p: Page) => Promise<void> }

/** Starts a level with a fitting build and plays `seconds` of it at top speed. */
const play = (level: number, seconds: number, boss = false, hpShare = 1) => async (p: Page): Promise<void> => {
  await p.evaluate(([lv, sec, toBoss, share]) => {
    const g = (window as any).__game;
    const ids = ['pichkari', 'mortar', 'gujiya', 'drum', 'shotgun', 'rocket'];
    g.newRun({
      ...JSON.parse(JSON.stringify(g.run.build)), level: lv, xpLevel: 4 + lv * 5, xp: 3, coins: 6 + lv * 4, hp: 100 + lv * 20, rerolls: 1, kills: lv * 160, time: lv * 110, damageBy: {},
      stats: { maxHp: lv, speed: lv > 2 ? 1 : 0, range: lv > 1 ? 1 : 0, damage: lv * 2 > 8 ? 8 : lv * 2, attackSpeed: lv, magnet: 1, armour: lv > 2 ? 2 : 0, crit: 1 },
      weapons: ids.slice(0, Math.min(6, 2 + lv)).map((id, i) => ({ id, level: Math.min(4, 1 + Math.max(0, lv - i + 1)) })),
      beaten: ['bunty', 'dj', 'professor', 'chachi'].slice(0, lv),
    }, lv ? ['bunty', 'dj', 'professor', 'chachi'][lv - 1] : null);
    const run = g.run;
    const step = (n: number): void => {
      for (let i = 0; i < n * 60; i++) {
        const t = run.time * 0.8;
        const b = run.bounds;
        const tx = b.x + b.w / 2 + Math.cos(t) * b.w * 0.17;
        const ty = b.y + b.h * 0.56 + Math.sin(t) * b.h * 0.17;
        const d = Math.hypot(tx - run.player.x, ty - run.player.y) || 1;
        run.player.hp = Math.max(run.player.hp, run.player.stat('maxHp') * 0.72);
        run.cards = null; run.pendingCards = 0;
        run.step(1 / 60, { x: (tx - run.player.x) / d, y: (ty - run.player.y) / d, blast: i % 700 === 300, helper: false });
        for (const e of run.events) g.renderer.fx.handle(e);
        if (i % 2) g.renderer.fx.update(1 / 30);
        run.events.length = 0;
      }
    };
    if (toBoss) {
      run.phaseTime = run.level.time;
      step(3.5);
      run.boss.hp = run.boss.maxHp * share;
    } else run.phaseTime = run.level.time * 0.55;
    step(sec);
    g.renderer.cam.snap(run.player.x, run.player.y);
    g.renderer.fx.banner = null;
  }, [level, seconds, boss, hpShare] as const);
  await p.waitForTimeout(420);
};

const act = (name: string, value = '') => (p: Page): Promise<void> => p.evaluate(([n, v]) => (window as any).__game.act(n, v), [name, value] as const);
const wait = (ms: number) => (p: Page): Promise<void> => p.waitForTimeout(ms);
const all = (...steps: ((p: Page) => Promise<void>)[]) => async (p: Page): Promise<void> => { for (const s of steps) await s(p); };
const cards = (p: Page): Promise<void> => p.evaluate(() => { (window as any).__game.run.offerCards(); });
const phase = (name: string, seconds: number) => (p: Page): Promise<void> => p.evaluate(([n, s]) => {
  const g = (window as any).__game;
  if (n === 'lost') g.run.lose('Balloon Bunty');
  else if (n === 'beaten') { g.run.boss.hp = 0; g.run.bossBeaten(); g.run.pendingCards = 0; }
  for (let i = 0; i < (s as number) * 60; i++) {
    g.run.step(1 / 60, { x: 0, y: 0, blast: false, helper: false });
    for (const e of g.run.events) g.renderer.fx.handle(e);
    if (i % 2) g.renderer.fx.update(1 / 30);
    g.run.events.length = 0;
    if (g.run.cards) g.run.choose(0);
  }
}, [name, seconds] as const);

const social = (p: Page): Promise<void> => p.evaluate(() => {
  for (const b of document.querySelectorAll<HTMLElement>('#screen button')) b.style.visibility = 'hidden';
});

/** Only the big logo, above the hero. */
const cover = async (p: Page): Promise<void> => {
  await p.addStyleTag({ content: '.menu{display:none!important}.title{align-items:start!important}.logo{margin-top:3vh}.logo h1{font-size:25vmin!important}.logo p{font-size:7vmin!important;margin-top:1.5vmin!important}' });
};

/** Pretends that rewarded ads are available, to show their buttons. */
const withAds = (p: Page): Promise<void> => p.evaluate(() => {
  Object.defineProperty((window as any).bridge.advertisement, 'isRewardedSupported', { configurable: true, value: true });
});

const SHOTS: Shot[] = [
  { name: 'social', size: { width: 1280, height: 640 }, go: all(wait(1500), social) },
  { name: 'cover-square', size: { width: 400, height: 400 }, scale: 2, go: all(wait(1500), cover) },
  { name: 'cover-portrait', size: { width: 432, height: 768 }, scale: 2.5, go: all(wait(1500), cover) },
  { name: 'cover-landscape', size: { width: 768, height: 432 }, scale: 2.5, go: all(wait(1500), cover) },
  { name: 'title', size: PC, go: wait(1500) },
  { name: 'title-phone', size: TALL, touch: true, go: wait(1500) },
  { name: 'title-phone-wide', size: WIDE, touch: true, go: wait(1500) },
  { name: 'start', size: PC, go: all(act('play'), wait(3200)) },
  { name: 'level-1', size: PC, go: play(0, 14) },
  { name: 'level-2', size: PC, go: play(1, 14) },
  { name: 'level-3', size: PC, go: play(2, 14) },
  { name: 'level-4', size: PC, go: play(3, 14) },
  { name: 'level-5', size: PC, go: play(4, 14) },
  { name: 'level-1-phone', size: TALL, touch: true, go: play(0, 14) },
  { name: 'level-2-phone-wide', size: WIDE, touch: true, go: play(1, 14) },
  { name: 'boss-1', size: PC, go: play(0, 1.4, true) },
  { name: 'boss-1-split', size: PC, go: play(0, 4, true, 0.45) },
  { name: 'boss-2', size: PC, go: play(1, 9, true) },
  { name: 'boss-3', size: PC, go: play(2, 7.4, true) },
  { name: 'boss-3-grown', size: PC, go: play(2, 4, true, 0.35) },
  { name: 'boss-4', size: PC, go: play(3, 2, true) },
  { name: 'boss-4-hose', size: PC, go: play(3, 11, true, 0.45) },
  { name: 'boss-5', size: PC, go: play(4, 8, true) },
  { name: 'boss-5-spin', size: PC, go: play(4, 4, true, 0.6) },
  { name: 'boss-5-friends', size: PC, go: play(4, 5, true, 0.3) },
  { name: 'boss-5-phone', size: TALL, touch: true, go: play(4, 8, true) },
  { name: 'beaten', size: PC, go: all(play(0, 2, true, 0.1), phase('beaten', 1.6)) },
  { name: 'cards', size: PC, go: all(play(1, 6), cards, wait(300)) },
  { name: 'cards-phone', size: TALL, touch: true, go: all(play(1, 6), cards, wait(300)) },
  { name: 'cards-phone-wide', size: WIDE, touch: true, go: all(play(1, 6), cards, wait(300)) },
  { name: 'cards-small', size: { width: 320, height: 568 }, touch: true, go: all(play(1, 6), cards, wait(300)) },
  { name: 'cards-small-wide', size: { width: 568, height: 320 }, touch: true, go: all(play(1, 6), cards, wait(300)) },
  { name: 'square', size: { width: 720, height: 720 }, go: play(1, 6) },
  { name: 'shop-ad', size: PC, go: all(withAds, play(1, 2, true, 0.1), phase('beaten', 5), wait(300)) },
  { name: 'shop-ad-small', size: { width: 320, height: 568 }, touch: true, go: all(withAds, play(1, 2, true, 0.1), phase('beaten', 5), wait(300)) },
  { name: 'lost-ad', size: PC, go: all(withAds, play(0, 8), phase('lost', 0), wait(1700)) },
  { name: 'lost-ad-small-wide', size: { width: 568, height: 320 }, touch: true, go: all(withAds, play(0, 8), phase('lost', 0), wait(1700)) },
  { name: 'how-phone', size: TALL, touch: true, go: all(act('how'), wait(300)) },
  { name: 'how-small', size: { width: 320, height: 568 }, touch: true, go: all(act('how'), wait(300)) },
  { name: 'how-small-wide', size: { width: 568, height: 320 }, touch: true, go: all(act('how'), wait(300)) },
  { name: 'how-wide', size: { width: 844, height: 390 }, go: all(act('how'), wait(300)) },
  { name: 'start-wide', size: { width: 844, height: 390 }, go: all(act('play'), wait(3200)) },
  { name: 'credits', size: PC, go: all(act('credits'), wait(300)) },
  { name: 'shop', size: PC, go: all(play(1, 2, true, 0.1), phase('beaten', 5), wait(300)) },
  { name: 'map', size: PC, go: all(play(2, 2, true, 0.1), phase('beaten', 5), wait(200), act('leaveShop'), wait(300)) },
  { name: 'map-phone-wide', size: WIDE, touch: true, go: all(play(2, 2, true, 0.1), phase('beaten', 5), wait(200), act('leaveShop'), wait(300)) },
  { name: 'map-phone', size: TALL, touch: true, go: all(play(3, 2, true, 0.1), phase('beaten', 5), wait(200), act('leaveShop'), wait(300)) },
  { name: 'lost', size: PC, go: all(play(0, 8), phase('lost', 0), wait(1700)) },
  { name: 'ending', size: PC, go: all(play(4, 3, true, 0.1), phase('beaten', 7.5), wait(300)) },
  { name: 'won', size: PC, go: all(play(4, 3, true, 0.1), phase('beaten', 15), wait(500)) },
  { name: 'how', size: PC, go: all(act('how'), wait(300)) },
  { name: 'settings-phone', size: TALL, touch: true, go: all(act('settings'), wait(300)) },
];

const server = spawn(process.execPath, ['scripts/serve.ts', 'dist-e2e', '4199', '/'], { stdio: 'inherit' });
const browser = await chromium.launch({ channel: 'chrome' });

/** Plays short scenes on a stopped clock, one picture every 1/12 s, and joins them into an animated WebP. */
async function gameplay(): Promise<void> {
  const FPS = 12;
  const LENGTH = Math.round(FPS * 3.2);
  const frames = mkdtempSync(join(tmpdir(), 'splat-gang-'));
  const scenes = [[1, 9, false, 1], [3, 14, false, 1], [4, 5, true, 0.3]] as const;
  await Promise.all(scenes.map(async ([level, seconds, boss, share], scene) => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    await page.clock.install();
    await page.goto(URL_);
    await page.locator('[data-act="play"]').waitFor();
    await page.locator('#loading-overlay').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
    await play(level, seconds, boss, share)(page);
    await page.clock.pauseAt(Date.now() + 60_000);
    await page.mouse.move(480, 200);
    await page.mouse.down();
    for (let i = 0; i < LENGTH; i++) {
      const a = i / 9;
      await page.mouse.move(480 + Math.cos(a) * 200, 270 + Math.sin(a) * 150);
      await page.evaluate(() => { const r = (window as any).__game.run; r.offerCards = () => { r.pendingCards = 0; }; r.player.hp = Math.max(r.player.hp, r.player.stat('maxHp') * 0.6); });
      await page.clock.runFor(1000 / FPS);
      await page.screenshot({ path: join(frames, `${String(scene * LENGTH + i).padStart(4, '0')}.png`) });
    }
    await page.close();
  }));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, '%04d.png'), '-vf',
    'scale=800:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', '62', '-compression_level', '5', '-loop', '0', `${out}/gameplay.webp`]);
  rmSync(frames, { recursive: true });
}
if (only.includes('gameplay')) await gameplay();
const queue = SHOTS.filter((s) => only.length === 0 || only.includes(s.name));
const problems: string[] = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let s = queue.shift(); s; s = queue.shift()) {
    const context = await browser.newContext({ viewport: s.size, hasTouch: !!s.touch, isMobile: !!s.touch, ...(s.touch && { userAgent: devices['Pixel 7'].userAgent }), deviceScaleFactor: s.scale ?? (s.touch ? 2 : 1) });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${s!.name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`${s!.name}: ${m.text()}`); });
    await page.goto(URL_);
    await page.locator('[data-act="play"]').waitFor();
    await page.locator('#loading-overlay').waitFor({ state: 'detached' });
    await page.evaluate(() => document.fonts.ready);
    await s.go(page).catch((e: Error) => problems.push(`${s!.name}: ${e.message}`));
    await page.screenshot({ path: `${out}/${s.name}.jpg`, type: 'jpeg', quality: 86 });
    await context.close();
  }
}));
await browser.close();
server.kill();
console.log(problems.length ? problems.join('\n') : 'No page errors');
