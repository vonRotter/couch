// Shared helper: headless Chromium against the dev server (tests/run.mjs starts one; or GAME_URL=http://...).
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }

export const BASE = process.env.GAME_URL || 'http://localhost:5173/';
export const KID = { id: 'tess-1', name: 'Tess', colorIndex: 1, hat: 2, voice: false, babble: false };

/**
 * Open the game in a fresh browser page. profile: a Couch profile on this device (null: a guest); link: opened from
 * Couch (?profile=...&return=...). Console errors are collected in page.errors.
 */
export async function open({ width = 1280, height = 720, profile = KID, link = !!profile, lang = 'en', storage = {}, scale = 1 } = {}) {
  const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, locale: 'en-GB' });
  page.browser = browser;
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String((e && e.stack) || e)));
  await page.addInitScript(([profile, storage]) => {
    if (sessionStorage.getItem('test.set')) return;
    sessionStorage.setItem('test.set', '1');
    if (profile) localStorage.setItem('couch-party.profiles', JSON.stringify([profile]));
    for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, JSON.stringify(v));
  }, [profile, storage]);
  const q = link && profile ? `?${new URLSearchParams({ profile: profile.id, name: profile.name, return: `${BASE}home.html#solo`, lang })}` : '';
  await page.goto(BASE + q);
  await ready(page);
  return page;
}
export async function ready(page) {
  await page.waitForFunction(() => !!window.game?.current && !window.game.switching, null, { timeout: 60000 });
}
export const close = (page) => page.browser.close();

/** Run the game for s seconds of game time (no rendering), dt per step. */
export async function sim(page, s, dt = 1 / 30) {
  await page.evaluate(([s, dt]) => window.game.simulate(s, dt), [s, dt]);
}

/** Press a key for one frame. */
export async function press(page, code) {
  for (const type of ['keydown', 'keyup']) {
    await page.evaluate(([type, code]) => { window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); }, [type, code]);
    await sim(page, 1 / 30);
  }
}

/** The pause menu's items (opened if it is not), and one picked by name. */
export async function pause(page) {
  for (let i = 0; i < 3 && !(await page.evaluate(() => !!window.game.pause)); i++) await press(page, 'Escape');
  return page.evaluate(() => (window.game.pause ? window.game.pauseItems() : null));
}
export async function pick(page, item) {
  await page.evaluate((item) => { const G = window.game; G.pause.index = G.pauseItems().indexOf(item); G.renderPause(); }, item);
  await press(page, 'KeyE');
}

/** seconds of game time with random keys (seeded): cards answered "I know how to play", help offers "no". */
export async function mash(page, { seconds = 20, seed = 1 } = {}) {
  return page.evaluate(async ([seconds, seed]) => {
    const G = window.game, K = ['KeyW', 'KeyS', 'KeyA', 'KeyD'], B = ['Space', 'KeyE', 'KeyQ'], down = new Set();
    let s = seed >>> 0 || 1;
    const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    const key = (code, on) => { if (on === down.has(code)) return; if (on) down.add(code); else down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
    for (let t = 0; t < seconds; t += 0.1) {
      if (G.tutorialCard) G.tutorialCard.answer('skip');
      if (G.offer) G.offer.answer('no');
      if (rnd() < 0.25) { for (const c of K) key(c, false); const d = Math.floor(rnd() * 6); if (d < 4) key(K[d], true); }
      for (const b of B) { if (down.has(b) && rnd() < 0.6) key(b, false); else if (rnd() < 0.18) key(b, true); }
      G.simulate(0.1, 1 / 30);
      await new Promise((r) => setTimeout(r, 0));
    }
    for (const c of [...down]) key(c, false);
    G.simulate(0.1, 1 / 30);
    if (G.offer) G.offer.answer('no');
    return G.current?.key;
  }, [seconds, seed]);
}

// ---------- a tiny test runner ----------
const results = [];
export async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push(true); console.log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); }
  catch (e) { results.push(false); console.log(`FAIL ${name}: ${(e && e.stack) || e}`); }
}
export function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
export function done() {
  const bad = results.filter((r) => !r).length;
  console.log(`${results.length - bad}/${results.length} passed`);
  process.exit(bad ? 1 : 0);
}
