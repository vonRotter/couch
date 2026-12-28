// The fairground (src/scenes/solo/fair.js, fairmodels.js, map.js FAIR): the one place where the guest games start. An
// attraction for every guest game, in the same cloth and wood, reached on foot, on free ground, with its name on it; what
// they do when you come; the moon bounce; the map and the passport; coming back; the letter to islands from before; and
// the page that holds a game from another site (visit.html, src/visit.js).
import { open, close, startIsland, island, sim, test, assert, done, dismiss, shot, at, BASE } from '../lively/helper.mjs';

const T0 = at(2026, 6, 10, 11), KEYS = ['beanopocene', 'starlite', 'foothold', 'tachyon', 'soulspire', 'tenning', 'starhop'];
const page = await open();
await startIsland(page, { time: T0 });
await dismiss(page);
const stand = (key, dx = 0, dz = 0) => island(page, (I, S, G, [key, dx, dz]) => { const p = I.map.places.find((q) => q.id === key), P = I.player; Object.assign(P, { x: p.door.x + dx, z: p.door.z + dz, air: false, vy: 0 }); P.fy = I.map.supportAt(P.x, P.z, 9, I.walkState).y; P.y = P.fy; P.jy = 0; I.mode = 'walk'; }, [key, dx, dz]);

await test('every guest game has one attraction and no other place on the island, and before it you can go in', async () => {
  const ids = await island(page, async (I) => { const { GUEST_WON } = await import('/src/core/guestlink.js'); return { fair: I.map.places.filter((p) => p.room === 'fair').map((p) => p.id), guests: I.map.places.filter((p) => p.guest).map((p) => p.guest), won: Object.keys(GUEST_WON) }; });
  assert(ids.fair.join() === KEYS.join() && ids.guests.join() === KEYS.join() && ids.won.every((k) => KEYS.includes(k)), JSON.stringify(ids));
  for (const key of KEYS) {
    await stand(key); await sim(page, 0.4);
    const r = await island(page, async (I, S, G, key) => {
      const name = (await import('/src/core/i18n.js')).t(`game.${key}`), p = I.map.places.find((q) => q.id === key);
      let went = null; const was = G.launchGuest; G.launchGuest = (k) => { went = k; }; const act = I.interactions().a; act?.fn(); G.launchGuest = was; I.launching = false; I.updateLabels();
      const tags = I.placeTags.filter((q) => q.pl.room === 'fair' && q.el.style.display !== 'none').map((q) => q.pl.id);
      return { text: act?.text || '', name, went, moved: Math.hypot(I.player.x - p.door.x, I.player.z - p.door.z), last: S.last.place, visited: !!S.visited[key], tags };
    }, key);
    assert(r.text.includes(r.name) && r.went === key && r.moved < 0.1 && r.last === key && r.visited && r.tags.join() === key, `${key}: ${JSON.stringify(r)}`);
  }
});

await test('you can walk to every one from home, before any bridge is mended', async () => {
  const r = await island(page, async (I, S, G, keys) => {
    const { HOME } = await import('/src/scenes/solo/map.js'), Q = 0.5, out = {};
    for (const bridge of [true, false]) {
      const st = { ...I.walkState, bridge }, seen = new Set(), key = (a, b) => a * 1000 + b, todo = [[Math.round(HOME.x / Q), Math.round((HOME.z + 4) / Q)]];
      seen.add(key(...todo[0]));
      while (todo.length) { const [a, b] = todo.pop(); for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) { if (Math.abs(c) > 130 || Math.abs(d) > 100 || seen.has(key(c, d)) || !I.map.walkable(c * Q, d * Q, 0.4, st)) continue; seen.add(key(c, d)); todo.push([c, d]); } }
      out[bridge] = keys.filter((k) => { const p = I.map.places.find((q) => q.id === k); return seen.has(key(Math.round(p.door.x / Q), Math.round(p.door.z / Q))); });
    }
    return out;
  }, KEYS);
  assert(r.true.length === 7 && r.false.length === 7, JSON.stringify(r));
});

