// Fishing and the café, the livelier parts: what each kind of fish does on the line, the gold line that counts double,
// nibbles, big ones and lengths; the café's gull, orders told by what is in them, right dishes in a row, and how it
// gets busier with the evenings; the last table (four ways to order), three complaints, the lanterns.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 11, 18, 12, 0), save: (S) => { S.cafe.repaired = true; S.sea.rod = true; S.sea.caught = 0; S.inv.push({ id: 'carrotSoup', n: 9 }, { id: 'omelette', n: 9 }, { id: 'sushi', n: 6 }, { id: 'rod', n: 1 }); } });
await island(page, (I) => { I.today?.close?.(); I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; });
await page.evaluate(() => {
  window.game.loop = () => {};
  const F = window.game.current.fishing, P = window.game.current.player, S = window.game.current.save;
  // hook a fish of this kind; big: a big one
  window.hook = (id, big = false) => { if (F.state) { F.card.style.display = 'none'; F.stop(); } const r = Math.random; S.sea.caught = big ? 9 : 0; Math.random = () => (big ? 0.05 : 0.5); F.start('pier', P.x + 2, P.z); F.fish = id; F.nibbles = []; F.state = 'bite'; F.t = 0; F.update({ aPressed: true }, 1 / 60); Math.random = r; return F.reel; };
  window.run = (secs, each) => { for (let i = 0; i < secs * 60; i++) { F.update({}, 1 / 60); each?.(F.reel); } };
});

await test('every fish has a length, and the ways of the fish do what they say', async () => {
  const r = await page.evaluate(async () => {
    const { FISH } = await import('/src/scenes/solo/sea.js'), out = { noCm: Object.keys(FISH).filter((id) => !FISH[id].cm), kinds: [...new Set(Object.values(FISH).map((f) => f.move))].length };
    const span = (id, get, secs = 6) => { hook(id); const v = []; run(secs, (R) => v.push(get(R))); return [Math.min(...v), Math.max(...v)]; };
    let last = null; const speeds = []; hook('tuna'); run(4, (R) => { if (last !== null) speeds.push(Math.abs(R.p - last)); last = R.p; });
    out.dash = Math.max(...speeds) / Math.max(1e-9, [...speeds].sort((a, b) => a - b)[Math.floor(speeds.length * 0.1)]);
    out.drift = span('carp', (R) => R.zc); out.puff = span('puffer', (R) => R.w); out.dark = span('lanternfish', (R) => R.light);
    const at = new Set(); let blink = 0; hook('salmon'); run(8, (R) => { at.add(R.zc.toFixed(3)); if (window.game.current.fishing.zoneEl.classList.contains('soon')) blink++; }); out.jump = at.size; out.blink = blink;
    hook('squid'); out.ink = !!document.querySelector('.isl-fish .cloud.ink'); hook('flounder'); out.sand = !!document.querySelector('.isl-fish .cloud:not(.ink)');
    out.inside = ['carp', 'icefish', 'puffer', 'sunfish', 'koi'].every((id) => { let ok = true; hook(id); run(12, (R) => { if (R.zc - R.w / 2 < -0.001 || R.zc + R.w / 2 > 1.001) ok = false; }); return ok; });
    return out;
  });
  assert(!r.noCm.length && r.kinds === 7, JSON.stringify(r));
  assert(r.dash > 2 && r.drift[1] - r.drift[0] > 0.2 && r.puff[1] > r.puff[0] * 2 && r.dark[0] === 0 && r.dark[1] === 1, JSON.stringify(r));
  assert(r.jump >= 4 && r.blink > 60 && r.ink && r.sand && r.inside, JSON.stringify(r));
});

