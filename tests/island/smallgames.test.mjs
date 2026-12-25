// The island's small games (src/scenes/solo/games.js): skipping stones with taps and buoys, the kite's ring of wind, stars and
// gull, Mumble's frogs and dashes, and Pip's snowballs (rings, the huge one, the rolling one).
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 12, 2, 12, 0) });
const clear = () => island(page, (I) => { I.today?.close?.(); I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; });
await clear();
await page.evaluate(() => { window.game.loop = () => {}; });
await sim(page, 1);
await clear();
await page.evaluate(() => {
  const I = window.game.current, g = I.games, S = I.save, dt = 1 / 60;
  window.game.offerAssist = () => false;
  let wait = [];
  I.later = (s, fn) => { wait.push([s, fn]); };
  const tick = () => { g.t += dt; const now = wait; wait = []; for (const q of now) if ((q[0] -= dt) > 0) wait.push(q); else q[1](); };
  const inp = (o = {}) => ({ x: 0, y: 0, ...o });
  /** One throw with the power right in the middle; tap(f) says when to press. Returns the skips. */
  const throwOne = (tap, aim = null, buoys = false) => {
    g.startSkip(); const c = g.cur; let n = 0, f = null;
    if (!buoys) for (const b of c.buoys) b.x = 999;
    if (aim) aim(c);
    while (c.phase === 'aim' && n++ < 900) { const p = (Math.sin((c.t + dt) * 2.6 - Math.PI / 2) + 1) / 2; g.updateSkip(inp({ bPressed: c.wait <= 0 && Math.abs(p - 0.81) < 0.02 }), dt); tick(); }
    f = c.fly; const base = f.skips; c.throws = 1;
    while (g.cur && n++ < 9000) { g.updateSkip(inp({ bPressed: c.phase === 'fly' && f.i > 0 && f.tap === null && !!tap?.(f) }), dt); tick(); }
    return { base, skips: c.best, mode: I.mode, left: c.buoys.filter((b) => b.g.parent).length, cam: I.camOffset };
  };
  window.T = { I, g, S, dt, tick, inp, throwOne };
});

await test('skipping stones: a press as the stone touches the water keeps it going, too early does not, one try a skip', async () => {
  const r = await page.evaluate(() => ({ none: T.throwOne(null), good: T.throwOne((f) => f.k > 0.93), early: T.throwOne((f) => f.k > 0.2) }));
  assert(r.none.skips === r.none.base && r.none.base >= 5, JSON.stringify(r));
  assert(r.good.skips >= 15 && r.good.skips <= 25 && r.early.skips === r.early.base, JSON.stringify(r));
  assert(r.good.mode === 'walk' && r.good.left === 0 && r.good.cam === null, JSON.stringify(r));
});

await test('on the last skip a press saves the throw once; a buoy gives two more; the record is kept', async () => {
  const r = await page.evaluate(() => {
    T.S.games.skipBest = 0;
    const saved = T.throwOne((f) => f.i === f.skips && f.k > 0.93);
    const rec = T.S.games.skipBest;
    const bell = T.throwOne(null, (c) => { const b = c.buoys[0], P = T.I.player; b.x = P.x + Math.sin(c.base) * 8; b.z = P.z + Math.cos(c.base) * 8; }, false);
    return { saved, rec, bell };
  });
  assert(r.saved.skips === r.saved.base + 1 && r.rec === r.saved.skips && r.bell.skips === r.bell.base + 2, JSON.stringify(r));
});

