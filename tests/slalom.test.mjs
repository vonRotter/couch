// Snow Slalom: the long course and its three parts, tricks and tumbles, rows, logs, the avalanche, the rival, and the
// short course of the story stage.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 1);
const start = async (opts = {}) => {
  await page.evaluate((o) => window.game.startGame('slalom', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'slalom' && !window.game.switching, null, { timeout: 60000 });
};
/** Ski alone with this input for n frames, from a clean start. */
const setup = () => page.evaluate(() => {
  const k = window.game.current;
  k.state = 'play';
  window.t0 = (o = {}) => { const e = k.ents[0]; Object.assign(e, { x: 0, z: -30, h: 0, vx: 0, vy: 0, speed: 13, state: 'ski', tumbleT: 0, trick: null, bank: [], row: 0, style: 0, tricks: 0, finished: false }, o); e.nextGate = k.gates.findIndex((g) => g.z < e.z); return e; };
  // steers for the next gate (off: metres beside it), around snowmen
  window.steer = (e, off = 0) => { const g = k.gates[e.nextGate]; if (!g) return 0; const m = k.bumpers.find((b) => e.z > b.z && e.z - b.z < 8 && Math.abs(e.x - b.x) < 1.7); return Math.max(-1, Math.min(1, (m ? m.x + (e.x > m.x ? 3 : -3) : g.x + off) - e.x - e.vx * 0.2)); };
  window.ski = (n, f) => { k.input = f; for (let i = 0; i < n; i++) { k.time += 1 / 60; k.update(1 / 60); } delete k.input; };
});

await test('the long course has a forest, an ice canyon, and an avalanche; alone you get a rival', async () => {
  await start();
  await setup();
  const r = await page.evaluate(() => {
    const k = window.game.current;
    return { len: k.len, gates: k.gates.length, logs: k.logs.length, ice: k.ice.length, peng: k.penguins.length, rings: k.rings.length, ramps: k.ramps.length, ents: k.ents.map((e) => !!e.p.bot),
      free: k.gates.every((g) => ![...k.bumpers].some((b) => Math.abs(b.z - g.z) < 2 && Math.abs(b.x - g.x) < 3)) };
  });
  assert(r.len === 920 && r.gates === 40 && r.logs >= 3 && r.ice >= 3 && r.peng >= 6 && r.rings === r.ramps && r.ents.join() === 'false,true' && r.free, JSON.stringify(r));
});

await test('hints: jump the log, a trick in the air, then how to go faster', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, log = k.logs[0], out = [], e = window.t0({ x: log.x, z: log.z + 8, gates: 3 }); const see = () => out.push(k.hintFor(e));
    see(); e.jumped = true; see(); e.tuckT = 2; see(); e.pushed = true; see(); e.h = 1; e.vy = 6; see(); e.tricked = true; see();
    window.t0({ gates: 0, jumped: false, tuckT: 0, pushed: false, tricked: false });
    return out.join();
  });
  assert(r === 'slalom.h.jump,slalom.h.tuck,slalom.h.push,,slalom.h.trick,', r);
});

await test('a trick finished in the air counts and speeds you up; one you land in the middle of is a tumble', async () => {
  const r = await page.evaluate(() => {
    let e = window.t0({ h: 0.4, vy: 12 }), first = true;
    window.ski(90, () => { const b = first; first = false; return { x: 0, y: 1, bPressed: b }; });
    const good = { style: e.style, tricks: e.tricks, tum: e.tumbleT };
    e = window.t0({ h: 0.4, vy: 3 }); first = true;
    let tumbled = false;
    window.ski(40, () => { const b = first; first = false; tumbled ||= e.tumbleT > 0; return { x: 0, y: -1, bPressed: b }; });
    return { good, bad: { style: e.style, tricks: e.tricks, tumbled } };
  });
  assert(r.good.style >= 3 && r.good.tricks === 1 && r.good.tum === 0, JSON.stringify(r));
  assert(r.bad.tricks === 0 && r.bad.tumbled, JSON.stringify(r));
});

