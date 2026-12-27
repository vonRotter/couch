// What happens in the dive (src/scenes/solo/divefun.js): Tilda's race, the ink thief, the gulper in the trench, air
// bubbles. Played by simulated swimmers: a slow one wins the first race, only one who knows the water the last; the thief
// gives everything back when you find it and keeps it when you don't; the gulper can be made to laugh, and being
// swallowed only costs a little air.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 11, 18, 11, 0), save: (S) => { Object.assign(S.sea, { suit: true, flippers: true, tank: true, seaLamp: true, dives: 1 }); } });
await island(page, (I) => { I.today?.close?.(); if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; } I.startDive(); });
await page.waitForFunction(() => window.game.current?.constructor?.name === 'DiveScene' && !window.game.switching, null, { timeout: 30000 });
await page.evaluate(() => { window.game.loop = () => {}; });
await sim(page, 2);

// the tools the simulated swimmers use
await page.evaluate(() => {
  const C = window.game.current, D = C.diver, F = C.fun, inp = { x: 0, y: 0 };
  C.input = () => inp;
  let seed = 4711; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; // (the same swimmers every run)
  const T = window.T = { C, D, F, inp, tm: 0, L: [] };
  T.step = () => { C.time += 1 / 60; T.tm += 1 / 60; C.air = Math.max(C.air, 30); C.update(1 / 60); inp.aPressed = inp.bPressed = inp.cPressed = false; };
  T.put = (x, y) => { D.x = x; D.y = y; D.vx = D.vy = 0; T.L = []; T.tm = 0; inp.x = inp.y = 0; };
  T.steer = (tx, ty, lag) => { T.L.push([D.x, D.y]); while (T.L.length > lag * 60) T.L.shift(); const [x, y] = T.L[0], dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d); inp.x = (dx / d) * k; inp.y = (dy / d) * k; return d; };
  F.thief.state = 'no';
  // a swimmer who aims at the rings (off: how far beside, lag: sees late), and one who also knows the water (line)
  T.race = (level, kick, lag, off, line = false) => {
    F.save.race = level; C.turtle.position.set(-30, -5, -3); T.put(-31, -5); F.startRace();
    const R = F.race; let n = 0, i = -1;
    for (let k = 0; k < 3600 && F.race; k++) {
      if (window.game.offer) window.game.offer.answer('no');
      const r = R.rings[R.next];
      if (R.next !== i) { i = R.next; n = (rnd() - 0.5) * off; }
      if (r) {
        const from = R.rings[R.next - 1]?.x ?? R.way[0].x, via = line && R.way.find((p) => p.ring > R.next - 1 && p.ring < R.next && (p.x - D.x) * Math.sign(r.x - from) > 0.3);
        if (via) T.steer(via.x + Math.sign(r.x - from) * 0.4, via.y + n * 0.3, lag); else T.steer(r.x + r.d * 0.6, r.y + n, lag);
      } else inp.x = inp.y = 0;
      inp.aPressed = !!r && R.t > 0 && rnd() < kick;
      T.step();
    }
    return { won: !!R.won, next: R.next, miss: R.miss, t: R.t, why: R.why(), gone: !F.race, left: R.g.parent };
  };
  T.thief = (what) => {
    C.haul.clear(); C.bag('clam', 4); C.bag('seaweed', 2); C.kelps.forEach((k) => { k.picked = true; }); C.clams.forEach((k) => { k.picked = true; });
    F.thief = { state: 'wait' }; T.put(-30, -5); const seen = [], coins = C.coins; let low = 9;
    while (T.tm < 50 && F.thief.state !== 'done') {
      const K = F.thief; if (seen.at(-1) !== K.state) seen.push(K.state);
      low = Math.min(low, [...C.haul.values()].reduce((a, b) => a + b, 0));
      inp.x = inp.y = 0;
      if (what === 'net' && (K.state === 'sneak' || K.state === 'run')) { if (T.steer(K.x, K.y, 0.1) < 4 && Math.random() < 0.15) inp.bPressed = true; }
      if (K.state === 'pick' && what !== 'net') {
        const p = K.pots.find((q) => (what === 'find' ? q.i === K.in : q.i !== K.in && !q.open));
        if (p) { T.steer(p.x, p.y + 1.4, 0.05); if (Math.abs(p.x - D.x) < 0.4 && D.y - p.y < 3 && Math.random() < 0.1) inp.bPressed = true; }
      }
      T.step();
    }
    return { seen, low, end: [...C.haul.values()].reduce((a, b) => a + b, 0), coins: C.coins - coins, clean: !F.thief.g };
  };
});

