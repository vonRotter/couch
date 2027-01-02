// The Golden Bean campaign (castle/): every level has its own look and can be started, the horn, and the Duke's
// wagon in the finale: what stops it, when it can be hit, that it opens the way, and a player with real keys beats it.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { alone } from './games.mjs';

const page = await open();
await alone(page);
const S = (fn, arg) => page.evaluate(`(${fn})(window.game.current, ${JSON.stringify(arg ?? null)})`);
async function level(i) {
  await page.evaluate((i) => window.game.startGame('castle', { mode: 'campaign', level: i }), i);
  await page.waitForFunction((i) => window.game.current?.levelIndex === i && !window.game.switching, i);
  await sim(page, 0.3);
  await page.evaluate(() => window.game.tutorialCard?.answer('skip'));
  await page.waitForFunction(() => window.game.current.state === 'play', null, { timeout: 20000 });
}

await test('seven levels, seven looks', async () => {
  const seen = new Set();
  for (let i = 0; i < 7; i++) { await level(i); await sim(page, 1); seen.add(await S((s) => s.look.sky.join() + s.look.grass)); }
  assert(seen.size === 7, [...seen].join(' | '));
  assert(!page.errors.length, page.errors.join('\n'));
});

await test('the horn fills with bonks; up + [B] blows it: the troopers run and stand their ground, then it is empty', async () => {
  await level(0);
  await sim(page, 6);
  const a = await S((s) => { for (let k = 0; k < 4; k++) s.fillHorn(0.25); const tr = s.troopers.activeList[0]; tr.x0 = tr.body.x; return { horn: s.horn, vx: tr.body.vx }; });
  await page.keyboard.down('KeyW'); await sim(page, 0.05); await page.keyboard.down('KeyE'); await sim(page, 0.1); await page.keyboard.up('KeyE'); await page.keyboard.up('KeyW'); await sim(page, 0.6);
  const b = await S((s) => { const tr = s.troopers.list.find((x) => x.state === 'march'); const h = tr?.hits; const k = tr && s.troopers.knock(tr, 1); return { rally: s.rallyT, horn: s.horn, vx: Math.max(...s.troopers.activeList.map((x) => x.body.vx)), stood: k && tr.hits === h && tr.state === 'march' }; });
  assert(a.horn === 1 && b.rally > 7 && b.horn === 0 && b.vx > 3.4 && b.stood, JSON.stringify([a, b]));
});

const arena = (js) => S(`(s) => { const d = s.siege.duke, e = s.heroes[0]; e.invuln = 0; ${js} }`);

await test('the wagon: swords bounce off until it crashes; one block stops it at first, later two; his own wall stops him too', async () => {
  await level(6);
  await arena('s.grumbles.list = []; s.grumbles.sallies = []; s.troopers.toSpawn = 0; s.troopers.list = []; s.checkpoint = s.tents.length - 1; e.body.x = d.x0 + 6; e.body.y = 7; s.camX = d.x0 + 12;');
  await sim(page, 2.5);
  const a = await arena('const hp = d.hp; d.hit(1, e); return { state: d.state, same: d.hp === hp };');
  // one block, first phase
  const go = (n, hp) => arena(`d.hp = d.max * ${hp}; d.x = d.x1 - 6; d.dir = -1; d.v = 0; d.pillows = []; for (let r = 7; r < 7 + ${n}; r++) s.map.set(d.x0 + 8, r, 4, 0); e.body.x = d.x0 + 6.5; e.body.y = 7; e.invuln = 9; d.struck = new Set(); d.go('charge');`);
  await go(1, 1); await sim(page, 1.6);
  const b = await arena('const hp = d.hp; d.hit(1, e); return { state: d.state, hurt: d.hp < hp, gone: s.map.at(d.x0 + 8, 7) === 0 };');
  await go(1, 0.6); await sim(page, 1.4);
  const c = await arena('return d.state;');
  await go(2, 0.6); await sim(page, 1.6);
  const e = await arena('return d.state;');
  await arena("d.x = d.x1 - 8; d.dir = 1; d.v = 0; d.go('charge');"); await sim(page, 1);
  const f = await arena('return d.state;');
  assert(a.state !== 'dizzy' && a.same, JSON.stringify(a));
  assert(b.state === 'dizzy' && b.hurt && b.gone && c !== 'dizzy' && e === 'dizzy' && f === 'dizzy', JSON.stringify([b, c, e, f]));
});

await test('a player with a keyboard beats the Duke, and the gate to the keep opens', async () => {
  await level(6);
  await arena('s.grumbles.list = []; s.grumbles.sallies = []; s.troopers.toSpawn = 0; s.troopers.list = []; s.checkpoint = s.tents.length - 1; e.body.x = d.x0 + 4; e.body.y = 7; s.camX = d.x0 + 12;');
  const r = await page.evaluate(async () => {
    let seed = 11; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // (the same fight every time: no real frames in between, either)
    const G = window.game, s = G.current, d = s.siege.duke, e = s.heroes[0], b = e.body, down = new Set();
    const key = (code, on) => { if (on === down.has(code)) return; on ? down.add(code) : down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
    let t = 0, bonked = 0, was = e.state, k = 0;
    while (t < 240 && !d.beaten) {
      const dx = d.x - b.x, dir = Math.sign(dx) || 1, far = Math.abs(dx);
      let L = 0, R = 0, U = 0, Q = 0, E = 0;
      k++;
      if (d.state === 'dizzy') { if (far > 2.4) dir > 0 ? (R = 1) : (L = 1); else E = k % 8 < 3; if (e.facing !== dir) dir > 0 ? (R = 1) : (L = 1); } else if (d.state === 'windup' || d.state === 'charge') {
        const c = Math.floor(b.x + dir * 0.9), n = d.wall(c) || d.wall(c + dir);
        if (n < d.need) { dir > 0 ? (R = 1) : (L = 1); U = n; Q = k % 6 < 3; if (e.facing === dir && !n) { L = R = 0; } }
      } else if (d.state === 'lob') { const p = d.pillows.find((q) => Math.abs(q.tx - b.x) < 2); if (p) (b.x > p.tx && b.x < d.x1 - 3) || b.x < d.x0 + 3 ? (R = 1) : (L = 1); else if (far < 7) { if (b.x > d.x0 + 3 && dx > 0) L = 1; else if (dx < 0 && b.x < d.x1 - 3) R = 1; } } else if (d.state === 'wait') R = 1;
      const g = s.grumbles.list.find((q) => q.state === 'play' && Math.abs(q.body.x - b.x) < 1.7);
      if (g && d.state !== 'dizzy') { E = k % 8 < 3; if (Math.sign(g.body.x - b.x) !== e.facing) g.body.x > b.x ? (R = 1) : (L = 1); }
      key('KeyA', !!L); key('KeyD', !!R); key('KeyW', !!U); key('KeyQ', !!Q); key('KeyE', !!E);
      G.simulate(1 / 30, 1 / 30); t += 1 / 30;
      if (e.state === 'bubble' && was !== 'bubble') bonked++;
      was = e.state;
    }
    for (const c of [...down]) key(c, false);
    return { t: Math.round(t), beaten: d.beaten, gate: d.gate.open, bonked, hp: d.hp };
  });
  console.log(`   (measured: ${JSON.stringify(r)})`);
  assert(r.beaten && r.gate && r.t > 20, JSON.stringify(r));
  await sim(page, 2);
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
