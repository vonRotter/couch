// Party Mix in free play: last place picks, the golden round, and the Cake Dash at the end.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

let page = await open();
await hub(page, 3);
const begin = async (opts) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('party', o); }, opts);
  await page.waitForFunction(() => window.game.current?.key === 'party' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(async () => {
    window.game.tutorialCard?.answer('skip');
    const k = window.game.current;
    window.Finale = (await import('/src/scenes/party/finale.js')).FinaleRound;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    window.game.ui.wipe = (fn) => Promise.resolve(fn());
    window.none = { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false, stepX: 0, stepY: 0 };
    k.input = () => window.none;
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    // plays the Cake Dash: miss[i] = how often player i forgets
    window.dash = (miss) => { const f = k.round, m = new Map(); f.start(); k.state = 'play'; k.input = (p) => { const e = f.ents.find((q) => q.p === p), n = f.rows[e.row], out = { ...window.none }; if (!n || n.z - e.z > 4) return out; const key = `${p.name}${e.row}`; if (!m.has(key)) m.set(key, Math.random() < miss[e.i]); if (m.get(key)) return out; if (n.k === 'roll') out.aPressed = n.z - e.z < 2.2; else if (n.k === 'arch') out.b = true; else out.x = n.k === 'creamL' ? 1 : -1; return out; }; };
  });
};

await test('the player in last place picks the next round from three, and none comes twice', async () => {
  await begin({ size: 3 });
  const r = await page.evaluate(() => {
    const k = window.game.current, out = { state: k.state, offers: [], who: [], golden: [] };
    for (let n = 0; n < 3; n++) {
      k.players.forEach((p, i) => k.totals.set(p, n === 0 ? 0 : [[], [5, 1, 3], [2, 7, 9]][n][i]));
      k.panelEl?.remove(); k.round?.dispose(); k.round = null; k.index = n - 1; k.nextRound();
      out.who.push(k.players.indexOf(k.picker1)); out.golden.push(k.golden); out.offers.push(k.offer.map((R) => R.key));
      k.stateT = 1; k.input = (p) => (p === k.picker1 ? { ...window.none, stepX: 1 } : { ...window.none, stepX: -1, aPressed: true }); k.updatePick(1 / 60); const wait = k.state === 'pick' && k.offerAt === 2;
      k.input = (p) => (p === k.picker1 ? { ...window.none, aPressed: true } : window.none); k.updatePick(1 / 60); out.offers.at(-1).push(wait, k.round.constructor.key, k.state); k.input = () => window.none;
    }
    out.order = k.order.map((R) => R.key); return out;
  });
  assert(r.state === 'pick' && r.who[1] === 1 && r.who[2] === 0 && r.golden.join() === 'false,false,true', JSON.stringify(r));
  assert(r.offers.every((o) => o[3] === true && o[4] === o[2] && o[5] === 'howto') && r.order.length === 4 && r.order[3] === 'finale' && new Set(r.order).size === 4, JSON.stringify(r));
});

await test('the golden round gives double points', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; k.players.forEach((p) => k.totals.set(p, 0)); k.round.score = (p) => 5 - k.players.indexOf(p); k.round.detail = () => ''; k.roundOver(); return k.players.map((p) => k.totals.get(p)).join(); });
  assert(r === '8,6,4', r);
});

await test('points are a head start in the Cake Dash, and its winner wins the party', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; k.nextRound(); const f = k.round, start = f.ents.map((e) => Math.round(e.start)), name = f.constructor.key; k.panelEl?.remove(); window.dash([1, 0, 0.5]); let fin; k.finish = (o) => { fin = o; k.state = 'x'; }; const s = window.run(90, () => fin);
    return { name, start, s: Math.round(s), title: fin?.title, crown: fin?.rows.findIndex((q) => q.crown), two: k.players[1].name, places: f.ents.map((e) => e.place).join() };
  });
  assert(r.name === 'finale' && r.start[0] === 11 && r.start[2] === 0 && r.title.includes(r.two) && r.crown === 0 && r.places === '3,1,2', JSON.stringify(r));
});

await test('every hindrance can be passed and every one can be hit', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = {};
    for (const kind of ['roll', 'arch', 'creamL', 'creamR']) for (const act of ['none', 'jump', 'duck', 'left', 'right']) {
      const f = new window.Finale(k), e = f.ents[0]; f.rows = [{ z: 30, k: kind }]; e.z = 24; e.row = 0;
      k.input = (p) => ({ ...window.none, ...(p !== e.p ? {} : act === 'jump' ? { aPressed: 30 - e.z < 2.2 } : act === 'duck' ? { b: true } : act === 'left' ? { x: -1 } : act === 'right' ? { x: 1 } : {}) });
      for (let i = 0; i < 60; i++) f.update(1 / 60, true);
      if (!e.hits) (out[kind] ||= []).push(act); f.dispose();
    }
    return out;
  });
  assert(JSON.stringify(r) === '{"roll":["jump"],"arch":["duck"],"creamL":["right"],"creamR":["left"]}', JSON.stringify(r));
});

await test('story and school mixes keep their fixed rounds and have no finale', async () => {
  await begin({ campaign: true, rounds: ['keepy', 'tower'] });
  const r = await page.evaluate(() => { const k = window.game.current; return [k.order.map((R) => R.key).join(), k.state, k.golden]; });
  assert(r[0] === 'keepy,tower' && r[1] === 'howto' && r[2] === false, JSON.stringify(r));
});
const errors = [...page.errors];
await close(page);

page = await open();
await hub(page, 1);
await test('alone you race two grumbles: a clean run wins five stars, a poor one does not', async () => {
  const play = async (miss) => {
    await begin({ size: 1 });
    return page.evaluate((miss) => { const k = window.game.current; k.panelEl?.remove(); k.index = 0; k.nextRound(); k.panelEl?.remove(); window.dash([miss]); let fin; k.finish = (o) => { fin = o; k.state = 'x'; }; window.run(90, () => fin); return { stars: fin?.stars, n: k.round.ents.length }; }, miss);
  };
  const good = await play(0), bad = await play(1);
  assert(good.stars === 5 && good.n === 3 && bad.stars === 3, JSON.stringify([good, bad]));
});
await sim(page, 0.3);
await test('no console errors', async () => { assert(!errors.length && !page.errors.length, [...errors, ...page.errors].slice(0, 5).join('\n')); });
await close(page);
done();
