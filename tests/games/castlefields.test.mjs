// Knights & Builders, Versus: the three battlefields, boom berries, and the Big Grumble.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 2);
const wait = () => page.waitForFunction(() => window.game.current?.key === 'castle' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
const at = async (field, bots = 0) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('castle', o); }, { mode: 'versus', length: 150, field });
  await wait();
  await page.evaluate((bots) => {
    window.game.tutorialCard?.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve(); window.game.ui.countdown = () => new Promise(() => {});
    document.querySelectorAll('.panel').forEach((e) => e.remove());
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    k.picker = null;
    for (const team of [0, 1]) for (let i = 0; i < bots; i++) k.ents.push(k.makeEnt(null, team, i));
    k.ents.forEach((e) => k.setClass(e, 'knight')); k.placeEnts(); window.keys = {}; k.input = (p) => window.keys[k.players.indexOf(p)] || null;
    k.state = 'play'; k.onStart(); k.buildLeft = 0; window.run(0.1); k.crateT = 999;
    window.none = { x: 0, y: 0, a: false, b: false, c: false, aPressed: false, bPressed: false, cPressed: false };
  }, bots);
};

await test('the vote leads to the chosen battlefield, and the next match goes to another', async () => {
  await page.evaluate(() => { window.old = window.game.current; window.game.startGame('castle'); });
  await wait();
  const n = await page.evaluate(() => { const k = window.game.current; document.querySelectorAll('.panel.picker').forEach((e) => e.remove()); k.picker.onDone('versus'); const n = k.picker.options.map((o) => o.value).join(); window.old = k; k.picker.onDone('gorge'); return n; });
  await wait();
  const r = await page.evaluate(() => { const k = window.game.current; return [k.field, k.picker?.options.map((o) => o.value).join(), k.retryOptions().field]; });
  assert(n === 'hills,gorge,tower,random' && r[0] === 'gorge' && r[1].startsWith('90,150') && r[2] === 'tower', JSON.stringify([n, r]));
});

await test('from castle to castle on foot on every battlefield, and the map is the same for both sides', async () => {
  for (const f of ['hills', 'gorge', 'tower']) {
    await at(f);
    const r = await page.evaluate(() => {
      const k = window.game.current, a = k.ents[0]; let uneven = 0; for (let c = 0; c < 28; c++) for (let q = 0; q < 24; q++) if (k.tileAt(c, q) !== k.tileAt(55 - c, q)) uneven++;
      k.ents[1].body.x = 26.5; k.flags[1].homeX = 999; k.flags[1].x = 999; k.giant = null; k.timeLeft = 140; a.body.x = -17; let stop = 0, last = a.body.x;
      const s = window.run(30, () => { if (a.body.x - last < 0.01) stop++; else stop = 0; last = a.body.x; window.keys[0] = { ...window.none, x: 1, a: stop > 2 && stop < 26, aPressed: stop === 3 || stop === 40 }; if (stop > 60) stop = 0; return a.body.x > 17; });
      window.keys = {}; return { uneven, s: Math.round(s), x: +a.body.x.toFixed(1) };
    });
    assert(!r.uneven && r.x > 16.9, `${f} ${JSON.stringify(r)}`);
  }
});

await test('the river takes you home, and a flag that falls in goes home too', async () => {
  await at('gorge');
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0], f = k.flags[1]; e.body.x = 0; e.body.y = 6; f.state = 'carried'; f.carrier = e; e.carrying = f; window.run(1.5); return { st: e.state, flag: f.state }; });
  assert(r.st === 'bubble' && r.flag === 'home', JSON.stringify(r));
});

await test('under the tower a tunnel leads all the way through', async () => {
  await at('tower');
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; e.body.x = -15.5; e.body.y = 3; window.keys[0] = { ...window.none, x: 1 }; window.run(8); window.keys = {}; return { x: e.body.x, y: e.body.y }; });
  assert(r.x > 14 && r.y < 4, JSON.stringify(r));
});

