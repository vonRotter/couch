// Splash Squad: the three islands, soda barrels, presents, and the double last round.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 1);
const wait = () => page.waitForFunction(() => window.game.current?.key === 'splash' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
const prep = () => page.evaluate(() => {
  window.game.tutorialCard?.answer('skip');
  const k = window.game.current;
  window.game.ui.banner = () => Promise.resolve();
  window.game.ui.countdown = () => new Promise(() => {});
  window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
});
const at = async (opts) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('splash', o); }, opts);
  await wait();
  await prep();
  await page.evaluate(() => { const k = window.game.current; k.picker?.onDone(); document.querySelectorAll('.panel').forEach((e) => e.remove()); k.input = () => null; });
};

await test('the vote on islands leads to the chosen one, and the next match goes to another', async () => {
  await page.evaluate(() => { window.old = window.game.current; window.game.startGame('splash'); });
  await wait(); await prep();
  const n = await page.evaluate(() => { const k = window.game.current, n = k.picker.options.map((o) => o.value).join(); window.old = k; k.picker.onDone('towers'); return n; });
  await wait(); await prep();
  const r = await page.evaluate(() => { const k = window.game.current; return { isle: k.isle, next: k.retryOptions().island, holes: k.terrain.holes.length }; });
  assert(n === 'cookie,towers,donuts,random' && r.isle === 'towers' && r.next === 'donuts' && r.holes === 2, JSON.stringify([n, r]));
});

await test('on every island everyone starts on dry ground with room to move, and there are barrels', async () => {
  for (const island of ['cookie', 'towers', 'donuts']) for (let n = 0; n < 3; n++) {
    await at({ island });
    const r = await page.evaluate(() => { const k = window.game.current; return { bad: k.units.filter((u) => u.y < 0.8 || k.bodyBlocked(u.x, u.y + 0.02)).length, n: k.units.length, barrels: k.barrels.length, near: k.barrels.some((b) => k.units.some((u) => Math.abs(u.x - b.x) < 1.5)) }; });
    assert(!r.bad && r.n === 4 && r.barrels >= 3 && !r.near, `${island} ${JSON.stringify(r)}`);
  }
});

await test('a barrel hit by a splash bursts, throws who stands near, and sets off the next one', async () => {
  await at({ island: 'cookie' });
  const r = await page.evaluate(() => {
    const k = window.game.current; k.state = 'play'; k.phase = 'settle'; k.phaseT = 99; k.nextTurn = () => {}; k.barrels.forEach((b) => k.scene.remove(b.g)); k.barrels = [];
    const me = k.units.find((u) => u.team === 0), foe = k.units.find((u) => u.team === 1); const y = (x) => k.terrain.top(x); for (let x = -12; x < -5; x += 0.0625) { const c = Math.floor((x + 24) / 0.125); for (let r = 0; r < 144; r++) k.terrain.cells[r * 384 + c] = r < 56 ? 1 : 0; } k.addBarrel(-9, y(-9)); k.addBarrel(-7, y(-7)); foe.x = -5.8; foe.y = y(-5.8);
    k.splash(-10.2, y(-10.2), 'balloon', me); const lit = k.barrels.filter((b) => b.owner).length, calm = k.calm(); let high = 0; window.run(2.5, () => { high = Math.max(high, foe.y - y(-5.8)); }); return { lit, calm, left: k.barrels.length, high, pts: me.ctrl.points, fuses: k.fuses };
  });
  assert(r.lit >= 1 && !r.calm && r.left === 0 && r.pts >= 1 && r.fuses === 0, JSON.stringify(r));
});

