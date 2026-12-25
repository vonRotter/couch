// The five calmer hall games past their classic idea: ice and holes (Crate Shove), shapes and new lanterns (Sleepy
// Lanterns), crystals, gates, moles, and loops (Tunnel Trek), twists (Echo Bells), chains, boom blocks, and rubble (Block Drop).
import { open, close, test, assert, done, sim } from '../lively/helper.mjs';
import { startArcade, R } from './arcade.mjs';

const page = await open();
/** Stop the runner's own frames and give the game a hand-made input: window.tick(seconds, input). */
const hold = async (key, level = null) => {
  await startArcade(page, key);
  await page.evaluate((level) => {
    const r = window.game.current.runner; if (level !== null) r.makeGame(level); r.state = 'card'; window.toasts = [];
    r.game.ui.toast = (m) => window.toasts.push(m);
    window.tick = (sec, I = {}) => { for (let s = 0; s < sec; s += 1 / 60) { r.g.update(1 / 60, { x: 0, y: 0, stepX: 0, stepY: 0, repX: 0, repY: 0, mouse: null, ...(s === 0 ? I : {}) }); if (r.g.state !== 'play') break; } };
  }, level);
};

await test('crates: ice carries a crate to the end of it, a hole swallows one and can be walked over, undo takes both back', async () => {
  await hold('crates', 10);
  const ice = await R(page, (r, g) => { window.tick(0.3, { repY: -1 }); g.walk(1, 0); const at = g.boxes[0].join(); g.undo(); return { at, back: g.boxes[0].join(), told: window.toasts.length }; });
  assert(ice.at === '6,2' && ice.back === '2,2' && ice.told === 1, JSON.stringify(ice));
  const hole = await R(page, (r) => { r.makeGame(15); const g = r.g; window.tick(0.2); g.walk(1, 0); const o = { sunk: g.sunk.join(), done: g.done }; g.walk(1, 0); o.over = g.pos.join(); g.undo(); g.undo(); o.back = g.sunk.join(); g.walk(0, 1); g.walk(0, 1); o.goal = g.goalText(); return o; });
  assert(hole.sunk === 'true,false' && !hole.done && hole.over === '3,2' && hole.back === 'false,false' && /0\/1/.test(hole.goal), JSON.stringify(hole));
});

await test('lanterns: levels 13 to 24 can be done in par and not in fewer; kinds turn over what their rings show', async () => {
  await hold('lights', 12);
  const o = await page.evaluate(async () => {
    const { oddLevel, reach, fewest, LIGHT_LEVELS, lightsLevel } = await import('/src/scenes/arcade/games/lights.js');
    const out = [];
    for (let l = 12; l < LIGHT_LEVELS; l++) {
      const L = oddLevel(l), cells = [...Array(25).keys()].filter((i) => !L.gone[i]), masks = cells.map((i) => reach(L, i % 5, Math.floor(i / 5)).reduce((m, k) => m | 1 << k, 0));
      const goal = L.on.reduce((m, v, i) => (v ? m | 1 << i : m), 0);
      // meet in the middle: every set of up to 4 taps from each side
      const sets = new Map([[0, 0]]); let edge = [[0, 0]];
      for (let n = 1; n <= 4; n++) { const next = []; for (const [m, from] of edge) for (let i = from; i < masks.length; i++) { const v = m ^ masks[i]; next.push([v, i + 1]); if (!sets.has(v)) sets.set(v, n); } edge = next; }
      let best = 99; for (const [m, n] of sets) { const k = sets.get(m ^ goal); if (k !== undefined) best = Math.min(best, n + k); }
      out.push([l, L.par, best, L.kinds.filter(Boolean).length, L.gone.filter(Boolean).length]);
    }
    return { out, old: [0, 4, 8, 11].map((l) => [lightsLevel(l).par, fewest(lightsLevel(l))]) };
  });
  assert(o.out.every(([, par, best]) => (best === 99 ? par > 8 : par === best)), JSON.stringify(o.out));
  assert(o.out.length === 12 && o.old.every(([p, f]) => f > 0 && f <= p), JSON.stringify(o.old));
  const g = await R(page, (r) => { r.makeGame(18); const g = r.g, i = g.L.kinds.indexOf('line'), before = [...g.on]; g.cur = { c: i % 5, r: Math.floor(i / 5) }; window.tick(0.1); const rings = g.lamps.map((l) => !!l?.ring.visible); g.tap(g.cur.c, g.cur.r); return { rings: rings.join(), turned: g.on.map((v, k) => v !== before[k]).join() }; });
  assert(g.rings === g.turned && g.rings.split('true').length === 6, JSON.stringify(g));
  const move = await R(page, (r) => { r.makeGame(12); const g = r.g; const seen = new Set(); for (let i = 0; i < 400; i++) { window.tick(0.01, [{ repX: 1 }, { repX: -1 }, { repY: 1 }, { repY: -1 }][Math.floor(i * 7.31) % 4]); seen.add(g.cur.r * 5 + g.cur.c); if (!g.lamps[g.cur.r * 5 + g.cur.c]) return 'gap'; } return seen.size; });
  assert(move > 12, String(move));
});

