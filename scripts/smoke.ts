/** Opens the production build from a sub-folder and plays for a few seconds: `npm run build && node scripts/smoke.ts`. */
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const server = spawn(process.execPath, ['scripts/serve.ts', 'dist', '4197', '/games/splat-gang/'], { stdio: 'inherit' });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const bad: string[] = [];
page.on('pageerror', (e) => bad.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4197/games/splat-gang/') && !r.url().startsWith('data:')) bad.push(`outside: ${r.url()}`); });
page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
await page.goto('http://localhost:4197/games/splat-gang/');
await page.locator('[data-act="play"]').click();
await page.keyboard.down('KeyD');
await page.waitForTimeout(5000);
if (await page.evaluate(() => '__game' in window)) bad.push('test hook present');
if (!(await page.locator('#hud').isVisible())) bad.push('HUD missing');
await browser.close();
server.kill();
console.log(bad.length ? bad.join('\n') : 'Production build OK: no errors, no outside requests, no test hook');
process.exitCode = bad.length ? 1 : 0;
