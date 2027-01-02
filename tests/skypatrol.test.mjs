// Paint Pilots: Sky Patrol's three parts, the places and what they do to a plane, and the presents. Robot pilots that
// only have a stick and buttons show that each part can be won.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 2);
const at = async (o) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('dogfight', o); }, o);
  await page.waitForFunction(() => window.game.current?.key === 'dogfight' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await prep();
};
const prep = () => page.evaluate(async () => {
  window.game.tutorialCard?.answer('skip');
  const k = window.game.current, { botControl } = await import('/src/scenes/dogfight/flight.js');
  window.game.ui.banner = () => Promise.resolve();
  window.game.ui.countdown = () => new Promise(() => {});
  window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
  window.begin = () => { k.state = 'play'; k.playStart = k.time; k.input = () => null; };
  window.pilots = () => { const sk = { turn: 0.9, cone: 0.16, react: 0.1, jitter: 0.06, lead: 0.95, dodge: 0.03 }; k.input = (p) => { const e = k.ents.find((x) => x.p === p); if (!e || k.state !== 'play') return null; const c = k.avoid(e, botControl(e, k.targetsFor(e.team), k.time, 1 / 60, sk, 44, 32, k.threatened(e))); return { x: c.x, y: c.y, a: c.boost, b: c.fire, cPressed: c.rollPressed }; }; };
  window.air = (e, x, y, vx = 15) => { Object.assign(e.fl, { x, y, vx, vy: 0, ang: vx < 0 ? Math.PI : 0, facing: vx < 0 ? -1 : 1, grounded: false, stalled: false, dead: false, engine: true }); e.state = 'fly'; e.invuln = 0; e.hits = 0; e.shield = 0; e.rockT = 0; };
});

await test('the vote has three modes, and together leads to Sky Patrol at the airfield', async () => {
  await page.evaluate(() => { window.old = window.game.current; window.game.startGame('dogfight'); });
  await page.waitForFunction(() => window.game.current?.key === 'dogfight' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => { window.game.tutorialCard?.answer('skip'); const k = window.game.current; window.old = k; k.picker.onDone('coop'); });
  await page.waitForFunction(() => window.game.current?.key === 'dogfight' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await prep();
  const r = await page.evaluate(() => { const k = window.game.current; return { m: k.mode, i: k.patrol.i, p: k.place, s: k.spares, retry: k.retryOptions().patrol.i }; });
  assert(r.m === 'coop' && r.i === 0 && r.p === 'field' && r.s === 7 && r.retry === 0, JSON.stringify(r));
});

await test('spare planes are shared: with none left a pilot sits out, and with all out the part is lost', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.begin(); const [a, b] = k.ents.filter((e) => e.p), out = []; let fin; k.finish = (o) => { fin = o; }; k.spares = 1; k.respawn(a); out.push(a.state, k.spares); k.respawn(a); out.push(a.state, k.state); k.respawn(b); out.push(b.state, k.lost, fin?.stars); return out; });
  assert(r.join() === 'fly,0,out,play,out,spares,1', r.join());
});

await test('a rock bounces a plane, costs one hit, and stops paint; rising wind lifts', async () => {
  await at({ mode: 'ffa', length: 90, place: 'peaks' });
  const r = await page.evaluate(() => {
    const k = window.game.current; window.begin(); k.ents.splice(2).forEach((e) => k.remove(e)); const e = k.ents[0], R = k.rocks[0]; window.air(k.ents[1], 40, 45); window.air(e, R.x - 9, R.y); let near = 99; window.run(1.2, () => { near = Math.min(near, Math.hypot(e.fl.x - R.x, e.fl.y - R.y)); }); const hits = e.hits, back = e.fl.x < R.x;
    const up = (x) => { window.air(e, x, 18, 0.01); e.fl.vy = 0; const y = e.fl.y; e.fl.ang = Math.PI / 2; let v = 0; for (let i = 0; i < 20; i++) { const b = e.fl.vy; k.placeEffects(e, 1 / 60); v += e.fl.vy - b; } return v; };
    return { hits, back, near: near >= R.r, lift: up(k.lifts[0]), none: up(0) };
  });
  assert(r.hits === 1 && r.back && r.near && r.lift > 4 && r.none === 0, JSON.stringify(r));
});

await test('lightning is announced, stops an engine below the cloud, and a shield takes it', async () => {
  await at({ mode: 'ffa', length: 90, place: 'night' });
  const r = await page.evaluate(() => { const k = window.game.current; window.begin(); const [e, o] = k.ents, c = k.storms[0], strike = (sh) => { window.air(e, c.x, 18); window.air(o, c.x + 9, 18); e.shield = sh; c.t = 1.4; k.updatePlace(0.02); const w = c.warned; c.t = 0.01; k.updatePlace(0.02); return [w, e.fl.stalled, o.fl.stalled, e.shield]; }; return [strike(0), strike(2)]; });
  assert(JSON.stringify(r) === '[[true,true,false,0],[true,false,false,1]]', JSON.stringify(r));
});

