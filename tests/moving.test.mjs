// Moving Day (src/scenes/moving.js and moving/): carrying (small over the head, long by its two ends, through a door), the
// score, throwing and catching, shoving, stealing, tug of war, the canal, the golden bathtub, a draw, and the grumbles: a
// helper who takes the other end, and three jobs against better and better movers.
import { open, close, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
/** A match with n players ('split', or 'same': all on Team Sun), an empty street, and no grumbles unless asked for. */
async function start(n, { street = 'garden', side = 'split', bots = false, length = 90 } = {}) {
  await hub(page, n);
  await page.evaluate((o) => window.game.startGame('moving', o), { street, length });
  await page.waitForFunction(() => window.game.current?.key === 'moving' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(([side, bots]) => {
    const k = window.k = window.game.current;
    k.ents.forEach((e, i) => k.setTeam(e, side === 'same' ? 0 : i % 2));
    window.game.ui.banner = () => Promise.resolve(); window.game.ui.countdown = () => Promise.resolve();
    k.picker.el.remove(); k.picker.onDone();
    k.state = 'play';
    if (!bots) { for (const e of k.ents.filter((q) => q.bot)) { k.scene.remove(e.ch.group, e.ring, e.mark); k.ents.splice(k.ents.indexOf(e), 1); } for (const p of [...k.things]) k.remove(p); k.van = () => {}; }
    window.pad = new Map(); // player -> what they press
    const real = k.input.bind(k);
    k.input = (p) => (!p ? { x: 0, y: 0 } : null) || window.pad.get(p) || { ...real(p), x: 0, y: 0, aPressed: false, bPressed: false };
    window.E = k.ents.filter((e) => e.p);
    window.put = (e, x, z, dx = 0, dz = 1) => Object.assign(e, { x, z, dirX: dx, dirZ: dz, vx: 0, vz: 0 });
    /** hold: [[x, y up], ...] for each player; press: what they press in the first step ('a', 'b', or nothing) */
    window.run = (sec, hold = [], press = []) => {
      for (let t = 0, i = 0; t < sec; t += 1 / 60, i++) {
        window.E.forEach((e, j) => window.pad.set(e.p, { x: hold[j]?.[0] || 0, y: hold[j]?.[1] || 0, aPressed: !i && press[j] === 'a', bPressed: !i && press[j] === 'b' }));
        k.baseUpdate(1 / 60); k.update(1 / 60);
      }
    };
  }, [side, bots]);
}
const run = (fn, arg) => page.evaluate(fn, arg);

await test('a small thing goes over the head, through the door, and counts when it stands on the floor at home', async () => {
  await start(1);
  const r = await run(() => {
    const [e] = E, p = k.add('chair', -3, 2.7), out = [];
    put(e, -2, 2.7, -1, 0); run(0.1, [], ['b']); out.push(e.held === p);
    run(1.4, [[-1, 0]]); out.push(k.score[0], k.map.homes[0].x1 > e.x);
    run(0.6, [], ['b']); out.push(e.held === null, k.score.join('-'), p.home, e.points);
    return out;
  });
  assert(JSON.stringify(r) === JSON.stringify([true, 0, true, true, '1-0', 0, 1]), JSON.stringify(r));
});

await test('a sofa: alone you drag it slowly; with a friend at the other end it goes more than twice as fast; its length never changes', async () => {
  await start(2, { side: 'same' });
  const r = await run(() => {
    const [a, b] = E, p = k.add('sofa', 0, 0), len = [];
    put(b, 5, 8); put(a, -2.2, 0, 1, 0); run(0.3, [], ['b']);
    const m = () => (p.ax + p.bx) / 2, x0 = m(); run(1.5, [[-1, 0]]); const one = x0 - m(); len.push(Math.hypot(p.bx - p.ax, p.bz - p.az));
    put(b, Math.max(p.ax, p.bx) + 0.8, (p.az + p.bz) / 2, -1, 0); run(0.3, [], [0, 'b']);
    const both = p.hold.every(Boolean), x1 = m(); run(1.5, [[1, 0], [1, 0]]); const two = m() - x1; len.push(Math.hypot(p.bx - p.ax, p.bz - p.az));
    return { one, two, both, len, want: p.len };
  });
  assert(r.both && r.one > 1 && r.two > r.one * 2, JSON.stringify(r));
  assert(r.len.every((l) => Math.abs(l - r.want) < 0.05), JSON.stringify(r));
});

await test('through the door: sideways it stops against the wall, and turned it goes in; both are paid for it', async () => {
  await start(2, { side: 'same' });
  const r = await run(() => {
    const [a, b] = E, p = k.add('bed', -6.4, 2.7, Math.PI / 2);
    put(a, -6.4, 0.6, 0, 1); put(b, -6.4, 4.8, 0, -1); run(0.3, [], ['b', 'b']);
    const both = p.hold.every(Boolean);
    // upright in front of a wall without a door
    run(0.95, [[0, 1], [0, 1]]);
    run(1.5, [[-1, 0], [-1, 0]]);
    const stopped = Math.min(p.ax, p.bx) > -8.5;
    // back out, down to the door, turned, and in
    run(0.4, [[1, 0], [1, 0]]);
    for (let i = 0; i < 40 && Math.abs(a.z - b.z) > 0.3; i++) run(0.05, a.z < b.z ? [[-1, -0.3], [1, 0.6]] : [[1, 0.6], [-1, -0.3]]);
    for (let i = 0; i < 80; i++) { const dz = 2.7 - (p.az + p.bz) / 2; if (Math.abs(dz) < 0.1) break; run(0.05, [[0, -Math.sign(dz)], [0, -Math.sign(dz)]]); }
    run(2.2, [[-1, 0], [-1, 0]]);
    run(0.3, [], ['b', 'b']);
    return { both, stopped, score: k.score.join('-'), pts: [a.points, b.points], two: [a.two, b.two], at: [p.ax, p.az, p.bx, p.bz].map((v) => +v.toFixed(1)) };
  });
  assert(r.both && r.stopped && r.score === '4-0' && r.pts.join() === '4,4' && r.two.join() === '1,1', JSON.stringify(r));
});

await test('no wall ever lets anything through: everything pushed against every wall, in all three streets', async () => {
  for (const street of ['garden', 'canal', 'snow']) {
    await start(2, { street, side: 'same' });
    const r = await run(() => {
      const [a, b] = E, bad = [], p = k.add('table', 0, 3), rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
      put(a, -1.9, 3, 1, 0); put(b, 1.9, 3, -1, 0); k.add('tv', 3, 0); k.add('sofa', 4, 6);
      p.hold = [a, b]; a.held = b.held = p; a.end = 0; b.end = 1;
      for (let i = 0; i < 160; i++) {
        const q = [0, 1].map(() => { const g = rnd() * 7; return [Math.cos(g), Math.sin(g)]; });
        if (i % 3) q[1] = q[0];
        run(0.35, q);
        for (const w of k.map.walls) { const cx = (p.ax + p.bx) / 2, cz = (p.az + p.bz) / 2; for (const [x, z] of [[a.x, a.z], [b.x, b.z], [cx, cz], [p.ax, p.az], [p.bx, p.bz]]) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) bad.push([i, x, z]); }
        if (Math.max(Math.abs(a.x), Math.abs(b.x)) > 19 || Math.max(Math.abs(a.z), Math.abs(b.z)) > 11) bad.push([i, 'out']);
      }
      return bad.slice(0, 5);
    });
    assert(!r.length, `${street}: ${JSON.stringify(r)}`);
  }
});

await test('thrown over the wall to a friend, who catches it; a heavy thing takes both, at the same time', async () => {
  await start(2, { side: 'same' });
  const r = await run(() => {
    const [a, b] = E, p = k.add('teddy', -5, -4), out = [];
    put(a, -4.2, -4, -1, 0); run(0.1, [], ['b']);
    put(b, -11.2, -4, 1, 0); run(1.2, [[0, 0]], ['a']);
    out.push(b.held === p); run(0.5, [], [0, 'b']); out.push(k.score[0]);
    const s = k.add('sofa', 0, 5); put(a, -2.2, 5, 1, 0); put(b, 2.2, 5, -1, 0); run(0.3, [], ['b', 'b']);
    run(0.8, [], ['a']); out.push(!s.fly && s.hold.every(Boolean)); // (one alone: nothing)
    run(0.2, [[1, 0], [1, 0]], ['a']); run(1.5, [], [0, 'a']); out.push(s.hold.some(Boolean), (s.ax + s.bx) / 2 > 2.5);
    return out;
  });
  assert(JSON.stringify(r) === JSON.stringify([true, 1, true, false, true]), JSON.stringify(r));
});

await test('a shove: they drop it and are dizzy for a moment, and then safe for a moment; what is taken from next door no longer counts there', async () => {
  await start(2);
  const r = await run(() => {
    const [a, b] = E, p = k.add('armchair', -12, 3), out = [];
    run(0.1); out.push(k.score.join('-'));
    put(b, -10.9, 3, -1, 0); run(0.1, [], [0, 'b']); out.push(b.held === p, k.score.join('-'));
    put(a, -9.6, 3, -1, 0); run(0.2, [], ['a']); out.push(b.held === null, b.dizzy > 0, a.shoves);
    b.dizzy = 0; a.dashCd = 0; put(a, b.x + 1.2, b.z, -1, 0); run(0.2, [], ['a']); out.push(b.dizzy <= 0);
    run(1); out.push(k.score.join('-'), a.points); // (it was theirs all the time: nothing earned twice)
    return out;
  });
  assert(r[0] === '2-0' && r[1] && r[2] === '0-0' && r[3] && r[4] && r[5] === 1 && r[6] && r[7] === '2-0', JSON.stringify(r));
});

await test('tug of war: one from each team at either end, and it goes nowhere', async () => {
  await start(2);
  const r = await run(() => {
    const [a, b] = E, p = k.add('piano', 0, 5); put(a, -2, 5, 1, 0); put(b, 2, 5, -1, 0); run(0.3, [], ['b', 'b']);
    const x = (p.ax + p.bx) / 2; run(1.5, [[-1, 0], [1, 0]]);
    return [p.hold.every(Boolean), Math.abs((p.ax + p.bx) / 2 - x)];
  });
  assert(r[0] && r[1] < 0.3, JSON.stringify(r));
});

await test('the canal: nobody walks into it; what lands in it floats down and comes ashore at whoever has least', async () => {
  await start(2, { street: 'canal' });
  const r = await run(() => {
    const [a] = E, out = []; k.add('tv', -12, 0); k.add('tv', -12, -3);
    put(a, -4, -2, 1, 0); run(1.5, [[1, 0]]); out.push(a.x < -1.7);
    const p = k.add('plant', -5, 6); put(a, -5.8, 6, 1, 0); run(0.1, [], ['b']); run(0.1, [[1, 0]]); k.throwIt(a); p.vx = 7.5; run(0.9); out.push(p.wet > 0);
    run(4); out.push(p.wet === 0 && !p.fly, p.x > 1.8);
    put(a, -4, 1.9, 1, 0); run(1.4, [[1, 0]]); out.push(a.x > 2); // over the bridge
    return out;
  });
  assert(r.every(Boolean), JSON.stringify(r));
});

await test('hints over your own head: lift, home, put it down; then throwing and shoving, and each only until it is done once', async () => {
  await start(2);
  const r = await run(() => {
    const [a, b] = E, out = [], h = () => out.push((a.hintKey || '-').replace('moving.h.', ''));
    b.knows = b.threw = true; b.shoves = 1;
    const p = k.add('lamp', -5, 3); put(b, 10, 9); put(a, -4.2, 3, -1, 0); run(0.1); h(); run(0.1, [], ['b']); h();
    put(a, -12, 3, -1, 0); run(0.1); h(); run(0.5, [], ['b']); put(a, -3, 8); run(0.1); h();
    k.add('chair', -3.8, 8); run(0.1, [[-1, 0]], ['b']); run(0.1); h(); run(1.2, [], ['a']); h();
    k.add('chair', 2, 8); put(b, 2.8, 8, -1, 0); run(0.1, [], [0, 'b']); put(a, 1, 8, 1, 0); run(0.1); h(); run(0.3, [], ['a']); run(0.1); put(a, -3, -9); run(0.1); h();
    return [out.join(), p.home];
  });
  assert(r[0] === 'lift,home,put,-,throw,-,shove,-' && r[1] === 0, JSON.stringify(r));
});

await test('the golden bathtub comes down the street with half a minute left; a draw goes on until the next thing is home', async () => {
  await start(2, { bots: true });
  const r = await run(() => {
    for (const e of k.ents) e.bot = false; // (everybody stands still)
    const out = []; k.timeLeft = 30.5; run(3); const g = k.things.find((p) => p.kind === 'bath'); out.push(!!g && g.home === -1 && Math.abs(g.ax) < 2);
    k.timeLeft = 0.1; run(0.5); out.push(k.overtime && !k.stopped);
    const p = k.add('lamp', -12, 0); p.mover = E[0]; run(0.3); out.push(k.stopped);
    run(2.5); out.push(k.state === 'results');
    return out;
  });
  assert(r.every(Boolean), JSON.stringify(r));
});

await test('a helper takes the other end of what you drag, and goes where you go', async () => {
  await start(2, { bots: true });
  const r = await run(() => {
    const [a, b] = E, p = k.things.find((q) => q.len && q.ax < 0); k.van = () => {};
    put(b, 8, 10); const g = k.freeEnd(p, a); put(a, g.x, g.z, 0, g.z < 5 ? 1 : -1); run(0.1, [], ['b']);
    let t = 0; while (t < 6 && !p.hold.every(Boolean)) { run(0.1); t += 0.1; }
    const h = p.hold.find((q) => q !== a), x0 = (p.ax + p.bx) / 2; run(1, [[-1, 0]]);
    return { t, bot: !!h?.bot && h.team === a.team, moved: x0 - (p.ax + p.bx) / 2 };
  });
  assert(r.bot && r.moved > 2, JSON.stringify(r));
});

await test('everybody on one team: three jobs in three streets, and the movers get better each time', async () => {
  await start(1, { side: 'same', bots: true });
  const r = await run(() => {
    const seen = [], foes = () => k.ents.filter((e) => e.team === 1);
    for (let m = 0; m < 3; m++) { run(0.2); seen.push([k.match, k.street, foes()[0].skill, foes().length, k.ents.length]); for (const p of [...k.things]) k.remove(p); k.add('bed', -12, 0).mover = E[0]; k.timeLeft = 0.01; k.van = () => {}; run(4); }
    return { seen, state: k.state, won: k.wonIt };
  });
  assert(r.seen.map((s) => s[1]).join() === 'garden,canal,snow' && r.seen[0][2] < r.seen[1][2] && r.seen[1][2] < r.seen[2][2] && r.seen.every((s) => s[3] === 2 && s[4] === 4), JSON.stringify(r));
  assert(r.state === 'results' && r.won, JSON.stringify(r));
});

await test('the movers really work: good ones against slow ones, in every street, and both carry things home', async () => {
  const sums = [0, 0];
  for (const street of ['garden', 'canal', 'snow']) {
    await start(1, { side: 'same', bots: true, street });
    const r = await run(() => { for (const e of k.ents) { e.bot = true; e.skill = e.team ? 0.9 : 0.1; } k.stop = () => { k.stopped = true; }; run(89); return k.score; });
    r.forEach((n, i) => { sums[i] += n; });
  }
  assert(sums[0] >= 9 && sums[1] > sums[0] * 1.15, sums.join(' < '));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
