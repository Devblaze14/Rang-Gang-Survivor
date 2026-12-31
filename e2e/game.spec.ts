import { devices, expect, test, type Page } from '@playwright/test';


const BOSSES = ['bunty', 'dj', 'professor', 'chachi', 'safedi'];

/** Fails a test on any console error, page error or request to another host. */
test.beforeEach(async ({ page }) => {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173\/some\/folder\/|data:|blob:)/.test(r.url())) bad.push(`outside request ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  (page as any).bad = bad;
  await page.goto('./');
  // The title is there once the Bridge, the save and the sounds are ready.
  await page.locator('[data-act="play"]').waitFor();
});
test.afterEach(({ page }) => {
  expect((page as any).bad).toEqual([]);
});

const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const press = (page: Page, act: string) => page.locator(`[data-act="${act}"]`).first().click();
const phase = (page: Page): Promise<string> => page.evaluate(() => (window as any).__game.run.phase);
const start = async (page: Page): Promise<void> => {
  await press(page, 'play');
  await expect(page.locator('#hud')).toBeVisible();
};

/** Moves the current run to its boss, or straight to another level's boss. */
async function toBoss(page: Page, level = 0): Promise<void> {
  await page.evaluate((lv) => {
    const g = (window as any).__game;
    if (lv > 0) g.newRun({ ...JSON.parse(JSON.stringify(g.run.build)), level: lv, beaten: ['bunty', 'dj', 'professor', 'chachi'].slice(0, lv) }, 'bunty');
    g.run.phaseTime = g.run.level.time;
    g.run.player.inv = 1e9;
  }, level);
  await expect.poll(() => phase(page), { timeout: 8000 }).toBe('boss');
}
const beat = (page: Page): Promise<void> => page.evaluate(() => {
  const { run } = (window as any).__game;
  run.boss.hp = 0;
  run.bossBeaten();
});

/** Pretends the site has ads. Each one opens, pauses the game as the Bridge does, and ends with `result`. */
const withAds = (page: Page, result: 'closed' | 'rewarded'): Promise<void> => page.evaluate((end) => {
  const b = (window as any).bridge;
  const emit = (...args: unknown[]): void => b.platform._platformBridge.emit(...args);
  const log: string[] = ((window as any).ads = []);
  const show = (event: string) => (placement: string): void => {
    log.push(placement);
    setTimeout(() => { emit(event, 'opened'); emit(b.EVENT_NAME.PAUSE_STATE_CHANGED, true); }, 50);
    setTimeout(() => {
      if (end === 'rewarded') emit(event, 'rewarded');
      emit(event, 'closed');
      emit(b.EVENT_NAME.PAUSE_STATE_CHANGED, false);
    }, 700);
  };
  // Configurable, because the Bridge hands its modules out through a Proxy that may not alter fixed properties.
  Object.defineProperties(b.advertisement, {
    isInterstitialSupported: { configurable: true, value: true }, isRewardedSupported: { configurable: true, value: true },
    showInterstitial: { configurable: true, value: show(b.EVENT_NAME.INTERSTITIAL_STATE_CHANGED) }, showRewarded: { configurable: true, value: show(b.EVENT_NAME.REWARDED_STATE_CHANGED) },
  });
}, result);
const ads = (page: Page): Promise<string[]> => page.evaluate(() => (window as any).ads);
const storedCoins = (page: Page): Promise<number> => page.evaluate(async () => {
  const [v] = await (window as any).bridge.storage.get(['splat-gang-save']);
  return (typeof v === 'string' ? JSON.parse(v) : v).progress.coins;
});
const lose = (page: Page): Promise<void> => page.evaluate(() => (window as any).__game.run.lose('Chhotu'));

test('title, first move and automatic fire', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Splat Gang' })).toBeVisible();
  await start(page);
  await expect(page.locator('.hint')).toContainText('You shoot automatically');
  const x = await page.evaluate(() => (window as any).__game.run.player.x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => (window as any).__game.run.player.x)).toBeGreaterThan(x + 80);
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.build.kills), { timeout: 15_000 }).toBeGreaterThan(0);
});

test('a chosen hero starts the run and is remembered', async ({ page }) => {
  await press(page, 'heroes');
  await page.locator('.hero-card[data-value="nani"]').click();
  await expect(page.locator('.hero-card.on')).toHaveAttribute('data-value', 'nani');
  await press(page, 'back');
  await expect(page.locator('.btn.hero')).toContainText('Nani Turbo');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('.btn.hero')).toContainText('Nani Turbo');
  await start(page);
  expect(await page.evaluate(() => { const { build } = (window as any).__game.run; return [build.hero, build.weapons[0].id]; })).toEqual(['nani', 'mortar']);
});

test('running a circle closes a Colour Loop', async ({ page }) => {
  await start(page);
  await page.evaluate(() => new Promise<void>((done) => {
    const { run } = (window as any).__game;
    run.player.inv = 1e9;
    // Upgrade cards would stop the clock in the middle of the circle.
    run.gainXp = () => {};
    // Real key events, timed by the game's own clock, because a busy computer plays slower.
    const legs = [['KeyD', 0.7], ['KeyS', 0.7], ['KeyA', 0.7], ['KeyW', 0.9]] as const;
    const from = run.time;
    let held = '';
    const tick = (): void => {
      let t = run.time - from;
      const leg = legs.find(([, length]) => (t -= length) < 0);
      if (leg?.[0] !== held) {
        if (held) window.dispatchEvent(new KeyboardEvent('keyup', { code: held }));
        held = leg?.[0] ?? '';
        if (held) window.dispatchEvent(new KeyboardEvent('keydown', { code: held }));
      }
      if (leg) requestAnimationFrame(tick);
      else done();
    };
    tick();
  }));
  expect(await page.evaluate(() => (window as any).__game.run.loop.closed)).toBeGreaterThan(0);
});

test('mouse steering and Gulal Blast', async ({ page }) => {
  await start(page);
  const at = await page.evaluate(() => (window as any).__game.run.player.y);
  await page.mouse.move(640, 680);
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.player.y)).toBeGreaterThan(at + 50);
  await page.mouse.up();
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.player.blastCd)).toBeGreaterThan(0);
});

test('every upgrade can be chosen from its card, by click and by key', async ({ page }) => {
  await start(page);
  const total = await page.evaluate(() => {
    const { run } = (window as any).__game;
    const stats = Object.keys(run.build.stats).map((stat) => ({ type: 'stat', stat, picks: 1 }));
    const weapons = ['shotgun', 'mortar', 'hose', 'drum', 'gujiya'].map((weapon) => ({ type: 'weapon', weapon, level: 1 }));
    const levels = [2, 3, 4].map((level) => ({ type: 'weapon', weapon: 'pichkari', level }));
    (window as any).queue = [...stats, ...weapons, ...levels, { type: 'treat', treat: 'heal' }, { type: 'treat', treat: 'coins' }];
    return (window as any).queue.length;
  });
  for (let i = 0; i < total; i++) {
    await page.evaluate((n) => { const g = (window as any).__game; g.run.player.inv = 1e9; g.run.pendingCards = 0; g.run.cards = [(window as any).queue[n]]; }, i);
    await expect(page.locator('.card')).toHaveCount(1);
    await expect(page.locator('.card')).not.toContainText('undefined');
    if (i % 2) await page.keyboard.press('Digit1');
    else await page.locator('.card').click();
    await expect(screen(page, 'cards')).toHaveCount(0);
  }
  const build = await page.evaluate(() => (window as any).__game.run.build);
  expect(Object.values(build.stats).every((n) => (n as number) >= 1)).toBe(true);
  expect(build.weapons).toHaveLength(6);
  await expect(page.locator('.slot.gold')).toHaveCount(1);
});

test('reroll is free once', async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window as any).__game.run.offerCards());
  await expect(page.locator('.card')).toHaveCount(3);
  await press(page, 'reroll');
  await expect(page.locator('[data-act="reroll"]')).toBeDisabled();
});

test('lose, retry with the same build, then a new run, three times in a row', async ({ page }) => {
  await start(page);
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => { const { run } = (window as any).__game; run.build.coins = 42; run.gainXp(3); run.lose('Balloon Bablu'); });
    await expect(screen(page, 'lost')).toContainText('Balloon Bablu');
    await press(page, 'retry');
    await expect.poll(() => phase(page)).toBe('wave');
    expect(await page.evaluate(() => (window as any).__game.run.build.coins)).toBe(0);
    await expect(page.locator('#hud')).toBeVisible();
  }
  await page.evaluate(() => (window as any).__game.run.lose('Chhotu'));
  await press(page, 'play');
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.build.time)).toBeLessThan(3);
});

test('pause during a boss really stops it', async ({ page }) => {
  await start(page);
  await toBoss(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await expect(screen(page, 'pause')).toHaveCount(0);
  await page.keyboard.press('KeyP');
  await expect(screen(page, 'pause')).toBeVisible();
  const time = (): Promise<number> => page.evaluate(() => (window as any).__game.run.time);
  const before = await time();
  await page.waitForTimeout(500);
  expect(await time()).toBe(before);
  await press(page, 'settings');
  await press(page, 'back');
  await expect(screen(page, 'pause')).toBeVisible();
  await press(page, 'resume');
  await expect.poll(time).toBeGreaterThan(before);
});

test('hiding the tab pauses the game', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(screen(page, 'pause')).toBeVisible();
});

test('mute and settings survive a reload', async ({ page }) => {
  await press(page, 'mute');
  await expect(page.locator('[data-act="mute"]')).toHaveText('Sound: off');
  await press(page, 'settings');
  await page.locator('[data-set="calm"]').check();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator('[data-act="mute"]')).toHaveText('Sound: off');
  expect(await page.evaluate(() => (window as any).__game.save.settings.calm)).toBe(true);
});

test('beat a boss, shop, pick a helper, play on, reload and continue', async ({ page }) => {
  await start(page);
  await toBoss(page);
  await beat(page);
  await expect(page.locator('.card')).toHaveCount(3, { timeout: 8000 });
  await page.locator('.card').first().click();
  await expect(screen(page, 'shop')).toBeVisible();
  await page.evaluate(() => { const g = (window as any).__game; g.run.build.coins = 40; g.screens.shop(g.run, 0); });
  await page.locator('.card').first().click();
  await expect(page.locator('.card').first()).toContainText('Sold!');
  await press(page, 'leaveShop');
  await expect(screen(page, 'map')).toContainText('Rang Bazaar');
  await press(page, 'go');
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.levelIndex)).toBe(1);
  const saved = await page.evaluate(() => (window as any).__game.run.snapshot);
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyE');
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.helperUsed)).toBe(true);

  await page.reload();
  await expect(page.locator('[data-act="continue"]')).toContainText('Level 2');
  await press(page, 'continue');
  expect(await page.evaluate(() => (window as any).__game.run.snapshot)).toEqual(saved);
});

test('a broken save is ignored', async ({ page }) => {
  await page.evaluate(() => (window as any).bridge.storage.set(['splat-gang-save'], ['{"version":1,"progress":{"level":99}}']));
  await page.reload();
  await expect(page.locator('[data-act="play"]')).toBeVisible();
  await expect(page.locator('[data-act="continue"]')).toHaveCount(0);
});

for (const [level, id] of BOSSES.entries()) {
  test(`boss ${id}: every phase draws and runs`, async ({ page }) => {
    await start(page);
    await toBoss(page, level);
    expect(await page.evaluate(() => (window as any).__game.run.boss.def.id)).toBe(id);
    for (const share of [1, 0.6, 0.45, 0.3]) {
      await page.evaluate((s) => { const { run } = (window as any).__game; run.player.weapons = []; run.player.hp = 1e6; run.boss.hp = run.boss.maxHp * s; }, share);
      await page.waitForTimeout(3200);
      expect(await phase(page)).toBe('boss');
    }
    await beat(page);
    await expect.poll(() => phase(page)).not.toBe('boss');
  });
}

test('win: rainbow, dance, results and best time', async ({ page }) => {
  await start(page);
  await toBoss(page, 4);
  await beat(page);
  await expect.poll(() => phase(page), { timeout: 8000 }).toBe('ending');
  await expect(screen(page, 'won')).toContainText('The colours are back!', { timeout: 14_000 });
  expect(await page.evaluate(() => (window as any).__game.save.best.time)).not.toBeNull();
  await press(page, 'play');
  await expect.poll(() => phase(page)).toBe('wave');
});

test('a beaten level is kept when the page closes in the shop', async ({ page }) => {
  await start(page);
  await toBoss(page);
  await beat(page);
  await page.locator('.card').first().click({ timeout: 8000 });
  await expect(screen(page, 'shop')).toBeVisible();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.locator('[data-act="continue"]')).toContainText('Level 2');
});

test('ads come at breaks, and the next attempt waits for them', async ({ page }) => {
  await withAds(page, 'closed');
  await start(page);
  expect(await ads(page)).toEqual([]);
  await lose(page);
  await press(page, 'retry');
  await page.waitForTimeout(300);
  await expect(screen(page, 'lost')).toBeVisible();
  await expect.poll(() => phase(page)).toBe('wave');
  expect(await ads(page)).toEqual(['level_failed']);
  const time = await page.evaluate(() => (window as any).__game.run.time);
  await expect.poll(() => page.evaluate(() => (window as any).__game.run.time)).toBeGreaterThan(time);
});

test('a watched ad brings you back once, in the same fight', async ({ page }) => {
  await withAds(page, 'rewarded');
  await start(page);
  await toBoss(page);
  await lose(page);
  await expect(page.locator('[data-act="revive"]')).toContainText('Watch an ad');
  await press(page, 'revive');
  await expect.poll(() => phase(page)).toBe('boss');
  expect(await page.evaluate(() => (window as any).__game.run.player.hp)).toBeGreaterThan(30);
  await expect(page.locator('#hud')).toBeVisible();
  await lose(page);
  await expect(screen(page, 'lost')).toBeVisible();
  await expect(page.locator('[data-act="revive"]')).toHaveCount(0);
});

test('an ad closed early gives nothing', async ({ page }) => {
  await withAds(page, 'closed');
  await start(page);
  await lose(page);
  await press(page, 'revive');
  await page.waitForTimeout(1000);
  expect(await phase(page)).toBe('lost');
  await expect(page.locator('[data-act="retry"]')).toBeEnabled();
});

test('the shop pays coins for one ad', async ({ page }) => {
  await withAds(page, 'rewarded');
  await start(page);
  await toBoss(page);
  await beat(page);
  await page.locator('.card').first().click({ timeout: 8000 });
  const coins = (): Promise<number> => page.evaluate(() => (window as any).__game.run.build.coins);
  const before = await coins();
  await press(page, 'coinAd');
  await expect.poll(coins).toBe(before + 8);
  await expect(page.locator('[data-act="coinAd"]')).toHaveCount(0);
  await expect.poll(() => storedCoins(page)).toBe(before + 8);
});

test('a save the site refuses is tried again', async ({ page }) => {
  await expect(screen(page, 'title')).toBeVisible();
  await page.evaluate(() => {
    // Without a site around it, the Bridge keeps saves in the browser.
    const { setItem } = Storage.prototype;
    (window as any).refused = 0;
    Storage.prototype.setItem = function (...args: [string, string]): void {
      if ((window as any).refused++ < 2) throw new Error('busy');
      setItem.apply(this, args);
    };
  });
  await press(page, 'mute');
  await expect.poll(() => page.evaluate(async () => String((await (window as any).bridge.storage.get(['splat-gang-save']))[0]).includes('"muted":true')
    || (await (window as any).bridge.storage.get(['splat-gang-save']))[0]?.settings?.muted === true), { timeout: 12_000 }).toBe(true);
  expect(await page.evaluate(() => (window as any).refused)).toBeGreaterThanOrEqual(3);
});

test('without ads on the site nothing offers one', async ({ page }) => {
  await start(page);
  await lose(page);
  await expect(screen(page, 'lost')).toBeVisible();
  await expect(page.locator('[data-act="revive"]')).toHaveCount(0);
});

test('music plays, and the site can pause and mute the game', async ({ page }) => {
  await start(page);
  const state = (): Promise<string> => page.evaluate(() => (window as any).__game.audio.ctx.state);
  const track = (): Promise<string | undefined> => page.evaluate(() => (window as any).__game.music.playing?.name);
  const send = (event: string, value: boolean): Promise<void> => page.evaluate(([e, v]) => {
    const b = (window as any).bridge;
    b.platform._platformBridge.emit(b.EVENT_NAME[e as string], v);
  }, [event, value] as const);
  await expect.poll(track).toBe('music-1');
  await expect.poll(state).toBe('running');
  await send('AUDIO_STATE_CHANGED', false);
  await expect.poll(state).toBe('suspended');
  // A click must not bring sound back while the site is muted.
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(200);
  expect(await state()).toBe('suspended');
  await send('AUDIO_STATE_CHANGED', true);
  await expect.poll(state).toBe('running');

  await send('PAUSE_STATE_CHANGED', true);
  const time = (): Promise<number> => page.evaluate(() => (window as any).__game.run.time);
  await expect.poll(state).toBe('suspended');
  const before = await time();
  await page.waitForTimeout(400);
  expect(await time()).toBe(before);
  await send('PAUSE_STATE_CHANGED', false);
  await expect.poll(time).toBeGreaterThan(before);
  await expect.poll(state).toBe('running');
  await toBoss(page);
  await expect.poll(track).toBe('music-1-boss');
});

for (const size of [{ width: 320, height: 568 }, { width: 568, height: 320 }, { width: 768, height: 1024 }, { width: 720, height: 720 }, { width: 844, height: 391 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  const tablet = size.width === 768;
  // 844 x 391 stands for a small desktop window.
  const touch = tablet || (Math.min(size.width, size.height) < 500 && size.height !== 391);
  const { userAgent } = tablet ? devices['iPad Pro 11'] : devices['Pixel 7'];
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: touch, isMobile: touch, ...(touch && { userAgent }) });
    test('menus fit, and the first hint hides no button', async ({ page }) => {
      for (const name of ['how', 'settings', 'credits', 'heroes']) {
        await press(page, name);
        await page.waitForTimeout(300);
        const r = (await page.locator('.sheet').boundingBox())!;
        expect(r.y, name).toBeGreaterThanOrEqual(-1);
        expect(r.y + r.height, name).toBeLessThanOrEqual(size.height + 1);
        await press(page, 'back');
      }
      await press(page, 'play');
      await expect(page.locator('.hint')).toBeVisible();
      const a = (await page.locator('.hint').boundingBox())!;
      const b = (await page.locator('.act.blast').boundingBox())!;
      expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
    });
    test('controls and panels fit and work', async ({ page }) => {
      await press(page, 'play');
      const fits = async (selector: string, min = 0): Promise<void> => {
        for (const b of await page.locator(selector).all()) {
          if (!(await b.isVisible())) continue;
          const r = (await b.boundingBox())!;
          expect(r.x).toBeGreaterThanOrEqual(-1);
          expect(r.y).toBeGreaterThanOrEqual(-1);
          expect(r.x + r.width).toBeLessThanOrEqual(size.width + 1);
          expect(r.y + r.height).toBeLessThanOrEqual(size.height + 1);
          expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(min);
        }
      };
      await page.evaluate(() => { (window as any).__game.run.helper = 'bunty'; });
      await expect(page.locator('.act.helper')).toBeVisible();
      await fits('#hud button', 64);
      // Touch controls on touch screens only, key names on computers only.
      expect(await page.locator('.act.blast').evaluate((n) => getComputedStyle(n).pointerEvents)).toBe(touch ? 'auto' : 'none');
      await expect(page.locator('.act.blast small')).toHaveText(touch ? 'BLAST' : 'SPACE');
      await expect(page.locator('.hint')).toContainText(touch ? 'Drag' : 'WASD');
      if (touch) {
        // Real touches through the browser: drag to move with one finger, blast with another.
        const cdp = await page.context().newCDPSession(page);
        const send = (type: string, points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points });
        const x = await page.evaluate(() => (window as any).__game.run.player.x);
        const from = { x: size.width * 0.3, y: size.height * 0.6 };
        await send('touchStart', [{ ...from, id: 1 }]);
        await send('touchMove', [{ x: from.x + 50, y: from.y, id: 1 }]);
        await expect(page.locator('.stick')).toBeVisible();
        const b = (await page.locator('.act.blast').boundingBox())!;
        await send('touchStart', [{ x: from.x + 50, y: from.y, id: 1 }, { x: b.x + 40, y: b.y + 40, id: 2 }]);
        await page.waitForTimeout(500);
        await send('touchEnd', []);
        const now = await page.evaluate(() => { const { player } = (window as any).__game.run; return { x: player.x, cd: player.blastCd }; });
        expect(now.x).toBeGreaterThan(x + 40);
        expect(now.cd).toBeGreaterThan(0);
        await expect(page.locator('.stick')).toBeHidden();
      }
      await page.evaluate(() => (window as any).__game.run.offerCards());
      await expect(page.locator('.card')).toHaveCount(3);
      await page.waitForTimeout(300);
      await fits('.card, .btn');
      expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, scrollY])).toEqual([true, 0]);
    });
  });
}
