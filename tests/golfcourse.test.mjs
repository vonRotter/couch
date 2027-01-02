// Bean Golf's Adventure Course: the vote, and each new thing on it (ice, sand, boost, wind, pipes, the carousel, the
// volcano), the star worth a stroke, that every hole can be done in par or better, and that the story keeps its three holes.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 1);
const start = async (opts) => {
  await page.evaluate((o) => window.game.startGame('golf', o), opts);
  await page.waitForFunction((c) => window.game.current?.key === 'golf' && !window.game.switching && window.game.current.campaign === c, !!opts?.campaign, { timeout: 60000 });
  await page.evaluate(() => {
    window.game.tutorialCard?.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    k.input = () => null;
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; k.update(1 / 60); if (each?.()) return s; } return sec; };
    window.hole = (i) => { k.setupHole(i, true); k.state = 'play'; k.phase = 'play'; k.endT = -1; };
    // rolls a ball from a spot
    window.roll = (x, z, vx, vz) => { const b = k.ents[0].ball; Object.assign(b, { x, z, y: k.groundAt(x, z), vx, vz, vy: 0, state: 'roll', grounded: true, loop: null, pipe: null, pipeCd: 0, still: 0, rollT: 0 }); return b; };
  });
};
await start();

await test('a vote for the course; retry keeps the choice', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, n = k.picker.options.map((o) => o.value).join(); k.picker.onDone('all'); document.querySelector('.panel.picker')?.remove(); return { n, len: k.holes.length, retry: k.retryOptions().course }; });
  assert(r.n === 'short,front,back,all,random' && r.len === 12 && r.retry === 'all', JSON.stringify(r));
});

await test('ice lets the ball roll on, sand stops it', async () => {
  const r = await page.evaluate(() => { window.hole(6); const go = (x, z) => { const b = window.roll(x, z, 3.4, 0); window.run(0.7); return b.x - x; }; return { ice: go(-3, 3.4), felt: (window.hole(0), go(-6, 1)), sand: (window.hole(6), go(4.1, -1.5)) }; });
  assert(r.ice > r.felt * 1.15 && r.sand < r.felt * 0.45, JSON.stringify(r));
});

await test('each pipe leads where its tube goes', async () => {
  const r = await page.evaluate(() => { const k = window.game.current; window.hole(7); return k.hole.pipes.map((p) => { const b = window.roll(p.from[0] - 0.6, p.from[1], 3, 0); window.run(0.2); let up = 0; window.run(3, () => { up = Math.max(up, b.y); return !b.pipe; }); return { off: Math.hypot(b.x - p.to[0], b.z - p.to[1]), up }; }); });
  assert(r.every((o) => o.off < 0.6 && o.up > 1.5), JSON.stringify(r));
});

await test('the carousel hits a ball that stands in its way, and there is room to pass', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; window.hole(8); const b = window.roll(1.6, 0.6, 0, 0); b.state = 'ready'; window.run(3); const moved = Math.hypot(b.x - 1.6, b.z - 0.6);
    let pass = 0; for (let i = 0; i < 24; i++) { window.hole(8); Object.assign(e.ball, { x: 1.7, z: 3 }); const s = k.simulateShot(e, -Math.PI / 2, 0.5, i * 0.12); if (s.z < -1) pass++; } return { moved, pass };
  });
  assert(r.moved > 0.4 && r.pass >= 6 && r.pass <= 20, JSON.stringify(r));
});

await test('the volcano: too soft rolls back, just right goes in, too hard goes over', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; window.hole(9); const go = (p) => { const s = k.simulateShot(e, 0, p); return s.sunk ? 'in' : s.x < 3 ? 'back' : 'over'; }; return Array.from({ length: 21 }, (_, i) => go(i / 20)); });
  assert(r.includes('back') && r.includes('in') && r.includes('over') && r.indexOf('back') < r.indexOf('in') && r.lastIndexOf('over') > r.indexOf('in'), r.join());
});

await test('the fans blow in turns, push a rolling ball, and leave a resting ball alone', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; window.hole(10); const keep = k.time, z = []; for (const t of [0.1, 1.7]) { k.time = Math.ceil(keep / 3.2) * 3.2 + t; const b = window.roll(-5, 0, 5, 0); window.run(0.5); z.push(b.z); } const b = window.roll(-3.5, 0, 0, 0); b.state = 'ready'; window.run(3.5); return { z, rest: Math.hypot(b.x + 3.5, b.z) }; });
  assert(r.z[0] > r.z[1] + 0.5 && Math.abs(r.z[1]) < 0.1 && r.rest < 0.01, JSON.stringify(r));
});

