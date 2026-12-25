// Rooftop Rush: the Rooftop Cup (vote, rivals that finish all three courses, lifts, awnings, drones, train signals,
// steam, feathers, points over three races), and the story stage as before.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const start = async (opts = {}) => {
  await page.evaluate((o) => window.game.startGame('runner', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'runner' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    if (!k.picker) { k.state = 'play'; k.timers.length = 0; }
    window.run = (sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(t)) return t; } return sec; };
    window.course = (i) => { k.loadCourse(i); k.state = 'play'; k.timers.length = 0; k.input = () => null; };
    window.put = (e, x, y) => Object.assign(e.body, { x, y, vx: 0, vy: 0 });
  });
};

await hub(page, 1);
await start();
await test('free play starts with a vote: the cup or one course', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; const n = k.picker?.options.filter((o) => o.value !== 'random').length, s = k.state; k.picker.onDone('cup'); k.picker?.el?.remove(); k.state = 'play'; k.timers.length = 0; return { s, n, list: k.list, rivals: k.ents.filter((e) => e.p.bot).length }; });
  assert(r.s === 'vote' && r.n === 4 && r.list.join() === '0,1,2' && r.rivals === 2, JSON.stringify(r));
});

for (const i of [0, 1, 2]) {
  await test(`course ${i + 1} can be finished with the players' own moves: both rivals reach the flag`, async () => {
    const r = await page.evaluate((i) => { const k = window.game.current, end = k.end; k.end = () => {}; window.course(i); window.run(110, () => k.ents.every((e) => !e.p.bot || e.state === 'done')); k.end = end; return k.ents.filter((e) => e.p.bot).map((e) => [e.state, Math.round(e.finishTime)]); }, i);
    assert(r.every(([s, t]) => s === 'done' && t > 15 && t < 90), JSON.stringify(r));
  });
}

await test('the camera and the 12 seconds follow the players, not the rivals', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.course(0); const e = k.ents[0]; window.run(35); return { me: e.state, x: e.body.x, cam: k.camX, t: k.finishTimer, state: k.state, bots: k.ents.filter((q) => q.state === 'done').length }; });
  assert(r.me === 'play' && r.x < 5 && r.cam < 20 && r.t === null && r.state === 'play' && r.bots > 0, JSON.stringify(r));
});

await test('lifts carry you, and awnings give way and come back', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; window.course(1); k.updateMoving(0); const lift = k.solids.find((s) => s.mv?.dy), aw = k.solids.find((s) => s.kind === 'awning');
    window.put(e, lift.x + 2, lift.y + lift.h + 0.05); let lo = 99, hi = 0, on = 0, n = 0; window.run(5, (t) => { if (t < 0.3) return; n++; if (e.body.grounded) on++; lo = Math.min(lo, e.body.y); hi = Math.max(hi, e.body.y); });
    window.put(e, aw.x + 1.5, aw.home + aw.h + 0.05); k.camX = 66; let gone = 0; const t0 = window.run(3, () => { if (aw.y < -20) { gone = 1; return true; } }); window.run(4); return { ride: hi - lo, on: on / n, gone, t0, back: aw.y === aw.home };
  });
  assert(r.ride > 3.4 && r.on > 0.95 && r.gone && r.t0 > 0.5 && r.t0 < 1.2 && r.back, JSON.stringify(r));
});

await test('drones and signals knock you back once; jumping and sliding avoid the signals', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], out = {}; window.course(2); for (const q of k.ents.slice(1)) q.state = 'done'; k.gateRuns = []; k.camX = 50;
    const gate = (n, pose) => { for (const g of k.gates) g.g.removeFromParent(); k.gates = []; k.makeGate({ x0: 21, x1: 56, y: 4, speed: 6, n }); Object.assign(e, { state: 'play', safeT: 0, tumble: 0, slideT: 0 }); window.put(e, 50, 4); let hit = false; window.run(1.6, () => { const g = k.gates[0]; if (g && g.x - e.body.x < 1.6) pose(e); if (e.tumble > 0) hit = true; }); return hit; };
    out.lowStand = gate(0, () => {}); out.highStand = gate(1, () => {});
    out.lowJump = gate(0, (q) => { if (q.body.grounded && !q.j) { q.j = 1; q.body.vy = 15; q.body.grounded = false; } });
    out.highSlide = gate(1, (q) => { q.slideT = 0.3; q.body.h = 0.5; });
    const d = k.drones[0]; Object.assign(e, { state: 'play', safeT: 0, tumble: 0 }); window.put(e, d.x, 12); k.camX = d.x; window.run(0.05); out.drone = e.tumble > 0; const s = e.safeT; k.tumble(e, d.x); out.once = e.safeT === s;
    return out;
  });
  assert(r.lowStand && r.highStand && !r.lowJump && !r.highSlide && r.drone && r.once, JSON.stringify(r));
});

await test('steam lifts you to the clock tower', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; window.course(2); window.put(e, 104, 4); k.camX = 104; let hi = 0; window.run(2, () => { hi = Math.max(hi, e.body.y); }); return hi; });
  assert(r > 12.5, String(r));
});

await test('feathers give the players a point; rivals cannot take them', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, [e, b] = k.ents; window.course(1); e.points = e.feathers = b.points = 0; const f = k.feathers[0]; window.put(b, f.x, f.y - 0.5); k.updateMoving(1 / 60); const bot = b.points; window.put(e, f.x, f.y - 0.5); k.updateMoving(1 / 60); return { bot, me: e.points, f: e.feathers, got: f.got }; });
  assert(r.bot === 0 && r.me === 1 && r.f === 1 && r.got, JSON.stringify(r));
});

await test('three races are added up, and the winner of the cup gets five stars', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; for (const q of k.ents) { q.points = 0; q.times = []; } k.setCup('cup'); const wipe = window.game.ui.wipe; window.game.ui.wipe = (fn) => fn(); const seen = []; let stars = 0; const add = window.game.roster.addStars; window.game.roster.addStars = (n) => { stars = n; };
    window.course(0);
    for (let i = 0; i < 3; i++) { seen.push(k.courseNo); k.input = () => null; k.state = 'play'; window.put(e, k.course.flag.x, k.course.flag.y); window.run(0.1); if (i < 2) window.run(3.5, () => k.courseNo !== seen.at(-1)); }
    window.game.roster.addStars = add; window.game.ui.wipe = wipe; return { seen, state: k.state, pts: e.points, times: e.times.length, stars };
  });
  assert(r.seen.join() === '0,1,2' && r.state === 'results' && r.pts === 15 && r.times === 3 && r.stars === 5, JSON.stringify(r));
});

await test('the story stage: the first course, no vote, no rivals', async () => {
  await start({ campaign: true });
  const r = await page.evaluate(() => { const k = window.game.current; window.run(2); return { cup: k.cup, n: k.ents.length, no: k.courseNo, pick: !!k.picker, stats: k.campaignStats() }; });
  assert(!r.cup && r.n === 1 && r.no === 0 && !r.pick && r.stats.players === 1, JSON.stringify(r));
});

await sim(page, 0.5);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