await test('nothing else has its spot there: no tree, stall, project, dig spot, or thing to zap', async () => {
  const r = await island(page, async (I) => {
    const { FAIR, SPREAD, BRANCHES } = await import('/src/scenes/solo/map.js'), out = [], hit = (x, z, r, why) => { for (const s of FAIR) if (Math.hypot(x - s.x, z - s.z) < s.r - 0.9 + r) out.push(`${s.key}: ${why} ${x},${z}`); };
    for (const q of I.map.trees) if (I.map.obstacles.some((o) => o.x === q.x && o.z === q.z)) hit(q.x, q.z, 0.4, 'tree');
    for (const list of Object.values(I.zipzap)) if (Array.isArray(list)) for (const o of list) if (o?.kind && o.g) hit(o.x, o.z, 0.5, o.kind);
    for (const q of SPREAD) hit(q.x, q.z, q.r - 0.4, q.id); for (const q of BRANCHES) hit(q[0], q[1], 0, 'branch');
    const V = await import('/src/scenes/solo/village.js'); for (const [id, q] of Object.entries(V.PROJECTS || {})) hit(q.x, q.z, 1.6, id);
    const { LEAF_PILES, ARENA } = await import('/src/scenes/solo/games.js'); for (const [x, z] of LEAF_PILES) hit(x, z, 0.8, 'leaves'); hit((ARENA.x0 + ARENA.x1) / 2, ARENA.fort, 1.4, 'snow fort'); for (const [x, z] of LEAF_PILES) if (!I.map.walkable(x, z, 0.4, I.walkState)) out.push(`leaves in something ${x},${z}`);
    const C = await import('/src/scenes/solo/creatures.js'); hit(C.TEA.x, C.TEA.z, 1.6, 'tea'); hit(C.MOREL.x, C.MOREL.z, 1.2, 'morel'); hit(C.MOREL.cart.x, C.MOREL.cart.z, 0.7, 'cart');
    for (const s of FAIR) if (I.map.pathDist(s.x, s.z) < s.r) out.push(`${s.key}: on a path`);
    const { SOCIAL } = await import('/src/scenes/solo/social.js'); for (const [id, s] of Object.entries(SOCIAL)) hit(s.at.x, s.at.z, 0.5, id);
    const F = [ARENA.fort, ARENA.myFort].flatMap((z) => [-1.1, 0, 1.1].map((d) => [(ARENA.x0 + ARENA.x1) / 2 + d, z])); // (the snow forts, and the trees you can chop, stand clear of every other tree)
    for (const q of [...I.map.trees.filter((q) => I.map.obstacles.some((o) => o.x === q.x && o.z === q.z)), ...I.zipzap.trees]) { for (const [x, z] of F) if (Math.hypot(q.x - x, q.z - z) < 1.6) out.push(`fort by a tree ${x},${z}`); for (const o of I.zipzap.trees) if (o !== q && Math.hypot(q.x - o.x, q.z - o.z) < 2.6) out.push(`two trees ${o.x},${o.z}`); }
    if (I.surprise?.moved?.length) out.push(`moved ${I.surprise.moved}`);
    return { out, projects: Object.keys(V.PROJECTS || {}).length };
  });
  assert(!r.out.length && r.projects >= 5, JSON.stringify(r));
});

await test('they are one fairground: the same red and white cloth on every one of them', async () => {
  const r = await island(page, async (I) => {
    const { makeAttraction, CLOTH } = await import('/src/scenes/solo/fairmodels.js'), Color = I.M.lamp.color.constructor, out = {}, cloth = CLOTH.map((c) => new Color(c));
    for (const k of Object.keys(I.map.fair)) { const n = [0, 0], m = makeAttraction(k, I.M.lamp); for (const g of [m.props, m.live]) g.traverse((o) => { const i = CLOTH.indexOf(o.material?.color?.getHex?.()); if (i >= 0) n[i]++; const v = o.geometry?.attributes.color; if (v) cloth.forEach((c, k) => { for (let j = 0; j < v.count; j += 6) if (Math.abs(v.getX(j) - c.r) + Math.abs(v.getY(j) - c.g) + Math.abs(v.getZ(j) - c.b) < 0.01) n[k]++; }); }); out[k] = n; }
    return out;
  });
  assert(Object.keys(r).length === 7 && Object.values(r).every(([a, b]) => a >= 5 && b >= 5), JSON.stringify(r));
});

