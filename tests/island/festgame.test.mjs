// The festival games (src/scenes/solo/festgame.js): the host asks, things come down (or rise) by the rings, you and three
// villagers catch them, the seasons' twists, the prize once a day, and nobody is left behind.
import { open, close, startIsland, island, sim, at, setTime, press, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 7, 2, 12, 0) });
const clear = () => island(page, (I) => { I.today?.close?.(); I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; });
await clear();
await page.evaluate(() => { window.game.loop = () => {}; });
await sim(page, 1);
await clear();
await page.evaluate(() => {
  const I = window.game.current, F = I.festGame, P = I.player, S = I.save;
  const T = window.T = { I, F, P, S,
    begin: (f, wins = 0) => { if (F.run) F.stop(); F.G.wins = wins; I.mode = 'walk'; F.start(f); const r = F.run; r.count = 0.001; F.update(1 / 60); return r; },
    go: (s, fn) => { for (let i = 0; i < s * 60 && F.run; i++) { fn?.(F.run); F.update(1 / 60); } },
    /** No rivals, nothing new: only what the test drops, of this kind, at this place. */
    one: (r, kind, x, z) => { for (const v of r.rivals) { v.n.busy = false; } r.rivals = []; r.next = 1e9; r.gust = 1e9; const q = Math.random, sp = F.spot; Math.random = () => (kind === 2 ? 0 : kind === 1 ? 0.95 : 0.5); F.spot = () => ({ x, z }); F.drop(); Math.random = q; F.spot = sp; return r.things[r.things.length - 1]; } };
});

await test('the host of each festival asks at the end of the talk, other villagers do not; a yes starts it with three rivals', async () => {
  const r = await page.evaluate(() => {
    const { I, F } = T, was = I.seasons.festival, out = {};
    for (const [f, h] of [['plant', 'rosa'], ['beach', 'pip'], ['fair', 'hazel'], ['lanterns', 'bram']]) { I.seasons.festival = f; const l = F.askLine(I.npc(h)); out[f] = [l?.key, l?.choices.length, F.askLine(I.npc('hoot'))]; }
    I.seasons.festival = 'derby'; out.derby = F.askLine(I.npc('grumbleton'));
    I.seasons.festival = 'plant'; F.askLine(I.npc('rosa')).onChoice(1); F.update(1 / 60); const no = !!F.run; F.askLine(I.npc('rosa')).onChoice(0); F.update(1 / 60);
    out.no = no; out.run = F.run?.f; out.rivals = F.run?.rivals.length; out.first = F.run?.rivals[0].id; out.busy = F.run?.rivals.every((v) => v.n.busy); out.twice = F.askLine(I.npc('rosa')); out.tag = I.play.canTag(); { const n = F.run.rivals[0].n, P = I.player; P.x = n.x; P.z = n.z + 0.8; out.chat = !!I.interactions().b?.npc; }
    const ids = F.run.rivals.map((v) => v.n); F.stop(); out.free = ids.every((n) => !n.busy && !n.playMove); I.seasons.festival = was; return out;
  });
  for (const f of ['plant', 'beach', 'fair', 'lanterns']) assert(r[f][0] === `fg.ask.${f}` && r[f][1] === 2 && r[f][2] === null, `${f} ${JSON.stringify(r[f])}`);
  assert(r.derby === null && !r.no && r.run === 'plant' && r.rivals === 3 && r.first === 'rosa' && r.busy && r.twice === null && !r.tag && !r.chat && r.free, JSON.stringify(r));
});

await test('catching: one point, three for gold, minus two for a bee; a jump reaches what standing does not', async () => {
  const r = await page.evaluate(() => {
    const { P, F, begin, one, go } = T, out = {};
    for (const kind of [0, 1, 2]) { const q = begin('plant'); q.me = 4; P.x = 14; P.z = -1; P.fy = P.y = 0.05; one(q, kind, 14, -1); go(3); out[kind] = q.me - 4; }
    const high = (up) => { const q = begin('plant'); P.x = 14; P.z = -1; P.fy = 0.05 + up; const o = one(q, 0, 14, -1); o.y = 2.6; o.v = 0; F.update(1 / 60); return q.me; };
    out.stand = high(0); out.jump = high(1); P.fy = P.y; F.stop(); return out;
  });
  assert(r[0] === 1 && r[1] === 3 && r[2] === -2 && r.stand === 0 && r.jump === 1, JSON.stringify(r));
});

