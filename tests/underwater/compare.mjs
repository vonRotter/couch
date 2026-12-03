// The underwater round's comparison (tests/underwater/LOG.md): the dive, the Game Hall and the cottage at fixed spots,
// each a frozen moment (the game loop stops for the shot), 1280x720 JPGs named <spot>-<TAG>.jpg in UW_DIR.
//   ISLAND_URL=http://localhost:5177/ TAG=before UW_DIR=/some/folder node tests/underwater/compare.mjs
//   ONLY=shallows,reef   a part of it;   GFX=none   simple graphics (the helper's switch)
// It only uses what the dive had before this round too (the diver, the crab walkers, DiveCrabs.spawn), so the same
// script shoots the old tree and the new one.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { open, close, startIsland, island, sim, setTime, at } from '../lively/helper.mjs';

const OUT = process.env.UW_DIR || path.join(os.tmpdir(), 'couch-uw');
const TAG = process.env.TAG || 'after';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (id) => !only || only.includes(id);
fs.mkdirSync(OUT, { recursive: true });

const SUMMER = [2026, 11, 18], WINTER = [2026, 12, 1];
const GEAR = (S) => { S.sea.suit = true; S.sea.flippers = true; S.sea.tank = true; S.sea.seaLamp = true; };

/** Draw the frozen moment (twice: the first compiles), then screenshot. */
async function snap(page, name) {
  await page.evaluate(() => {
    const G = window.game, C = G.current;
    const draw = () => (C.render ? C.render(G.renderer) : G.renderer.render(C.scene, C.camera));
    draw(); draw();
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.evaluate(() => { const G = window.game, C = G.current; (C.render ? C.render(G.renderer) : G.renderer.render(C.scene, C.camera)); });
  await page.screenshot({ path: path.join(OUT, `${name}-${TAG}.jpg`), type: 'jpeg', quality: 86 });
  console.log('shot', name);
}

const freeze = (page) => page.evaluate(() => { const G = window.game; G.loop = () => {}; });

async function dive(date, hour, save, fn) {
  const page = await open({ width: 1280, height: 720 });
  await startIsland(page, { time: at(...date, Math.floor(hour), Math.round((hour % 1) * 60)), save });
  await island(page, (I) => { I.today?.close?.(); if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; } I.startDive(); });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'DiveScene' && !window.game.switching, null, { timeout: 30000 });
  await sim(page, 2.5);
  await freeze(page);
  try { await fn(page); } finally {
    if (page.errors.length) console.log('errors:', page.errors.slice(0, 5).join('\n'));
    await close(page);
  }
}

/** Put the diver at x, y (still, facing dir) and let the world move on a little. */
const place = (page, x, y, dir = 1, s = 0.6) => page.evaluate(([x, y, dir, s]) => {
  const G = window.game, D = G.current.diver;
  D.x = x; D.y = y; D.vx = dir * 0.01; D.vy = 0; D.dir = dir;
  G.current.camPos.set(x, Math.min(1.2, y + 0.8), 14);
  G.simulate(s, 1 / 30);
  D.x = x; D.y = y; D.vx = 0; D.vy = 0;
  G.simulate(1 / 30, 1 / 30);
}, [x, y, dir, s]);

// ---------- the dive by day (summer) ----------
const DAY_SPOTS = [
  ['surface', 3, -2.4, 1], ['shallows', -27, -5.5, 1], ['reef', 13.5, -14, -1], ['deep', 1, -28, 1],
  ['cave', 53, -6.5, 1], ['edge-west', -45, -6, -1], ['edge-east', 61.5, -6, 1],
];
if (DAY_SPOTS.some(([id]) => want(id)) || want('swim')) {
  await dive(SUMMER, 11, GEAR, async (page) => {
    for (const [id, x, y, dir] of DAY_SPOTS) if (want(id)) { await place(page, x, y, dir, 1.2); await snap(page, id); }
    if (want('swim')) {
      // mid-stroke: swimming right, three moments of the stroke
      await place(page, -30, -5, 1, 0.3);
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true })));
      for (const [i, s] of [[0, 0.5], [1, 0.17], [2, 0.17]]) { await page.evaluate((s) => window.game.simulate(s, 1 / 60), s); await snap(page, `swim-${i}`); }
      await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true })));
      await page.evaluate(() => window.game.simulate(0.4, 1 / 60));
      await snap(page, 'swim-up');
      await page.evaluate(() => { for (const k of ['KeyD', 'KeyW']) window.dispatchEvent(new KeyboardEvent('keyup', { code: k, key: k, bubbles: true })); });
      await page.evaluate(() => window.game.simulate(1.5, 1 / 60));
      await snap(page, 'swim-idle');
    }
  });
}

