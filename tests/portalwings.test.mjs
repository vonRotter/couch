// Portal Pals: every room can be done by one player with `PAR` portals (the solver), and the solver's own solution works
// in the real game, walked by a robot with the stick and the two buttons; the vote, beams, burns, and gold stars.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';
import { ROOMS, PAR, WINGS } from '../src/scenes/portal/rooms.js';
import { solve } from './portal-solver.mjs';

const plans = ROOMS.map((r) => solve(r, { path: true }));
await test('the solver: all twelve rooms can be done, and par is the fewest portals', async () => {
  assert(ROOMS.length === 12 && WINGS.length === 3, 'rooms');
  plans.forEach((p, i) => assert(p && p.par === PAR[i], `room ${i}: ${JSON.stringify(p && { par: p.par })} is not ${PAR[i]}`));
  ROOMS.forEach((r, i) => assert(solve(r, { portals: false }) === null, `room ${i} needs no portals`));
});

const page = await open();
await hub(page, 1);
await page.evaluate(() => window.game.startGame('portal'));
await page.waitForFunction(() => window.game.current?.key === 'portal' && !window.game.switching, null, { timeout: 60000 });
await page.evaluate(() => {
  window.game.tutorialCard?.answer('skip');
  const k = window.game.current;
  window.game.ui.banner = () => Promise.resolve();
  window.game.ui.countdown = () => new Promise(() => {});
  window.stick = {};
  window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
  window.room = (i) => { k.loadRoom(i); k.state = 'play'; k.timers.length = 0; k.input = () => ({ x: 0, y: 0, a: false, b: false, c: false, ...window.stick }); window.stick = {}; };
  // walks a solution: every act is one step, one push, or one shot
  window.walk = (acts) => {
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], e = k.ents[0];
    const centre = (c, r, sec = 2) => { const p = k.cellPos(c, r); window.run(sec, () => { const dx = p.x - e.x, dz = p.z - e.z; if (Math.hypot(dx, dz) < 0.09 || e.exited) return true; window.stick = { x: Math.max(-1, Math.min(1, dx * 3)), y: Math.max(-1, Math.min(1, -dz * 3)) }; return false; }); window.stick = {}; window.run(0.05); };
    for (let i = 0; i < acts.length; i++) {
      const [kind, d, a, b] = acts[i], [dc, dr] = D[d] || [];
      if (e.exited) return 'out';
      if (kind === 'go') {
        const c = a % k.W, r = (a - c) / k.W, at = () => k.toCell(e.x, e.z);
        const ok = window.run(2.5, () => { const [x, y] = at(); if ((x === c && y === r) || e.exited) return true; window.stick = { x: dc, y: -dr }; return false; }) < 2.45; // (a moment for a door that is still opening)
        if (!ok) return `stuck at act ${i} ${JSON.stringify(acts[i])}, in cell ${at()} not ${c},${r}`;
        window.stick = {};
        centre(c, r, 1);
      } else if (kind === 'push') {
        const box = k.boxes[a], c = b % k.W, r = (b - c) / k.W, [x, y] = k.toCell(e.x, e.z);
        const ok = window.run(3, () => { if (box.c === c && box.r === r) return true; window.stick = { x: dc, y: -dr }; return false; }) < 2.95;
        if (!ok) return `crate stuck at act ${i} ${JSON.stringify(acts[i])}, crate ${box.c},${box.r} not ${c},${r}`;
        window.stick = {};
        window.run(0.25);
        if (Math.abs(box.c - x) + Math.abs(box.r - y) > 0) centre(x, y);
      } else if (kind === 'shoot') { const n = e.placed; e.dc = dc; e.dr = dr; window.stick = a ? { bPressed: true } : { aPressed: true }; window.run(1 / 60); window.stick = {}; if (window.run(2, () => e.placed > n) >= 1.98) return `no portal at act ${i} ${JSON.stringify(acts[i])}`; window.run(0.1); }
    }
    window.run(0.6);
    return e.exited ? 'out' : `not out, at ${k.toCell(e.x, e.z)}`;
  };
});

