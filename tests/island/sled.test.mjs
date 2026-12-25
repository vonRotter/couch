// The winter sled (src/scenes/solo/sled.js): a new hill for every ride that gets more on it, hops and spins, snow bumps
// and snowmen's hats, the snowball that rolls after you, points, and riding again.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 12, 1, 12, 0) });
const clear = () => island(page, (I) => { I.today?.close?.(); I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; });
await clear();
await page.evaluate(() => { window.game.loop = () => {}; });
await sim(page, 1);
await clear();
await page.evaluate(() => {
  const I = window.game.current, D = I.seasons.sled, S = I.save;
  const T = window.T = { D, S, go: (secs, inp = {}) => { for (let i = 0; i < secs * 60 && D.ride; i++) D.update({ x: 0, y: 0, ...inp }, 1 / 60); } };
  T.start = (level = 0, rides = 1) => { if (D.ride) D.leave(); S.sled.level = level; S.sled.rides = rides; D.lay(); D.start(); return D.ride; };
  T.flat = () => { const r = D.ride; r.s = 5; r.v = 6; D.flakes.forEach((f) => { f.x = 99; }); D.snowmen.forEach((m) => { m.on = false; }); D.bumps.forEach((b) => { b.on = false; }); return r; };
});

await test('every hill is new, on the run, and has more on it as you get better', async () => {
  const r = await page.evaluate(() => {
    const look = (l, n) => { T.start(l, n); return { men: T.D.snowmen.filter((m) => m.on).length, bumps: T.D.bumps.filter((b) => b.on).length, at: T.D.flakes.map((f) => `${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' '), ball: !!T.D.ride.ball, off: T.D.flakes.concat(T.D.snowmen).every((f) => f.x > 10 && f.x < 39 && f.z > -29 && f.z < -18.5) }; };
    const out = { a: look(0, 1), b: look(0, 2), same: look(0, 1), hard: look(6, 1) }; T.D.leave(); return out;
  });
  assert(r.a.at !== r.b.at && r.a.at === r.same.at && r.a.off && r.b.off && r.hard.off, JSON.stringify(r));
  assert(r.a.men === 2 && r.hard.men === 5 && r.a.bumps === 1 && r.hard.bumps === 2 && !r.a.ball && r.hard.ball, JSON.stringify(r));
});

await test('hop and spin: a whole spin is a point, landing in the middle of one slows you down', async () => {
  const r = await page.evaluate(() => {
    T.start(); let q = T.flat(); T.go(1 / 60, { aPressed: true }); const up = q.vy > 0; T.go(1 / 60, { bPressed: true }); T.go(0.75); const good = { spins: q.spins, h: q.h, slip: q.slip };
    T.start(); q = T.flat(); T.go(1 / 60, { aPressed: true }); T.go(0.45); const v = q.v; T.go(1 / 60, { bPressed: true }); T.go(0.35); return { up, good, late: { spins: q.spins, slip: q.slip, slower: q.v < v * 0.75 } };
  });
  assert(r.up && r.good.spins === 1 && r.good.h === 0 && r.good.slip === 0 && r.late.spins === 0 && r.late.slip > 0 && r.late.slower, JSON.stringify(r));
});

await test('a snow bump throws you over the snowman: its hat is worth two; on the ground it only slows you', async () => {
  const r = await page.evaluate(() => {
    const go = (bump) => {
      T.start(0, 1); const D = T.D, m = D.snowmen[0], b = D.bumps[0], q = D.ride; D.flakes.forEach((f) => { f.x = 99; }); D.snowmen.slice(1).forEach((k) => { k.on = false; }); b.on = bump;
      // start in line with it
      q.s = m.sa - 3.6; q.v = 7; const p0 = (o) => { q.off = o; T.go(1 / 60); return Math.hypot(q.x - m.x, q.z - m.z); };
      let best = 0, d = 99; for (let o = -1.6; o <= 1.6; o += 0.1) { q.s = m.sa - 0.02; q.h = 5; const e = p0(o); if (e < d) { d = e; best = o; } }
      q.bumped.clear(); q.hats = 0; q.s = m.sa - 3.6; q.v = 7; q.h = 0; q.vy = 0; q.off = best; D.snowmen[0].hats.forEach((h) => { h.visible = true; });
      T.go(1.1); return { hats: q.hats, wob: m.wob || 0, hat: m.hats.map((h) => h.visible), n: m.hats.length, pts: D.points };
    };
    return { over: go(true), into: go(false) };
  });
  assert(r.over.hats === 1 && r.over.n === 2 && r.over.hat.every((v) => !v) && r.over.pts === 2, JSON.stringify(r));
  assert(r.into.hats === 0 && r.into.wob > 0 && r.into.hat.every((v) => v), JSON.stringify(r));
});

await test('the snowball: slow down and it rolls you up, keep going and you get away', async () => {
  const r = await page.evaluate(() => {
    T.start(4); let q = T.flat(); q.s = 4; q.v = 2; let slow = 0; while (!q.done && slow++ < 1200) { if (!q.inBall) q.v = Math.min(q.v, 2.2); T.go(1 / 60); } const caught = { in: q.inBall, pts: T.D.points };
    T.start(4); q = T.flat(); q.s = 0; for (let i = 0; i < 900 && !q.done; i++) { q.v = Math.max(q.v, 7); T.go(1 / 60); } return { caught, away: q.away, inBall: q.inBall, pts: T.D.points };
  });
  assert(r.caught.in && r.caught.pts === 0 && r.away && !r.inBall && r.pts === 3, JSON.stringify(r));
});

await test('enough points give a hill with more on it; the best is kept; [A] rides again, [B] gets off', async () => {
  const r = await page.evaluate(() => {
    const I = window.game.current; T.S.sled.best = 0; T.start(0); let q = T.flat(); q.spins = 7; for (let i = 0; i < 900 && !q.done; i++) T.go(1 / 60); const a = { done: q.done, level: T.S.sled.level, best: T.S.sled.best };
    T.go(1 / 60); T.D.ride && (T.D.ride.endT = 1); T.go(1 / 60, { aPressed: true }); const again = { riding: !!T.D.ride && !T.D.ride.done, mode: I.mode }; q = T.flat(); for (let i = 0; i < 900 && !q.done; i++) T.go(1 / 60); if (T.D.ride) { T.D.ride.endT = 1; T.go(1 / 60, { bPressed: true }); }
    return { a, again, end: { ride: !!T.D.ride, mode: I.mode, best: T.S.sled.best, level: T.S.sled.level, ball: T.D.ball.visible } };
  });
  assert(r.a.level === 1 && r.a.best === 7 && r.again.riding && r.again.mode === 'sled', JSON.stringify(r));
  assert(!r.end.ride && r.end.mode === 'walk' && r.end.best === 7 && r.end.level === 1 && !r.end.ball, JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
