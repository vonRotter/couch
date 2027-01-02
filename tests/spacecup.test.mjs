// Space Race: the vote, six rockets, three courses that can be flown, bullseyes, streams, the black hole, tunnels and
// bars, star shots, the points of the cup, and the story's plain flight.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const start = async (opts = {}) => {
  await page.evaluate((o) => window.game.startGame('space', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'space' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    window.stick = {};
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    window.race = (no, alone = true) => { k.setCup(no); if (k.trackNo !== no) k.loadTrack(no); k.lineUp(); k.state = 'play'; k.timers.length = 0; window.stick = {}; k.input = () => ({ x: 0, y: 0, a: false, b: false, c: false, ...window.stick }); if (alone) for (const q of k.ships.slice(1)) { q.finished = true; q.pos.set(900, 900, 900); q.idx = 0; } return k.ships[0]; };
    window.put = (s, f, right = 0, up = 0, speed = 30) => { const i = Math.floor(f * 1200), q = k.tan[i]; k.beside(i, right, up, s.pos); s.vel.copy(q).multiplyScalar(speed); Object.assign(s, { idx: i, yaw: Math.atan2(q.x, q.z), pitch: Math.asin(q.y), stunT: 0, safeT: 0, bubbleT: 0, streamT: 0, slingT: 0, eyeT: 0, bumpCd: 0, next: Math.ceil(f * 14) % 14 }); };
    if (!k.picker) { k.state = 'play'; k.timers.length = 0; }
  });
};

await hub(page, 1);
await start();
await test('free play starts with a vote, and six rockets are on the grid', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, st = k.state, n = k.picker.options.filter((o) => o.value !== 'random').length; k.picker.onDone('cup'); document.querySelector('.panel.picker')?.remove(); return { st, n, ships: k.ships.length, list: k.list.join() }; });
  assert(r.st === 'vote' && r.n === 4 && r.ships === 6 && r.list === '0,1,2', JSON.stringify(r));
});

for (const no of [0, 1, 2]) {
  await test(`course ${no + 1}: five rivals fly two laps through every ring`, async () => {
    const r = await page.evaluate((no) => { const k = window.game.current, end = k.end; k.end = () => {}; window.race(no, false); k.ships[0].finished = true; const T = window.run(200, () => k.ships.every((q) => q.finished)); k.end = end; return { T, rings: k.ships.slice(1).map((q) => q.gatesPassed) }; }, no);
    assert(r.T > 35 && r.T < 160 && r.rings.every((n) => n === 29), JSON.stringify(r));
  });
}

await test('the gold ring in the middle fills the tank; the edge of the ring does not', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, s = window.race(0), out = []; for (const off of [0, 5]) { const g = k.gates[3]; window.put(s, (g.idx - 8) / 1200, off); s.next = 3; s.energy = 0.2; window.run(0.6); out.push(s.next, +s.energy.toFixed(2), s.eyeT > 0); } return out; });
  assert(r[0] === 4 && r[1] > 0.95 && r[2] && r[3] === 4 && r[4] < 0.7 && !r[5], JSON.stringify(r));
});

await test('a star stream carries you faster and fills the tank', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, s = window.race(0), out = []; k.rocks.length = 0; for (const off of [5, -5]) { window.put(s, 0.105, off); s.energy = 0.1; let top = 0; window.run(1.2, () => { top = Math.max(top, s.vel.length()); }); out.push(top, s.energy); } k.loadTrack(0); return out; });
  assert(r[0] > r[2] + 7 && r[1] > r[3] + 0.2, JSON.stringify(r));
});

await test('the black hole pulls, slings whoever passes close, and swallows whoever goes in', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, s = window.race(1), h = k.hole, out = {}; k.rocks.length = 0; const at = (d) => { s.pos.set(0, 0, -d); s.vel.set(30, 0, 0); Object.assign(s, { yaw: Math.PI / 2, pitch: 0, bubbleT: 0, slingT: 0, lostT: 0, idx: k.pts.reduce((b, p, i) => (p.distanceTo(s.pos) < k.pts[b].distanceTo(s.pos) ? i : b), 0) }); };
    at(48); window.run(0.5); out.pull = s.pos.z + 48; at(27); let top = 0; window.run(0.8, () => { top = Math.max(top, s.vel.length()); }); out.sling = top; at(h.r - 2); window.run(1 / 60); out.in = s.bubbleT > 0; return out;
  });
  assert(r.pull > 0.4 && r.sling > 38 && r.in, JSON.stringify(r));
});

await test('tunnel walls hold, and a turning bar knocks you unless you fly beside it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, s = window.race(2), out = {}; window.put(s, 0.2); let far = 0; window.stick = { x: 1 }; window.run(1.5, () => { const o = s.pos.clone().sub(k.pts[s.idx]); far = Math.max(far, Math.hypot(o.dot(k.sideV[s.idx]), o.dot(k.upV[s.idx]))); }); out.far = far; window.stick = {};
    const b = k.bars[1], d = k.barDir(b, k.time, s.pos.clone()); Object.assign(s, { idx: b.i, safeT: 0, stunT: 0 }); s.pos.copy(b.pos).addScaledVector(d, 7); k.courseForces(s, 1 / 60); out.on = s.stunT > 0; Object.assign(s, { safeT: 0, stunT: 0 }); const c = d.clone().cross(k.tan[b.i]); s.pos.copy(b.pos).addScaledVector(c, 7); k.courseForces(s, 1 / 60); out.beside = s.stunT > 0; return out;
  });
  assert(r.far < 13.5 && r.on && !r.beside, JSON.stringify(r));
});

