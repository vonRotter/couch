// Paint Party: the Paint Cup in free play (loops that fill, rivals, three floors, fountains, belts, the broom,
// pickups, totals), and the story stage's single minute as before.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const start = async (opts = {}) => {
  await page.evaluate((o) => window.game.startGame('paint', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'paint' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    k.state = 'play'; k.timers.length = 0;
    window.run = (sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(t)) return t; } return sec; };
    // recount from the cells: the running counts must always agree
    window.audit = () => { const n = k.ents.map(() => 0); let mud = 0; for (const o of k.owner) { if (o >= 0) n[o]++; else if (o === -2) mud++; } return k.ents.every((e, i) => e.count === n[i]) && mud === k.mudCount; };
    window.round = (i) => { k.round = i - 1; k.timers.length = 0; k.nextRound(); k.pause = 0; k.pickupTimer = 99; k.input = () => null; };
  });
};

await hub(page, 1);
await start();

await test('hints: a ring that fills, a dash, and a bomb, one at a time; inside the picture and never on top of each other', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], was = { count: e.count, loops: e.loops }, out = []; k.pause = 0;
    const see = () => out.push(k.hintFor(e)); e.count = 0; see(); e.count = 40; see(); e.loops = 1; see(); e.dashed = true; see(); e.bombed = true; see();
    Object.assign(e, was, { dashed: false, bombed: false });
    return out.join();
  });
  assert(r === ',paint.h.loop,paint.h.dash,paint.h.bomb,', r);
  const q = await page.evaluate(async () => {
    const { ownHint } = await import('/src/core/hints.js').catch(() => ({})); if (!ownHint) return null;
    const k = window.game.current, V = k.camera.position.constructor, a = { p: k.ents[0].p }, b = { p: k.ents[0].p };
    for (const e of [a, b]) ownHint(k, e, 'paint.h.loop', new V(13, 1, 0));
    const [x, y] = [a, b].map((e) => e.hintEl.getBoundingClientRect()); for (const e of [a, b]) ownHint(k, e, null);
    return { in: x.right <= innerWidth && y.right <= innerWidth, apart: y.bottom <= x.top + 1 };
  });
  assert(!q || (q.in && q.apart), JSON.stringify(q));
});

await test('alone you meet two rivals; everybody has a colour of their own', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; return { cup: k.cup, n: k.ents.length, bots: k.ents.filter((e) => e.p.bot).length, cols: new Set(k.ents.map((e) => e.p.css)).size, len: k.timeLeft }; });
  assert(r.cup && r.n === 3 && r.bots === 2 && r.cols === 3 && r.len <= 45, JSON.stringify(r));
});

await test('a closed loop fills, with the rival paint and the mud inside; an open one does not', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0], foe = k.ents[1]; window.round(0);
    const ring = (gap) => { for (let a = 0; a < 6.283 - gap; a += 0.1) k.paintCircle(-2 + Math.cos(a) * 3.4, -5 + Math.sin(a) * 2.6, 0.5, me); };
    k.paintCircle(-2, -5, 0.8, foe); k.mudCircle(-3, -5, 0.6);
    ring(0.9); const a = me.count, open = k.fillLoops(me, 168, 108); const foeBefore = foe.count, mud = k.mudCount;
    ring(0); const b = me.count, n = k.fillLoops(me, 168, 108);
    return { open, a, b, n, after: me.count, foe: [foeBefore, foe.count], mud: [mud, k.mudCount], ok: window.audit(), again: k.fillLoops(me, 168, 108) };
  });
  assert(r.open === 0 && r.n > 300 && r.after === r.b + r.n && r.foe[1] < r.foe[0] && r.mud[0] > 0 && r.mud[1] === 0 && r.ok && r.again === 0, JSON.stringify(r));
});

await test('rivals paint by themselves and close loops; the counts stay right', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.round(0); for (const e of k.ents) e.loops = 0; window.run(30); return { shares: k.ents.map((e) => e.count / k.paintable), loops: k.ents.reduce((s, e) => s + e.loops, 0), ok: window.audit() }; });
  assert(r.shares[1] > 0.08 && r.shares[2] > 0.08 && r.loops > 1 && r.ok, JSON.stringify(r));
});