await test('the gold line counts double, a big one asks one more and counts as two, the length is kept', async () => {
  const r = await page.evaluate(() => {
    const F = window.game.current.fishing, S = window.game.current.save, n = () => S.inv.filter((q) => q.id === 'mackerel').reduce((a, q) => a + q.n, 0);
    const hit = (R, off) => { R.p = R.zc + off * R.w; R.speed = 0; R.move = null; F.update({ aPressed: true }, 1 / 60); };
    let R = hook('mackerel'); const need = R.need; hit(R, 0); const gold = { hits: R.hits, st: F.state, n: n(), cm: S.sea.size.mackerel };
    R = hook('mackerel'); hit(R, 0.4); const plain = { hits: R.hits, st: F.state };
    R = hook('mackerel', true); const big = { big: R.big, need: R.need }; while (F.state === 'reel') hit(R, 0.4); big.n = n(); big.cm = S.sea.size.mackerel; big.card = F.card.textContent;
    F.card.style.display = 'none'; F.stop();
    return { need, gold, plain, big };
  });
  assert(r.need === 2 && r.gold.hits === 2 && r.gold.st === 'result' && r.gold.n === 1 && r.gold.cm > 20, JSON.stringify(r));
  assert(r.plain.hits === 1 && r.plain.st === 'reel', JSON.stringify(r));
  assert(r.big.big && r.big.need === 3 && r.big.n === 3 && r.big.cm > r.gold.cm && /counts as two/.test(r.big.card) && /biggest/.test(r.big.card), JSON.stringify(r));
});

await test('a nibble is not a bite: pulling then brings up nothing, waiting brings the bite', async () => {
  const r = await page.evaluate(() => {
    const F = window.game.current.fishing, P = window.game.current.player, U = window.game.ui, said = [], old = U.toast; U.toast = (s) => said.push(s);
    const cast = () => { F.start('pier', P.x + 2, P.z); for (let i = 0; i < 60 && F.state !== 'wait'; i++) F.update({}, 1 / 60); F.fish = 'tuna'; F.nibbles = [0.5]; F.wait = 2.5; };
    cast(); for (let i = 0; i < 36; i++) F.update({}, 1 / 60); F.update({ aPressed: true }, 1 / 60); const early = F.state;
    cast(); for (let i = 0; i < 160 && F.state === 'wait'; i++) F.update({}, 1 / 60); const later = F.state, fish = F.fish; F.stop(); U.toast = old;
    return { early, later, fish, said };
  });
  assert(r.early === null && /nibble/.test(r.said.join()) && r.later === 'bite' && r.fish === 'tuna', JSON.stringify(r));
});

const serve = (nights) => page.evaluate((nights) => {
  const I = window.game.current, C = I.cafe, S = I.save; if (C.svc) { C.summary(); C.finish(); } S.cafe.nights = nights; I.hud.setPanel(null); C.startService(); return { max: C.svc.max, patience: C.svc.patience, gullIn: C.svc.gullIn };
}, nights);

await test('the café gets busier with the evenings: calm the first time, more guests and less patience later', async () => {
  const a = await serve(0), b = await serve(12), c = await serve(60);
  assert(a.max === 6 && a.patience === 30 && a.gullIn > 1e6, 'first: ' + JSON.stringify(a));
  assert(b.max === 12 && b.patience === 21 && b.gullIn < 20 && c.max === 14 && c.patience === 21, JSON.stringify({ b, c }));
});

