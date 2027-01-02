// Kart Party: the vote, the grid of six, three tracks that can be driven round, hills, ramps and tricks, the gorge,
// the sky road's edge, pads, what crosses the road, shield and honk, and the points of the cup.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 1);
await page.evaluate(() => window.game.startGame('kart'));
await page.waitForFunction(() => window.game.current?.key === 'kart' && !window.game.switching, null, { timeout: 60000 });
await page.evaluate(() => {
  if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
  const k = window.game.current;
  window.game.ui.banner = () => Promise.resolve();
  window.game.ui.countdown = () => new Promise(() => {});
  window.stick = {};
  window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
  // a fresh race on a track; alone: only the player's kart moves
  window.race = (no, alone = true) => { k.setCup(no); if (k.trackNo !== no) k.loadTrack(no); k.lineUp(); k.state = 'play'; k.timers.length = 0; k.raceTime = 1; window.stick = {}; k.input = () => ({ x: 0, y: 0, a: false, b: false, ...window.stick }); if (alone) { for (const q of k.karts.slice(1)) Object.assign(q, { finished: true, x: 900, z: 900 }); k.crossers.length = 0; } return k.karts[0]; };
  window.put = (q, f, off = 0, speed = 23) => { const i = Math.floor(f * 900), p = k.at(f, off); Object.assign(q, { x: p.x, z: p.z, abs: p.y, idx: i, safeIdx: i, speed, vy: 0, grounded: true, heading: Math.atan2(k.tan[i].x, k.tan[i].z), spinT: 0, bubbleT: 0, immuneT: 0, boostT: 0, fallT: 0, bumpCd: 0, padT: 0, trick: 0, trickOk: false }); };
  window.steer = (q) => ({ x: k.autoSteer(q) });
});

await test('free play starts with a vote, and six karts are on the grid with the players at the front', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, st = k.state, n = k.picker.options.filter((o) => o.value !== 'random').length; k.picker.onDone('cup'); document.querySelector('.panel.picker')?.remove(); return { st, n, karts: k.karts.length, first: k.karts[0].place, list: k.list.join() }; });
  assert(r.st === 'vote' && r.n === 4 && r.karts === 6 && r.first === 0 && r.list === '0,1,2', JSON.stringify(r));
});

for (const no of [0, 1, 2]) {
  await test(`track ${no + 1}: five rivals drive three laps`, async () => {
    const r = await page.evaluate((no) => { const k = window.game.current, end = k.end; k.end = () => {}; window.race(no, false); k.karts[0].finished = true; const T = window.run(200, () => k.karts.every((q) => q.finished)); k.end = end; return { T, laps: k.karts.slice(1).map((q) => q.lap) }; }, no);
    assert(r.T > 45 && r.T < 130 && r.laps.every((l) => l > 3), JSON.stringify(r));
  });
}

await test('the kart follows the hills, and climbs slower than it rolls', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(0); let up = 0, down = 99, off = 0, hi = 0; window.put(q, 0.02);
    window.run(25, () => { window.stick = window.steer(q); q.boostT = 0; if (q.grounded) off = Math.max(off, Math.abs(q.abs - k.groundAt(q.idx, q.x, q.z))); hi = Math.max(hi, q.abs); if (q.slope > 0.12) down = Math.min(down, q.speed); if (q.slope < -0.12) up = Math.max(up, q.speed); });
    return { up, down, off, hi };
  });
  assert(r.off < 0.4 && r.hi > 7 && r.up > r.down + 1, JSON.stringify(r));
});

await test('a trick off the ramp gives a boost on landing', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(0), out = [];
    for (const trick of [false, true]) { window.put(q, 0.535, 0); let air = 0, boost = 0; window.run(2.2, () => { window.stick = { ...window.steer(q), aPressed: trick && q.trickOk && !q.trick }; if (q.trickOk) air++; if (q.grounded && air) boost = Math.max(boost, q.boostT); }); out.push({ air, boost }); }
    return out;
  });
  assert(r[0].air > 20 && r[0].boost === 0 && r[1].boost > 0.8, JSON.stringify(r));
});

await test('the gorge: fast enough jumps it, too slow falls in and floats back past it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(1), out = {}; let fell = 0;
    window.put(q, 0.065); window.run(2.5, () => { window.stick = window.steer(q); if (q.fallT > 0) fell = 1; }); out.fast = fell; out.fastAt = q.idx / 900;
    fell = 0; window.put(q, 0.1, 0, 6); window.run(5, () => { window.stick = window.steer(q); if (q.fallT > 0) fell = 1; if (!fell) q.speed = Math.min(q.speed, 7); }); out.slow = fell; out.slowAt = q.idx / 900; out.ok = q.fallT <= 0 && q.grounded; return out;
  });
  assert(!r.fast && r.fastAt > 0.14 && r.slow && r.slowAt > 0.1235 && r.ok, JSON.stringify(r));
});

