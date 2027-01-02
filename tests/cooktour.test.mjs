// Cook-Off's Food Tour: the vote, the three stops and what is special about each, throwing, golden guests, streaks, and
// the way from stop to stop. A robot cook that only has a stick and buttons wins every stop.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';
import { COOKBOT } from './cookbot.mjs';

const page = await open();
await hub(page, 1);
const prep = () => page.evaluate((src) => {
  window.game.tutorialCard?.answer('skip');
  const k = window.game.current;
  window.game.ui.banner = () => Promise.resolve();
  window.game.ui.countdown = () => new Promise(() => {});
  window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
  window.cook = () => { k.panelEl?.remove(); k.panelEl = null; k.state = 'play'; k.input = () => null; };
  window.bot = (o) => { const b = eval(src)(k, k.ents[0], o); k.input = () => b(); };
  window.part = (kind, state) => { const it = k.newItem(kind); it.state = state; k.refresh(it); return it; };
}, COOKBOT);
const at = async (i) => {
  await page.evaluate((i) => window.game.startGame('cook', { tour: { i, coins: 0, served: 0, stars: [] } }), i);
  await page.waitForFunction((i) => window.game.current?.key === 'cook' && !window.game.switching && window.game.current.tour?.i === i, i, { timeout: 60000 });
  await prep();
  await page.evaluate(() => window.cook());
};

await test('free play votes: one kitchen or the tour, and the tour starts in the garden', async () => {
  await page.evaluate(() => window.game.startGame('cook'));
  await page.waitForFunction(() => window.game.current?.key === 'cook' && !window.game.switching, null, { timeout: 60000 });
  await prep();
  const r = await page.evaluate(() => { const k = window.game.current, st = k.state, n = k.picker.options.map((o) => o.value).join(); k.picker.onDone('tour'); document.querySelectorAll('.panel.picker').forEach((e, i, a) => { if (i < a.length - 1) e.remove(); }); return { st, n, stop: k.stop.key, state: k.state, retry: k.retryOptions() }; });
  assert(r.st === 'vote' && r.n === 'quick,tour,random' && r.stop === 'garden' && r.state === 'menu' && r.retry.tour.i === 0, JSON.stringify(r));
});

await test('a throw lands on a free board, and is chopped there; a plate is not thrown', async () => {
  await at(0);
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], kind = k.ings.find((i) => k.constructor.ING[i].chop), it = window.part(kind, 'raw'), out = {}; k.give(e, it); const st = k.stations.find((s) => s.type === 'board' && !s.item);
    // stand a few steps from the board, facing it
    const a = Math.atan2(0 - st.z, 0 - st.x); e.x = st.x + Math.cos(a) * 3.4; e.z = st.z + Math.sin(a) * 3.4; e.fx = -Math.cos(a); e.fz = -Math.sin(a); for (const s of k.stations) if (s !== st && k.takes(s, it) && Math.hypot(s.x - st.x, s.z - st.z) < 3) s.item = s.item || { kind: 'x', state: 'raw', mesh: it.mesh.clone() };
    const g = k.throwTarget(e); out.aim = g?.st === st; k.throwItem(e); out.empty = !e.held; for (let i = 0; i < 90; i++) k.updateThrows(1 / 60); out.on = st.item === it; k.give(e, k.newItem('plate')); k.throwItem(e); out.plate = e.held?.kind === 'plate'; return out;
  });
  assert(r.aim && r.empty && r.on && r.plate, JSON.stringify(r));
});

await test('a golden guest pays double; a streak adds coins, and ends when a guest leaves', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], st = k.hatches[0], d = k.menu[0]; const serve = (gold) => { k.orders = [{ id: 99, dish: d.id, time: 0.0001, total: 60, colorIndex: 0, gold }]; const p = k.newItem('plate'); if (d.soup) p.soup = d.soup; else p.parts = [...d.parts]; e.held = p; const c = k.coins; k.serve(e, st); return k.coins - c; };
    k.streak = 0; const a = serve(false), g = serve(true), s = serve(false); k.orders = [{ id: 100, dish: d.id, time: 0.001, total: 60, colorIndex: 0 }]; k.updateOrders(0.1); return { a, g, s, d: d.coins, after: k.streak };
  });
  assert(r.a === r.d && r.g === r.d * 2 + 1 && r.s === r.d + 2 && r.after === 0, JSON.stringify(r));
});