// ---------- the dive at night (summer, the sea lamp) ----------
if (want('night') || want('night-reef')) {
  await dive(SUMMER, 22.5, GEAR, async (page) => {
    if (want('night')) { await place(page, -24, -6, 1, 1.2); await snap(page, 'night'); }
    if (want('night-reef')) { await place(page, 12, -16, -1, 1.2); await snap(page, 'night-reef'); }
  });
}

// ---------- every crab type (winter: snow crabs walk too) ----------
const CRABS = ['crab-red', 'crab-snow', 'crab-lobster', 'crab-hermit', 'crab-flip', 'crab-net', 'crab-babies', 'crab-shell', 'crab-slope'];
if (CRABS.some(want)) {
  await dive(WINTER, 11, GEAR, async (page) => {
    // walkers stand still where we put them; helped crabs are spawned at a spot of our choosing
    const walker = (kind, x) => page.evaluate(([kind, x]) => {
      const C = window.game.current.crabs;
      const w = C.walkers.find((q) => q.kind === kind && !q.used);
      if (!w) return false;
      w.used = true;
      w.x = w.hx = w.tx = x; w.wait = 1e9;
      return true;
    }, [kind, x]);
    const spawn = (c) => page.evaluate((c) => { const C = window.game.current.crabs; C.list.push(C.spawn({ id: `cmp-${c.type}`, ...c })); }, c);
    const look = async (id, x, dy = 1.3) => {
      const y = await page.evaluate((x) => window.game.current.crabs.floorY(x), x);
      await place(page, x - 2.2, y + dy, 1, 0.5);
      await snap(page, id);
    };
    if (want('crab-red') && await walker('red', -31)) await look('crab-red', -31);
    if (want('crab-snow') && await walker('snow', -36)) await look('crab-snow', -36);
    if (want('crab-lobster') && await walker('lobster', -26)) await look('crab-lobster', -26);
    if (want('crab-hermit') && await walker('hermit', -40)) await look('crab-hermit', -40);
    if (want('crab-slope')) { if (await walker('lobster', 15) || await walker('red', 15)) await look('crab-slope', 15, 1.6); }
    if (want('crab-flip')) { await spawn({ type: 'flip', kind: 'red', at: { x: 24 } }); await look('crab-flip', 24); }
    if (want('crab-net')) { await spawn({ type: 'free', kind: 'lobster', style: 'net', at: { x: 30 } }); await look('crab-net', 30); }
    if (want('crab-babies')) { await spawn({ type: 'home', kind: 'baby', n: 3, at: { x: 36 }, to: { x: 42 } }); await look('crab-babies', 36); }
    if (want('crab-shell')) { await spawn({ type: 'find', item: 'spiralShell', at: { x: 40 } }); await look('crab-shell', 40); }
  });
}

// ---------- the Game Hall and the cottage (the island) ----------
for (const [id, date, hour, where] of [['hall-day', SUMMER, 13, 'hall'], ['hall-night', SUMMER, 21.5, 'hall'], ['cottage-day', WINTER, 13, 'home'], ['cottage-night', WINTER, 21.5, 'home']]) {
  if (!want(id)) continue;
  const page = await open({ width: 1280, height: 720 });
  await startIsland(page, { time: at(...date, Math.floor(hour), Math.round((hour % 1) * 60)), save: (S) => { S.unlocks.bridge = true; } });
  await island(page, (I, S, G, where) => {
    if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; }
    const P = I.player;
    if (where === 'hall') { const pl = I.map.places.find((p) => p.id === 'arc-simon'); P.x = pl.door.x; P.z = pl.door.z + 0.6; }
    else { const e = I.builder.exitSpot; P.x = e.x - 1; P.z = e.z - 1.6; }
    P.ch.face(0, -1);
    I.snapCamera?.();
  }, where);
  await sim(page, 2.5);
  await island(page, (I) => { if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; } });
  await freeze(page);
  await page.evaluate(() => window.game.simulate(1 / 30, 1 / 30));
  await snap(page, id);
  if (page.errors.length) console.log('errors:', page.errors.slice(0, 5).join('\n'));
  await close(page);
}
console.log('done', OUT);
