// The guest games' own places on the island (src/scenes/solo/sites.js, sitemodels.js, map.js SITES): one for every guest
// game, reached on foot, on free ground, each starting its game; what they do when you come; the climb to the little
// planet with real jumps; the map; the bridge; coming back to where you went in; and the letter about them.
import { open, close, startIsland, island, sim, test, assert, done, dismiss, shot, at } from '../lively/helper.mjs';

const T0 = at(2026, 6, 10, 11), KEYS = ['tenning', 'beanopocene', 'starlite', 'starhop', 'soulspire', 'foothold', 'tachyon'], WEST = ['soulspire', 'foothold', 'tachyon'];
const page = await open();
await startIsland(page, { time: T0, save: '(S) => { S.unlocks.bridge = true; }' });
await dismiss(page);
const stand = (key, dx = 0, dz = 0) => island(page, (I, S, G, [key, dx, dz]) => { const p = I.map.places.find((q) => q.id === `at-${key}`), P = I.player; Object.assign(P, { x: p.door.x + dx, z: p.door.z + dz, air: false, vy: 0 }); P.fy = I.map.supportAt(P.x, P.z, 9, I.walkState).y; P.y = P.fy; P.jy = 0; I.mode = 'walk'; }, [key, dx, dz]);

await test('every guest game has a place of its own, and standing before it you can go in', async () => {
  const ids = await island(page, (I) => I.map.places.filter((p) => p.site).map((p) => p.key));
  assert([...ids].sort().join() === [...KEYS].sort().join(), ids.join());
  for (const key of KEYS) {
    await stand(key); await sim(page, 0.4);
    const r = await island(page, async (I, S, G, key) => {
      const name = (await import('/src/core/i18n.js')).t(`game.${key}`), p = I.map.places.find((q) => q.id === `at-${key}`);
      let went = null; const was = G.launchGuest; G.launchGuest = (k) => { went = k; }; const act = I.interactions().a; act?.fn(); G.launchGuest = was; I.launching = false;
      return { text: act?.text || '', name, went, moved: Math.hypot(I.player.x - p.door.x, I.player.z - p.door.z), last: S.last.place, both: !!S.visited[key] && !!S.visited[`at-${key}`] };
    }, key);
    assert(r.text.includes(r.name) && r.went === key && r.moved < 0.1 && r.last === `at-${key}` && r.both, `${key}: ${JSON.stringify(r)}`);
  }
});

await test('you can walk there from home: no place is shut in, and the river is the only thing in the way', async () => {
  const r = await island(page, async (I, S, G, keys) => {
    const { HOME } = await import('/src/scenes/solo/map.js'), Q = 0.5, out = {};
    for (const bridge of [true, false]) {
      const st = { ...I.walkState, bridge }, seen = new Set(), key = (a, b) => a * 1000 + b, todo = [[Math.round(HOME.x / Q), Math.round((HOME.z + 4) / Q)]];
      seen.add(key(...todo[0]));
      while (todo.length) { const [a, b] = todo.pop(); for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) { if (Math.abs(c) > 130 || Math.abs(d) > 100 || seen.has(key(c, d)) || !I.map.walkable(c * Q, d * Q, 0.4, st)) continue; seen.add(key(c, d)); todo.push([c, d]); } }
      out[bridge] = keys.filter((k) => { const p = I.map.places.find((q) => q.id === `at-${k}`); return seen.has(key(Math.round(p.door.x / Q), Math.round(p.door.z / Q))); });
    }
    return out;
  }, KEYS);
  assert(r.true.length === 7, `with the bridge: ${r.true}`);
  assert(KEYS.filter((k) => !r.false.includes(k)).sort().join() === [...WEST].sort().join(), `without it: ${r.false}`);
});