await test('the ship: a wave is announced and pushes everyone; the gull takes loose food, but not when you stand by', async () => {
  await at(1);
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], out = {}; k.waveT = 1.2; k.gullT = 99; { const rows = k.grid.map((row, r) => [r, row.filter((v, c) => c > 0 && c < k.W - 1 && v).length]).filter(([r]) => r > 0 && r < k.D - 1).sort((p, q) => p[1] - q[1]); e.x = 0; e.z = k.cz(rows[0][0]); } const x0 = e.x; k.updateStop(1 / 60); out.warned = k.warned; let far = 0; window.run(3.2, () => { far = Math.max(far, Math.abs(e.x - x0)); }); out.far = far; k.waveT = 99;
    const st = k.stations.filter((s) => s.type === 'counter' && !s.item).sort((a, b) => Math.hypot(b.x - e.x, b.z - e.z) - Math.hypot(a.x - e.x, a.z - e.z))[0], kind = k.ings[0]; const go = (near) => { k.place(st, window.part(kind, 'raw')); if (near) { const q = 1.4 / Math.hypot(st.x, st.z); e.x = st.x * (1 - q); e.z = st.z * (1 - q); k.push = 0; } else { e.x = -st.x * 0.5; e.z = -st.z * 0.5; } k.gullT = 0; k.gullGo = null; for (let i = 0; i < 400; i++) { k.time += 1 / 60; k.updateGull(1 / 60); if (!k.gullGo && i > 5) break; } const left = !!st.item; if (left) { k.drop(st.item); st.item = null; } return left; };
    out.alone = go(false); out.near = go(true); return out;
  });
  assert(r.warned && r.far > 0.8 && r.alone === false && r.near === true, JSON.stringify(r));
});

await test('the space station: the floor along the walls carries you, and turns around; the middle stands still', async () => {
  await at(2);
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0], push = (r) => { e.x = 0; e.z = k.cz(r); return k.floorPush(e); }; const a = [push(1), push(k.D - 2), push(3)]; k.flipT = 0.01; k.updateStop(0.02); return { a, b: push(1) }; });
  assert(r.a[0] > 1 && r.a[1] < -1 && r.a[2] === 0 && r.b < -1, JSON.stringify(r));
});

for (const i of [0, 1, 2]) await test(`the robot cook gets a star or more at stop ${i + 1}`, async () => {
  await at(i);
  const r = await page.evaluate(() => { const k = window.game.current; k.end = () => { k.state = 'x'; }; window.bot({ slow: 0.4 }); window.run(155, () => k.state === 'x'); return { stars: k.stars(), served: k.servedCount, coins: k.coins, need: k.thresholds }; });
  assert(r.stars >= 1, JSON.stringify(r));
});

await test('with a star you travel on, and the coins and stars come along; without one the tour ends', async () => {
  await at(0);
  const r = await page.evaluate(() => { const k = window.game.current; k.coins = k.thresholds[1]; k.servedCount = 4; k.end(); const st = k.state; k.input = () => ({ aPressed: true }); window.run(1.5); return { st, c: k.thresholds[1] }; });
  await page.waitForFunction(() => window.game.current?.tour?.i === 1 && !window.game.switching, null, { timeout: 60000 });
  await prep();
  const q = await page.evaluate(() => { const k = window.game.current, tour = { ...k.tour }; let fin = null; k.finish = (o) => { fin = o; }; window.cook(); k.coins = 0; k.end(); return { tour, stars: fin?.stars }; });
  assert(r.st === 'travel' && q.tour.coins === r.c && q.tour.served === 4 && q.tour.stars.join() === '2' && q.stars === 1, JSON.stringify([r, q]));
});

await test('five stars for eight or nine stars over three stops', async () => {
  await at(2);
  const r = await page.evaluate(() => { const k = window.game.current, out = []; k.finish = (o) => out.push(o.stars); for (const [a, c] of [[[3, 3], 2], [[2, 2], 2], [[1, 1], 1]]) { k.tour = { i: 2, coins: 0, served: 0, stars: a }; k.stars = () => c; k.endStop([]); } return out; });
  assert(r.join() === '5,4,3', r.join());
});

await test('the story kitchen has no vote, throwing, golden guests, or streak', async () => {
  await page.evaluate(() => window.game.startGame('cook', { campaign: true }));
  await page.waitForFunction(() => window.game.current?.key === 'cook' && window.game.current.campaign && !window.game.switching, null, { timeout: 60000 });
  const r = await page.evaluate(() => { const k = window.game.current; return { ex: k.extras, pick: !!k.picker, t: k.timeLeft, th: k.thresholds[0] < 30 }; });
  assert(!r.ex && !r.pick && r.t === 180, JSON.stringify(r));
});

await test('hints at the station you face: a robot cook that plays a while has met and done them all; each is told once', async () => {
  await at(0);
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], told = new Set(), after = new Set(); window.bot({});
    window.run(100, () => { const key = k.hintFor(e); if (key) { if (e.knows.has(key)) after.add(key); told.add(key); } return e.served > 1; });
    const board = k.stations.find((s) => s.type === 'board'), kind = k.ings.find((i) => k.constructor.ING[i].chop); e.target = board; e.chopping = false; e.hintT = 0; e.knows.clear(); board.item = null; e.held = window.part(kind, 'raw');
    const out = [k.hintFor(e)]; e.held = null; e.target = null; out.push(k.hintFor(e)); k.state = 'results'; out.push(k.hintFor(e));
    return { told: [...told].sort().join(), after: after.size, served: e.served, out: out.join() };
  });
  assert(/cook.h.chop/.test(r.told) && /cook.h.cook|cook.h.plate/.test(r.told) && /cook.h.serve/.test(r.told) && /cook.h.take/.test(r.told) && !r.after && r.served > 1 && r.out === 'cook.h.chop,cook.h.go,', JSON.stringify(r));
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
