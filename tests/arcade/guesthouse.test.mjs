// The Guest House (src/scenes/solo/guesthouse.js, map.js GUESTHOUSE and GUEST_DOORS): a door for every guest game, each
// with its own view, the nearest door is the one you use, the camera and the roof, what the map and the passport say,
// nothing else standing in the house, and the page that holds a game from another site (visit.html, src/visit.js).
import { open, close, startIsland, island, sim, test, assert, done, dismiss, shot, BASE } from '../lively/helper.mjs';
import { D0 } from './arcade.mjs';

const page = await open();
await startIsland(page, { time: D0 });
await dismiss(page);

const GUESTS = ['starlite', 'beanopocene', 'foothold', 'soulspire', 'starhop', 'tachyon', 'tenning'];
const stand = (id, dz = 0) => island(page, (I, S, G, [id, dz]) => { const pl = I.map.places.find((p) => p.id === id); I.player.x = pl.door.x; I.player.z = pl.door.z + dz; I.mode = 'walk'; }, [id, dz]);

await test('every guest game has a door here, with the place id it always had, and a view of its own behind it', async () => {
  const r = await island(page, async (I) => {
    const { hasView, paintView } = await import('/src/scenes/solo/guesthouse.js');
    const doors = I.map.places.filter((p) => p.room === 'guesthouse');
    return { ids: doors.map((p) => p.id), guests: I.map.places.filter((p) => p.guest && !p.site).length, models: I.map.guesthouse.userData.cabinets.map((c) => c.key), views: doors.every((p) => hasView(p.key)), different: new Set(doors.map((p) => paintView(p.key).toDataURL())).size };
  });
  assert(r.ids.join() === GUESTS.join() && r.models.join() === GUESTS.join() && r.guests === GUESTS.length, JSON.stringify(r));
  assert(r.views && r.different === GUESTS.length, JSON.stringify(r));
});

await test('you can stand at every door, and it is the one you go in by', async () => {
  for (const key of GUESTS) {
    await stand(key);
    await sim(page, 0.3);
    const t = await island(page, (I, S, G, key) => { const pl = I.map.places.find((p) => p.id === key); return { a: I.interactions().a?.text || '', off: Math.hypot(I.player.x - pl.door.x, I.player.z - pl.door.z) }; }, key);
    const name = await page.evaluate(async (k) => (await import('/src/core/i18n.js')).t(`game.${k}`), key);
    assert(t.a.includes(name) && t.off < 0.1, `${key}: ${JSON.stringify(t)}`);
  }
});

await test('inside, the camera goes low and close and only this roof hides; outside it is the usual view', async () => {
  const view = () => island(page, (I) => ({ up: +(I.camera.position.y - I.player.y).toFixed(2), roof: I.map.guesthouse.userData.roof.every((r) => r.visible), hall: I.map.hall.userData.roof.every((r) => r.visible) }));
  await stand('soulspire');
  await sim(page, 2.5);
  const inside = await view();
  await shot(page, 'guesthouse-inside');
  assert(inside.up < 7 && !inside.roof && inside.hall, `inside: ${JSON.stringify(inside)}`);
  await stand('soulspire', 7);
  await sim(page, 2.5);
  const out = await view();
  assert(out.up > 13 && out.roof, `outside: ${JSON.stringify(out)}`);
});

await test('in winter the snow on the roof hides with it, here and at the Game Hall', async () => {
  const r = await island(page, (I) => {
    const seen = {};
    for (const [room, id] of [['guesthouse', 'soulspire'], ['hall', 'arc-simon']]) {
      const pl = I.map.places.find((p) => p.id === id), snow = I.map[room].userData.roof.filter((o) => o.parent === I.seasons.look.winter);
      const look = (dz) => { I.player.x = pl.door.x; I.player.z = pl.door.z + dz; I.mode = 'walk'; I.snapCamera(); return snow.filter((o) => o.visible).length; };
      seen[room] = [snow.length, look(0), look(8)];
    }
    return seen;
  });
  assert(r.guesthouse.join() === '2,0,2' && r.hall.join() === '2,0,2', JSON.stringify(r));
});