await test('star shots: a rival tumbles once, small rocks break and pay back, and the tank pays', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, s = window.race(0), b = k.ships[1], out = {}; const rocks = k.rocks; k.rocks = []; window.put(s, 0.3); b.finished = false; b.p = { ...b.p, bot: false }; window.put(b, 0.33); k.input = (p) => (p === s.p ? { x: 0, y: 0, cPressed: !s.shot1 && (s.shot1 = true) } : { x: 0, y: 0 });
    let hits = 0; const st = k.stun; k.stun = (o, sec) => { const y = st.call(k, o, sec); if (y && o === b) hits++; return y; }; window.run(1 / 60); out.cost = 1 - s.energy; window.run(1); k.stun(b); k.stun = st; out.hits = hits;
    b.p.bot = true; b.finished = true; b.pos.set(900, 900, 900); window.put(s, 0.3); s.energy = 0.5; s.shotCd = 0; const q = rocks.find((x) => x.small); q.pos = s.pos.clone().addScaledVector(k.forward(s), 25); k.rocks = [q]; k.fire(s); const e = s.energy; window.run(0.5); out.rock = q.dead > 10 && !q.m.visible; out.paid = s.energy - e; q.dead = 0.01; window.run(0.05); out.back = q.m.visible; k.loadTrack(0); return out;
  });
  assert(r.cost > 0.06 && r.hits === 1 && r.rock && r.paid > 0.15 && r.back, JSON.stringify(r));
});

await test('three races are added up; the winner of the cup gets five stars', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, ui = window.game.ui, wipe = ui.wipe, R = window.game.roster, add = R.addStars; ui.wipe = (fn) => fn(); let stars = 0; R.addStars = (n) => { stars = n; };
    k.setCup('cup'); if (k.trackNo) k.loadTrack(0); for (const q of k.ships) { q.points = 0; q.places = []; } k.lineUp(); k.input = () => null; const seen = [];
    for (let i = 0; i < 3; i++) { seen.push(k.trackNo); k.state = 'play'; k.timers.length = 0; k.finishShip(k.ships[0]); window.run(0.2); if (i < 2) window.run(4, () => k.trackNo !== seen.at(-1)); }
    ui.wipe = wipe; R.addStars = add; return { seen: seen.join(), state: k.state, pts: k.ships[0].points, stars };
  });
  assert(r.seen === '0,1,2' && r.state === 'results' && r.pts === 30 && r.stars === 5, JSON.stringify(r));
});

await test('the story flight: the plain first course, no rivals, no shots, rings counted', async () => {
  await start({ campaign: true, laps: 1 });
  const r = await page.evaluate(() => { const k = window.game.current; k.input = () => ({ x: 0, y: 0, c: true, cPressed: true }); window.run(1.5); return { n: k.ships.length, no: k.trackNo, streams: k.streams.length, shots: k.shots.length, laps: k.laps, stats: k.campaignStats() }; });
  assert(r.n === 1 && r.no === 0 && !r.streams && !r.shots && r.laps === 1 && r.stats.players === 1 && r.stats.rings >= 1, JSON.stringify(r));
});

await sim(page, 0.5);
await test('four players: the map in the middle covers none of their numbers', async () => {
  await hub(page, 4);
  await page.evaluate(() => window.game.startGame('space', { track: 0 }));
  await page.waitForFunction(() => window.game.current?.key === 'space' && window.game.current.players.length === 4 && !window.game.switching, null, { timeout: 60000 });
  await sim(page, 0.3);
  const r = await page.evaluate(() => {
    const k = window.game.current; k.state = 'play'; k.updateHud(); k.updateMap();
    const m = document.querySelector('.kart-map').getBoundingClientRect(), all = [...document.querySelectorAll('.kart-place, .kart-lap, .space-tank, .space-gate')];
    return { n: all.length, hidden: all.filter((e) => { const b = e.getBoundingClientRect(); return b.right > m.left && b.left < m.right && b.bottom > m.top && b.top < m.bottom; }).map((e) => e.className) };
  });
  assert(r.n === 16 && !r.hidden.length, JSON.stringify(r));
});

await test('hints: boost, then a slide in a bend, then a star shot when somebody is in front', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, was = k.state, s = k.ships[0], o = k.ships[1], out = []; k.state = 'play'; Object.assign(s, { finished: false, stunT: 0, bubbleT: 0, msgT: 0, boosted: 0, slid: 0, bendT: 0, shot: false }); o.finished = false; const see = () => out.push(k.hintFor(s));
    for (const q of k.ships) if (q !== s) q.pos.copy(s.pos).addScaledVector(k.forward(s), -30);
    see(); s.boosted = 1; see(); s.bendT = k.time + 1; see(); s.slid = 1; see(); o.pos.copy(s.pos).addScaledVector(k.forward(s), 30); see(); s.shot = true; see(); k.state = was;
    return out.join();
  });
  assert(r === 'sc.h.boost,,sc.h.slide,,sc.h.shot,', r);
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
