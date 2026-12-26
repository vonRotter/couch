// Hide & Seek's places and tricks: a new place each round, the train, the lantern, the price of a wrong guess, listening,
// whistling, the detective who seeks when you play alone (he only knows what he can see and hear), and the found player's joke.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const start = async (page) => {
  await page.evaluate(() => window.game.startGame('hideseek'));
  await page.waitForFunction(() => window.game.current?.key === 'hideseek' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    window.game.tutorialCard?.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    k.state = 'play';
    window.stick = {};
    k.input = (p) => ({ x: 0, y: 0, aPressed: false, bPressed: false, cPressed: false, ...(p === k.players[0] ? window.stick : window.stick2 || {}) });
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    window.round = (r) => { k.timers.length = 0; k.scoresEl?.remove(); k.roundIdx = r - 1; k.nextRound(); window.stick = {}; window.stick2 = {}; window.run(16, () => k.phase === 'seek'); };
  });
};
const page = await open();
await hub(page, 1);
await start(page);

await test('alone: four rounds, by turns with the detective, in three places with their own props', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, out = []; for (let i = 0; i < 4; i++) { window.round(i); out.push(`${k.place.key}:${k.seeker.bot ? 'he' : 'me'}:${k.ents[0].props.length}:${new Set(k.decoys.map((d) => d.type)).size}`); } return { out, n: k.roundsTotal }; });
  assert(r.n === 4 && r.out.join() === 'garden:me:5:5,toys:he:5:5,museum:me:5:5,garden:he:5:5', JSON.stringify(r));
});

await test('no prop stands in a wall, on a box, in the way of the seeker, or on the train track', async () => {
  const bad = await page.evaluate(async () => { const { onTrack } = await import('/src/scenes/hideseek/places.js'); const k = window.game.current, out = []; for (let i = 0; i < 9; i++) { k.setPlace(i); if (k.decoys.length < 24) out.push(`${k.place.key} only ${k.decoys.length}`); for (const d of k.decoys) { if (!k.isFree(d.x, d.z, 0.5, { decoys: false })) out.push(`${k.place.key} ${d.x},${d.z}`); if (k.place.train && Math.abs(onTrack(d.x, d.z).off) < 1) out.push('track'); } } return out; });
  assert(!bad.length, bad.slice(0, 4).join(' | '));
});

await test('a wrong guess costs you two seconds', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.round(0); const t = k.seekLeft, d = k.decoys[0]; k.boingDecoy(d, k.seeker); return { lost: t - k.seekLeft, checked: d.checked }; });
  assert(Math.abs(r.lost - 2) < 0.01 && r.checked, JSON.stringify(r));
});

await test('listening says hot, warm, or cold, and then needs a rest', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, me = k.seeker, h = k.hiddenOnes(); return [2, 5, 10].map((d) => { for (const e of h) { e.x = me.x + d; e.z = me.z; } me.listenCd = 0; const w = k.listen(me); return [w, k.listen(me)]; }); });
  assert(r.map((o) => o[0]).join() === 'hot,warm,cold' && r.every((o) => o[1] == null), JSON.stringify(r));
});

await test('the train bumps whoever stands on the track, and shakes the props beside it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; window.round(1); const c = k.trainPos[0]; k.setDisguise(e, 0, 0); e.x = c.x; e.z = c.z; window.run(0.05); const away = Math.min(...k.trainPos.map((q) => Math.hypot(q.x - e.x, q.z - e.z)));
    const by = Math.max(...k.decoys.map((d) => k.shakeAt(d.x, d.z))); let shook = false; window.run(6, () => { shook ||= k.decoys.some((d) => Math.abs(d.g.rotation.z) > 0.04); return shook; }); return { away, by, shook, far: k.shakeAt(-11, 0) };
  });
  assert(r.away > 0.85 && r.shook && r.far === 0, JSON.stringify(r));
});

await test('the museum is dark, with a lantern at the seeker; the garden is bright again', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.round(2); window.run(0.2); const L = k.lantern, m = { sun: k.lights.sun.intensity, on: L.intensity > 0, d: Math.hypot(L.position.x - k.seeker.x, L.position.z - k.seeker.z) }; window.round(3); return { m, g: k.lights.sun.intensity, off: k.lantern.intensity }; });
  assert(r.m.sun < 0.5 && r.m.on && r.m.d < 1.2 && r.g > 1.5 && r.off === 0, JSON.stringify(r));
});

await test('a whistle gives a point and makes the props around it interesting', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, me = k.ents[0]; window.round(3); if (me.disguise < 0) k.setDisguise(me, 1, 0); me.whistleCd = 0; for (const d of k.decoys) d.susp = 0; k.whistle(me); k.whistle(me); const n = me.whistles, near = me.susp >= 1; const before = me.total; me.found = false; me.survived = 45; k.scoreRound(); return { n, near, pts: me.roundPts, up: me.total - before }; });
  assert(r.n === 1 && r.near && r.pts === 13 && r.up === 13, JSON.stringify(r));
});

await test('the detective: a hider who runs about is found far more often than one who sits still', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, me = k.ents[0], res = {};
    for (const mode of ['still', 'runs']) { let found = 0; for (let n = 0; n < 64; n++) { k.timers.length = 0; k.scoresEl?.remove(); k.roundIdx = 2; k.nextRound(); const d = k.decoys[n % 16]; window.stick = {}; window.run(16, () => k.phase === 'seek'); me.x = d.x + 1; me.z = d.z; k.setDisguise(me, d.type, 0); window.run(46, (s) => { if (mode === 'runs') window.stick = { x: Math.sin(s), y: Math.cos(s) }; return me.found || k.phase !== 'seek'; }); if (me.found) found++; } res[mode] = found; } return res;
  });
  // measured over 128 tries each: 73 % of the runners and 31 % of the still ones are found; 16 tries were too few to tell
  assert(r.runs >= r.still + 12 && r.still <= 52, JSON.stringify(r));
});

await test('five stars alone take everybody found and never being found', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; return [[2, 2], [2, 1], [0, 0], [1, 0]].map(([a, b]) => k.soloStars({ foundAll: a, safes: b })); });
  assert(r.join() === '5,4,2,3', r.join());
});
await test('no console errors, one player', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);

const two = await open();
await hub(two, 2);
await start(two);
await test('two players seek twice each; a found player can shake a prop near the seeker', async () => {
  const r = await two.evaluate(() => {
    const k = window.game.current; window.round(0); const sk = k.seeker, e = k.ents.find((o) => o.p && o !== sk); k.findHider(e, sk); window.run(2.5); if (e.p === k.players[0]) window.stick = { aPressed: true }; else window.stick2 = { aPressed: true }; window.run(0.1); return { n: k.roundsTotal, bots: k.seekers.some((s) => s.bot), out: e.role, shook: k.decoys.filter((d) => d.wobble > 0).length };
  });
  assert(r.n === 4 && !r.bots && r.out === 'out' && r.shook === 1, JSON.stringify(r));
});
await sim(two, 0.3);
await test('no console errors, two players', async () => { assert(!two.errors.length, two.errors.slice(0, 5).join('\n')); });
await close(two);
done();