await test('from the ground behind the house no door is named or can be used through the wall', async () => {
  const r = await island(page, (I) => {
    const pl = I.map.places.find((p) => p.id === 'starhop');
    I.player.x = pl.door.x; I.player.z = pl.z - 1; I.updateLabels();
    return { a: I.interactions().a?.text || '', tag: I.placeTags.filter((q) => q.pl.room === 'guesthouse' && q.el.style.display !== 'none').length };
  });
  assert(!r.tag && !/Starhop/.test(r.a), JSON.stringify(r));
});

await test('nothing else stands, grows, lands, or waits inside the house', async () => {
  const r = await island(page, async (I) => {
    const { GUESTHOUSE: G } = await import('/src/scenes/solo/map.js');
    const inside = (x, z) => Math.abs(x - G.x) < G.w / 2 + 0.2 && Math.abs(z - G.z) < G.d / 2 + 0.3, out = [];
    let zap = 0;
    for (const list of Object.values(I.zipzap)) if (Array.isArray(list)) for (const o of list) if (o?.kind && o.g) { zap++; if (inside(o.x, o.z)) out.push(`${o.kind} ${o.x},${o.z}`); }
    for (const q of I.map.trees || []) if (inside(q.x, q.z) && I.map.obstacles.some((o) => o.x === q.x && o.z === q.z)) out.push('tree');
    for (const f of I.games.forts) if (inside(f.position.x, f.position.z)) out.push('snow fort');
    if (I.surprise) { const b = I.surprise.balloonObs; if (inside(b.ox, b.z)) out.push('balloon'); }
    const { SOCIAL } = await import('/src/scenes/solo/social.js'), { LEAF_PILES } = await import('/src/scenes/solo/games.js');
    for (const [id, s] of Object.entries(SOCIAL)) if (inside(s.at.x, s.at.z)) out.push(id);
    for (const [x, z] of LEAF_PILES) if (inside(x, z)) out.push('leaves');
    return { out, moved: I.surprise?.moved || [], zap };
  });
  assert(!r.out.length && !r.moved.length && r.zap > 20, JSON.stringify(r));
});

await test('the map has a marker for the house with its games, and the passport and Coach send you there', async () => {
  const r = await island(page, async (I) => {
    const P = await import('/src/core/passport.js');
    const marks = I.atlas.markers('main').filter((m) => m.key === 'place:guesthouse' || m.key === 'place:hall');
    return { marks: marks.map((m) => [m.key, m.name, m.sub]), places: Object.values(P.GAMES).filter((g) => g.where === 'hall').map((g) => g.place), path: P.PATH.includes('tenning'), open: I.coach.avail('tenning').open };
  });
  const gh = r.marks.find((m) => m[0] === 'place:guesthouse'), hall = r.marks.find((m) => m[0] === 'place:hall');
  assert(gh && /Tenning/.test(gh[2]) && /Soulspire/.test(gh[2]) && hall && !/Soulspire/.test(hall[2]), JSON.stringify(r.marks));
  assert(r.places.length === GUESTS.length && r.places.every((p) => p === 'place:guesthouse') && r.path && r.open, JSON.stringify(r));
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

await test('a save from the time of the hall\'s guest cabinets gets one letter about the house, a new one none', async () => {
  const r = await page.evaluate(async () => {
    const { loadIsland, freshIsland } = await import('/src/scenes/solo/save.js');
    const old = (visited) => { const S = freshIsland(); delete S.guestHouse; S.intro = true; S.visited = visited; return { progress: { island: S } }; };
    const n = (ro) => loadIsland(ro).mail.filter((m) => m.id === 'guesthouse').length, played = old({ foothold: true });
    return [n(played), n(played), n(old({ 'arc-snake': true })), n({ progress: {} })];
  });
  assert(r.join() === '1,1,0,0', r.join());
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
