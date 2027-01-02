// Playing together (src/scenes/night/): sitting down and getting up, the shelf, and a game night: three boxes, last place
// chooses, points, the golden game, the Cake Dash, and the paper crown. With real keys, up to four keyboard players.
import { open, close, sim, press, test, assert, done } from './helper.mjs';
import { hub, pause, pick } from './games.mjs';

const page = await open();
const S = (fn, arg) => page.evaluate(([src, arg]) => (0, eval)(`(${src})`)(window.game.current, window.game, arg), [String(fn), arg]);
const stage = () => S((k) => k.stage);
const back = () => page.waitForFunction(() => window.game.current?.constructor?.name === 'NightScene' && !window.game.switching, null, { timeout: 30000 });
const into = (key) => page.waitForFunction((k) => window.game.current?.key === k && !window.game.switching, key, { timeout: 30000 });
const SHOT = process.env.SHOTS_DIR;
const shot = async (n) => { if (SHOT) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOT}/${n}.png` }); } };
/** The game that is on ends with this order (player numbers, best first), and everybody goes back to the couch. */
const ends = async (order) => {
  await S((k, G, order) => {
    G.tutorialCard?.answer('skip');
    const P = [...k.players], team = G.night.card.team;
    k.finish({ title: 'x', rows: order.map((i, n) => ({ css: P[i].css, name: P[i].name, value: String(9 - n), crown: team ? n < order.length / 2 : n === 0 })) });
  }, order);
  await sim(page, 1.5); await page.waitForTimeout(100);
  await S((k, G) => G.goHub(k.key));
  await back(); await sim(page, 0.5);
};

await test('sit down with a button, another colour, and get up again by holding one', async () => {
  await hub(page, 0);
  await press(page, 'Space'); await sim(page, 0.3);
  assert(await S((k) => k.players.length === 1 && k.seats.size === 1), 'the first one sits');
  await press(page, 'Enter'); await sim(page, 0.3);
  assert(await S((k) => k.players.length === 2), 'and the second');
  const c = await S((k) => k.players.map((p) => p.colorIndex).join());
  await press(page, 'ControlRight'); await sim(page, 0.2);
  assert(await S((k) => k.players.map((p) => p.colorIndex).join()) !== c && await S((k) => k.seats.size === 2 && new Set(k.players.map((p) => p.colorIndex)).size === 2), 'a colour nobody else has');
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftRight', bubbles: true })));
  await sim(page, 1.5);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftRight', bubbles: true })));
  assert(await S((k) => k.players.length === 1 && k.seats.size === 1), 'up again');
  await press(page, 'Space'); await sim(page, 0.2);
  assert(await stage() === 'couch', 'a game night needs two');
});

await test('the shelf: arrows find every game, and A starts it', async () => {
  await hub(page, 2);
  await press(page, 'KeyD'); await press(page, 'Space'); await sim(page, 0.5);
  assert(await stage() === 'shelf', await stage());
  await press(page, 'KeyD'); assert(await S((k) => k.index) === 1, 'to the right'); await press(page, 'KeyA');
  const walk = await S((k) => { const n = document.querySelectorAll('.nt-grid div').length, right = new Set(), down = new Set(); for (let i = 0; i < n; i++) { right.add(k.index); k.stepShelf(1, 0); } const home = k.index; for (let i = 0; i < 40; i++) { down.add(k.index); k.stepShelf(0, -1); } k.index = 0; k.show(); return { n, right: right.size, home, down: down.size }; });
  assert(walk.right === walk.n && walk.home === 0 && walk.down > 9, JSON.stringify(walk));
  await shot('shelf');
  await press(page, 'KeyS'); await sim(page, 0.05);
  const key = await S((k) => document.querySelector('.nt-grid .on').textContent);
  await press(page, 'Space');
  await page.waitForFunction(() => window.game.current?.key && !window.game.switching);
  const now = await page.evaluate(async () => (await import('/src/core/i18n.js')).t(`game.${window.game.current.key}`));
  assert(now === key, `${now} / ${key}`);
});

await test('points: places, ties, teams, big games, and the golden one; whoever is last chooses', async () => {
  const r = await page.evaluate(async () => {
    const { Series, places, LENGTHS, BIG } = await import('/src/scenes/night/series.js');
    const P = ['a', 'b', 'c', 'd'].map((css) => ({ css, name: css })), row = (css, value, crown = false) => ({ css, value, crown }), out = {};
    out.ties = places([row('a', 5, true), row('b', 5, true), row('c', 3), row('d', 3)]).join() + '/' + places([row('a', 9), row('b', 7), row('c', 7), row('d', 1)]).join();
    const N = new Series('normal', P), pts = () => P.map((p) => N.points.get(p)).join();
    const round = (card, rows) => { N.take(card); N.report({ key: card.key }, rows); N.count(); return pts(); };
    out.small = round({ key: 'party', round: 'tug' }, [row('b', 9, true), row('a', 5), row('d', 2), row('c', 1)]);
    out.chooser = N.chooser.name;
    out.team = round({ key: 'football', team: true, big: true }, [row('c', 2, true), row('d', 1, true), row('a', 1), row('b', 0)]);
    out.draw = round({ key: 'hockey', team: true, big: true }, P.map((p) => row(p.css, 1)));
    // one that was left from the menu: no points, and not one of the night's games
    const was = N.done; N.take({ key: 'kart', big: true }); out.left = N.count() === null && N.done === was;
    N.done = N.games - 1; out.golden = N.golden;
    const p0 = N.points.get(P[0]); round({ key: 'party', round: 'dig' }, [row('a', 9, true), row('b', 1), row('c', 0), row('d', 0)]); out.gold = N.points.get(P[0]) - p0; out.over = N.over;
    // somebody joins: with what the last one has
    const low = Math.min(...N.points.values()), E = { css: 'e', name: 'e' }; N.sync([...P, E]); out.late = N.points.get(E) === low;
    // a whole night's boxes: never one twice, and not too many big ones
    out.deck = Object.keys(LENGTHS).map((L) => { const M = new Series(L, P), all = []; while (!M.over) { const o = M.draw(); if (new Set(o.map((c) => c.round || c.key)).size !== 3) return 'twins'; const c = o.find((q) => q.big) || o[0]; M.take(c); M.report({ key: c.key }, P.map((p, i) => row(p.css, i, !i))); M.count(); all.push(c.round || c.key); } return `${new Set(all).size}/${M.big}`; }).join(' ');
    out.big = Object.keys(BIG).length;
    return out;
  });
  assert(r.ties === '1,1,3,3/1,2,2,4' && r.small === '3,4,1,2' && r.chooser === 'c' && r.team === '5,6,9,10' && r.draw === '9,10,13,14', JSON.stringify(r));
  assert(r.left && r.golden && r.gold === 8 && r.over && r.late && r.deck === '4/0 6/2 9/4', JSON.stringify(r));
});

const cards = await page.evaluate(async () => { const { BIG } = await import('/src/scenes/night/series.js'); return Object.keys(BIG); });
for (const key of cards) {
  await test(`${key}: starts at once on a game night (nothing to vote on), and gives points at the end`, async () => {
    await hub(page, 3);
    const e0 = page.errors.length;
    await page.evaluate(async (key) => {
      const { Series, BIG } = await import('/src/scenes/night/series.js'), G = window.game, N = G.night = new Series('long', G.roster.players);
      const c = N.take({ key, big: true, team: !!BIG[key].team, opts: BIG[key].opts?.() || {} });
      G.startGame(key, c.opts);
    }, key);
    await into(key);
    await S((k, G) => G.tutorialCard?.answer('skip'));
    await sim(page, 0.3);
    const asks = await S((k) => (k.picker && !['TeamPicker'].includes(k.picker.constructor.name) ? k.picker.constructor.name : ''));
    assert(!asks, `asks: ${asks}`);
    await page.waitForFunction(() => { const k = window.game.current; window.game.tutorialCard?.answer('skip'); window.game.simulate(0.1, 1 / 30); return !!k.players.length; });
    await ends([1, 0, 2]);
    const r = await S((k, G) => [k.stage, ...k.players.map((p) => G.night.points.get(p))].join());
    assert(/^scores,/.test(r) && r.split(',').slice(1).every((n) => +n > 0), r);
    assert(page.errors.length === e0, page.errors.slice(e0).join('\n'));
  });
}

await test('a short night from the couch to the crown, with keys', async () => {
  await hub(page, 3);
  await S((k, G) => { G.roster.progress.night = null; });
  await press(page, 'Space'); await sim(page, 0.5);
  assert(await stage() === 'length', await stage());
  await press(page, 'KeyA'); await press(page, 'Space'); await sim(page, 1.2);
  for (let g = 0; g < 4; g++) {
    const r = await S((k, G) => ({ stage: k.stage, who: k.players.indexOf(k.chooser), offer: G.night.offer.map((c) => c.round || c.key), at: k.index, golden: G.night.golden }));
    assert(r.stage === 'pick' && r.offer.length === 3 && r.golden === (g === 3), JSON.stringify(r));
    if (g > 0) assert(r.who === 2, `last place chooses: ${JSON.stringify(r)}`);
    if (g === 1) await shot('pick');
    const A = ['Space', 'Enter', 'KeyU'], R = ['KeyD', 'ArrowRight', 'KeyL'], other = (r.who + 1) % 3;
    await press(page, R[other]); await press(page, A[other]); await sim(page, 0.2);
    assert(await S((k) => k.index) === r.at && await stage() === 'pick', 'only the one who chooses, chooses');
    await press(page, R[r.who]); await sim(page, 0.1);
    assert(await S((k) => k.index) === 2, 'to the right');
    await press(page, A[r.who]);
    await into('party');
    assert(await S((k) => k.round.constructor.key) === r.offer[2], 'the box that was chosen');
    if (g === 1) { // left from the menu: no retry there, no points, and three new boxes
      const items = await pause(page);
      assert(items.includes('end') && !items.includes('retry'), items.join());
      await pick(page, 'end'); await back(); await sim(page, 1);
      assert(await S((k, G) => k.stage === 'pick' && G.night.done === 1), 'not counted');
      g--; await S((k, G) => { G.night.done = 1; }); // (again)
      await S((k) => { k.__left = true; });
      // the next time round it is played to its end
      const q = await S((k, G) => k.players.indexOf(k.chooser)); assert(q === 2, 'still last');
      await press(page, 'KeyU'); await into('party'); g++;
    }
    await ends([0, 1, 2]);
    if (g === 1) await shot('scores');
    assert(await stage() === 'scores', await stage());
    await press(page, 'Space'); await sim(page, 1);
  }
  assert(await stage() === 'finale', await stage());
  await shot('finale');
  await press(page, 'Space'); await into('party');
  const f = await S((k) => ({ key: k.round.constructor.key, z: k.round.ents.map((e) => +e.z.toFixed(1)) }));
  assert(f.key === 'finale' && f.z[0] > f.z[1] && f.z[1] > f.z[2] && f.z[2] === 0 && f.z[0] <= 16, JSON.stringify(f));
  // the last one wins the run, and with it the night
  await S((k) => { k.round.ents.forEach((e, i) => { e.place = [3, 2, 1][i]; }); k.endFinale(); });
  await sim(page, 1); await S((k, G) => G.goHub('party')); await back(); await sim(page, 2);
  const c = await S((k, G) => ({ stage: k.stage, win: k.players.indexOf(k.win), crowns: [...k.seats.values()].filter((s) => s.crown).length, saved: G.roster.progress.night, night: G.night }));
  assert(c.stage === 'crown' && c.win === 2 && c.crowns === 1 && Object.values(c.saved.wins)[0] === 1 && c.night === null, JSON.stringify(c));
  await shot('crown');
  await sim(page, 1); await press(page, 'Space'); await sim(page, 0.3);
  assert(await stage() === 'couch', await stage());
});

await test('a child who won wears the crown the next time too, until somebody else wins', async () => {
  const r = await page.evaluate(async () => {
    const P = await import('/src/core/profiles.js'), { crownNight } = await import('/src/scenes/night/champions.js'), G = window.game;
    const a = P.createProfile({ name: 'Ada', colorIndex: 1 }), b = P.createProfile({ name: 'Bo', colorIndex: 2 }), k = G.current;
    for (const p of [...k.players]) k.getUp(p);
    crownNight(G, { id: a.id, name: a.name, day: '2027-01-02' });
    k.join(G.input.get('kb0'), a); k.join(G.input.get('kb1'), b);
    const one = k.players.map((p) => !!k.seats.get(p).crown).join();
    for (const p of [...k.players]) k.getUp(p);
    crownNight(G, { id: b.id, name: b.name, day: '2027-01-03' });
    k.join(G.input.get('kb0'), a); k.join(G.input.get('kb1'), b);
    return [one, k.players.map((p) => !!k.seats.get(p).crown).join(), JSON.stringify(G.roster.progress.night.wins)];
  });
  assert(r[0] === 'true,false' && r[1] === 'false,true' && /"Ada":1,"Bo":1/.test(r[2]), r.join(' '));
});

await test('the menu: keep going, stop the night, home', async () => {
  await sim(page, 0.5);
  await press(page, 'Space'); await sim(page, 0.5); await press(page, 'Space'); await sim(page, 0.5);
  assert(await stage() === 'pick', await stage());
  await press(page, 'Escape'); await sim(page, 0.1);
  assert(await S((k) => k.menu?.rows.length === 4), 'four rows');
  await press(page, 'KeyS'); await press(page, 'KeyS'); await press(page, 'Space'); await sim(page, 0.3);
  assert(await stage() === 'couch' && await S((k, G) => !G.night), 'the night is over');
  await press(page, 'Escape'); await sim(page, 0.1); await press(page, 'KeyW'); await press(page, 'Space');
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'RoomScene' && !window.game.switching);
  assert(await page.evaluate(() => window.game.solo?.profile.name) === 'Ada', 'home as player 1');
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