await test('the sky road: no railing means you can fall; where there is a railing you cannot', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(2), go = (f, s) => { window.put(q, f, 3); q.heading -= 1; let fell = 0, far = 0; window.run(s, () => { window.stick = { x: 0.3 }; if (q.fallT > 0) fell = 1; if (!fell) far = Math.max(far, k.nearest(q).d); }); return { fell, far }; };
    return { open: go(0.05, 2.5), rail: go(0.14, 2) };
  });
  assert(r.open.fell && !r.rail.fell && r.rail.far < 9.9, JSON.stringify(r));
});

await test('boost pads, sheep, boulders, and flying over them', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = {}; let q = window.race(0); const pad = k.pads[0]; window.put(q, 0.05, -3); window.run(1, () => { window.stick = window.steer(q); if (Math.hypot(q.x - pad.x, q.z - pad.z) < 2.3) return true; }); q.x = pad.x; q.z = pad.z; k.updateObjects(1 / 60); out.pad = q.boostT;
    const meet = (no, kind) => { k.setCup(no); k.loadTrack(no); k.lineUp(); q = k.karts[0]; k.state = 'play'; const c = k.crossers.find((x) => x.kind === kind); window.put(q, c.f); q.x = c.x; q.z = c.z; q.abs = c.y; return c; };
    meet(0, 'sheep'); k.updateObjects(1 / 60); out.sheep = [q.speed < 9, q.spinT > 0];
    meet(1, 'boulder'); k.updateObjects(1 / 60); out.boulder = q.spinT; const c = meet(1, 'boulder'); q.abs = c.y + 3; k.updateObjects(1 / 60); out.over = q.spinT;
    return out;
  });
  assert(r.pad > 0.8 && r.sheep[0] && !r.sheep[1] && r.boulder > 0.8 && r.over <= 0, JSON.stringify(r));
});

await test('a shield takes one hit; the honk pushes the others and clears peels', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(0, false), b = k.karts[1], out = {}; q.item = 'shield'; k.useItem(q); out.block = k.hit(q, 'spin', 1); q.immuneT = 0; out.second = k.hit(q, 'spin', 1); q.immuneT = q.spinT = 0;
    window.put(q, 0.3); window.put(b, 0.305); b.item = 'banana'; k.useItem(b); q.item = 'horn'; k.useItem(q); out.spun = b.spinT > 0; k.updateObjects(1 / 60); out.peels = k.bananas.length; out.me = q.spinT; return out;
  });
  assert(!r.block && r.second && r.spun && r.peels === 0 && r.me <= 0, JSON.stringify(r));
});

await test('A right on go gives a zoom start; later it is a hop', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, q = window.race(0), out = []; for (const at of [0.1, 0.8]) { k.lineUp(); k.state = 'play'; k.raceTime = at; window.stick = { x: 0, aPressed: true }; window.run(1 / 60); out.push(q.boostT > 0.5, q.grounded); } return out; });
  assert(r.join() === 'true,true,false,false', r.join());
});

await test('hints in your own cell: use what you picked up, a trick in the air, a drift in a long bend', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, q = window.race(0), out = []; Object.assign(q, { msgT: 0, item: null, rollT: 0, trick: 0, trickOk: false, used: false, tricked: false, drifted: false, bendT: 0 }); const see = () => out.push(k.hintFor(q));
    see(); q.item = 'boost'; see(); q.used = true; q.trickOk = true; see(); q.trickOk = false; q.bendT = k.time + 1; see(); k.updateHud(); out.push(q.hud.querySelectorAll('.cell-hint').length); q.drifted = true; see(); q.item = null;
    return out.join();
  });
  assert(r === ',kc.h.item,kc.h.trick,kc.h.drift,1,', r);
});

await test('three races are added up; the winner of the cup gets five stars, and the leader starts at the back', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, ui = window.game.ui, wipe = ui.wipe, R = window.game.roster, add = R.addStars; ui.wipe = (fn) => fn(); let stars = 0; R.addStars = (n) => { stars = n; };
    k.setCup('cup'); k.loadTrack(0); for (const q of k.karts) { q.points = 0; q.places = []; } k.lineUp(); k.input = () => null; const seen = [], grid = [];
    for (let i = 0; i < 3; i++) { seen.push(k.trackNo); grid.push(k.karts[0].place); k.state = 'play'; k.timers.length = 0; k.finishKart(k.karts[0]); window.run(2.2); if (i < 2) window.run(4, () => k.trackNo !== seen.at(-1)); }
    ui.wipe = wipe; R.addStars = add; return { seen: seen.join(), grid: grid.join(), state: k.state, pts: k.karts[0].points, stars };
  });
  assert(r.seen === '0,1,2' && /^0,[45],[45]$/.test(r.grid) && r.state === 'results' && r.pts === 30 && r.stars === 5, JSON.stringify(r));
});

await sim(page, 0.5);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