await test('presents: tools go in the bag and are used up, a towel dries, an umbrella takes one splash', async () => {
  await at({ island: 'cookie' });
  const r = await page.evaluate(() => {
    const k = window.game.current, out = {}; k.state = 'play'; k.nextTurn = () => {}; k.barrels.forEach((b) => k.scene.remove(b.g)); k.barrels = []; const u = k.units.find((q) => q.team === 0), foe = k.units.find((q) => q.team === 1);
    out.before = k.hasTool(u.ctrl, 'mega'); k.dropGift('mega', u.x); window.run(6, () => u.ctrl.bag.mega); out.got = u.ctrl.bag.mega; out.none = k.gifts.length; k.active = u; k.phase = 'aim'; k.turnLeft = 20; const tools = []; for (let i = 0; i < 5; i++) { k.humanAim.call(k, u, 1 / 60); k.input = () => ({ x: 0, y: 0, cPressed: true }); k.humanAim(u, 1 / 60); k.input = () => null; tools.push(u.ctrl.tool); } out.tools = tools.join(); u.ctrl.tool = 4; u.aim = 1.3; u.power = 0.5; k.fire(u); out.kind = k.projectiles[0].kind; out.left = u.ctrl.bag.mega; k.projectiles.forEach((p) => k.scene.remove(p.mesh)); k.projectiles = [];
    u.soggy = 80; k.takeGift(u, 'towel'); out.dry = u.soggy; k.takeGift(u, 'umbrella'); k.splash(u.x + 0.5, u.y, 'balloon', foe); out.safe = u.soggy === 0 && foe.ctrl.points === 0; k.splash(u.x + 0.5, u.y, 'balloon', foe); out.wet = u.soggy > 0; return out;
  });
  assert(!r.before && r.got === 1 && r.none === 0 && r.tools === '1,2,3,4,0' && r.kind === 'mega' && r.left === 0 && r.dry === 0 && r.safe && r.wet, JSON.stringify(r));
});

await test('a shower balloon bursts into five', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, u = k.units[0]; const p = { kind: 'shower', x: 0, y: k.terrain.top(0) + 1.5, vx: 0, vy: -8, t: 1, bounces: 0, windK: 1, owner: u, mesh: k.projMesh('shower', 1) }; k.projectiles = [p]; for (let i = 0; i < 60 && k.projectiles[0]?.kind === 'shower'; i++) k.stepLive(k.projectiles[0]); return k.projectiles.map((q) => q.kind).join(); });
  assert(r === 'mini,mini,mini,mini,mini', r);
});

await test('robots play whole matches on each island; the last two turns count double', async () => {
  for (const island of ['cookie', 'towers', 'donuts']) {
    await at({ island });
    const r = await page.evaluate(() => { const k = window.game.current; k.ctrls.forEach((c) => { c.bot = true; }); k.state = 'play'; k.playStart = k.time; k.onStart(); let at = 0, fin; k.finish = (o) => { fin = o; k.state = 'x'; }; const s = window.run(400, () => { if (k.double && !at) at = k.turnNo; return fin; }); return { s: Math.round(s), turns: k.turnNo, at, total: k.totalTurns, sum: k.score[0] + k.score[1], ok: !!fin }; });
    assert(r.ok && r.turns === r.total && r.at === r.total - 1 && r.sum > 0, `${island} ${JSON.stringify(r)}`);
  }
});

await test('hints on your turn: aim, throw, jump when stuck, and after a throw another tool', async () => {
  await at({ island: 'cookie' });
  const r = await page.evaluate(() => {
    const k = window.game.current, u = k.units.find((x) => x.ctrl.p), c = u.ctrl, out = []; k.state = 'play'; k.active = u; k.phase = 'aim'; u.charging = false; u.pushT = 0; c.tool = 0; const see = () => out.push(k.hintFor(u));
    see(); c.aimedT = 1; see(); u.pushT = 1; see(); c.jumped = true; c.thrown = true; see(); c.changed = true; see(); k.active = null; c.changed = false; see();
    return out.join();
  });
  assert(r === 'splash.h.aim,splash.h.throw,splash.h.jump,splash.h.tool,,', r);
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