await test('free play starts with a vote for the wing', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, st = k.state, n = k.picker.options.filter((o) => o.value !== 'random').length; k.picker.onDone('all'); document.querySelector('.panel.picker')?.remove(); return { st, n, a: k.firstRoom, b: k.lastRoom }; });
  assert(r.st === 'vote' && r.n === 4 && r.a === 0 && r.b === 11, JSON.stringify(r));
});

for (let i = 0; i < ROOMS.length; i++) {
  await test(`room ${i + 1}: the solution works in the game, with a gold star`, async () => {
    const r = await page.evaluate(([i, acts]) => { const k = window.game.current; window.room(i); const how = window.walk(acts); const n = k.portalCount(); window.run(0.3); return { how, n, gold: k.golds[i] }; }, [i, plans[i].acts]);
    assert(r.how === 'out' && r.n === PAR[i] && r.gold, JSON.stringify(r));
  });
}

await test('a hot beam sends you back to the start; a crate stops it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; window.room(5); window.run(0.1); const p = k.cellPos(12, 2), home = k.cellPos(...k.spawnCells[0]); e.x = p.x; e.z = p.z; window.run(0.05); const back = Math.hypot(e.x - home.x, e.z - home.z) < 0.1;
    k.placeBox(k.boxes[0], 16, 2); window.run(0.05); e.x = p.x; e.z = p.z; window.run(0.2); return { back, safe: Math.abs(e.x - p.x) < 0.1 };
  });
  assert(r.back && r.safe, JSON.stringify(r));
});

await test('light goes through portals to the lamp, which opens the door as long as it is lit', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], out = []; window.room(4); window.run(0.2); out.push(k.doors[0].open); k.placePortal(e, 0, 17, 1, -1, 0); k.placePortal(e, 1, 0, 5, 1, 0); window.run(0.2); out.push(k.doors[0].open, k.beams.length); k.removePortal(e.slots[1]); window.run(0.2); out.push(k.doors[0].open); return out;
  });
  assert(r.join() === 'false,true,2,false', r.join());
});

await test('too many portals: no gold star; all rooms done: five stars with nine gold stars, else four', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, R = window.game.roster, add = R.addStars, out = []; window.room(0); k.ents[0].placed += 5; k.golds = {}; k.judgeRoom(); out.push(k.golds[0]);
    let stars = 0; R.addStars = (n) => { stars = n; }; for (const g of [9, 8]) { k.state = 'play'; k.golds = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, i < g])); k.end(); out.push(stars); } R.addStars = add; return out;
  });
  assert(r.join() === 'false,5,4', r.join());
});

await test('the story rooms: the first two, no vote', async () => {
  await page.evaluate(() => window.game.startGame('portal', { campaign: true, room: 0, rooms: 2 }));
  await page.waitForFunction(() => window.game.current?.key === 'portal' && window.game.current.campaign && !window.game.switching, null, { timeout: 60000 });
  const r = await page.evaluate(() => { const k = window.game.current; return { pick: !!k.picker, a: k.firstRoom, b: k.lastRoom, s: k.campaignStats() }; });
  assert(!r.pick && r.a === 0 && r.b === 1 && r.s.roomCount === 2, JSON.stringify(r));
});

await sim(page, 0.3);
await test('each wing is a place of its own, and somebody new is told the one button, the other button, and to walk through', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, grounds = [0, 4, 8].map((i) => { k.loadRoom(i); return k.around.group.children[1].material.color.getHexString(); });
    k.loadRoom(0); k.state = 'play'; const e = k.ents[0]; e.through = false;
    const out = [k.hintFor(e)]; e.slots[0] = {}; out.push(k.hintFor(e)); e.slots[1] = {}; out.push(k.hintFor(e)); e.through = true; out.push(k.hintFor(e)); e.slots = [null, null];
    return { places: new Set(grounds).size, hints: out.join() };
  });
  assert(r.places === 3 && r.hints === 'portal.h.0,portal.h.1,portal.h.go,', JSON.stringify(r));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