await test('a present: paint pops the balloon, it falls, and the plane that flies through gets it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], out = {}; k.gifts.forEach((q) => { q.gone = true; k.scene.remove(q.g); }); k.gifts = []; k.spawnGift('triple', 0); const q = k.gifts[0]; q.y = 20; out.hit = k.hitGift({ x: q.x, y: q.y + 3.1 }); out.fall = q.fall; window.air(e, q.x, q.y); k.updateGifts(0.01); out.got = e.gift; out.n = k.gifts.length; const c = k.pellets.length; e.jam = false; e.heat = 0; k.shoot(e); out.shots = k.pellets.length - c;
    k.takeGift(e, 'big'); k.shoot(e); out.big = k.pellets.at(-1).n; e.hits = 2; k.takeGift(e, 'wash'); out.clean = e.hits; k.takeGift(e, 'shield'); const v = { x: 0, y: 0, vx: 0, vy: 0, color: 1, owner: k.ents[1], n: 1 }; for (let i = 0; i < 3; i++) k.hitPlane(e, v); out.after = e.hits; return out;
  });
  assert(r.hit && r.fall && r.got === 'triple' && r.n === 0 && r.shots === 3 && r.big === 2 && r.clean === 0 && r.after === 1, JSON.stringify(r));
});

await test('the mail: its balloon can be popped, and then the part is lost', async () => {
  await at({ mode: 'coop', patrol: { i: 1, stars: [3], points: 5 } });
  const r = await page.evaluate(() => { const k = window.game.current; window.begin(); k.nextWave(); const m = k.mail; let fin; k.finish = (o) => { fin = o; }; const hit = (team) => k.hitMail({ x: m.x, y: m.y + 3, team, color: 1 }); const own = hit(0); let n = 0; while (m.hp > 0 && n < 99) { hit(1); n++; } window.run(1.2); return { own, n, max: m.max, lost: k.lost, stars: fin?.stars }; });
  assert(!r.own && r.n === r.max && r.lost === 'mail' && r.stars === 1, JSON.stringify(r));
});

await test('the King cannot be hurt while a guard balloon flies, and calls new ones at half', async () => {
  await at({ mode: 'coop', patrol: { i: 2, stars: [3, 3], points: 5 } });
  const r = await page.evaluate(() => {
    const k = window.game.current; window.begin(); k.spawnBlimp(true, 1); const b = k.blimps.find((x) => x.boss), p = { x: 0, y: 0, color: 1, owner: k.ents[0], n: 1 }, hit = (o) => k.hitBlimp(o, p), guards = () => k.blimps.filter((o) => o.guard); const out = { g: guards().length }; hit(b); out.safe = b.hp === b.maxHp; for (const g of guards()) while (g.hp > 0) hit(g); hit(b); out.hurt = b.hp === b.maxHp - 1; while (b.hp >= b.maxHp / 2) hit(b); out.again = guards().length; hit(b); out.hp = b.hp / b.maxHp > 0.3; return out;
  });
  assert(r.g === 3 && r.safe && r.hurt && r.again === 3 && r.hp, JSON.stringify(r));
});

await test('a part that is won leads on with its stars and points; the third ends the journey', async () => {
  await at({ mode: 'coop', patrol: { i: 0, stars: [], points: 0 } });
  const s = await page.evaluate(() => { const k = window.game.current; window.begin(); k.ents[0].points = 6; k.won = true; k.end(); window.old = k; k.input = () => ({ aPressed: true }); const st = k.state; window.run(1.5); return st; });
  await page.waitForFunction(() => window.game.current !== window.old && window.game.current?.patrol && !window.game.switching, null, { timeout: 60000 });
  const r = await page.evaluate(() => { const k = window.game.current, p = { ...k.patrol }; let fin; k.finish = (o) => { fin = o; }; k.patrol = { i: 2, stars: [3, 3], points: 0 }; k.won = true; k.end(); return { p, place: k.place, stars: fin.stars }; });
  assert(s === 'travel' && r.p.i === 1 && r.p.points === 6 && r.p.stars.join() === '3' && r.place === 'peaks' && r.stars === 5, JSON.stringify(r));
});

for (const i of [0, 1, 2]) await test(`two robot pilots win part ${i + 1}`, async () => {
  const log = [];
  for (let n = 0; n < 4; n++) {
    await at({ mode: 'coop', patrol: { i, stars: [], points: 0 } });
    const r = await page.evaluate(() => { const k = window.game.current; let end = false; k.endPatrol = () => { end = true; k.state = 'x'; }; window.begin(); k.onStart(); window.pilots(); const s = window.run(225, () => end); return { won: k.won, s: Math.round(s), spares: k.spares }; });
    log.push(r);
    if (r.won) return;
  }
  assert(false, JSON.stringify(log));
});

await test('free for all ends, and the next match flies somewhere else', async () => {
  await at({ mode: 'ffa', length: 90, place: 'peaks' });
  const r = await page.evaluate(() => { const k = window.game.current; window.begin(); window.pilots(); k.timeLeft = 20; window.run(21, () => k.state !== 'play'); return { s: k.state, next: k.retryOptions().place }; });
  assert(r.s === 'results' && r.next === 'night', JSON.stringify(r));
});

await test('hints: boost, paint when somebody is in front of you, roll when they are behind, and the runway to get clean', async () => {
  await at({ mode: 'ffa', length: 90, place: 'field' });
  const r = await page.evaluate(() => {
    const k = window.game.current; window.begin(); const [e, o, ...rest] = k.ents, out = [], see = () => out.push(k.hintFor(e)); for (const x of rest) x.state = 'gone';
    window.air(e, 0, 15); window.air(o, -60, 15); e.hits = 0; see(); e.boostedT = 1; see(); window.air(o, 12, 15); see(); window.air(o, -10, 15); e.hits = 2; see(); e.rolled = e.shot = true; see(); e.washed = true; see();
    e.boostedT = 0; k.updateTag(e); out.push(document.querySelectorAll('.own-hint').length); k.end(); out.push(document.querySelectorAll('.own-hint').length);
    return out.join();
  });
  assert(r === 'dogfight.h.boost,,dogfight.h.paint,dogfight.h.roll,dogfight.h.wash,,1,0', r);
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