await test('nothing else has its spot there: no tree, stall, project, dig spot, or thing to zap', async () => {
  const r = await island(page, async (I) => {
    const { SITES, SPREAD, BRANCHES } = await import('/src/scenes/solo/map.js'), out = [], hit = (x, z, r, why) => { for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < s.r - 1.4 + r) out.push(`${s.key}: ${why} ${x},${z}`); };
    for (const q of I.map.trees) if (I.map.obstacles.some((o) => o.x === q.x && o.z === q.z)) hit(q.x, q.z, 0.4, 'tree');
    for (const list of Object.values(I.zipzap)) if (Array.isArray(list)) for (const o of list) if (o?.kind && o.g) hit(o.x, o.z, 0.5, o.kind);
    for (const q of SPREAD) hit(q.x, q.z, q.r - 0.4, q.id); for (const q of BRANCHES) hit(q[0], q[1], 0, 'branch');
    const V = await import('/src/scenes/solo/village.js'); for (const [id, q] of Object.entries(V.PROJECTS || {})) hit(q.x, q.z, 1.6, id);
    const { LEAF_PILES } = await import('/src/scenes/solo/games.js'); for (const [x, z] of LEAF_PILES) hit(x, z, 0.8, 'leaves');
    const C = await import('/src/scenes/solo/creatures.js'); hit(C.TEA.x, C.TEA.z, 1.6, 'tea'); hit(C.MOREL.x, C.MOREL.z, 1.2, 'morel');
    for (const s of SITES) for (const p of [[s.x, s.z]]) if (I.map.pathDist(...p) < 2.6) out.push(`${s.key}: on a path`);
    return { out, projects: Object.keys(V.PROJECTS || {}).length };
  });
  assert(!r.out.length && r.projects >= 5, JSON.stringify(r));
});

await test('they sleep until you come, and each wakes in its own way', async () => {
  const look = () => island(page, (I) => { const B = I.sites.by; return { lit: B.soulspire.m.lit.filter((q) => q.color.r > 0.5).length, door: B.foothold.m.door.position.y, ship: B.tachyon.m.ship.position.y, look: B.beanopocene.m.folk.map((f) => f.rotation.y), eyes: B.tenning.m.eyes[0].color.getHex(), k: Object.fromEntries(Object.entries(B).map(([k, s]) => [k, s.k])) }; });
  await island(page, (I) => { I.player.x = 0; I.player.z = 12; }); await sim(page, 12);
  const a = await look(); assert(!a.lit && a.door < 0.7 && a.ship < 0.95 && Object.values(a.k).every((k) => k < 0.05), JSON.stringify(a));
  await stand('soulspire'); await sim(page, 1.0); const mid = (await look()).lit; await sim(page, 4); const all = (await look()).lit; assert(mid < all && all === 6, `windows ${mid} then ${all}`);
  await stand('foothold'); await sim(page, 4); assert((await look()).door > 1.4, 'the dome opens');
  await stand('tachyon'); await sim(page, 4); const t = await look(); assert(t.ship > 1.2 && t.lit === 0, `the ship lifts, the spire is dark again: ${JSON.stringify(t)}`);
  await stand('tenning'); await sim(page, 3); assert((await look()).eyes === 0xfff6c8, 'the car starts');
  await stand('beanopocene'); await sim(page, 2); const b = await island(page, (I) => { const s = I.sites.by.beanopocene, P = I.player; return s.m.folk.every((f) => { const w = Math.atan2(P.x - s.x - f.position.x, P.z - s.z - f.position.z); return Math.abs(Math.atan2(Math.sin(w - f.rotation.y), Math.cos(w - f.rotation.y))) < 0.1; }); }); assert(b, 'the tiny people look up at you');
});