await test("Tilda's races: a slow swimmer wins the first more often than not and hardly ever the last; one who knows the water wins every one more often than not", async () => {
  const r = await page.evaluate(() => {
    const n = (l, k, ...a) => Array.from({ length: k }, () => T.race(l, ...a)).filter((q) => q.won).length;
    return { slow0: n(0, 12, 0, 0.4, 2.3), slow5: n(5, 12, 0, 0.4, 2.3), good: [0, 1, 2, 3, 4, 5].map((l) => n(l, 6, 0.3, 0.12, 0.4, true)), still: (() => { const R = T.race(0, 0, 0.35, 99); return R.gone && !R.won && !R.left; })(), rings: T.C.scene.children.filter((o) => o.geometry?.type === 'TorusGeometry').length };
  });
  console.log('   ', JSON.stringify(r));
  assert(r.slow0 >= 6 && r.slow5 <= 2, 'slow: most of the first, hardly ever the last');
  assert(r.good[0] === 6 && r.good.every((n) => n >= 4), 'knows the water: all of the first, and most of each');
  assert(r.still && r.rings === 0, 'it always ends, and the rings go');
});

await test('the rules of the water: a missed ring pushes Tilda, a kick costs a breath, a stream carries, a whirl holds, and the air waits', async () => {
  const r = await page.evaluate(() => {
    const { C, D, F, inp } = T, begin = (l) => { F.save.race = l; C.turtle.position.set(-30, -5, -3); T.put(-31, -5); F.startRace(); const R = F.race; while (R.t < 0) T.step(); return R; };
    const run = (R, n, at, f) => { const s = R.s, x = D.x; for (let i = 0; i < n; i++) { if (at) { D.x = at[0]; D.y = at[1]; D.vx = D.vy = 0; } f?.(i); T.step(); } return { s: R.s - s, x: D.x - (at ? at[0] : x) }; };
    const out = {};
    let R = begin(0);
    const calm = run(R, 60).s; D.x = R.rings[0].x + 0.4; D.y = R.rings[0].y - 2.6; T.step(); // (past the first ring, under it)
    out.miss = R.miss; out.push = run(R, 60).s / calm;
    R.breath = 3; R.back = 0; let vx = []; inp.x = 1;
    for (let i = 0; i < 5; i++) { for (let k = 0; k < 30; k++) { D.x = R.rings[1].x - 3; D.y = -5; R.back = 0; T.step(); } const v = D.vx; inp.aPressed = true; T.step(); vx.push(D.vx - v > 1); }
    out.kicks = vx; inp.x = 0; R.end();
    R = begin(2); out.stream = run(R, 1, [R.streams[0].at[30].x, R.streams[0].at[30].y]).x; R.end();
    R = begin(3); out.whirl = run(R, 1, [R.whirls[0].x, R.whirls[0].y]).x; R.end();
    C.air = 50; const step = T.step; R = begin(0); C.air = 50; for (let i = 0; i < 120; i++) { C.time += 1 / 60; C.update(1 / 60); } out.air = C.air; R.end();
    // everybody swims at the same speed in a race, whatever they own
    const top = (v) => { const was = C.speed; C.speed = v; const q = begin(0); inp.x = 1; for (let i = 0; i < 40; i++) T.step(); const x = D.vx; q.end(); C.speed = was; inp.x = 0; return x; };
    out.slow = top(4.6); out.scooter = top(8.8);
    return out;
  });
  console.log('   ', JSON.stringify(r));
  assert(r.miss === 1 && r.push > 1.8, 'the miss gives Tilda a push you can see');
  assert(r.kicks.join() === 'true,true,true,false,false', 'three breaths, three kicks');
  assert(r.stream > 0.02 && r.whirl < -0.02, 'stream and whirl');
  assert(r.air === 50, 'the air waits');
  assert(Math.abs(r.slow - r.scooter) < 0.05, 'same speed for all');
});

await test('losing says what to do better, and never costs a race already won; "more time" is Tilda taking it easier', async () => {
  const r = await page.evaluate(async () => {
    const { C, D, F, inp } = T, said = []; const say = F.say; F.say = function (k, v, ms) { said.push([k, v]); return say.call(this, k, v, ms); };
    F.save.race = 3; const coins = C.coins, lost = T.race(3, 0, 0.3, 0.2), last = said.filter(([k]) => k === 'df.race.lost').at(-1);
    F.say = say;
    const secs = (R) => R.len / R.v; F.startRace(); const a = secs(F.race), P = C.players[0], A = await import('/src/core/assist.js'), s = A.settingsFor(P); F.race.end();
    const had = s.timing; s.timing = true; const wide = A.timingScale(P); F.startRace(); const b = secs(F.race); F.race.end(); s.timing = had;
    return { won: lost.won, why: lost.why, line: last?.[1], race: F.save.race, coins: C.coins - coins, a, b, wide };
  });
  console.log('   ', JSON.stringify(r));
  assert(!r.won && r.race === 3 && r.coins === 0, 'lost, and nothing taken');
  assert(r.why === 'df.race.why.whirl' && /whirl/i.test(r.line.why) && r.line.left > 0, 'straight through the whirls: it says so');
  assert(r.wide > 1 && r.b > r.a * 1.15, 'help is a setting');
});