await test('the twists: wind carries things off, a beach ball bounces once more, a pumpkin rolls on, a lantern rises away', async () => {
  const r = await page.evaluate(() => {
    const { P, F, begin, one, go } = T, out = {}; P.x = 6; P.z = -9;
    // (the player is put aside after each start: it moves one who stands outside the ring to a chance spot inside, now and then right under what falls)
    let q = begin('plant'); P.x = 6; P.z = -9; let o = one(q, 0, 14, 0); q.wind = { t: 1.5, x: -1, z: 0 }; go(1.4); out.wind = { x: o.x, ring: o.ring.position.x };
    q = begin('beach'); P.x = 26; P.z = 34; o = one(q, 0, 18, 39); let hi = 0, low = false; for (let i = 0; i < 400 && q.things.length; i++) { F.update(1 / 60); if (o.bounced) { low = true; hi = Math.max(hi, o.y); } } out.beach = { low, hi, gone: !q.things.length };
    q = begin('fair'); P.x = 6; P.z = -9; o = one(q, 0, 14, 0); go(2.7); const roll = !!o.roll; let x = o.x, z = o.z, far = 0; go(1, () => { far += Math.hypot(o.x - x, o.z - z); x = o.x; z = o.z; }); out.fair = { roll, far }; go(3); out.fair.gone = !q.things.length;
    q = begin('lanterns'); P.x = 6; P.z = -9; o = one(q, 0, 14, 0); const y0 = o.y; go(2); out.lantern = { y0, y: o.y }; go(5); out.lantern.gone = !q.things.length; F.stop(); return out;
  });
  assert(r.wind.x < 12.5 && Math.abs(r.wind.x - r.wind.ring) < 0.01 && r.beach.low && r.beach.hi > 1.5 && r.beach.gone, JSON.stringify(r));
  assert(r.fair.roll && r.fair.far > 0.5 && r.fair.gone && r.lantern.y > r.lantern.y0 + 1 && r.lantern.gone, JSON.stringify(r));
});

await test('the villagers really play, and are quicker after your wins; a whole game ends by itself with nothing left over', async () => {
  const r = await page.evaluate(() => {
    const { P, F, S, I, begin, go } = T, kids = I.scene.children.length, all = (w) => { const q = begin('fair', w), v = q.rivals[0]; P.x = 12; P.z = 6; let pts = 0; go(60, (k) => { pts = k.rivals.reduce((a, b) => a + b.pts, 0); }); return { pts, speed: v.speed, lag: v.lag }; };
    const slow = all(0), quick = all(6); return { slow, quick, run: !!F.run, wins: S.fest.game.wins, left: I.scene.children.length - kids };
  });
  console.log('   ', JSON.stringify(r));
  // (nobody else to take them: the three get most of what comes down at any level; the level shows in how fast they are)
  assert(r.slow.pts > 20 && r.quick.pts > 20 && r.quick.speed > r.slow.speed + 2 && r.quick.speed < 6.2 && r.quick.lag < r.slow.lag / 2 && !r.run && r.left <= 0, JSON.stringify(r));
});

await test('a win counts and brings the prize once a day; walking far away stops the game; the menu pauses it', async () => {
  const r = await page.evaluate(() => {
    const { I, P, F, S, begin } = T, end = () => { const q = begin('beach'); F.G.wins = 0; q.me = 30; q.t = 0.001; const c = S.coins; F.update(1 / 60); return S.coins - c; };
    F.G.day = ''; const n = (id) => S.bag?.filter?.(Boolean).reduce((a, b) => a + (b.id === id ? b.n : 0), 0); const a = end(), wins = S.fest.game.wins, best = S.fest.game.best, b = end();
    const q = begin('plant'); I.mode = 'menu'; const t0 = q.t; F.update(1); const paused = q.t === t0; I.mode = 'walk'; P.x = 45; P.z = 20; F.update(1 / 60); return { a, b, wins, best, paused, run: !!F.run };
  });
  assert(r.a === 80 && r.b <= 30 && r.wins === 1 && r.best === 30 && r.paused && !r.run, JSON.stringify(r));
});

await test('for real: on Lantern Night you talk to Bram, say yes, and the game starts; its clock runs', async () => {
  const ms = await page.evaluate(async () => { const C = await import('/src/scenes/solo/calendar.js'); let d = C.dayIndex(new Date(2026, 6, 2, 12).getTime()); while (C.festivalOn(C.dayMs(d)) !== 'lanterns') d++; return C.dayMs(d) + 7 * 3600e3; });
  await setTime(page, ms);
  await sim(page, 4, 0.05);
  await clear();
  const near = await island(page, (I) => { const n = I.npc('bram'), P = I.player; P.x = n.x; P.z = n.z + 1.2; P.fx = 0; P.fz = -1; I.groundCheck(P, I.walkState); for (const o of I.npcs) if (o !== n && Math.hypot(o.x - n.x, o.z - n.z) < 5) o.x += 12; return { fest: I.seasons.festival, x: n.x, z: n.z }; });
  await sim(page, 0.1);
  const keys = [];
  for (let i = 0; i < 24; i++) {
    const q = await island(page, (I) => ({ mode: I.mode, run: !!I.festGame.run, key: I.dlg?.lines?.[I.dlg.i]?.key || null }));
    keys.push(q.key);
    if (q.run) break;
    await press(page, 'KeyE');
    await sim(page, 0.5, 0.05);
  }
  await sim(page, 6, 0.05);
  const r = await island(page, (I) => ({ f: I.festGame.run?.f, t: I.festGame.run?.t, mode: I.mode, pill: I.festGame.el.textContent, shown: I.festGame.el.style.display !== 'none' }));
  assert(near.fest === 'lanterns' && r.f === 'lanterns' && r.t < 44 && r.shown && /Bram/.test(r.pill), JSON.stringify({ near, keys, r }));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