await test('five gates in a row give a point more, and a miss starts the row over', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = window.t0({ z: -2 });
    let best = 0;
    for (let i = 0; i < 30 && best < 5; i++) { window.ski(30, () => ({ x: window.steer(e), y: 0 })); best = Math.max(best, e.row); }
    const style = e.style;
    let broken = false;
    window.ski(300, () => { broken ||= e.row === 0; return { x: k.gates[e.nextGate].x > 0 ? -1 : 1, y: 0 }; });
    return { row: best, style, after: broken ? 0 : e.row };
  });
  assert(r.row >= 5 && r.style >= 1 && r.after === 0, JSON.stringify(r));
});

await test('logs: into one you tumble, over one you do not, and every log leaves a way around', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = [];
    for (const jump of [false, true]) {
      const l = k.logs[0]; l.hit.clear();
      const e = window.t0({ x: l.x, z: l.z + 5, speed: 14 });
      let tumbled = false, done = false;
      window.ski(60, () => { e.x = l.x; tumbled ||= e.tumbleT > 0; const p = jump && !done && e.z - l.z < 3.2; if (p) done = true; return { x: 0, y: 0, aPressed: p, a: true }; });
      out.push(tumbled);
    }
    return { out, around: k.logs.every((l) => 12 - (l.x + l.w) > 1.2 || l.x - l.w + 12 > 1.2) };
  });
  assert(r.out[0] && !r.out[1] && r.around, JSON.stringify(r));
});

await test('the avalanche: braking gets you swept up and set free again, skiing on does not', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = [];
    for (const brake of [true, false]) {
      k.shown = 1; k.ava.on = false; k.boulderT = 999;
      const e = window.t0({ z: -k.len * 0.67 - 1, speed: 15 });
      k.ents[1].z = e.z - 4;
      let swept = 0, free = 0, last = 'ski';
      window.ski(60 * 9, () => { if (e.state !== last) { last = e.state; if (last === 'bubble') { swept++; } else free++; } return { x: brake ? 0 : window.steer(e), y: brake ? -1 : 0 }; });
      out.push({ swept, free });
    }
    return out;
  });
  assert(r[0].swept >= 1 && r[0].free >= 1 && r[1].swept === 0, JSON.stringify(r));
});

await test('a big snowball is announced for a second before it comes', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; k.ava.on = true; k.boulderT = 0; k.boulders = [];
    const e = window.t0({ z: -k.len * 0.75, speed: 14 }); k.ava.z = e.z + 13;
    let warn = 0, seen = false;
    window.ski(150, () => { const b = k.boulders[0]; if (b?.warn > 0) warn++; else if (b) seen ||= b.mesh.visible; if (b) k.boulderT = 99; return { x: 0, y: 1 }; });
    return { warn: warn / 60, seen };
  });
  assert(r.warn > 0.9 && r.seen, JSON.stringify(r));
});

await test('a whole run ends with results against the rival', async () => {
  await start();
  await setup();
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0];
    let t = 0;
    k.input = () => { const g = k.gates[e.nextGate], l = k.logs.find((q) => e.z > q.z && e.z - q.z < 3.2 && Math.abs(e.x - q.x) < q.w + 0.5); return g ? { x: Math.max(-1, Math.min(1, g.x - e.x - e.vx * 0.2)), y: 0, aPressed: !!l } : { x: 0, y: 0 }; };
    for (; t < 150 && k.state === 'play'; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); }
    return { state: k.state, t: Math.round(t), gates: e.gates, rival: k.ents[1].gates, near: Math.abs(k.score(e) - k.score(k.ents[1])) };
  });
  assert(r.state === 'results' && r.t > 45 && r.t < 100 && r.gates >= 32 && r.rival >= 24, JSON.stringify(r));
});

await test('the story stage: the short course, no rival, no logs, 20 gates', async () => {
  await start({ campaign: true });
  const r = await page.evaluate(() => { const k = window.game.current; return { len: k.len, gates: k.gates.length, ents: k.ents.length, logs: k.logs.length, ava: !!k.ava, y: k.gy(-100) }; });
  assert(r.len === 470 && r.gates === 20 && r.ents === 1 && r.logs === 0 && !r.ava && Math.abs(r.y + 36) < 1e-6, JSON.stringify(r));
});

await sim(page, 1);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
