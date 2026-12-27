// Sky Hop: a search with the real movement rules (core/physics2d.js, skyhop/moves.js) finds a way to the flag in every
// level, and every big star can be reached. (The browser tests below play the new moves, the storm, and the medals.)
import { SKYHOP_LEVELS } from '../../src/scenes/skyhop-levels.js';
import { moveBody } from '../../src/core/physics2d.js';
import { PHYS, SPRING, SUPER_SPRING, skyControl } from '../../src/scenes/skyhop/moves.js';
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';

const ROWS = 14, DT = 1 / 30, HOLD = 4; // (a decision lasts 4 steps)

function load(lv) {
  const rows = Array.from({ length: ROWS }, (_, r) => lv.chunks.map((c) => c[r]).join('')), W = rows[0].length;
  const solids = [], movers = [], stars = [];
  let start, flag;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < W; c++) {
    const ch = rows[r][c], y = ROWS - 1 - r;
    if ('#C'.includes(ch)) solids.push({ x: c, y, w: 1, h: 1 });
    if (ch === 'B') solids.push({ x: c, y, w: 1, h: 1, brick: solids.length });
    if (ch === '=') solids.push({ x: c, y: ROWS - r - 0.4, w: 1, h: 0.4, oneWay: true });
    if (ch === '^') solids.push({ x: c + 0.1, y, w: 0.8, h: 0.5, spring: true });
    if (ch === 'M' || ch === 'V') { const s = { x: c, y: ROWS - r - 0.4, w: 3, h: 0.4, oneWay: true, dx: 0, dy: 0 }; solids.push(s); movers.push({ s, axis: ch, base: ch === 'M' ? c : ROWS - r - 0.4, phase: movers.length * 1.7 }); }
    if (ch === '*') stars.push({ x: c + 0.5, y: y + 0.5 });
    if (ch === 'S') start = { x: c + 0.5, y };
    if (ch === 'F') flag = { x: c + 0.5, y };
  }
  return { rows, W, solids, movers, stars, start, flag };
}

const at = (mv, T) => mv.base + Math.sin(T * 0.9 + mv.phase) * 2.5;
const ACTS = [];
for (const x of [1, 0, -1]) for (const a of [0, 1, 2]) ACTS.push({ x, a }); // a: 0 no, 1 press and hold, 2 keep holding
ACTS.push({ x: 0, a: 0, down: true });

/** Best-first search from the start to a goal test; returns the seconds it takes, or 0. */
function search(L, goal, dist, cap = 260000) {
  const key = (n) => { const b = n.b; return `${Math.round(b.x * 3)},${Math.round(b.y * 3)},${Math.round(b.vx / 4)},${Math.round(b.vy / 5)},${b.jumps || 0},${b.lastWall || 0},${n.gone.length},${L.movers.length ? Math.round(n.T * 2) % 14 : 0}`; };
  const first = { b: { x: L.start.x, y: L.start.y, w: 0.7, h: 1.1, vx: 0, vy: 0, grounded: true, coyote: 0, buffer: 0 }, T: 0, gone: [] };
  const buckets = new Map(), seen = new Set();
  let low = 0;
  const push = (n) => { const d = Math.max(0, Math.round(dist(n.b) * 2 + n.T * 0.6)); if (!buckets.has(d)) buckets.set(d, []); buckets.get(d).push(n); if (d < low) low = d; };
  push(first);
  for (let k = 0; k < cap; k++) {
    while (low < 4000 && !buckets.get(low)?.length) low++;
    if (low >= 4000) return 0;
    const n = buckets.get(low).pop();
    for (const act of ACTS) {
      const b = { ...n.b }, gone = n.gone;
      let T = n.T, lost = gone, ok = true;
      for (let i = 0; i < HOLD; i++) {
        T += DT;
        for (const mv of L.movers) { const v = at(mv, T); if (mv.axis === 'M') { mv.s.dx = v - at(mv, T - DT); mv.s.x = v; } else { mv.s.dy = v - at(mv, T - DT); mv.s.y = v; } }
        const near = L.solids.filter((s) => s.x < b.x + 2 && s.x + s.w > b.x - 2 && !(s.brick && lost.includes(s.brick)));
        const cell = L.rows[ROWS - 1 - Math.floor(b.y + 0.5)]?.[Math.floor(b.x)];
        skyControl(b, { x: act.x, y: act.down ? -1 : 0, a: act.a > 0, aPressed: act.a === 1 && i === 0 }, DT, PHYS, cell === '~');
        const pounding = !!b.pound;
        moveBody(b, DT, near);
        if (b.bonk) { const h = near.find((s) => s.brick && Math.abs(s.x + 0.5 - b.x) < 0.85 && Math.abs(s.y - b.y - b.h) < 0.1); if (h) lost = [...lost, h.brick]; }
        if (b.grounded && b.ground?.spring) { b.vy = pounding ? SUPER_SPRING : SPRING; b.grounded = false; b.pound = 0; }
        if (b.justLanded && pounding) { const hit = near.filter((s) => s.brick && Math.abs(s.x + 0.5 - b.x) < 1.3 && Math.abs(s.y + 1 - b.y) < 0.1); if (hit.length) { lost = [...lost, ...hit.map((s) => s.brick)]; b.pound = 0.001; b.grounded = false; } }
        b.x = Math.min(L.W - 0.4, Math.max(0.4, b.x));
        if (b.y < -3) { ok = false; break; }
        if (goal(b)) return T;
      }
      if (!ok) continue;
      const m = { b, T, gone: lost }, id = key(m);
      if (seen.has(id)) continue;
      seen.add(id);
      push(m);
    }
  }
  return 0;
}