await test('the kite: a second in the ring is a point, a star two; the gull comes with the second kite and knocks it down', async () => {
  const r = await page.evaluate(() => {
    const { g, S, I, dt, inp, tick } = T, spot = (c) => { const p = c.rings[0].position, P = I.player; return [p.x - P.x, (p.y - P.fy - 2.6) / 0.8]; };
    const fly = (best, f) => { S.games.kiteBest = best; g.startKite(); const c = g.cur; f(c); return c; };
    let c = fly(0, (k) => { k.st.t = -99; for (let i = 0; i < 600; i++) { if (i) [k.kx, k.ky] = spot(k); g.updateKite(inp(), dt); } }); const ring = { wind: c.wind, pts: g.kitePoints(c), gull: c.gull.visible };
    c.st.t = 0; g.updateKite(inp(), dt); const far = Math.hypot(...spot(c).map((v, i) => v - [c.st.x, c.st.y][i])); c.kx = c.st.x; c.ky = c.st.y; const w = Math.round(c.wind); g.updateKite(inp(), dt); const star = { far, n: c.stars, more: g.kitePoints(c) - w }; g.endKite();
    c = fly(0, () => {}); star.near = 9; for (let i = 0; i < 400; i++) { c.t = 25; c.ph += 0.37; c.st.on = false; c.st.t = 0; c.kx = -99; g.updateKite(inp(), dt); const p = c.rings[0].position, P = I.player; star.near = Math.min(star.near, Math.hypot(p.x - P.x - c.st.x, (p.y - P.fy - 2.6) / 0.8 - c.st.y)); } g.endKite();
    c = fly(30, (k) => { k.g.t = 0; }); let stun = 0; for (let i = 0; i < 300 && !stun; i++) { if (c.g.on) c.ky = c.g.y; c.kx = 0; g.updateKite(inp(), dt); stun = c.stun; } const gull = { stun, level: c.level, color: c.level };
    c.t = 0.001; c.wind = 36; c.stars = 0; g.updateKite(inp(), dt); tick(); return { ring, star, gull, end: { best: S.games.kiteBest, mode: I.mode, parts: !!c.parts.parent } };
  });
  assert(r.ring.wind > 9.5 && r.ring.pts === 10 && !r.ring.gull && r.star.far > 1.25 && r.star.near > 1.7 && r.star.n === 1 && r.star.more >= 2, JSON.stringify(r));
  assert(r.gull.stun > 0.5 && r.gull.level === 1 && r.end.best === 36 && r.end.mode === 'walk' && !r.end.parts, JSON.stringify(r));
});

await test('hide-and-seek: the first round is plain; later a frog sits in another bush and Mumble runs to a new one', async () => {
  const r = await page.evaluate(() => {
    const { g, S, I, dt } = T, P = I.player, n = I.npc('mumble');
    const begin = (found) => { S.games.hide.found = found; S.games.hide.n = 0; P.x = 47; P.z = -2; g.startHide(); g.cur = null; I.mode = 'walk'; const h = g.hide; h.n.away = true; return h; };
    let h = begin(0); const first = { frogs: h.frogs.length, dashes: h.dashes }; g.search(g.bushes[h.bush]); first.found = S.games.hide.found; first.over = g.hide === null;
    h = begin(3); const fb = g.bushes[h.frogs[0]]; g.search(fb); const frog = { n: g.frogs.length, on: !!g.hide, other: fb.i !== h.bush, left: h.frogs.length };
    const old = h.bush, b = g.bushes[old]; P.x = b.x; P.z = b.z + 1.4; g.update(dt); const run = !!h.run; g.search(b); const still = !!g.hide; for (let i = 0; i < 400 && h.run; i++) g.update(dt); const dash = { run, still, moved: h.bush !== old, dashes: h.dashes };
    const nb = g.bushes[h.bush]; P.x = nb.x; P.z = nb.z + 1.4; g.update(dt); const again = !!h.run; g.search(nb); return { first, frog, dash, again, over: g.hide === null, busy: n.busy, away: n.away };
  });
  assert(r.first.frogs === 0 && r.first.dashes === 0 && r.first.found === 1 && r.first.over, JSON.stringify(r));
  assert(r.frog.n === 1 && r.frog.on && r.frog.other && r.frog.left === 0 && r.dash.run && r.dash.still && r.dash.moved && r.dash.dashes === 0 && !r.again && r.over && !r.busy && !r.away, JSON.stringify(r));
});