await test('right dishes in a row: the tips grow; a wrong dish starts the row again', async () => {
  await serve(0);
  const r = await page.evaluate(() => {
    const I = window.game.current, C = I.cafe, sv = C.svc, S = I.save, tips = []; sv.max = 99; sv.spawnT = 0;
    const next = (right) => {
      for (let i = 0; i < 900; i++) {
        window.game.simulate(1 / 20, 1 / 20);
        const k = sv.seats.findIndex((g) => g?.state === 'wait'); if (k < 0) continue;
        const g = sv.seats[k], stock = C.dishesInStock(); g.order = stock.includes('carrotSoup') ? 'carrotSoup' : stock[0]; g.regular = false; g.pat = g.full; g.who = null;
        sv.sel = k; sv.dish = stock.findIndex((d) => (d === g.order) === right); const c = S.coins; C.serve(); return S.coins - c;
      }
      return null;
    };
    for (let i = 0; i < 6; i++) tips.push(next(true));
    const row = sv.row; window.game.simulate(0.05, 0.05); const pill = sv.pill.textContent; next(false); return { tips, row, pill, after: sv.row };
  });
  assert(r.tips[1] === r.tips[0] && r.tips[2] > r.tips[1] && r.tips[5] > r.tips[2], 'growing: ' + r.tips);
  assert(r.row === 6 && /6 in a row/.test(r.pill) && r.after === 0, JSON.stringify(r));
});

await test('the gull: shoo it and it drops coins; leave it and it takes a dish nobody ordered', async () => {
  await serve(4);
  const r = await page.evaluate(() => {
    const I = window.game.current, C = I.cafe, sv = C.svc, S = I.save, go = (s) => window.game.simulate(s, 1 / 30), n = () => S.inv.filter((q) => ['carrotSoup', 'omelette', 'sushi'].includes(q.id)).reduce((a, q) => a + q.n, 0);
    sv.spawnT = 1e9; sv.guests = 1; const out = {};
    sv.gullIn = 0; go(1.8); out.st = sv.gull?.state; out.tag = sv.gull?.tag.textContent; const c = S.coins, d = n(); sv.sel = sv.gull.seat; C.serve(); out.coins = S.coins - c; out.kept = n() === d; go(2); out.gone = !sv.gull;
    sv.gullIn = 0; go(1.8); sv.sel = (sv.gull.seat + 1) % 3; go(6); out.took = d - n(); go(2); out.gone2 = !sv.gull;
    sv.guests = 0; sv.spawnT = 0; go(3); const g = sv.seats.find((q) => q); g.clue = true; g.state = 'wait'; g.sayT = 0; go(0.1); out.clue = g.tag.querySelectorAll('.clue svg, .clue img').length; out.says = g.tag.textContent;
    C.summary(); out.pills = document.querySelectorAll('.isl-cafepill').length; C.finish(); out.mode = I.mode;
    return out;
  });
  assert(r.st === 'sit' && /gull/i.test(r.tag) && r.coins === 12 && r.kept && r.gone, JSON.stringify(r));
  assert(r.took === 1 && r.gone2 && r.clue >= 1 && /Something with/.test(r.says) && r.pills === 0 && r.mode === 'walk', JSON.stringify(r));
});

/** An evening at the last table: after so many evenings, with so many of each dish. */
const evening = (nights, each = 9) => page.evaluate(async ([nights, each]) => {
  const I = window.game.current, C = I.cafe, S = I.save;
  if (C.svc) { C.svc.table = null; if (!C.svc.done) C.summary(); C.finish(); }
  S.inv = S.inv.filter((q) => !['carrotSoup', 'omelette', 'sushi', 'fishStew'].includes(q.id));
  ['carrotSoup', 'omelette', 'sushi', 'fishStew'].forEach((id) => { if (each) S.inv.push({ id, n: each }); });
  S.cafe.nights = nights; I.hud.setPanel(null); I.mode = 'walk'; C.startService();
  const v = C.svc; v.gullIn = 1e9;
  window.until = (f, secs = 40) => { for (let i = 0; i < secs * 20; i++) { if (f()) return true; window.game.simulate(1 / 40, 1 / 20); } return false; };
  window.right = () => { const g = v.seats.find((q) => q && !q.served); v.sel = g.seat; v.dish = C.dishesInStock().indexOf(g.order); C.serve(); return g; };
  window.wrong = () => { const g = v.seats.find((q) => q && !q.served); v.sel = g.seat; v.dish = C.dishesInStock().findIndex((d) => d !== g.order); C.serve(); return g; };
  window.toTable = () => { v.guests = v.max; for (const g of v.seats) if (g) g.state = 'out'; return window.until(() => v.table?.phase === 'serve'); };
  return { reserve: v.reserve };
}, [nights, each]);