await test('maze: in all twenty every key is on this side of its gate, the way out needs the gates, and the crystals can be reached', async () => {
  await hold('maze', 6);
  const o = await page.evaluate(async () => {
    const { makeMaze, mazeSize, MAZE_LEVELS } = await import('/src/scenes/arcade/games/maze.js'), { mazeExtras, spread } = await import('/src/scenes/arcade/games/mazeextras.js');
    const out = [];
    for (let l = 0; l < MAZE_LEVELS; l++) {
      const s = mazeSize(l), m = makeMaze(s.w, s.h, 4100 + l * 13), X = mazeExtras(m, l, 4100 + l * 13), at = (p) => p.r * m.W + p.c;
      let ok = true;
      X.gates.forEach((g, i) => { const near = spread(m, m.start, new Set(X.gates.slice(i).map(at))); ok &&= near.has(at(g.key)) && !near.has(at(m.end)) && !m.g[g.r][g.c]; });
      const all = spread(m, m.start); ok &&= all.has(at(m.end)) && X.crystals.every((c) => all.has(at(c)));
      out.push([l + 1, ok, X.crystals.length, X.gates.length, X.moles.length].join(' '));
    }
    return out;
  });
  assert(o.length === 20 && o.every((x) => x.includes('true')) && o[1] === '2 true 0 0 0' && o[2].endsWith('3 0 0') && o[19] === '20 true 3 2 3', JSON.stringify(o));
});

await test('maze: a shut gate stops you until its key is found; a mole blows out the lamp and the map is gone, then it is dizzy', async () => {
  const g = await R(page, (r, g) => {
    const G = g.gates[0], out = {}, side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([x, y]) => g.open(G.c - x, G.r - y));
    window.tick(0.1); g.moles = [];
    g.pos = { c: G.c - side[0], r: G.r - side[1] }; g.k = 1; g.walk(...side); out.shut = g.pos.c !== G.c || g.pos.r !== G.r;
    g.pos = { ...G.key }; g.pickUp(); g.pos = { c: G.c - side[0], r: G.r - side[1] }; g.walk(...side); out.open = g.pos.c === G.c && g.pos.r === G.r;
    r.makeGame(6); g = r.g; window.tick(0.1); for (const t of g.tiles) t.seen = true; const m = g.moles[0]; m.pos = { ...g.pos }; m.from = { ...g.pos }; m.k = 0; window.tick(0.1);
    out.seen = g.tiles.filter((t) => t.seen).length; out.all = g.tiles.length; out.dizzy = m.dizzy > 3; out.blown = g.blown; window.tick(1); out.again = g.blown; return out;
  });
  assert(g.shut && g.open && g.seen < g.all / 4 && g.dizzy && g.blown === 1 && g.again === 1, JSON.stringify(g));
});

await test('bells: a six-note tune is rung from its end, nine notes trade places, a twist gives a heart back; a puzzle has none', async () => {
  await hold('simon');
  const o = await R(page, (r, g) => {
    const out = { twists: [5, 6, 8, 9, 12, 15].map((n) => g.twistAt(n)) };
    const till = (ph) => { for (let i = 0; i < 2000 && g.phase !== ph; i++) window.tick(1 / 60); };
    g.seq = [0, 1, 2, 3, 0, 1]; g.hearts = 2; g.listen(0); till('answer');
    for (const b of [1, 0, 3, 2, 1, 0]) g.answer(b);
    out.back = [g.hearts, g.score, g.seq.length];
    g.seq = [0, 1, 2, 3, 0, 1, 2, 3, 0]; g.listen(0); till('trade'); till('answer'); window.tick(1);
    out.moved = g.bells.some((b, i) => b.place !== i); const near = (b) => Math.hypot(b.g.position.x - [0, 2.3, 0, -2.3][b.place], b.g.position.z - [-2.3, 0, 2.3, 0][b.place]) < 0.05; out.stand = g.bells.every(near);
    const dirs = [{ stepY: 1 }, { stepX: 1 }, { stepY: -1 }, { stepX: -1 }]; for (const b of [...g.seq]) window.tick(0.05, dirs[g.bells[b].place]);
    out.score = g.score; till('listen'); out.home = g.bells.every((b, i) => b.place === i);
    g.goal = 9; out.plain = g.twistAt(6); return out;
  });
  assert(o.twists.join() === ',back,,move,quick,back' && o.back.join() === '3,6,7' && o.moved && o.stand && o.score === 9 && o.home && o.plain === null, JSON.stringify(o));
});

await test('blocks: a chain and three rows at once earn a boom block, it clears round itself; rubble comes counted down, with a gem', async () => {
  await hold('blocks');
  const o = await R(page, (r, g) => {
    const out = {}, fill = (n) => { for (let i = 0; i < n; i++) { const row = Array(10).fill('T'); row[0] = null; g.grid[17 - i] = row; } };
    fill(3); g.kind = 'I'; g.rot = 1; g.px = -2; g.py = 5; out.fits = g.fits(g.px, g.py, g.rot); window.tick(0.02, { stepY: 1 }); window.tick(0.5);
    out.lines = g.lines; out.boom = g.kind === 'B' || g.next === 'B'; out.chain = g.chain;
    if (g.kind !== 'B') g.kind = 'B'; g.rot = 0; g.px = 3; g.py = 0; fill(2); window.tick(0.02, { stepY: 1 }); out.hole = g.grid.flat().filter(Boolean).length; out.booms = g.booms;
    g.lines = 10; g.rubbleIn = 0; g.rubble(); out.first = g.rubbleIn; for (let i = 0; i < 8; i++) g.rubble(); out.row = g.grid[17].filter((k) => k === 'K').length; out.gap = g.grid[17].filter((k) => !k).length;
    const s = g.score; g.grid[17] = g.grid[17].map((k) => k || 'G'); g.kind = 'O'; g.px = 3; g.py = 3; g.rot = 0; window.tick(0.02, { stepY: 1 }); out.gems = g.gems; out.more = g.score - s > 35; return out;
  });
  assert(o.fits && o.lines === 3 && o.boom && o.chain === 1 && o.booms === 1 && o.hole < 21 && o.hole >= 14 && o.first === 8 && o.row === 1 && o.gap === 1 && o.gems === 1 && o.more, JSON.stringify(o));
});

await sim(page, 0.2);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
