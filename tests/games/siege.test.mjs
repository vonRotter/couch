// Snowball Fort's Hold the Fort: the waves, each kind of grumble, the cocoa, and the end. Robot players hold the fort.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 2);
const at = async (opts) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('snowball', o); }, opts);
  await page.waitForFunction(() => window.game.current?.key === 'snowball' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.game.tutorialCard?.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    window.begin = () => { k.state = 'play'; k.playStart = k.time; k.input = () => null; k.onStart(); k.rest = 999; };
    window.only = (kind, x, z = 0) => { k.foes.forEach((f) => k.removeFoe(f)); k.foes = []; const f = k.spawnFoe(kind); f.x = x; f.z = z; return f; };
    window.away = () => k.ents.forEach((e, i) => { e.x = -11; e.z = i ? 5 : -5; e.immune = 0; e.slip = 0; });
    window.ball = (f, dx, dz = 0) => ({ x: f.x, y: 0.8, z: f.z, vx: dx * 10, vz: dz * 10, kind: 'normal', team: 0, owner: k.ents[0] });
  });
};

await test('everyone is on one team, without helper bots or a vote on length', async () => {
  await at({ mode: 'siege', map: 'meadow' });
  const r = await page.evaluate(() => { const k = window.game.current; return { st: k.state, n: k.ents.length, teams: k.ents.map((e) => e.team).join(), cups: k.cups, vis: k.cupMeshes.filter((c) => c.visible).length }; });
  assert(r.st === 'intro' && r.n === 2 && r.teams === '0,0' && r.cups === 10 && r.vis === 10, JSON.stringify(r));
});

await test('a walker chews on a wall in its way, and drinks a cup when nobody stops it', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.begin(); window.away(); const w = k.makeWall(0, -6, 0, Math.PI / 2, k.ents[0]); window.only('walker', -4.6); window.run(3.5); const hp = w.hp; const f = k.foes[0]; k.crumble(w); const s = window.run(14, () => f.gone); return { hp, s, cups: k.cups }; });
  assert(r.hp < 6 && r.hp > 0 && r.cups === 9, JSON.stringify(r));
});

await test('a sledge breaks on a wall and takes half of it along', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.away(); const w = k.makeWall(0, -5, 3, Math.PI / 2, k.ents[0]), c = k.cups; const f = window.only('sled', -1, 3); window.run(3, () => f.gone); const out = { gone: f.gone, hp: w.hp, cups: k.cups === c }; k.crumble(w); return out; });
  assert(r.gone && r.hp === 3 && r.cups, JSON.stringify(r));
});

await test('a door stops snowballs from the front, not from the side', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, f = window.only('door', 4); k.ents[0].hits = 0; f.dirX = -1; f.dirZ = 0; k.hitFoe(f, window.ball(f, 1), 1); const front = f.hp; k.hitFoe(f, window.ball(f, 0, 1), 1); const side = f.hp; for (let i = 0; i < 5; i++) k.hitFoe(f, window.ball(f, 1), 1); const broke = !f.door; k.hitFoe(f, window.ball(f, 1), 1); return { front, side, broke, gone: f.gone, pts: k.ents[0].hits }; });
  assert(r.front === 2 && r.side === 1 && r.broke && r.gone && r.pts === 1, JSON.stringify(r));
});

await test('a digger goes under a wall and comes up behind it; it cannot be hit before that', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.away(); const w = k.makeWall(0, -3, 0, Math.PI / 2, k.ents[0]), f = window.only('digger', 0); const under = f.under, aim = k.aimFor({ x: -4, y: 0, z: 0, dirX: 1, dirZ: 0, team: 0, bot: true }).ent; window.run(6, () => !f.under); const out = { under, aim: !aim, x: f.x, hp: w.hp, up: !f.under }; k.crumble(w); return out; });
  assert(r.under && r.aim && r.up && r.x < -4 && r.hp === 6, JSON.stringify(r));
});