await test('the last table: they say it once and the bubbles close; all three served, course by course, wins the evening, a bonus and a lantern', async () => {
  const a = await evening(0);
  const r = await page.evaluate(() => {
    const I = window.game.current, C = I.cafe, v = C.svc, S = I.save, out = { table: toTable(), kinds: v.table.kinds.join(), courses: v.table.courses };
    window.game.simulate(0.1, 1 / 20); out.closed = v.seats.map((g) => g.tag.textContent.includes('?')).join();
    out.differ = new Set(v.seats.map((g) => g.order)).size;
    const lamps = S.cafe.lamps || 0; right(); right(); out.mid = v.table.phase; right(); out.yum = v.table.phase;
    out.second = until(() => v.table.phase === 'serve' && v.table.course === 1); const c = S.coins; right(); right(); right(); const sold = S.coins - c;
    out.done = until(() => v.done); out.bonus = S.coins - c - sold; out.end = v.end; out.lamps = (S.cafe.lamps || 0) - lamps; out.hung = C.lampG.children.length > 0; out.text = document.querySelector('.isl-letter')?.textContent; return out;
  });
  assert(a.reserve === 6 && r.table && r.kinds === 'tell' && r.courses === 2 && r.closed === 'true,true,true' && r.differ === 3, JSON.stringify([a, r]));
  assert(r.mid === 'serve' && r.yum === 'yum' && r.second && r.done && r.end === 'won' && r.bonus === 40 && r.lamps === 1 && r.hung && /lantern/.test(r.text), JSON.stringify(r));
});

await test('three complaints close the café; a wrong dish makes them say it again; a table kept waiting leaves hungry', async () => {
  await evening(0);
  const r = await page.evaluate(() => {
    const C = window.game.current.cafe, v = C.svc, S = window.game.current.save, out = {}; toTable();
    const g = wrong(); out.again = g.open > 1 && v.bad === 1; wrong(); out.open = !v.end; const n = S.cafe.lamps || 0; wrong(); out.end = v.end;
    out.done = until(() => v.done); out.title = document.querySelector('.isl-panel h2, h2')?.textContent; out.lamps = (S.cafe.lamps || 0) - n; return out;
  });
  assert(r.again && r.open && r.end === 'lost' && r.done && r.lamps === 0, JSON.stringify(r));
  await evening(0);
  const h = await page.evaluate(() => { const v = window.game.current.cafe.svc; toTable(); right(); const ok = until(() => v.done, 60); return { ok, end: v.end, bad: v.bad }; });
  assert(h.ok && h.end === 'hungry' && h.bad === 0, JSON.stringify(h));
});

await test('closing the café yourself in the middle of the last table: everyone goes home, plate or not, and it is neither won nor lost', async () => {
  await evening(0);
  const r = await page.evaluate(() => {
    const C = window.game.current.cafe, v = C.svc, S = window.game.current.save, n = S.cafe.lamps || 0; toTable(); right();
    C.updateService({ x: 0, y: 0, bPressed: true }, 1 / 20); const done = until(() => v.done, 15);
    return { done, end: v.end, lamps: (S.cafe.lamps || 0) - n, title: document.querySelector('.isl-letter')?.previousElementSibling?.textContent };
  });
  assert(r.done && r.end === 'shut' && r.lamps === 0 && !/evening!|early/.test(r.title), JSON.stringify(r));
});