await test('snowballs: a ring shows where one lands, standing still is a hit and a jump clears it', async () => {
  const r = await page.evaluate(() => {
    const { g, S, I, dt } = T, P = I.player, rnd = Math.random; Math.random = () => 0.5;
    const go = (jump) => { S.games.snow.wins = 0; g.startSnow(); const s = g.snow; s.next = 0; P.moving = 0; P.fy = P.y; g.updateSnow(dt); const ring = g.marks[0]?.m.position, d = ring && Math.hypot(ring.x - P.x, ring.z - P.z); s.next = 99; let t = 0, up = null; for (let i = 0; i < 150; i++) { t += dt; s.next = 99; const b = g.balls[0]; if (jump && up === null && b && Math.abs(b.m.position.z - P.z) < 2.4) up = t; const q = up === null ? 0 : t - up; P.fy = P.y + Math.max(0, 7.4 * q - 13 * q * q); g.updateSnow(dt); } const out = { d, them: s.them, marks: g.marks.length }; P.fy = P.y; s.done = true; s.n.busy = false; g.snow = null; return out; };
    const out = { still: go(false), jump: go(true) }; Math.random = rnd; return out;
  });
  assert(r.still.d < 0.1 && r.still.them === 1 && r.still.marks === 0 && r.jump.them === 0, JSON.stringify(r));
});

await test('three hits in a row make a huge snowball worth two; from her fourth fight a big one rolls: break it for a point', async () => {
  const r = await page.evaluate(() => {
    const { g, S, I, dt } = T, P = I.player, rnd = Math.random; Math.random = () => 0.5;
    const hit = (s) => { s.cool = 0; s.next = 99; s.roll = 99; s.n.x = P.x; P.fx = 0; P.fz = -1; g.throwBall(); const b = g.balls[g.balls.length - 1].big; for (let i = 0; i < 70; i++) { s.next = 99; s.n.x = P.x; s.dir = 0; g.updateSnow(dt); } return b; };
    S.games.snow.wins = 0; g.startSnow(); let s = g.snow; const big = [hit(s), hit(s), hit(s)], me = s.me, ready = s.big; const huge = hit(s), after = s.me; s.done = true; g.snow = null;
    S.games.snow.wins = 3; g.startSnow(); s = g.snow; s.next = 99; s.roll = 0; g.updateSnow(dt); const rolls = g.balls.filter((b) => b.roll).length; let t = 0; for (; t < 200 && !s.them; t++) { s.next = 99; s.roll = 99; g.updateSnow(dt); } const caught = s.them;
    s.roll = 0; g.updateSnow(dt); s.roll = 99; const ro = g.balls.find((b) => b.roll); g.ball(ro.m.position.clone(), 0, 0, 0, 'me'); g.updateSnow(dt); g.updateSnow(dt); const broke = { me: s.me, gone: !g.balls.some((b) => b.roll) };
    s.t = 0; s.me = 9; g.updateSnow(dt); for (let i = 0; i < 260; i++) { T.tick(); if (g.snow) g.updateSnow(dt); } Math.random = rnd; return { big, me, ready, huge, after, rolls, caught, broke, wins: S.games.snow.wins, over: g.snow === null };
  });
  assert(r.big.every((b) => !b) && r.me === 3 && r.ready && r.huge && r.after === 5, JSON.stringify(r));
  assert(r.rolls === 1 && r.caught === 1 && r.broke.me === 1 && r.broke.gone && r.wins === 4 && r.over, JSON.stringify(r));
});

await test('tag with Pip: a good game makes her quicker the next time, and then she turns sharply when you are close', async () => {
  const r = await page.evaluate(() => {
    const { I, S, dt } = T, play = I.play, P = I.player, n = I.npc('pip'), speeds = [];
    const go = (tags, near) => { S.games.tags = tags; n.x = 24; n.z = 24; P.x = 21; P.z = 24; P.fy = P.y; I.mode = 'walk'; play.startTag(n); const g = play.tag; g.pause = 0; let far = 0, turned = false; for (let i = 0; i < 30; i++) { const x = n.x, z = n.z; if (near) { P.x = n.x - 1.5; P.z = n.z; } play.updateTag(dt); far += Math.hypot(n.x - x, n.z - z); turned ||= g.turn > 0; } g.mine = 2; g.theirs = 1; play.endTag(); return { v: far / (30 * dt), turned, tags: S.games.tags }; };
    return { first: go(0, true), later: go(5, true) };
  });
  assert(!r.first.turned && r.first.tags === 1 && r.later.turned && r.later.v > r.first.v + 0.5 && r.later.v < 6.2 && r.later.tags === 6, JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