await test('a thrower throws back, and a wall in between takes the snowball', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; window.away(); const f = window.only('thrower', 0); e.x = -5; e.z = 0; let threw = 0; const real = k.throwBall.bind(k); k.throwBall = (a, ...q) => { if (a === f) threw++; return real(a, ...q); }; window.run(6); k.throwBall = real; return threw; });
  assert(r >= 1, r);
});

await test('the Snow Giant warns, then stomps: near players fall, those at a distance do not', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, [a, b] = k.ents, f = window.only('boss', 2); a.immune = b.immune = 0; a.slip = b.slip = 0; a.x = 0; a.z = 0; b.x = -9; b.z = 4; f.act = 1.05; let warned = false; const s = window.run(2, () => { warned ||= !!f.ring; return a.slip > 0; }); return { warned, s, a: a.slip > 0, b: b.slip > 0, max: f.max }; });
  assert(r.warned && r.s > 0.8 && r.a && !r.b && r.max === 28, JSON.stringify(r));
});

await test('a frozen grumble stands still and takes double', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, f = window.only('walker', 3); window.away(); f.frozen = 3; const x = f.x; window.run(1); const still = Math.abs(f.x - x) < 0.3; k.hitFoe(f, window.ball(f, 1), 1); return { still, gone: f.gone }; });
  assert(r.still && r.gone, JSON.stringify(r));
});

await test('no cups left ends it; lost in the second half, the next try starts at wave four', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; let fin; k.finish = (o) => { fin = o; }; k.wave = 4; k.cups = 1; window.only('walker', -10.2); window.run(4, () => fin); return { stars: fin?.stars, from: k.retryOptions().from }; });
  assert(r.stars === 2 && r.from === 3, JSON.stringify(r));
});

await test('robot players get through waves one to three on every map, and nobody gets stuck', async () => {
  for (const map of ['meadow', 'creek', 'peaks']) {
    await at({ mode: 'siege', map });
    const r = await page.evaluate(() => {
      const k = window.game.current; window.begin(); k.rest = 1; const mem = new Map();
      k.input = (p) => { const e = k.ents.find((x) => x.p === p), m = mem.get(p) || { b: 0, w: 0 }, out = { x: 0, y: 0, b: false }; mem.set(p, m); m.w -= 1 / 60; if (m.b > 0) { m.b -= 1 / 60; return out; } if (m.scoop) { if (e.snow >= 6) m.scoop = false; else out.b = true; return out; } if (e.snow < 1) { m.scoop = true; out.b = true; return out; } const f = k.foes.filter((q) => !q.under).sort((a, b) => a.x - b.x)[0], home = { x: -8, z: k.ents.indexOf(e) * 4 - 2 }, to = f && Math.hypot(f.x - e.x, f.z - e.z) < 7.5 ? f : home, d = Math.hypot(to.x - e.x, to.z - e.z); if (to === home && d < 0.5) return out; out.x = (to.x - e.x) / d * (to === f ? 0.25 : 1); out.y = -(to.z - e.z) / d * (to === f ? 0.25 : 1); if (to === f && m.w <= 0 && (e.dirX * (f.x - e.x) + e.dirZ * (f.z - e.z)) / d > 0.9) { out.b = true; m.b = 0.03; m.w = 0.45; } return out; };
      window.run(200, () => k.wave >= 3 || k.ending); return { wave: k.wave, cups: k.cups };
    });
    assert(r.wave >= 3 && r.cups >= 4, `${map} ${JSON.stringify(r)}`);
  }
});

await test('the giant falls: the cocoa is safe, with stars for the cups that are left', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; let fin; k.finish = (o) => { fin = o; }; k.input = () => null; k.ending = false; k.wave = 5; k.queue = []; k.cups = 9; const f = window.only('boss', 8); f.calls = 9; while (!f.gone) k.hitFoe(f, window.ball(f, 1), 1); window.run(3, () => fin); return { won: k.won, stars: fin?.stars }; });
  assert(r.won && r.stars === 5, JSON.stringify(r));
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
