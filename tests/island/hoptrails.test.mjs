// Hop trails (src/scenes/solo/hops.js): medals, golden feathers that take time off, and your best run as a see-through bean.
// A simulated player with a real stick and jump button runs them.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 7, 2, 12, 0) });
const clear = () => island(page, (I) => { I.today?.close?.(); I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; });
await clear();
await page.evaluate(() => { window.game.loop = () => {}; window.game.offerAssist = () => false; });
await sim(page, 1);
await clear();
await page.evaluate(() => {
  const I = window.game.current, H = I.hops, P = I.player;
  /** Run a trail: lag = how long the player waits on each top; feathers = steer out for them; until = stop after so many seconds. */
  window.bot = (id, lag, feathers = false, until = 1e9) => {
    const tr = H.trails[id], old = I.input; let wait = 0, n = 0, ghost = false;
    if (!H.run) H.start(tr, null);
    const r = H.run;
    while (H.run === r && !r.done && n++ < 1500 && r.t < until) {
      const inp = { x: 0, y: 0, a: 0, b: 0, c: 0 };
      if (I.mode === 'walk') {
        const i = r.reached + 1, to = tr.pts[i + 1], f = feathers && i % 2 && tr.feathers[(i - 1) / 2], g = f && !f.got && P.air ? f : to;
        const dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz) || 1; let k = P.air && g === to ? Math.min(1, d * 2.2) : 1;
        if (!P.air) { wait += 1 / 60; if (wait < lag) k = 0; else if (Math.hypot(to.x - P.x, to.z - P.z) < 3) inp.aPressed = true; } else wait = 0;
        inp.x = dx / d * k; inp.y = -dz / d * k; inp.a = 1;
      }
      I.input = () => inp;
      window.game.simulate(1 / 60, 1 / 60);
      ghost ||= !!H.ghost?.visible;
    }
    I.input = old;
    return { done: r.done, time: r.time, t: r.t, feathers: r.feathers, falls: r.falls, ghost, rec: r.rec.length / 3, shown: tr.feathers.some((f) => f.g.visible) };
  };
});

const runs = {};
await test('a careful first run rings every bell: a bronze medal, no feathers yet, and the run is kept', async () => {
  for (const id of ['stumps', 'barrels', 'cliff']) {
    const r = await page.evaluate((id) => { const I = window.game.current, q = window.bot(id, 0.9); q.medal = I.save.hops.medal[id]; q.saved = I.save.hops.ghost[id].length / 3; q.pill = I.hops.el.textContent; I.hops.stop(true); return q; }, id);
    await clear();
    runs[id] = r;
    assert(r.done && r.feathers === 0 && !r.ghost && r.medal === 1 && r.saved === r.rec && r.rec > 60, `${id} ${JSON.stringify(r)}`);
  }
});

await test('the second time feathers hang over the hops: a player who steers for them gets half a second off each, on every trail', async () => {
  for (const id of ['stumps', 'barrels', 'cliff']) {
    const r = await page.evaluate((id) => { const I = window.game.current, c = I.save.coins, q = window.bot(id, 0.3, true); q.medal = I.save.hops.medal[id]; q.coins = I.save.coins - c; I.hops.stop(true); return q; }, id);
    await clear();
    assert(r.done && r.ghost && r.feathers >= 2 && Math.abs(r.time - (r.t - r.feathers / 2)) < 0.06 && r.medal >= 2 && r.coins >= 30 && r.time < runs[id].time, `${id} ${JSON.stringify(r)}`);
  }
});

await test('gold needs both speed and feathers on the first two trails; the best time and its run stay when you are slower', async () => {
  const r = await page.evaluate(() => {
    const I = window.game.current, S = I.save.hops; S.medal.stumps = 0; S.best.stumps = 9;
    const plain = window.bot('stumps', 0.3); const m1 = S.medal.stumps; I.hops.stop(true); I.mode = 'walk';
    const gold = window.bot('stumps', 0.12, true); const m2 = S.medal.stumps, best = S.best.stumps, ghost = JSON.stringify(S.ghost.stumps); I.hops.stop(true); I.mode = 'walk';
    const slow = window.bot('stumps', 0.6); const kept = S.best.stumps === best && JSON.stringify(S.ghost.stumps) === ghost && S.medal.stumps === 3; I.hops.stop(true);
    return { plain: plain.time, m1, gold: gold.time, m2, slow: slow.time, kept, next: I.hops.nextMedal('stumps', 5) };
  });
  await clear();
  assert(r.m1 === 2 && r.m2 === 3 && r.kept && /3\.6/.test(r.next), JSON.stringify(r));
});

await test('no ghost in a race, and no feathers or ghost left after a run is stopped', async () => {
  const r = await page.evaluate(() => {
    const I = window.game.current, H = I.hops, n = I.npc('pip'); n.sleep = n.inside = false;
    H.start(H.trails.stumps, 'pip'); const q = window.bot('stumps', 0.3, false, 1); H.stop(true); H.update(1 / 60);
    return { race: q.ghost, left: H.trails.stumps.feathers.some((f) => f.g.visible) || H.ghost.visible, busy: n.busy };
  });
  assert(!r.race && !r.left && !r.busy, JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
