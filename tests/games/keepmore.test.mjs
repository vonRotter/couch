// Pillow Keep Solo, the newer layer (scenes/keepsolo/more.js): what each floor places (always reachable, never on
// the stairs or the start, the same again from the same seed), the four new grumbles, wishing stones, jars, the
// coin thief, the grumpy chest, the secret closet, the traps, and no labels left behind.
import { open, close, sim, press, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';

const page = await open();
const K = (fn, arg) => page.evaluate(([src, arg]) => { const G = window.game, k = G.current; return (0, eval)(`(${src})`)(k, k.hero, k.more, arg); }, [String(fn), arg]);
await soloIsland(page);
await page.evaluate(() => window.game.startGame('keepsolo', {}));
await page.waitForFunction(() => window.game.current?.constructor?.name === 'KeepSoloScene' && !window.game.switching, null, { timeout: 30000 });
await sim(page, 0.6);
await press(page, 'Space');
await sim(page, 1);

/** Put floor g up right away, empty of grumbles unless `keep`; the hero strong enough to stay up. */
const floor = async (g, { seed = 7, keep = false } = {}) => {
  await K((k, e, m, [g, seed, keep]) => {
    k.askTeach = () => {}; k.teach = null;
    if (k.kind === 'town') k.leaveTown(); else k.disposeWorld(k.snapshotWorld());
    k.enterFloorNow(g, seed);
    k.moving = false;
    if (!keep) { for (const o of k.grumbles) { o.label?.remove(); k.level.remove(o.g); } k.grumbles = []; for (const n of k.nests) n.done = true; k.more.traps.length = 0; }
    e.bless = null; e.st.maxHp = 1e5; e.hp = 1e5;
  }, [g, seed, keep]);
  await sim(page, 0.1);
};
/** An open spot well inside a room (for staging). */
const stage = () => K((k, e) => {
  const s = k.openSpots(Math.random).find((s) => { for (let a = 0; a < 6.2; a += 0.4) for (const d of [2, 3.4]) if (!k.walkableAt(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d)) return false; return true; }) || k.openSpots(Math.random)[0];
  e.x = s.x; e.z = s.z; e.fx = 0; e.fz = 1; k.updateFlow(); k.updateCamera(0, true);
  return s;
});

await test('40 floors: all the new things can be reached, keep clear of the start and the stairs, and come back the same', async () => {
  const bad = [], seen = { stones: 0, grumpy: 0, thief: 0, secret: 0, traps: 0, jars: 0 };
  for (let i = 0; i < 40; i++) {
    const g = [0, 1, 2, 3, 4, 6, 7, 9, 10, 13][i % 10], seed = 1000 + i * 77;
    await floor(g, { seed, keep: true });
    const r = await K((k, e, m) => {
      const reach = (secret) => {
        // flood from the start, doors open (the secret one only if asked)
        const ok = (c, r) => { const v = k.cell(c, r); return v === 2 || v === 4 || (v === 3 && (!k.doorAt.get(r * k.W + c).secret || secret)); };
        const q = [[k.tileC(k.start.x), k.tileR(k.start.z)]], S = new Set([q[0].join()]);
        for (let h = 0; h < q.length; h++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = [q[h][0] + a, q[h][1] + b]; if (ok(...n) && !S.has(n.join())) { S.add(n.join()); q.push(n); } }
        return (o) => S.has([k.tileC(o.x), k.tileR(o.z)].join());
      };
      const R = reach(false), RS = reach(true);
      const grumpy = k.chests.filter((c) => c.grumpy), thief = k.grumbles.filter((x) => x.kind === 'thief');
      const all = [...m.stones, ...m.traps, ...m.jars, ...grumpy, ...thief];
      const out = [];
      for (const o of all) { if (!R(o)) out.push('unreachable'); if (Math.hypot(o.x - k.start.x, o.z - k.start.z) < 2.4) out.push('on the start'); if (k.inStairs(o.x, o.z)) out.push('on the stairs'); }
      if (m.secret) { if (R(m.secret.in)) out.push('the closet is open'); if (!RS(m.secret.in)) out.push('the closet cannot be reached'); }
      for (const o of [...k.chests, ...k.items.filter((i) => i.kind === 'key')]) if (!R(o)) out.push('chest or key lost');
      return { out, n: { stones: m.stones.length, grumpy: grumpy.length, thief: thief.length, secret: m.secret ? 1 : 0, traps: m.traps.length, jars: m.jars.length }, sig: JSON.stringify([m.stones.map((s) => [s.x, s.z, s.id]), m.jars.map((s) => [s.x, s.z]), m.traps.map((s) => [s.x, s.z]), m.secret && [m.secret.c, m.secret.r]]) };
    });
    if (r.out.length) bad.push(`g${g} seed ${seed}: ${[...new Set(r.out)]}`);
    for (const x in r.n) seen[x] += r.n[x] ? 1 : 0;
    if (i % 9 === 0) { await floor(g, { seed, keep: true }); const again = await K((k, e, m) => JSON.stringify([m.stones.map((s) => [s.x, s.z, s.id]), m.jars.map((s) => [s.x, s.z]), m.traps.map((s) => [s.x, s.z]), m.secret && [m.secret.c, m.secret.r]])); if (again !== r.sig) bad.push(`g${g}: not the same the second time`); }
  }
  console.log('   floors with each:', JSON.stringify(seen));
  assert(!bad.length, bad.join('; '));
  assert(seen.jars === 40 && seen.stones >= 20 && seen.traps >= 30 && seen.grumpy >= 8 && seen.thief >= 4 && seen.secret >= 12, JSON.stringify(seen));
});

await test('the first floor stays gentle (no new grumbles, traps, or thief); later acts bring their own', async () => {
  const kinds = async (g) => { const all = new Set(); for (let s = 1; s < 7; s++) { await floor(g, { seed: s, keep: true }); for (const k of await K((k) => k.grumbles.map((x) => x.kind))) all.add(k); } return [...all]; };
  const a = await kinds(0);
  assert(a.every((x) => ['basic', 'charger', 'thrower', 'shield'].includes(x)), a.join());
  assert(await K((k, e, m) => m.traps.length === 0), 'no traps on floor 1');
  for (const [g, want] of [[4, 'nurse'], [7, 'skater'], [10, 'dreamer']]) assert((await kinds(g)).includes(want), `${want} on floor ${g}`);
});

await test('a balloon grumble: bonked next to its friends, it pops and takes them along; left alone it swells and pops on you', async () => {
  await floor(1);
  await stage();
  await K((k, e) => { for (const [x, kind] of [[0, 'balloon'], [1, 'basic'], [-1, 'basic']]) { const g = k.spawnGrumble(e.x + x, e.z + 2.6, null, kind, null, { idle: true }); if (kind === 'basic') g.hp = g.max; } k.hitGrumble(k.grumbles[0], 1e4, e); });
  await sim(page, 0.5);
  assert(await K((k) => k.grumbles.length === 0), 'all three gone');
  const hp0 = await K((k, e) => { e.inv = 0; const g = k.spawnGrumble(e.x, e.z + 1.6, null, 'balloon', null, { idle: true }); g.state = 'walk'; g.actCd = 0; return e.hp; });
  await sim(page, 1.6);
  const r = await K((k, e) => ({ hp: e.hp, n: k.grumbles.length }));
  assert(r.n === 0 && r.hp < hp0, JSON.stringify(r));
});

await test('a nurse mends her friends from a distance', async () => {
  await floor(4);
  await stage();
  await K((k, e) => { const n = k.spawnGrumble(e.x + 3, e.z, null, 'nurse', null, { idle: true }), b = k.spawnGrumble(e.x - 3, e.z, null, 'basic', null, { idle: true }); n.state = 'walk'; n.actCd = 0; b.hp = b.max * 0.3; });
  await sim(page, 0.4);
  assert(await K((k) => k.grumbles.find((g) => g.kind === 'basic').hp > k.grumbles.find((g) => g.kind === 'basic').max * 0.6), 'mended');
});

await test('a soap skater keeps gliding, stays inside, and stops for a moment when bonked', async () => {
  await floor(7);
  await stage();
  await K((k, e) => { const g = k.spawnGrumble(e.x + 2.5, e.z, null, 'skater', null, { idle: true }); g.state = 'walk'; window.__path = 0; });
  let far = 0, last = null;
  for (let i = 0; i < 20; i++) {
    await sim(page, 0.25);
    const p = await K((k) => { const g = k.grumbles[0]; return g && { x: g.x, z: g.z, ok: k.walkableAt(g.x, g.z) }; });
    assert(p?.ok, 'on the floor');
    if (last) far += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
  }
  assert(far > 9, `glided ${far.toFixed(1)}`);
  assert(await K((k, e) => { const g = k.grumbles[0]; g.state = 'walk'; g.hp = 1e5; k.hitGrumble(g, 1, e); return g.state === 'dizzy' && k.more.suds.length > 0; }), 'dizzy, and suds');
});

await test('a dreamer: two echoes that burst at a touch and give nothing; they go when the real one does', async () => {
  await floor(10);
  await stage();
  await K((k, e) => { const g = k.spawnGrumble(e.x + 3, e.z, null, 'dreamer', null, { idle: true }); g.state = 'walk'; g.actCd = 0; });
  await sim(page, 0.1);
  const r = await K((k, e) => {
    const ech = k.grumbles.filter((g) => g.kind === 'echo'), fl = k.hs.stats.fluffed;
    const n = ech.length;
    k.hitGrumble(ech[0], 1, e);
    const same = k.hs.stats.fluffed === fl && k.items.every((i) => i.kind !== 'coin' || Math.hypot(i.x - ech[0].x, i.z - ech[0].z) > 0.8);
    k.hitGrumble(k.grumbles.find((g) => g.kind === 'dreamer'), 1e5, e);
    return { n, same, left: k.grumbles.filter((g) => !g.dead).length };
  });
  assert(r.n === 2 && r.same && r.left === 0, JSON.stringify(r));
});

await test('wishing stones: stand on one, the other goes out; the blessing works and runs out', async () => {
  await floor(3, { seed: 3 });
  const dmg0 = await K((k, e) => { e.st.luck = 0; return k.rollDmg(e); });
  await K((k, e, m) => { m.stones[0].id = 'might'; e.x = m.stones[0].x; e.z = m.stones[0].z; });
  await sim(page, 0.8);
  const r = await K((k, e, m) => ({ id: e.bless?.id, used: m.stones.every((s) => s.used), dmg: k.rollDmg(e), top: document.body.innerText.includes('Big bonks') }));
  assert(r.id === 'might' && r.used && Math.abs(r.dmg / dmg0 - 1.5) < 0.01 && r.top, JSON.stringify(r));
  await K((k, e) => { e.bless.t = 0.05; });
  await sim(page, 0.3);
  assert(await K((k, e) => e.bless === null), 'over');
});

await test('jars break under a swing with the attack button', async () => {
  await floor(3, { seed: 3 });
  const n0 = await K((k, e, m) => { const j = m.jars[0]; e.x = j.x; e.z = j.z + 1.2; e.fx = 0; e.fz = -1; return m.jars.length; });
  await press(page, 'Space');
  await sim(page, 0.5);
  assert(await K((k, e, m, n) => m.jars.length < n, n0), 'fewer jars');
});

await test('the coin thief runs away, drops coins when bonked, and pays when caught; else it is gone in the end', async () => {
  await floor(4);
  await stage();
  const at = await K((k, e) => { const g = k.makeThief(e.x + 2, e.z); g.state = 'walk'; return Math.hypot(g.x - e.x, g.z - e.z); });
  await sim(page, 1.5);
  const r = await K((k, e) => { const g = k.grumbles[0], n = k.items.length; const d = Math.hypot(g.x - e.x, g.z - e.z); g.hp = 1e5; k.hitGrumble(g, 1, e); const c = k.items.length - n; g.hp = 1; k.hitGrumble(g, 10, e); return { d, c, all: k.items.length - n, gear: k.items.some((i) => i.kind === 'gear') }; });
  assert(r.d > at + 2 && r.c === 2 && r.all >= 15 && r.gear, JSON.stringify(r));
  await K((k, e) => { const g = k.makeThief(e.x + 2, e.z); g.state = 'walk'; g.runT = 0.2; });
  await sim(page, 0.5);
  assert(await K((k) => k.grumbles.length === 0), 'gone');
});

await test('the grumpy chest: three waves, then the treasure', async () => {
  await floor(1);
  await stage();
  await K((k, e) => { k.makeGrumpy(e.x, e.z - 2); k.openChest(k.chests.at(-1)); });
  const waves = [];
  for (let i = 0; i < 40 && (await K((k, e, m) => !!m.trial)); i++) {
    await sim(page, 0.4);
    const w = await K((k, e, m) => { const n = m.trial?.wave; if (n) for (const g of [...m.trial.foes]) if (!g.dead) k.hitGrumble(g, 1e5, e); return n; });
    if (w && w !== waves.at(-1)) waves.push(w);
  }
  assert(waves.join() === '1,2,3', waves.join());
  assert(await K((k) => k.items.filter((i) => i.kind === 'gear').length >= 2), 'gear');
});

await test('a cracked wall: three bonks open a closet with something in it', async () => {
  let seed = 1;
  for (; seed < 30; seed++) { await floor(4, { seed }); if (await K((k, e, m) => !!m.secret)) break; }
  const r0 = await K((k, e, m) => { const s = m.secret; const dx = Math.sign(s.x - s.in.x), dz = Math.sign(s.z - s.in.z); e.x = s.x + dx * 1.7; e.z = s.z + dz * 1.7; e.fx = -dx; e.fz = -dz; return { shut: !k.walkable(s.c, s.r), goal: k.doors.includes(s.door) }; });
  assert(r0.shut && !r0.goal, JSON.stringify(r0));
  for (let i = 0; i < 4; i++) { await press(page, 'Space'); await sim(page, 0.7); }
  const r = await K((k, e, m) => ({ open: k.walkable(m.secret.c, m.secret.r), loot: k.items.filter((i) => Math.hypot(i.x - m.secret.in.x, i.z - m.secret.in.z) < 3).map((i) => i.kind) }));
  assert(r.open && r.loot.includes('gear') && r.loot.includes('coin'), JSON.stringify(r));
});

await test('a trap paints its circle first, then hurts the hero and the grumbles alike', async () => {
  await floor(7);
  await stage();
  const h0 = await K((k, e, m) => { k.makeTrap(e.x, e.z, Math.random); m.traps[0].t = 0; const g = k.spawnGrumble(e.x + 1.2, e.z, null, 'shield', null, { idle: true }); e.inv = 0; window.__g = g; return [e.hp, g.hp]; });
  await sim(page, 0.5);
  assert(await K((k, e, m, h) => e.hp === h[0] && k.hazards.list.length === 1, h0), 'a warning first');
  await sim(page, 1.2);
  assert(await K((k, e, m, h) => e.hp < h[0] && window.__g.hp < h[1], h0), 'both hurt');
});

await test('back in town and out again: nothing of the floor is left on the screen; no console errors', async () => {
  await floor(3, { seed: 3, keep: true });
  await K((k) => k.goTown('portal'));
  await sim(page, 2);
  await page.waitForTimeout(900);
  await sim(page, 1);
  const r = await page.evaluate(() => ({ kind: window.game.current.kind, left: [...document.querySelectorAll('.label')].filter((l) => l.style.display !== 'none' && /Big bonks|Fast feet|Bubble armor|Coin rain|Pillow storm|thief/.test(l.textContent)).length }));
  assert(r.kind === 'town' && r.left === 0, JSON.stringify(r));
  assert(!page.errors.length, page.errors.join('\n'));
});

await close(page);
done();