await test('they rest until you come, and each wakes in its own way', async () => {
  const look = () => island(page, (I) => { const B = I.fair.by; return { lit: B.soulspire.m.lit.filter((q) => q.color.r > 0.5).length, ghosts: B.soulspire.m.ghosts.filter((g) => g.visible).length, ship: B.tachyon.m.arms[0].rotation.z, spin: B.tachyon.m.spin.rotation.y, eyes: B.tenning.m.cars.map((c) => c.userData.eyes.color.getHex()), car: B.tenning.m.cars[0].userData.a, down: B.foothold.m.bugs.filter((b) => b.userData.down > 0).length, k: Object.fromEntries(Object.entries(B).map(([k, s]) => [k, s.k])) }; });
  await island(page, (I) => { I.player.x = 0; I.player.z = 12; }); await sim(page, 12);
  const a = await look(); assert(!a.lit && !a.ghosts && a.ship < -0.5 && Object.values(a.k).every((k) => k < 0.05), JSON.stringify(a));
  await sim(page, 2); const still = await look(); assert(Math.abs(still.car - a.car) < 0.01 && Math.abs(still.spin - a.spin) < 0.02, 'at rest nothing drives or turns');
  await stand('soulspire'); await sim(page, 1.0); const mid = (await look()).lit; await sim(page, 5); const all = await look(); assert(mid < all.lit && all.lit === 6 && all.ghosts === 2, `windows ${mid} then ${JSON.stringify(all)}`);
  await stand('foothold'); let down = 0; for (let i = 0; i < 8; i++) { await sim(page, 1); down = Math.max(down, (await look()).down); } assert(down > 0, 'a tin bug goes under');
  await stand('tachyon'); await sim(page, 4); const t = await look(); assert(t.ship > 0 && t.spin > still.spin + 2, `the ships lift and fly round: ${JSON.stringify(t)}`);
  await stand('tenning'); await sim(page, 3); const c = await look(); assert(c.eyes.every((e) => e === 0xfff6c8) && c.car > still.car + 1, 'the cars drive');
  await sim(page, 20); assert(await island(page, (I) => { const [a, b] = I.fair.by.tenning.m.cars; return a.position.distanceTo(b.position) > 0.6; }), 'and do not drive into each other');
  await stand('starlite'); let balls = 0; for (let i = 0; i < 12; i++) { await sim(page, 0.4); balls += await island(page, (I) => I.fair.by.starlite.m.balls.filter((b) => b.visible).length); } assert(balls > 2, 'paint flies at the wall');
  await stand('beanopocene'); await sim(page, 2); const b = await island(page, (I) => { const s = I.fair.by.beanopocene, P = I.player; return s.m.folk.every((f) => { const w = Math.atan2(P.x - s.x - f.position.x, P.z - s.z - f.position.z); return Math.abs(Math.atan2(Math.sin(w - f.rotation.y), Math.cos(w - f.rotation.y))) < 0.1; }); }); assert(b, 'the tiny people look up at you');
});

await test('on the moon bounce you are light; beside it a jump is a jump', async () => {
  const peak = async () => island(page, (I, S, G) => { const y = I.player.fy; let top = y; I.jump(); for (let i = 0; i < 90; i++) { G.simulate(1 / 30, 1 / 30); top = Math.max(top, I.player.fy); if (!I.player.air) break; } return top - y; });
  await stand('starlite', 0, 0.6); const plain = await peak();
  await island(page, (I) => { const s = I.fair.by.starhop; Object.assign(I.player, { x: s.x, z: s.z, air: false, vy: 0 }); I.player.fy = I.map.supportAt(s.x, s.z, 9, I.walkState).y; }); await sim(page, 0.3);
  const on = await island(page, (I) => !!I.player.on?.moon), light = await peak();
  assert(on && plain > 0.8 && plain < 1.4 && light > 2.4 && light < 4, `${on} ${plain} and ${light}`);
  await shot(page, 'fair-moon');
});

await test('the map has one marker for the fairground, the passport and Coach send you there, and the tower\'s lamp burns only for a won game', async () => {
  const r = await island(page, async (I, S) => {
    const P = await import('/src/core/passport.js'), marks = I.atlas.markers('main').filter((m) => m.key === 'place:fair' || m.key === 'place:hall' || I.map.places.some((p) => p.guest && m.key === `place:${p.id}`));
    const lamp = () => { I.fair.tuneSpire(); return I.fair.by.soulspire.m.rays.visible; }, dark = lamp(); S.from.got.soulspire = ['morrow']; const part = lamp(); S.from.got.soulspire = ['morrow', 'quill', 'tansy', 'spire']; const won = lamp(); delete S.from.got.soulspire; lamp();
    return { marks: marks.map((m) => [m.key, m.name, m.sub]), places: Object.values(P.GAMES).map((g) => g.place).filter((p) => p === 'place:fair').length, open: I.coach.avail('tenning').open, lamp: [dark, part, won].join() };
  });
  const fair = r.marks.find((m) => m[0] === 'place:fair'), hall = r.marks.find((m) => m[0] === 'place:hall');
  assert(r.marks.length === 2 && fair && fair[1] === 'The Fairground' && /Tenning/.test(fair[2]) && /Soulspire/.test(fair[2]) && !/Soulspire/.test(hall[2]), JSON.stringify(r.marks));
  assert(r.places === 7 && r.open && r.lamp === 'false,false,true', JSON.stringify(r));
});