for (const [i, lv] of SKYHOP_LEVELS.entries()) {
  const only = process.env.LEVEL;
  if (only && +only !== i) continue;
  await test(`level ${i + 1}: a way to the flag and to every big star`, async () => {
    const L = load(lv);
    assert(lv.chunks.every((c) => c.length === ROWS && c.every((r) => r.length === 20)), 'chunk size');
    const t0 = search(L, (b) => Math.abs(b.x - L.flag.x) < 0.8 && b.y < L.flag.y + 6, (b) => L.flag.x - b.x);
    const st = [];
    for (const s of L.stars) {
      const c0 = Math.floor(s.x / 20) * 20; // start in the star's own chunk (the search to the flag covers the way there)
      let y = null;
      for (const c of [c0, c0 + 1]) { for (let r = 1; r < ROWS && y === null; r++) if ('#='.includes(L.rows[r][c]) && L.rows[r - 1][c] === '.') { y = ROWS - r; L.start = { x: c + 0.5, y }; } }
      st.push(+search(L, (b) => Math.abs(b.x - s.x) < 0.75 && s.y > b.y - 0.3 && s.y < b.y + 1.5, (b) => Math.hypot(b.x - s.x, b.y - s.y) * 0.8, 120000).toFixed(1));
    }
    console.log(`   (flag after ${t0.toFixed(0)} s; stars ${st.join(', ')})`);
    assert(t0 > 0 && st.every((x) => x > 0) && st.length > 0, JSON.stringify([t0, st]));
  });
}

const page = await open();
await soloIsland(page);
const S = (js) => page.evaluate((js) => new Function('s', js)(window.game.current), js);
const level = async (n) => {
  await page.evaluate((n) => { window.__was = window.game.current; window.game.startGame('platformer', { level: n }); }, n);
  await page.waitForFunction((n) => window.game.current?.key === 'platformer' && window.game.current !== window.__was && window.game.current.levelIndex === n && !window.game.switching, n);
  await sim(page, 8);
  await page.waitForFunction(() => window.game.current.state === 'play', null, { timeout: 30000 });
};
const put = (x, y) => S(`const b = s.ents[0].body; b.x = ${x}; b.y = ${y}; b.vx = b.vy = 0; b.pound = 0; s.ents[0].invuln = 0; s.ents[0].stun = 0; s.camX = ${x}; s.updateCamera(1);`);
const at0 = (ch) => S(`for (let r = 0; r < 14; r++) { const c = s.rows[r].indexOf('${ch}'); if (c >= 0) return [c, 14 - r]; }`);
const key = async (code, secs, wait = 0) => { await page.keyboard.down(code); await sim(page, secs); await page.keyboard.up(code); await sim(page, wait); };

await test('a head breaks a block from below; a ground pound breaks the lid of the treasure room', async () => {
  await level(1);
  const x0 = await S("return s.rows[8].indexOf('BBB')"), n = await S('return s.bricks.length');
  await put(x0 + 1.5, 2); await sim(page, 0.2); await key('Space', 0.5, 0.6);
  const a = await S('return s.bricks.length');
  const x1 = await S("return s.rows[8].indexOf('#BB#') + 1");
  await put(x1 + 1, 6.05); await sim(page, 0.3); await key('Space', 0.25, 0.05); await key('KeyS', 0.4, 0.4);
  const b = await S('return [s.bricks.length, +s.ents[0].body.y.toFixed(1)]');
  assert(a === n - 1 && b[0] === n - 3 && b[1] === 2, JSON.stringify([n, a, b]));
});

