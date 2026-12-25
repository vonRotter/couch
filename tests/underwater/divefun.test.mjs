// What happens in the dive (src/scenes/solo/divefun.js): Tilda's race, the ink thief, the gulper in the trench, air
// bubbles. Played by simulated swimmers: a slow one wins the first race sometimes, only quick ones the last; the thief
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
  const T = window.T = { C, D, F, inp, tm: 0, L: [] };
  T.step = () => { C.time += 1 / 60; T.tm += 1 / 60; C.air = Math.max(C.air, 30); C.update(1 / 60); inp.aPressed = inp.bPressed = inp.cPressed = false; };
  T.put = (x, y) => { D.x = x; D.y = y; D.vx = D.vy = 0; T.L = []; T.tm = 0; inp.x = inp.y = 0; };
  T.steer = (tx, ty, lag) => { T.L.push([D.x, D.y]); while (T.L.length > lag * 60) T.L.shift(); const [x, y] = T.L[0], dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d); inp.x = (dx / d) * k; inp.y = (dy / d) * k; return d; };
  F.thief.state = 'no';
  T.race = (level, kick, lag, off) => {
    F.save.race = level; C.turtle.position.set(-30, -5, -3); T.put(-31, -5); F.startRace();
    const R = F.race; let n = 0, i = -1;
    for (let k = 0; k < 3600 && F.race; k++) {
      const r = R.rings[R.next];
      if (R.next !== i) { i = R.next; n = (Math.random() - 0.5) * off; }
      if (r) T.steer(r.x + R.dir * 0.6, r.y + n, lag); else inp.x = inp.y = 0;
      inp.aPressed = !!r && R.t > 0 && Math.random() < kick;
      T.step();
    }
    return { won: !!R.won, next: R.next, gone: !F.race };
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

await test("Tilda's race: a slow swimmer can win the first one, the last one asks for quick kicks and clean rings", async () => {
  const r = await page.evaluate(() => {
    const n = (l, ...a) => Array.from({ length: l === 5 && a[0] ? 24 : 6 }, () => T.race(l, ...a)).filter((q) => q.won).length;
    return { slow0: n(0, 0, 0.4, 2.3), slow5: n(5, 0, 0.4, 2.3), good0: n(0, 0.3, 0.12, 0.4), good5: n(5, 0.3, 0.12, 0.4), still: (() => { const R = T.race(0, 0, 0.35, 99); return R.gone; })(), rings: T.C.scene.children.filter((o) => o.geometry?.type === 'TorusGeometry').length };
  });
  console.log('   ', JSON.stringify(r));
  assert(r.slow0 >= 2 && r.slow5 < r.slow0 && r.slow5 <= 1, 'slow: some of the first, hardly ever the last');
  assert(r.good0 >= 5 && r.good5 >= 1, 'quick: the first, and now and then the last');
  assert(r.still && r.rings === 0, 'it always ends, and the rings go');
});

await test('nobody can start the race early, and it says who asks', async () => {
  const r = await page.evaluate(() => {
    const { C, D, F, inp } = T; F.save.race = 0; C.turtle.position.set(-30, -5, -3); T.put(-31, -5);
    const ask = C.nearest()?.text; F.startRace(); const x0 = D.x;
    for (let i = 0; i < 90; i++) { inp.x = 1; T.step(); }
    const moved = D.x - x0; F.raceOver(false); for (let i = 0; i < 100; i++) T.step();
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