await test('round the little planet you are light: up the rocks with real jumps, and onto the top of it; elsewhere a jump is a jump', async () => {
  const peak = async () => island(page, (I, S, G) => { const y = I.player.fy; let top = y; I.jump(); for (let i = 0; i < 90; i++) { G.simulate(1 / 30, 1 / 30); top = Math.max(top, I.player.fy); if (!I.player.air) break; } return top - y; });
  await stand('starlite', 0, 0.6); const plain = await peak(); await stand('starhop', -2.4, 1.4); const light = await peak();
  assert(plain > 0.8 && plain < 1.4 && light > 2.4 && light < 4, `${plain} and ${light}`);
  const r = await island(page, (I, S, G) => {
    const s = I.sites.by.starhop, P = I.player, pl = s.m.plats, log = [], real = I.moveOf;
    for (const o of pl) { // from where it stands: aim at the next, jump, and steer in the air by the stick
      const want = o; I.jump();
      for (let i = 0; i < 120 && P.air; i++) { const dx = want.x - P.x, dz = want.z - P.z, d = Math.hypot(dx, dz); if (P.fy > want.top - 0.3 && d > 0.05) { const v = Math.min(d, 5.2 / 30); P.x += (dx / d) * v; P.z += (dz / d) * v; } G.simulate(1 / 30, 1 / 30); }
      log.push(P.on === want);
      if (P.on !== want) break;
    }
    G.simulate(2, 1 / 30); // (and it holds you)
    return { log, up: I.sites.up, y: +P.fy.toFixed(2), planet: !!P.on?.planet, real: !!real };
  });
  assert(r.log.length === 4 && r.log.every(Boolean) && r.up && r.planet, JSON.stringify(r));
  await shot(page, 'site-planet');
});

await test('the paint sticks to your feet for a few steps', async () => {
  await stand('starlite', -1.6, -0.6); await sim(page, 0.2);
  const n = await island(page, (I, S, G) => { const P = I.player, z = P.z; for (let i = 0; i < 40; i++) { P.x -= 0.1; P.z = z + 1.6; G.simulate(1 / 30, 1 / 30); } return { n: I.sites.step.n, shown: I.sites.prints.visible }; });
  assert(n.n >= 4 && n.n <= 14 && n.shown, JSON.stringify(n));
});

await test('they are on the map; over the river they wait for the bridge; and the spire\'s lamp burns only for a won game', async () => {
  const r = await island(page, (I, S) => {
    const marks = () => I.atlas.markers('main').filter((m) => m.key.startsWith('place:at-')), a = marks(); S.unlocks.bridge = false; const b = marks().filter((m) => m.locked).map((m) => m.key.slice(9)); S.unlocks.bridge = true;
    const dark = I.sites.by.soulspire.m.rays.visible; S.from.got.soulspire = ['morrow']; I.sites.tuneSpire(); const part = I.sites.by.soulspire.m.rays.visible; S.from.got.soulspire = ['morrow', 'quill', 'tansy', 'spire']; I.sites.tuneSpire(); const won = I.sites.by.soulspire.m.rays.visible; delete S.from.got.soulspire;
    return { n: a.length, named: a.every((m) => m.name && !/game\./.test(m.name)), b: b.sort().join(), dark, part, won };
  });
  assert(r.n === 7 && r.named && r.b === [...WEST].sort().join() && !r.dark && !r.part && r.won, JSON.stringify(r));
});

await test('back from a game you stand at the place you went in by, and at the door if you went in there', async () => {
  for (const id of ['at-foothold', 'foothold']) {
    await page.evaluate((id) => { const I = window.game.current; I.save.last = { place: id, at: Date.now() + (window.__islandTimeOffset || 0) }; I.dirty = true; I.flush(); window.game.enterSolo(window.__testProfile, 'kb0'); }, id);
    await page.waitForFunction(() => window.game.current?.constructor?.name === 'SoloIslandScene' && !window.game.switching && window.game.current.player, null, { timeout: 30000 });
    const d = await island(page, (I, S, G, id) => { const p = I.map.places.find((q) => q.id === id); return Math.hypot(I.player.x - p.door.x, I.player.z - p.door.z); }, id);
    assert(d < 1.6, `${id}: ${d}`);
  }
});

await test('an island from before gets one letter about them, a new one none', async () => {
  const r = await page.evaluate(async () => {
    const { loadIsland, freshIsland } = await import('/src/scenes/solo/save.js'), S = freshIsland(); delete S.sites; S.intro = true;
    const n = (ro) => loadIsland(ro).mail.filter((m) => m.id === 'sites').length, old = { progress: { island: S } };
    return [n(old), n(old), n({ progress: {} })];
  });
  assert(r.join() === '1,1,0', r.join());
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
