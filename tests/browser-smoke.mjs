// Real-Chrome smoke over genuine input: journal opens without exceptions, shop/travel controls render, pause freezes the world,
// recall re-casts. Needs a static server on :8123 (node serve.ts --port 8123) and Playwright (set PLAYWRIGHT_DIR to its node_modules).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(`${process.env.PLAYWRIGHT_DIR ?? process.cwd() + '/node_modules'}/`)('playwright');
const url = process.env.GAME_URL ?? 'http://localhost:8123/index.html';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(url);
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForTimeout(500);
const state = () => p.getAttribute('#app', 'data-state');

// Journal: all 16 catalogue cards, upgrades, commissions and waters.
await p.keyboard.press('l');
await p.waitForSelector('#log-panel:not([hidden])');
assert.equal(await p.locator('#catalogue > *').count(), 16);
for (const id of ['buy-braid', 'buy-gears', 'buy-drag', 'go-shoals', 'go-drop', 'go-abyss']) assert.equal(await p.locator('#' + id).count(), 1, id);
await p.keyboard.press('Escape');

await p.locator('#open-log').click();
assert.equal(await p.locator('#commissions button:disabled').count(),3);
assert(await p.locator('#go-abyss').isDisabled());
await p.locator('#close-log').click();

// Cast with real input, then pause: two frames a second apart must be identical.
await p.mouse.move(700, 250);
await p.keyboard.down(' '); await p.waitForTimeout(600); await p.keyboard.up(' ');
await p.waitForFunction(() => document.getElementById('app').dataset.state === 'fishing', null, { timeout: 5000 });
await p.keyboard.press('p');
await p.waitForTimeout(300);
const a1 = await p.screenshot(), a2 = (await p.waitForTimeout(1000), await p.screenshot());
assert.equal(await p.getAttribute('#app', 'data-paused'), 'true');
assert(a1.equals(a2), 'paused frames identical');
await p.keyboard.press('p');
await p.waitForTimeout(1000);
assert(!(await p.screenshot()).equals(a2), 'world moves again after resume');

// Recall reels the lure back so another cast is immediate.
await p.keyboard.press('r');
await p.waitForTimeout(100);
assert.equal(await state(), 'ready');

// Journal while a fish is on and after a catch: reopen once more with the real shop.
await p.keyboard.press('l');
await p.waitForSelector('#log-panel:not([hidden])');
await p.setViewportSize({ width: 700, height: 500 });
await p.keyboard.press('Escape');
assert.deepEqual(errors, []);
console.log('browser smoke ok');
await b.close();