await test('the other evenings: seats are changed and the dish goes with the guest; plates go cold; one of them thinks again; two at once later', async () => {
  await evening(1);
  const swap = await page.evaluate(() => { const v = window.game.current.cafe.svc; let was = null; v.guests = v.max; for (const g of v.seats) if (g) g.state = 'out'; until(() => { if (v.table?.phase === 'tell') was = v.seats.map((g) => g.order).join(); return v.table?.phase === 'serve'; }); return { was, now: v.seats.map((g) => g.order).join(), seats: v.seats.map((g) => g.seat).join() }; });
  assert(swap.was && swap.was !== swap.now && swap.was.split(',').sort().join() === swap.now.split(',').sort().join() && swap.seats === '0,1,2', JSON.stringify(swap));
  await evening(2);
  const cold = await page.evaluate(() => { const v = window.game.current.cafe.svc; toTable(); right(); const left = v.table.cold; window.game.simulate(4.5, 1 / 20); window.game.simulate(4.5, 1 / 20); return { left, bad: v.bad, end: v.end }; });
  assert(cold.left > 4 && cold.bad === 1 && !cold.end, JSON.stringify(cold));
  await evening(3);
  const mind = await page.evaluate(() => { const v = window.game.current.cafe.svc; toTable(); const a = v.seats.map((g) => g.order); until(() => v.table.thought, 5); const b = v.seats.map((g) => g.order), k = b.findIndex((o, i) => o !== a[i]); return { n: b.filter((o, i) => o !== a[i]).length, open: v.seats[k]?.open > 1, pill: (window.game.simulate(0.05, 0.05), v.pill.textContent) }; });
  assert(mind.n === 1 && mind.open && /rather/.test(mind.pill), JSON.stringify(mind));
  const late = await page.evaluate(async () => { const { tableKind } = await import('/src/scenes/solo/cafetable.js'); return [6, 7, 8, 30].map((n) => tableKind(n).length).join(); });
  const three = await evening(12);
  assert(late === '2,2,2,2' && three.reserve === 9, `${late} ${JSON.stringify(three)}`);
});

await test('little food: no last table, and the card says how much to bring; an old save without lanterns is fine', async () => {
  await evening(0, 1);
  const r = await page.evaluate(() => { const I = window.game.current, C = I.cafe, v = C.svc, S = I.save; delete S.cafe.lamps; C.hangLamps(); const out = { reserve: v.reserve }; v.max = 1; until(() => v.seats.some((g) => g?.state === 'wait')); const k = v.seats.findIndex((g) => g); v.sel = k; v.dish = C.dishesInStock().indexOf(v.seats[k].order); C.serve(); out.done = until(() => v.done); out.text = document.querySelector('.isl-letter')?.textContent; C.finish(); return out; });
  assert(r.reserve === 0 && r.done && /at least 5/.test(r.text), JSON.stringify(r));
});

await test('the fishing tournament: Grumbleton is quicker after your wins, and the last 45 seconds count double for both', async () => {
  const r = await page.evaluate(() => {
    const I = window.game.current, T = I.tour, S = I.save, w = S.tour.wins, run = (wins) => { S.tour.wins = wins; T.start(); const q = T.run; for (let i = 0; i < 1700; i++) T.update(0.1); const out = { him: q.him, pace: q.pace, dbl: q.double }; const me = q.me; T.onFish('cod'); out.mine = q.me - me; T.run = null; return out; };
    const early = (() => { T.start(); T.onFish('cod'); const n = T.run.me; T.run = null; return n; })();
    const avg = (n) => { let s = 0; for (let i = 0; i < 12; i++) s += run(n).him; return s / 12; };
    const out = { early, one: run(0), fresh: avg(0), veteran: avg(6), pill: (() => { T.start(); T.run.t = 40; I.mode = 'walk'; T.update(0.1); const x = T.el.textContent; T.run = null; return x; })() };
    S.tour.wins = w; I.npc('grumbleton').busy = false; T.update(0); return out;
  });
  assert(r.early === 1 && r.one.dbl && r.one.mine === 2 && r.veteran > r.fresh * 1.3 && / x2/.test(r.pill), JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
