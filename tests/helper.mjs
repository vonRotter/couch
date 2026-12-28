// Shared helper for the tests: headless Chromium (playwright) against the dev server (tests/README.md).
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }

export const BASE = process.env.GAME_URL || 'http://localhost:5173/';
export const SHOTS = process.env.SHOTS_DIR || '';

/** A local date (y, m 1-12, d, hour) in ms. */
export const at = (y, m, d, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

/** Open the site in a fresh browser page. Console errors are collected in page.errors. */
export async function open({ width = 1280, height = 720, query = '' } = {}) {
  const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e && e.stack || e)));
  await page.goto(BASE + query);
  await page.waitForFunction(() => !!window.game && !!window.game.current, null, { timeout: 30000 });
  page.browser = browser;
  return page;
}

export async function close(page) { await page.browser.close(); }

/** Move the game's clock to a local date-time (ms). */
export async function setTime(page, ms) {
  await page.evaluate((ms) => { window.__islandTimeOffset = ms - Date.now(); }, ms);
}

/** One child, new, at home in the living room (progress: what their save starts with). */
export async function child(page, { name = 'Tess', progress = {} } = {}) {
  await page.evaluate(async ({ name, progress }) => {
    const P = await import('/src/core/profiles.js');
    const prof = P.createProfile({ name, colorIndex: 1 });
    localStorage.setItem(P.soloSaveKey(prof.id), JSON.stringify({ stars: 0, progress }));
    window.game.audio.ensure();
    window.game.enterSolo(prof, 'kb0');
  }, { name, progress });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'RoomScene' && !window.game.switching, null, { timeout: 60000 });
  await sim(page, 0.6);
}

/** Run the game for s seconds of game time (no rendering), dt per step. */
export async function sim(page, s, dt = 1 / 30) {
  await page.evaluate(([s, dt]) => window.game.simulate(s, dt), [s, dt]);
}

/** Press a key for one frame. */
export async function press(page, code) {
  await page.evaluate((code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
  }, code);
  await sim(page, 1 / 30);
  await page.evaluate((code) => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
  }, code);
  await sim(page, 1 / 30);
}

export async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

// ---------- a tiny test runner ----------
const results = [];
export async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true }); console.log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); }
  catch (e) { results.push({ name, ok: false, err: e }); console.log(`FAIL ${name}: ${e && e.stack || e}`); }
}
export function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
export function done() {
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} passed`);
  process.exit(bad.length ? 1 : 0);
}
