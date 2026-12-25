// Crystal Caves beyond the three caves: the way up can always be climbed, every cave hides a key and a chest, the
// camp's shop, what each piece of gear does, the goo, and a run from the last cave to the results.
import { open, close, sim, press, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const S = (fn, arg) => page.evaluate(`(${fn})(window.game.current, ${JSON.stringify(arg ?? null)})`);
const until = (js, ms = 15000) => page.waitForFunction(js, null, { timeout: ms });

await hub(page, 2);
await page.evaluate(() => window.game.startGame('cave', { seed: 11 }));
await until(() => window.game.current?.key === 'cave' && !window.game.switching);
await sim(page, 0.3);
await page.evaluate(() => window.game.tutorialCard?.answer('skip'));
await until(() => window.game.current.state === 'play');

await test('the way up: 60 shafts and every pair of pieces can be climbed without touching a danger', async () => {
  const r = await page.evaluate(async () => {
    const M = await import('/src/scenes/cavemore.js');
    const bad = [];
    for (let s = 0; s < 60; s++) if (!M.escapeLevel(s * 13 + 1)) bad.push(`seed ${s}`);
    for (let i = 0; i < M.CLIMBS.length; i++) for (let j = 0; j < M.CLIMBS.length; j++) if (i !== j && !M.escapeLevel(1, 2, [i, j])) bad.push(`${i} over ${j}`);
    return { bad, wide: M.CLIMBS.every((p) => p.length === 8 && p.every((r) => r.length === 16)) };
  });
  assert(!r.bad.length && r.wide, r.bad.join(', '));
});

await test('every cave has a key and a locked chest, reachable, apart, and never by the entrance', async () => {
  const r = await page.evaluate(async () => {
    const C = await import('/src/scenes/cave.js');
    const out = [];
    for (let d = 0; d < 3; d++) for (let s = 0; s < 10; s++) {
      const lv = C.generateCave(s * 17 + 5, d, 1);
      const q = C.caveQuery(lv, null, { safe: true }), seen = C.caveSearch(q, lv.entrance.r * lv.W + lv.entrance.c).seen;
      const ok = lv.key && lv.chest && seen[lv.key.r * lv.W + lv.key.c] && seen[lv.chest.r * lv.W + lv.chest.c]
        && Math.abs(lv.key.c - lv.chest.c) + Math.abs(lv.key.r - lv.chest.r) >= 8 && Math.abs(lv.key.c - lv.entrance.c) + Math.abs(lv.key.r - lv.entrance.r) >= 9;
      if (!ok) out.push(`${d}/${s}`);
    }
    return out;
  });
  assert(!r.length, r.join(' '));
});

await test('the chest stays shut without the key; with it, it opens and gives gear', async () => {
  await S((s) => { s.stopped = 1; const e = s.ents[0]; e.invuln = 99; s.ents[1].invuln = 99; s.bats = []; s.grumbles = []; s.plants = []; e.body.x = s.chest.x; e.body.y = s.chest.y; });
  await sim(page, 0.1);
  const a = await S((s) => ({ open: s.chest.open }));
  await S((s) => { const e = s.ents[0]; e.body.x = s.key3.x; e.body.y = s.key3.y; });
  await sim(page, 0.1);
  const b = await S((s) => ({ mine: s.key3.carrier === s.ents[0] }));
  await S((s) => { const e = s.ents[0]; e.body.x = s.chest.x; e.body.y = s.chest.y; });
  await sim(page, 0.1);
  const c = await S((s) => ({ open: s.chest.open, gear: s.ents[0].gear.size }));
  assert(!a.open && b.mine && c.open && c.gear === 1, JSON.stringify([a, b, c]));
});

await test('the camp: [B] buys what you can pay for, once, from your own gems; no ropes or bombs are thrown there', async () => {
  await S((s) => { s.buildDepth(1, 'camp'); for (const e of s.ents) { e.gear.clear(); e.purse = 100; } const k = s.stalls[0]; s.ents[0].body.x = k.x; });
  await sim(page, 0.3);
  const tags = await page.evaluate(() => document.querySelectorAll('.cave-tag').length);
  await press(page, 'KeyE');
  const a = await S((s) => ({ has: s.ents[0].gear.has(s.stalls[0].id), left: s.ents[0].purse, price: s.stalls[0].price, other: s.ents[1].purse, ropes: s.ents[0].ropes }));
  await press(page, 'KeyE');
  const b = await S((s) => s.ents[0].purse);
  await S((s) => { const e = s.ents[0]; e.purse = 5; e.body.x = s.stalls[1].x; });
  await sim(page, 0.2);
  await press(page, 'KeyE');
  const c = await S((s) => ({ no: !s.ents[0].gear.has(s.stalls[1].id), purse: s.ents[0].purse, ropes: s.ents[0].ropes }));
  assert(tags === 4 && a.has && a.left === 100 - a.price && a.other === 100 && b === a.left && c.no && c.purse === 5 && c.ropes === a.ropes, JSON.stringify([tags, a, b, c]));
});

await test('gear: boots jump higher, the umbrella floats, gloves cling, the hat takes one bump, a big heart is a fourth', async () => {
  const peak = async () => { await S((s) => { const b = s.ents[0].body; b.x = 5.5; b.y = s.bottomOf(8); b.vx = b.vy = 0; }); await sim(page, 0.1); return S((s) => { const e = s.ents[0]; const y0 = e.body.y; let top = 0; const inp = { x: 0, y: 0, a: true, b: false, c: false, aPressed: true }; for (let k = 0; k < 40; k++) { s.updateExplorer(e, 1 / 60, inp, e); inp.aPressed = false; top = Math.max(top, e.body.y - y0); } return top; }); };
  await S((s) => { s.ents[0].gear.clear(); s.ents[0].phys = s.ents[1].phys; });
  const plain = await peak();
  await S((s) => s.giveGear(s.ents[0], 'boots'));
  const high = await peak();
  const r = await S((s) => {
    const e = s.ents[0], b = e.body, inp = { x: 0, y: 0, a: true, b: false, c: false };
    s.giveGear(e, 'brolly');
    b.y = s.bottomOf(4); b.vy = -10; b.grounded = false;
    s.updateExplorer(e, 1 / 60, inp, e);
    const fall = b.vy;
    e.gear.delete('brolly'); s.giveGear(e, 'gloves');
    b.x = 2.31; b.y = s.bottomOf(5); b.vy = -9; b.vx = -2; b.grounded = false;
    s.updateExplorer(e, 1 / 60, { ...inp, x: -1, a: false }, e);
    const cling = b.vy;
    s.updateExplorer(e, 1 / 60, { ...inp, x: -1, aPressed: true }, e);
    const off = [b.vx, b.vy];
    s.giveGear(e, 'hat'); s.giveGear(e, 'heart');
    e.invuln = 0; const h0 = e.hearts; s.hurt(e, 1); const h1 = e.hearts; e.invuln = 0; s.hurt(e, 1); const h2 = e.hearts;
    return { fall, cling, off, h0, h1, h2 };
  });
  assert(high > plain + 0.9, `${plain} -> ${high}`);
  assert(r.fall > -4.5 && r.cling > -3 && r.off[0] > 4 && r.off[1] > 10, JSON.stringify(r));
  assert(r.h0 === 4 && r.h1 === 4 && r.h2 === 3, JSON.stringify(r));
});

await test('all ghosts in a cave: a new cave, and half of what each carried is gone', async () => {
  await S((s) => { s.buildDepth(1); for (const e of s.ents) { e.purse = 21; e.hearts = 1; e.invuln = 0; e.hatFresh = false; s.hurt(e, 1); } });
  for (let k = 0; k < 40 && (await S((s) => s.restarts)) === 0; k++) { await sim(page, 0.2); await page.waitForTimeout(40); }
  const r = await S((s) => ({ purse: s.ents.map((e) => e.purse), n: s.restarts, alive: s.ents.every((e) => e.state === 'play'), kind: s.kind, d: s.depth }));
  assert(r.n === 1 && r.alive && r.purse.every((p) => p === 10) && r.kind === 'cave' && r.d === 1, JSON.stringify(r));
});

await test('the last cave leads to the way up: the Heart wakes the goo, goo costs a heart and throws you up, the door ends the run', async () => {
  await S((s) => { s.restarts = 0; s.buildDepth(2); s.state = 'play'; for (const e of s.ents) { e.invuln = 99; s.enterExit(e); } });
  for (let k = 0; k < 60 && (await S((s) => s.kind)) !== 'escape'; k++) { await sim(page, 0.2); await page.waitForTimeout(40); }
  await sim(page, 0.3);
  const a = await S((s) => ({ kind: s.kind, on: s.tide.on, state: s.state, done: s.depthsDone }));
  await S((s) => { const e = s.ents[0]; e.body.x = s.heart3.x; });
  await sim(page, 0.2);
  const y0 = await S((s) => s.tide.y);
  await S((s) => { s.debrisT = 99; });
  await sim(page, 3);
  const b = await S((s) => ({ on: s.tide.on, y: s.tide.y, mine: s.heart3.carrier === s.ents[0] }));
  const c = await S((s) => { const e = s.ents[1]; e.state = 'play'; e.hearts = 3; e.invuln = 0; e.body.y = s.tide.y - 0.4; s.updateEscape(1 / 60); return { hearts: e.hearts, vy: e.body.vy }; });
  await S((s) => { for (const e of s.ents) { e.state = 'play'; s.enterExit(e); } });
  for (let k = 0; k < 60 && (await S((s) => s.state)) !== 'results'; k++) { await sim(page, 0.2); await page.waitForTimeout(40); }
  const d = await S((s) => s.state);
  assert(a.kind === 'escape' && !a.on && a.state === 'play' && a.done === 3, JSON.stringify(a));
  assert(b.on && b.mine && b.y > y0 + 1.5 && c.hearts === 2 && c.vy > 15 && d === 'results', JSON.stringify([y0, b, c, d]));
});

await test('no tags left behind, no console errors', async () => {
  const n = await page.evaluate(() => document.querySelectorAll('.cave-tag, .cave-tip').length);
  assert(n === 0 && !page.errors.length, `${n} ${page.errors.join('\n')}`);
});
await close(page);
done();
