// The Cake Dash, and the short rounds in a row that the story and the school house play (the game night: night.test.mjs).
import { open, close, sim, test, assert, done } from './helper.mjs';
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

await test('points are a head start in the Cake Dash, and whoever is first at the candle wins', async () => {
  await page.evaluate(() => { const G = window.game, P = G.roster.players; G.night = { card: { key: 'party', finale: true }, points: new Map([[P[0], 30], [P[1], 12], [P[2], 10]]), report() {}, sync() {} }; });
  await begin({ rounds: ['finale'] });
  const r = await page.evaluate(() => {
    const k = window.game.current, f = k.round, start = f.ents.map((e) => +e.start.toFixed(1)); k.panelEl?.remove(); window.dash([1, 0, 0.5]); let fin; k.finish = (o) => { fin = o; k.state = 'x'; }; const s = window.run(90, () => fin);
    return { name: f.constructor.key, start, s: Math.round(s), title: fin?.title, crown: fin?.rows.findIndex((q) => q.crown), two: k.players[1].name, places: f.ents.map((e) => e.place).join(), rows: fin?.rows.map((q) => q.place).join() };
  });
  assert(r.name === 'finale' && r.start.join() === '16,2.6,0' && r.title.includes(r.two) && r.crown === 0 && r.places === '3,1,2' && r.rows === '1,2,3', JSON.stringify(r));
  await page.evaluate(() => { window.game.night = null; });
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

await test('story and school play their own rounds, one after the other', async () => {
  await begin({ campaign: true, rounds: ['keepy', 'tower'] });
  const r = await page.evaluate(() => { const k = window.game.current; return [k.order.map((R) => R.key).join(), k.state]; });
  assert(r[0] === 'keepy,tower' && r[1] === 'howto', JSON.stringify(r));
});
const errors = [...page.errors];
await close(page);

page = await open();
await hub(page, 1);
await test('alone you race two grumbles: a clean run wins five stars, a poor one does not', async () => {
  const play = async (miss) => {
    await begin({ rounds: ['finale'] });
    return page.evaluate((miss) => { const k = window.game.current; k.panelEl?.remove(); window.dash([miss]); let fin; k.finish = (o) => { fin = o; k.state = 'x'; }; window.run(90, () => fin); return { stars: fin?.stars, n: k.round.ents.length }; }, miss);
  };
  const good = await play(0), bad = await play(1);
  assert(good.stars === 5 && good.n === 3 && bad.stars === 3, JSON.stringify([good, bad]));
});
await sim(page, 0.3);
await test('no console errors', async () => { assert(!errors.length && !page.errors.length, [...errors, ...page.errors].slice(0, 5).join('\n')); });
await close(page);
done();