await test('the arrows shoot the ball over the ramp to the upper island', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0]; window.hole(11); const s = k.simulateShot(e, 0, 0.3), weak = k.simulateShot(e, 0, 0.02); return { x: s.x, fell: !!s.fell, weak: weak.x }; });
  assert(r.x > 0.6 && !r.fell && r.weak < -6.6, JSON.stringify(r));
});

await test('the star takes one stroke off, once', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; window.hole(7); e.strokes = 3; window.roll(k.hole.star[0] - 0.4, k.hole.star[1], 1, 0); window.run(0.6); const got = e.star, vis = k.hole.starMesh.visible; window.roll(k.hole.cup[0] - 0.5, k.hole.cup[1], 1.5, 0); e.ball.state = 'roll'; window.run(1, () => e.ball.state === 'in'); const score = e.score; window.hole(8); return { got, vis, score, again: e.star };
  });
  assert(r.got && !r.vis && r.score === 2 && r.again === false, JSON.stringify(r));
});

await test('every star can be reached: it lies on the green, clear of walls and bumpers', async () => {
  const bad = await page.evaluate(() => { const k = window.game.current, out = []; for (const H of k.holes) { k.hole = H; const [x, z] = H.star; if (k.groundAt(x, z) === null) out.push(`${H.no} off`); if (H.bumpers.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 0.3)) out.push(`${H.no} bumper`); if (H.segs.some(([a, b, c, d]) => { const L = (c - a) ** 2 + (d - b) ** 2, q = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / L)); return Math.hypot(a + (c - a) * q - x, b + (d - b) * q - z) < 0.35; })) out.push(`${H.no} wall`); if (Math.hypot(x - H.cup[0], z - H.cup[1]) < 1.5) out.push(`${H.no} by the cup`); } return out; });
  assert(!bad.length, bad.join(', '));
});

for (let i = 6; i < 12; i++) await test(`hole ${i + 1} can be done in par or better`, async () => {
  const r = await page.evaluate((i) => {
    window.hole(i); const k = window.game.current, H = k.hole, e = k.ents[0]; k.phase = 'x';
    const shot = (p, a, w, off) => { const keep = { ...e.ball }; Object.assign(e.ball, { x: p[0], z: p[1], y: k.groundAt(...p) }); const s = k.simulateShot(e, a, w, off); Object.assign(e.ball, keep); return s; };
    let front = [H.tee];
    for (let n = 1; n <= H.par; n++) { const next = []; for (const p of front) for (let a = 0; a < 40; a++) for (const w of [0.15, 0.25, 0.4, 0.6, 0.85]) { const s = shot(p, (a / 40) * Math.PI * 2, w, (a % 5) * 0.7); if (s.sunk) return n; if (!s.fell && k.groundAt(s.x, s.z) !== null) next.push([s.x, s.z]); } front = []; for (const p of next.sort((x, y) => k.pathDist(...x) - k.pathDist(...y))) if (front.length < 10 && front.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.8)) front.push(p); }
    return 99;
  }, i);
  assert(r <= 4, `${r}`);
});

await test('five stars for all twelve holes at par or better, four over par, and fewer for a shorter round', async () => {
  const r = await page.evaluate(() => { const k = window.game.current, e = k.ents[0], pars = k.course.map((h) => h.par), out = []; e.scores = [...pars]; out.push(k.roundStars()); e.scores[0]++; out.push(k.roundStars()); const c = k.course, n = k.holeCount; k.course = c.slice(6); k.holeCount = 6; e.scores = pars.slice(6); out.push(k.roundStars()); k.course = c; k.holeCount = n; return out; });
  assert(r.join() === '5,4,4', r.join());
});

await test('the story keeps the first three holes, without stars', async () => {
  await start({ campaign: true, holes: 3 });
  const r = await page.evaluate(() => { const k = window.game.current; return { n: k.holes.length, par: k.campaignStats().par, star: k.holes.some((h) => h.starMesh), on: k.starsOn, pick: !!k.picker }; });
  assert(r.n === 3 && r.par === 8 && !r.star && !r.on && !r.pick, JSON.stringify(r));
});

await test('hints: the first putt, and after a few the slower way to aim', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], out = [], see = () => out.push(k.hintFor(e)); k.state = 'play'; Object.assign(e, { charging: false, putted: 0, fine: false }); e.ball.state = 'ready';
    see(); e.putted = 1; see(); e.putted = 3; see(); e.fine = true; see(); return out.join();
  });
  assert(r === 'golf.h.putt,,golf.h.fine,', r);
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