await test('a crate comes down in the middle; [B] throws the berry and does nothing else', async () => {
  await at('hills');
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], foe = k.ents[1], out = {}; foe.body.x = 20; e.body.x = 0.5; e.body.y = 10; k.dropCrate(0.5); window.run(8, () => e.berries); out.got = e.berries;
    let swings = 0; const sw = k.swing.bind(k); k.swing = (...a) => { swings++; sw(...a); }; e.facing = 1; window.keys[0] = { ...window.none, b: true, bPressed: true }; window.run(1 / 60); window.keys[0] = { ...window.none, b: true }; window.run(0.3); window.keys[0] = null; window.run(0.1); out.left = e.berries; out.fly = k.berries.length; out.swings = swings; out.charging = !!e.charging;
    window.run(3); out.after = k.berries.length; e.berries = 0; window.keys[0] = { ...window.none, b: true, bPressed: true }; window.run(1 / 60); window.keys[0] = null; window.run(0.1); out.sword = swings; return out;
  });
  assert(r.got === 2 && r.left === 1 && r.fly === 1 && r.swings === 0 && !r.charging && r.after === 0 && r.sword === 1, JSON.stringify(r));
});

await test('a berry takes a wood wall down, hurts a stone one, bonks a foe and lifts its thrower; never the flag stone', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], foe = k.ents[1], out = {}, tile = (c, q) => k.tileAt(c, q); const boom = (x, y) => { const b = { owner: e, x, y, vx: 0, vy: 0, t: 0, g: k.berryMesh() }; k.berries.push(b); k.boom(b); };
    e.body.x = -10; for (const q of [7, 8, 9]) k.setTile(11, q, 4, 1); boom(-16, 8.5); out.wood = [7, 8, 9].map((q) => tile(11, q)).join(); const wall = tile(46, 9); boom(17.5, 9.5); out.stone = [wall, tile(46, 9)]; boom(17.5, 9.5); out.stone.push(tile(46, 9));
    foe.state = 'play'; foe.invuln = 0; foe.body.x = 10; foe.body.y = 9; boom(9.2, 9.6); out.foe = foe.state; e.state = 'play'; e.body.x = 0; e.body.y = 10; e.body.vy = 0; boom(0, 10.3); out.up = e.body.vy > 15 && e.state === 'play'; boom(-23.5, 7.3); out.base = tile(4, 6); return out;
  });
  assert(r.wood === '0,0,0' && r.stone.join() === '3,3,0' && r.foe === 'bubble' && r.up && r.base === 10, JSON.stringify(r));
});

await test('the Big Grumble marches on the leaders; only they can turn him, and at the flag he throws it out', async () => {
  for (const f of ['hills', 'gorge', 'tower']) {
    await at(f);
    const r = await page.evaluate(() => {
      const k = window.game.current, out = {}; k.score = [0, 2]; k.timeLeft = 59; k.crateT = 999; k.ents.forEach((e, i) => { e.body.x = i ? 26.5 : -26.5; }); window.run(3); const q = k.giant; out.foe = q.foe; const x = q.x; window.run(3); out.walks = q.x > x + 1;
      k.ents[0].team === 0 && k.hitGiant(k.ents[0], 9); out.no = q.foe; k.hitGiant({ team: 1 }, 1); window.run(0.5); k.hitGiant({ team: 1 }, 9); out.turned = q.foe; window.run(2.5); k.hitGiant({ team: 0 }, 9); out.back = q.foe; k.timeLeft = 90;
      let thrown = false; const s = window.run(60, () => { if (k.flags[1].state === 'dropped') thrown = true; return thrown; }); out.thrown = thrown; out.s = Math.round(s); window.run(1.5); out.out = k.flags[1].x < 17.5; return out;
    });
    assert(r.foe === 1 && r.walks && r.no === 1 && r.turned === 0 && r.back === 1 && r.thrown && r.out, `${f} ${JSON.stringify(r)}`);
  }
});

await test('guards mend the bridge instead of walking into the river', async () => {
  await at('gorge', 2);
  const r = await page.evaluate(() => { const k = window.game.current; for (let c = 24; c < 32; c++) k.setTile(c, 8, 0, -1); k.timeLeft = 140; k.ents.filter((e) => e.bot).forEach((e) => { e.mode = 'raid'; e.modeT = 999; }); let wet = 0; const b = k.toBubble.bind(k); k.toBubble = (e) => { if (e.bot && k.inWater(e.body.x, e.body.y)) wet++; b(e); }; window.run(40); let gaps = 0; for (let c = 22; c < 34; c++) if (!k.tileAt(c, 8)) gaps++; return { wet, gaps }; });
  assert(r.gaps <= 2 && r.wet <= 3, JSON.stringify(r));
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