await test('back from a game you stand where you went in, also in a save from when it had a place of its own', async () => {
  for (const [place, id] of [['foothold', 'foothold'], ['at-tachyon', 'tachyon']]) {
    await page.evaluate((id) => { const I = window.game.current; I.save.last = { place: id, at: Date.now() + (window.__islandTimeOffset || 0) }; I.dirty = true; I.flush(); window.game.enterSolo(window.__testProfile, 'kb0', { place: 'island' }); }, place);
    await page.waitForFunction(() => window.game.current?.constructor?.name === 'SoloIslandScene' && !window.game.switching && window.game.current.player, null, { timeout: 30000 });
    const d = await island(page, (I, S, G, id) => { const p = I.map.places.find((q) => q.id === id); return Math.hypot(I.player.x - p.door.x, I.player.z - p.door.z); }, id);
    assert(d < 1.6, `${place}: ${d}`);
  }
});

await test('Tenning promises no prize, and its door opens our own page without a word about the child', async () => {
  const info = await island(page, (I) => I.placeInfo(I.map.places.find((p) => p.id === 'tenning')));
  assert(info && !/win the whole game|⭐/.test(info), info);
  await page.route('https://tenning.ymse.land/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body>the other game</body>' }));
  const asked = [];
  page.on('request', (q) => { if (q.url().startsWith('https://tenning')) asked.push([q.url(), q.headers().referer || '']); });
  await Promise.all([page.waitForURL(/visit\.html/, { timeout: 20000 }), page.evaluate(() => window.game.launchGuest('tenning'))]);
  await page.waitForSelector('iframe');
  await page.frameLocator('iframe').locator('text=the other game').waitFor({ timeout: 10000 });
  const q = new URL(page.url()).searchParams;
  assert([...q.keys()].sort().join() === 'game,lang', page.url());
  assert(asked.length >= 1 && asked.every(([u, ref]) => u === 'https://tenning.ymse.land/' && !ref), JSON.stringify(asked));
  assert(await page.locator('#name').innerText() === 'Tenning' && /Back to the island/.test(await page.locator('#home').innerText()), 'the bar');
});

await test('the bar leads home: by the button, and by holding Select on a controller (a tap does not)', async () => {
  await page.evaluate(() => { const b = [...Array(17)].map(() => ({ pressed: false, value: 0 })); window.__pad = b; navigator.getGamepads = () => [{ connected: true, buttons: b, axes: [0, 0] }]; });
  await page.waitForFunction(() => /Select/.test(document.getElementById('pad').textContent));
  await page.evaluate(() => { window.__pad[8].pressed = true; });
  await page.waitForTimeout(250);
  await page.evaluate(() => { window.__pad[8].pressed = false; });
  await page.waitForTimeout(400);
  assert(/visit\.html/.test(page.url()), 'a tap is the game\'s own');
  await page.evaluate(() => { window.__pad[8].pressed = true; });
  await page.waitForURL(/#solo$/, { timeout: 10000 });
  await page.goto(`${BASE}visit.html?game=tenning&lang=no`);
  assert(/Tilbake til øya/.test(await page.locator('#home').innerText()), 'in Norwegian');
  await page.locator('#home').click();
  await page.waitForURL(/#solo$/, { timeout: 10000 });
});

await test('the page opens only the games we list, never an address from the link', async () => {
  for (const g of ['https://example.com/', '__proto__', 'constructor', '']) {
    await page.goto(`${BASE}visit.html?game=${encodeURIComponent(g)}`);
    await page.waitForSelector('#at p');
    assert(await page.locator('iframe').count() === 0 && /no game here/.test(await page.locator('#at').innerText()), g);
  }
});

await test('an island from before gets one letter about the move, in place of unread ones about the old places; a new one none', async () => {
  const r = await page.evaluate(async () => {
    const { loadIsland, freshIsland } = await import('/src/scenes/solo/save.js'), S = freshIsland(); delete S.fair; S.intro = true; S.mail.push({ id: 'guesthouse', from: 'coach' }, { id: 'sites', from: 'coach' });
    const n = (ro, re) => loadIsland(ro).mail.filter((m) => re.test(m.id)).length, old = { progress: { island: S } };
    return [n(old, /^fair$/), n(old, /^fair$/), n(old, /^(guesthouse|sites)$/), n({ progress: {} }, /^fair$/)];
  });
  assert(r.join() === '1,1,0,0', r.join());
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