await test('an old save with all six won: six pennants under the boat, and a course for every dive', async () => {
  const r = await page.evaluate(() => {
    const { C, F } = T, ids = new Set(), was = C.save.sea.dives; F.save.race = 6; F.showPennants(); const flags = F.flags.length, up = F.pennants.parent === C.boat;
    for (let i = 0; i < 6; i++) { C.save.sea.dives = 10 + i; F.startRace(); ids.add(F.race.def.id); F.race.end(); }
    C.save.sea.dives = was; F.save.race = 2; F.showPennants(); const two = F.flags.length; F.save.race = 0;
    return { flags, up, ids: ids.size, two };
  });
  assert(r.flags === 6 && r.up && r.ids === 6 && r.two === 2, JSON.stringify(r));
});

await test('nobody can start the race early, and it says who asks', async () => {
  const r = await page.evaluate(() => {
    const { C, D, F, inp } = T; F.save.race = 0; C.turtle.position.set(-30, -5, -3); T.put(-31, -5);
    const ask = C.nearest()?.text; F.startRace(); const x0 = D.x;
    for (let i = 0; i < 90; i++) { inp.x = 1; T.step(); }
    const moved = D.x - x0; F.race.finish(false); for (let i = 0; i < 100; i++) T.step();
    return { ask, moved, race: !!F.race };
  });
  assert(/Tilda/.test(r.ask) && r.moved < 2.6 && !r.race, JSON.stringify(r));
});

await test('the ink thief: comes for a full bag, hides in a pot, gives it all back when you find it', async () => {
  const r = await page.evaluate(() => T.thief('find'));
  for (const s of ['sneak', 'run', 'hide', 'shuffle', 'pick', 'bye']) assert(r.seen.includes(s), `${s}: ${r.seen}`);
  assert(r.low === 3 && r.end >= 6 && r.coins > 0 && r.clean, JSON.stringify(r));
});

await test('the wrong pots: it gets away with three things; a bubble net on the way in stops it', async () => {
  const r = await page.evaluate(() => ({ lost: T.thief('wrong'), net: T.thief('net') }));
  assert(r.lost.end === 3 && r.lost.coins === 0 && r.lost.clean, 'lost: ' + JSON.stringify(r.lost));
  assert(!r.net.seen.includes('pick') && r.net.end >= 6 && r.net.coins > 0, 'net: ' + JSON.stringify(r.net));
});

await test('the gulper: swallowed costs a little air and nothing else; dodge and tickle it three times and it is a friend', async () => {
  const r = await page.evaluate(() => {
    const { C, D, F, inp } = T, G = F.gulper; F.thief.state = 'no';
    T.put(-2, -26); const air = C.air = 90, bag = [...C.haul.values()].reduce((a, b) => a + b, 0); let ate = false;
    for (let i = 0; i < 1500 && !ate; i++) { inp.x = inp.y = 0; D.vx = D.vy = 0; T.step(); if (F.eaten > 0) ate = true; }
    const after = C.air; for (let i = 0; i < 90; i++) T.step();
    const out = { ate, lost: air - after, bag: [...C.haul.values()].reduce((a, b) => a + b, 0) === bag, seen: D.ch.group.visible, ending: C.ending };
    const coins = C.coins; Object.assign(G, { state: 'sleep', t: 0, tickles: 0 }); T.put(-2, -26); let lock = 0, way = 1;
    while (!G.calm && T.tm < 120) {
      inp.x = inp.y = 0;
      if (G.state === 'aim') { if (!lock && G.t > 0.58) { lock = T.tm; way = D.y > -26.4 ? -1 : 1; } } else if (G.state !== 'dash') lock = 0;
      if (lock && T.tm - lock > 0.3) inp.y = way;
      else if (G.state === 'dizzy') { if (T.steer(G.x, G.y, 0.05) < 4.5 && Math.random() < 0.05) inp.bPressed = true; }
      else if (D.y < -27.5) inp.y = 0.6; else if (D.y > -25) inp.y = -0.6;
      T.step();
    }
    return { ...out, calm: G.calm, secs: T.tm, coins: C.coins - coins, saved: C.save.sea.fun.gulp };
  });
  console.log('   ', JSON.stringify(r));
  assert(r.ate && r.lost < 40 && r.bag && r.seen && !r.ending, 'swallowed');
  assert(r.calm && r.coins >= 30 && r.saved === 1, 'friends');
});

await test('air bubbles give air, and the summary tells what you did', async () => {
  const r = await page.evaluate(() => {
    const { C, D, F } = T; T.put(-31, -6); C.air = 40; F.vents[1].t = 0; let top = 40;
    for (let i = 0; i < 240; i++) { D.x = -31; D.y = -6; D.vx = D.vy = 0; T.step(); top = Math.max(top, C.air); }
    C.endDive();
    return { top, text: C.hud.panel.textContent };
  });
  assert(r.top > 43, 'more air: ' + r.top);
  assert(/Tilda beaten/.test(r.text) && /Thief caught/.test(r.text) && /gulper laughed/.test(r.text), r.text);
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