await test('the conveyor hall: belts carry you, fountains spray your colour and need a rest', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0]; window.round(1); for (const e of k.ents) if (e !== me) { e.x = 13; e.z = 8; e.rest = 99; e.plan = [{ x: 13, z: 8 }]; e.planT = 99; }
    for (const g of k.grumbles) { g.x = 13; g.z = -8; }
    me.x = -6.5; me.z = -4; const z0 = me.z; window.run(1); const moved = me.z - z0;
    me.x = 0; me.z = 5.4; me.vx = me.vz = 0; const c = me.count; window.run(0.8); const f = k.fountains.find((q) => q.z > 0);
    return { moved, got: (me.count - c) / k.paintable, cd: f.cd, ok: window.audit() };
  });
  assert(r.moved > 2.5 && r.got > 0.05 && r.cd > 7 && r.ok, JSON.stringify(r));
});

await test('the ice rink: the broom sweeps paint away and pushes, the corners stay safe', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0]; window.round(2); for (const e of k.ents) if (e !== me) { e.rest = 99; e.plan = [{ x: e.x, z: e.z }]; e.planT = 99; }
    k.paintCircle(4, 0, 1.2, me); k.paintCircle(12.5, -7.5, 1, me); me.x = -4; me.z = 1; let far = 0; const at = [me.x, me.z];
    window.run(9, () => { for (const e of k.ents) if (e !== me) { e.x = 12.5; e.z = 2; } for (const g of k.grumbles) { g.dizzy = 1; g.x = -13; } far = Math.max(far, Math.hypot(me.x - at[0], me.z - at[1])); });
    return { mid: k.ownerAt(4, 0.9), corner: k.ownerAt(12.5, -7.5), far, ok: window.audit() };
  });
  assert(r.mid === -1 && r.corner === 0 && r.far > 0.5 && r.ok, JSON.stringify(r));
});

// (the grumbles are kept away: their mud on your trail hid what the cloud had painted, about one time in sixty)
await test('the roller makes you fast and the cloud rains your colour', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0]; window.round(0); for (const e of k.ents) if (e !== me) { e.rest = 99; e.plan = [{ x: 13, z: 8 }]; e.planT = 99; e.x = 13; e.z = 8; }
    k.takePickup('roller', me); me.x = -12; me.z = 0.2; k.input = () => ({ x: 1, y: 0 }); window.run(0.8); const v = me.vx; k.input = () => null; window.run(1);
    const c = me.count; k.takePickup('cloud', me); window.run(3, () => { for (const g of k.grumbles) { g.dizzy = 1; g.x = 13; g.z = -8; } }); const got = (me.count - c) / k.paintable; window.run(4);
    return { v, got, left: k.clouds.length, ok: window.audit() };
  });
  assert(r.v > 8 && r.got > 0.01 && r.left === 0 && r.ok, JSON.stringify(r));
});

await test('three rounds are added up, rivals get better, and the best total wins', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0]; for (const e of k.ents) { e.total = 0; e.shares = []; } window.round(0); const seen = [];
    for (let i = 0; i < 3; i++) { seen.push([k.round, k.ents[1].skill]); for (let x = -13; x < 13; x += 1) for (let z = -8; z < 9; z += 1) k.paintCircle(x, z, 0.9, me); k.pause = 0; k.timeLeft = 0.01; window.run(0.1); if (i < 2) window.run(3.2); }
    return { seen, state: k.state, shares: me.shares, total: me.total };
  });
  assert(r.seen.map((s) => s[0]).join() === '0,1,2' && r.seen[0][1] < r.seen[1][1] && r.seen[1][1] < r.seen[2][1] && r.state === 'results' && r.shares.length === 3 && r.total > 2, JSON.stringify(r));
});

await test('two players: two rivals join, four painters in all', async () => {
  await hub(page, 2); await start();
  const r = await page.evaluate(() => { const k = window.game.current; window.run(6); return { n: k.ents.length, bots: k.ents.filter((e) => e.p.bot).length, ok: window.audit() }; });
  assert(r.n === 4 && r.bots === 2 && r.ok, JSON.stringify(r));
});

await test('the story stage is one minute without rivals, loops, or rounds', async () => {
  await start({ campaign: true, grumbles: true });
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0]; const t = k.timeLeft; for (let a = 0; a < 6.4; a += 0.1) k.paintCircle(-2 + Math.cos(a) * 3.4, -5 + Math.sin(a) * 2.6, 0.5, me);
    k.grumbles.forEach((g) => { g.dizzy = 9; }); k.input = () => null; const c = me.count; window.run(1); return { cup: !!k.cup, t, n: k.ents.length, grew: me.count - c, ex: !!k.extras, stats: k.campaignStats().painted > 0 };
  });
  assert(!r.cup && r.t > 59 && r.t <= 60 && r.n === 2 && r.grew < 60 && !r.ex && r.stats, JSON.stringify(r));
});

await sim(page, 0.5);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