await test('the wind lifts; a wall jump works once per wall; a spiky grumble is not a trampoline, but a pound beside it helps', async () => {
  await level(2);
  const c = await S("return s.rows[4].indexOf('~~')");
  await put(c + 1, 3); await sim(page, 0.9);
  const up = await S('return s.ents[0].body.y');
  await level(3);
  const w = await S("return s.rows[3].indexOf('##', 100)");
  await put(w + 4, 5.5); await S('s.ents[0].body.vy = 0; s.ents[0].body.jumps = 1;');
  await page.keyboard.down('KeyD'); await sim(page, 0.12); await page.keyboard.down('Space'); await sim(page, 0.1);
  const v1 = await S('const b = s.ents[0].body; return [b.vx < 0, b.vy > 5, b.lastWall]');
  await page.keyboard.up('Space'); await page.keyboard.up('KeyD'); await sim(page, 1);
  await S("s.spk = s.enemies.find((e) => e.kind === 's');");
  await S('const e = s.spk, b = s.ents[0].body; s.camX = e.body.x; b.x = e.body.x; b.y = e.body.y + 2.5; b.vx = b.vy = 0; s.ents[0].invuln = 0;');
  await sim(page, 0.5);
  const spiked = await S('return [s.spk.alive, s.ents[0].invuln > 0]');
  await sim(page, 1.6);
  await S('const e = s.spk, b = s.ents[0].body; s.ents[0].invuln = 0; s.ents[0].stun = 0; b.x = e.body.x + e.dir * 1.9; b.y = e.body.y + 3; b.vx = b.vy = 0; b.coyote = 0; b.wasDown = false;');
  await sim(page, 0.05); await key('KeyS', 0.5);
  const pounded = await S('return s.spk.alive');
  assert(up > 5 && v1.join() === 'true,true,1' && spiked.join() === 'true,true' && pounded === false, JSON.stringify([up, v1, spiked, pounded]));
});

await test('the storm waits while you float back: after ten falls into a gap he is still behind you, and you have time to go on', async () => {
  await level(5);
  await put(20, 2.2); await sim(page, 0.3);
  const gaps = [];
  for (let k = 0; k < 10; k++) {
    await put(65, -2.5);
    await S("s.ents[0].invuln = 0; s.ents[0].lastSafe = { x: 61.5, y: 2 };");
    for (let i = 0; i < 40 && (i < 2 || (await S("return s.ents[0].state")) !== 'play'); i++) { await page.evaluate(() => window.game.offer?.answer('no')); await sim(page, 0.1); } // (help is offered after some falls: no thanks)
    await page.evaluate(() => window.game.offer?.answer('no'));
    gaps.push(await S('return +(s.ents[0].body.x - s.storm.x).toFixed(1)'));
  }
  const zapped = await page.evaluate(() => { const s = window.game.current, G = window.game; let n = 0; const bu = s.bubbleUp.bind(s); s.bubbleUp = (e) => { n++; bu(e); }; for (let i = 0; i < 18; i++) { G.offer?.answer('no'); G.simulate(0.1, 1 / 30); } return n; });
  assert(gaps.every((g) => g > 9 && g <= 20) && zapped === 0 && (await S('return s.storm.state')) === 'chase', JSON.stringify([gaps, zapped]));
  await page.evaluate(() => window.game.offer?.answer('no'));
});

await test('the storm: stand still and he takes you back; in the nest he is beaten by jumping on his head, and the gate opens', async () => {
  await level(5);
  await put(12, 2.2); await sim(page, 9);
  const f = await S('return [s.falls || 0, s.storm.state]');
  await S("s.ents[0].state = 'play'; s.ents[0].bubble.visible = false;"); await put(148, 2.1); await sim(page, 0.4);
  const r = await page.evaluate(async () => {
    const G = window.game, s = G.current, down = new Set(), st = s.storm, e = s.ents[0], b = e.body;
    const key = (code, on) => { if (on === down.has(code)) return; on ? down.add(code) : down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
    let t = 0, k = 0, knocks = 0, was = 0;
    while (t < 120 && s.state === 'play') {
      let tx = b.x, jump = false;
      const wave = st.waves.some((w) => Math.abs(w.x - b.x) < 2.6 && Math.sign(b.x - w.x) === w.d), bolt = st.bolts.find((q) => Math.abs(q.x - b.x) < 1.4);
      if (st.beaten) { tx = s.flag.x; jump = false; } else if (st.state === 'dizzy') { tx = st.x; jump = b.grounded && Math.abs(b.x - st.x) < 4.2; } else if (st.state === 'aim' || st.state === 'slam') tx = b.x + (b.x < 151 ? 3 : -3);
      if (wave) jump = true;
      if (bolt) tx = bolt.x + (b.x > bolt.x ? 2 : -2);
      key('KeyD', tx - b.x > 0.3); key('KeyA', tx - b.x < -0.3);
      key('Space', jump ? k % 3 !== 0 : down.has('Space') && b.vy > 2);
      G.simulate(1 / 30, 1 / 30); t += 1 / 30; k++;
      if (e.invuln > was + 1) knocks++; was = e.invuln;
      if (k % 60 === 0) await new Promise((z) => setTimeout(z, 0));
    }
    for (const c of [...down]) key(c, false);
    return { t: Math.round(t), knocks, beaten: !!st.beaten, state: s.state, medals: G.roster.progress.skyhopMedals?.[5], done: G.roster.progress.skyhop };
  });
  console.log(`   (measured: ${JSON.stringify({ f, ...r })})`);
  assert(f[0] > 0 && f[1] === 'chase' && r.beaten && r.state === 'results' && r.done === 6 && r.medals.length === 3 && !r.medals[2], JSON.stringify([f, r]));
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
