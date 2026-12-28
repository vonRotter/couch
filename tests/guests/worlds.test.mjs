// What the guest games tell the solo island (core/guestlink.js) and what comes of it (solo/worlds.js, emberpup.js,
// cliffpaint.js): each thing arrives once, whatever the data looks like, stands where you can get to it and in
// nobody's way, does what it says, and is still there after a reload.
// ISLAND_URL=http://localhost:5173/ node tests/guests/worlds.test.mjs [part of a test name]
import { open, close, startIsland, island, sim, at, press, test as run, assert, done, setTime, DAY } from '../lively/helper.mjs';
import { tp, toWalk, useText, use, hold, rawKeys } from '../island/isl.mjs';

const only = process.argv[2];
const test = (name, fn) => (!only || name.includes(only) ? run(name, fn) : null);
const ALL = {
  soulspire: ['morrow', 'quill', 'tansy', 'spire', 'lvl10'], starhop: ['pip1', 'hyperdrive', 'party', 'bolt', 'stones'],
  starlite: ['m1', 'm2', 'm3', 'm4', 'm5'], foothold: ['held1', 'held2', 'held3', 'campaign'], beanopocene: ['win', 'winCare', 'wonder'],
};
const T0 = at(2026, 6, 10, 12);
/** What it takes to have won each whole game: before that nothing comes. */
const WON = { soulspire: ['spire'], starhop: ['party', 'bolt'], starlite: ['m1', 'm2', 'm3', 'm4', 'm5'], foothold: ['campaign'], beanopocene: ['win'] };

/** A guest game says these are done. */
const tell = (page, events) => page.evaluate((events) => {
  const id = window.game.solo.profile.id;
  for (const [g, list] of Object.entries(events)) {
    const k = `p.${id}.island.from.${g}`, old = JSON.parse(localStorage.getItem(k) || 'null')?.done || {};
    for (const e of list) old[e] ??= Date.now();
    localStorage.setItem(k, JSON.stringify({ v: 1, done: old }));
  }
}, events);
/** An island with these already come (the look not shown yet unless calm). */
async function home(events, { time = T0, looked = true, save = null } = {}) {
  const page = await open({});
  await startIsland(page, { time, save });
  await toWalk(page);
  await tell(page, events);
  await island(page, (I, S, G, looked) => { I.worlds.takeNews(); if (looked) { S.from.show = []; S.mail = []; } }, looked);
  return page;
}
/** Leave the island and come back (the save is read from storage again). */
async function reload(page) {
  await island(page, (I) => { I.markDirty(); I.flush(); });
  const id = await page.evaluate(() => window.game.solo.profile.id);
  const off = await page.evaluate(() => window.__islandTimeOffset);
  await page.reload();
  await page.waitForFunction(() => !!window.game && !!window.game.current, null, { timeout: 30000 });
  await page.evaluate(async ({ id, off }) => {
    window.__islandTimeOffset = off;
    const P = await import('/src/core/profiles.js');
    window.game.audio.ensure();
    window.game.enterSolo(P.getProfile(id), 'kb0', { place: 'island' });
  }, { id, off });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'SoloIslandScene' && !window.game.switching && window.game.current.player, null, { timeout: 30000 });
  await sim(page, 2);
  await toWalk(page);
}
const noErrors = (page) => assert(!page.errors.length, `console errors: ${page.errors.slice(0, 3).join(' | ')}`);

await test('nothing told: nothing there, nothing in the way', async () => {
  const page = await home({});
  const r = await island(page, (I, S) => ({ from: S.from.got, mail: S.mail.filter((m) => m.id === 'worlds').length, marks: I.worlds.markers().length, pup: !!I.worlds.pup.g, mast: !!I.worlds.mast.g }));
  assert(!Object.keys(r.from).length && !r.mail && !r.marks && !r.pup && !r.mast, JSON.stringify(r));
  noErrors(page);
  await close(page);
});

await test('broken, unknown and strange data brings nothing (and breaks nothing)', async () => {
  const page = await home({});
  const r = await page.evaluate(() => {
    const I = window.game.current, id = window.game.solo.profile.id, set = (g, v) => localStorage.setItem(`p.${id}.island.from.${g}`, v), out = [];
    for (const v of ['', '{', 'null', '[]', '7', '"x"', '{"v":1}', '{"v":1,"done":null}', '{"v":1,"done":["m1"]}', '{"v":1,"done":{"m1":"yes","m2":0,"m3":-4,"m4":null,"m5":true}}', '{"v":1,"done":{"m99":5,"__proto__":{"m1":5},"constructor":5}}']) { set('starlite', v); out.push(I.worlds.takeNews().length); }
    // (and where one event is the whole win: nothing that is not a time counts)
    for (const v of ['["win"]', '{"win":"yes"}', '{"win":0}', '{"win":-4}', '{"win":null}', '{"win":true}', '{"wonder":5,"winCare":5}', '{"__proto__":{"win":5}}']) { set('beanopocene', `{"v":1,"done":${v}}`); out.push(I.worlds.takeNews().length); }
    localStorage.setItem(`p.${id}.island.from.nogame`, '{"v":1,"done":{"x":5}}');
    localStorage.setItem('p.someone-else.island.from.foothold', '{"v":1,"done":{"campaign":5}}');
    out.push(I.worlds.takeNews().length);
    return out;
  });
  assert(r.every((n) => n === 0), JSON.stringify(r));
  // one good event among bad ones still counts
  const g = await page.evaluate(() => { const id = window.game.solo.profile.id; localStorage.setItem(`p.${id}.island.from.beanopocene`, '{"v":2,"done":{"wonder":"x","win":123,"zz":1}}'); return window.game.current.worlds.takeNews(); });
  assert(g.length === 1 && g[0].events.join() === 'win', JSON.stringify(g));
  noErrors(page);
  await close(page);
});

await test('a broken island part is mended, not lost', async () => {
  const page = await open({});
  await startIsland(page, { time: T0, save: (S) => { S.from = { got: { soulspire: ['morrow'], starhop: 'x', starlite: ['m1'], foothold: ['held1'], beanopocene: ['win'] }, at: { soulspire: 'x' }, seen: 4, show: 7, pup: 3, tree: null, wall: { s: [[1], 'x', [500, 500, 1, 3]], fl: 9 }, mast: { next: 'soon' }, world: { trees: 'many' } }; } });
  await toWalk(page);
  await sim(page, 3);
  const r = await island(page, (I, S) => ({ got: Object.keys(S.from.got).sort().join(), s: S.from.wall.s.length, trees: I.worlds.world.D.trees, left: I.worlds.mast.daysLeft(), name: I.worlds.pup.P.name }));
  assert(r.got === 'beanopocene,foothold,soulspire,starlite' && r.s === 1 && r.trees === 0 && r.left === 0 && r.name === -1, JSON.stringify(r));
  noErrors(page);
  await close(page);
});

await test('everything at once: one letter, one look, one line, one villager; and never twice', async () => {
  const page = await home(ALL, { looked: false });
  const r = await island(page, (I, S) => {
    const news = I.worlds.takeNews(), m = S.mail.filter((x) => x.id === 'worlds');
    return { again: news.length, letters: m.length, items: m[0].items, react: S.village.react.q.filter((x) => x.kind === 'worlds').length, show: S.from.show.length };
  });
  assert(r.again === 0 && r.letters === 1 && r.react === 1 && r.show === 5, JSON.stringify(r));
  assert(JSON.stringify(r.items) === '[["starfruitSeed",3],["sprinkler",2]]', JSON.stringify(r.items));
  // out walking, and quiet: the view goes to one of them, once
  await tp(page, 4, 10);
  let looks = 0, was = 'walk';
  for (let i = 0; i < 80; i++) { await sim(page, 0.25); const m = await island(page, (I) => I.mode); if (m === 'glimpse' && was !== 'glimpse') looks++; was = m; }
  assert(looks === 1, `looks: ${looks}`);
  assert(await island(page, (I) => I.mode === 'walk' && !I.camView && !I.hud.cinemaOn), 'back to walking, camera free');
  // the letter: short enough to read, its gifts come once
  const text = await island(page, (I, S) => { S.mail.sort((a, b) => (b.id === 'worlds') - (a.id === 'worlds')); I.openLetter(); return document.querySelector('.isl-letter').textContent; });
  assert(text.length < 300, `letter length ${text.length}`);
  await sim(page, 0.5); await press(page, 'KeyE'); await sim(page, 0.6);
  const n = await island(page, (I, S) => [S.inv, S.chest].flat().filter((x) => x.id === 'starfruitSeed').reduce((a, x) => a + x.n, 0));
  assert(n === 3, `seeds: ${n}`);
  await toWalk(page);
  // after a reload, and after the game tells it all again: nothing new
  await reload(page);
  await tell(page, ALL);
  const a = await island(page, (I, S) => ({ n: I.worlds.takeNews().length, m: S.mail.filter((x) => x.id === 'worlds').length, show: S.from.show.length }));
  assert(a.n === 0 && a.m === 0 && a.show === 0, JSON.stringify(a));
  assert(!(await rawKeys(page)).length, 'raw keys');
  noErrors(page);
  await close(page);
});

await test('only a whole game won brings something: not playing, not nearly there', async () => {
  const page = await home({});
  const news = () => island(page, (I, S) => ({ n: I.worlds.takeNews().map((x) => x.game), got: Object.keys(S.from.got), mail: S.mail.filter((m) => m.id === 'worlds').length, marks: I.worlds.markers().length, info: I.worlds.cabinetInfo('starlite') }));
  // everything there is to do in every game, but one thing the win takes is missing
  for (const last of [0, 1]) {
    await tell(page, Object.fromEntries(Object.keys(ALL).map((g) => [g, ALL[g].filter((e) => e !== WON[g][Math.min(last, WON[g].length - 1)])])));
    const r = await news();
    assert(!r.n.length && !r.got.length && !r.mail && !r.marks, `missing one: ${JSON.stringify(r)}`);
    assert(/whole game/.test(r.info), `the cabinet says what it takes: ${r.info}`);
    if (!last) await page.evaluate((games) => { const id = window.game.solo.profile.id; for (const g of games) localStorage.removeItem(`p.${id}.island.from.${g}`); }, Object.keys(ALL));
  }
  // the last thing: each comes, one game at a time, with all that was done there
  for (const g of Object.keys(WON)) {
    await tell(page, { [g]: WON[g] });
    const r = await news();
    assert(r.n.join() === g && r.got.includes(g), `${g} won: ${JSON.stringify(r)}`);
    assert(await island(page, (I, S, G, g) => S.from.got[g].length, g) === ALL[g].length, `${g}: with everything done there`);
  }
  noErrors(page);
  await close(page);
});

await test('home from a guest game: what you did there is waiting when the island opens', async () => {
  const page = await home({});
  await tell(page, { foothold: ['held1', 'campaign'] });
  await reload(page);
  const r = await island(page, (I, S) => ({ got: S.from.got.foothold?.join(), mast: !!I.worlds.mast.g, m: S.mail.filter((x) => x.id === 'worlds').length }));
  assert(r.got === 'held1,campaign' && r.mast && r.m === 1, JSON.stringify(r));
  await tp(page, 4, 10);
  let seen = '';
  for (let i = 0; i < 40 && !seen; i++) { await sim(page, 0.25); seen = await island(page, (I) => I.worlds.glimpse?.g || ''); }
  assert(seen === 'foothold', `the look goes to: ${seen}`);
  await sim(page, 1); await press(page, 'KeyE'); await sim(page, 0.2);
  assert(await island(page, (I) => I.mode === 'walk'), '[E] skips it');
  // while you are here (another tab): found within a few seconds, in the one letter still waiting
  await tell(page, { foothold: ['held2'] });
  await sim(page, 11);
  assert(await island(page, (I, S) => I.worlds.mast.lamps === 2 && S.mail.filter((x) => x.id === 'worlds').length === 1), 'a second lamp');
  noErrors(page);
  await close(page);
});

await test('news while a letter waits: the same letter grows', async () => {
  const page = await home({ starhop: ['pip1', 'party', 'bolt'] }, { looked: false });
  await tell(page, { starhop: ['hyperdrive'], foothold: ['campaign'] });
  const r = await island(page, (I, S) => { const n = I.worlds.takeNews(); const m = S.mail.filter((x) => x.id === 'worlds'); return { n: n.map((x) => [x.game, x.events.join(), x.first]), m: m.length, news: m[0].news.length, items: m[0].items }; });
  assert(JSON.stringify(r.n) === '[["starhop","hyperdrive",false],["foothold","campaign",true]]' && r.m === 1 && r.news === 3 && r.items.length === 2, JSON.stringify(r));
  await close(page);
});

await test('nothing comes before the welcome is over', async () => {
  const page = await open({});
  await startIsland(page, { time: T0, intro: false });
  await tell(page, ALL);
  const n = await island(page, (I) => I.worlds.takeNews().length);
  assert(n === 0, `came: ${n}`);
  const m = await island(page, (I, S) => { S.intro = true; return I.worlds.takeNews().length; });
  assert(m === 5, `then: ${m}`);
  await close(page);
});

await test('every thing: on free ground, reachable on foot from the cottage, clear of paths and doors', async () => {
  const page = await home(ALL);
  const r = await island(page, (I, S) => {
    const M = I.map, W = I.worlds, out = {}, st = { ...I.walkState, bridge: false };
    W.pup.P.with = false;
    // everywhere a bean (r 0.4) can walk from the cottage door, on a half-meter grid, without the river bridge
    const key = (x, z) => `${x},${z}`, seen = new Set(), q = [[-12, -7]].map(([x, z]) => [x * 2, z * 2]);
    const base = M.places[0];
    q.push([Math.round(base.door.x * 2), Math.round((base.door.z + 1.5) * 2)]);
    const ok = (a, b) => M.overlap(a / 2, b / 2, 0.38, st) <= 0;
    const go = q.filter(([a, b]) => ok(a, b)); for (const [a, b] of go) seen.add(key(a, b));
    while (go.length) { const [a, b] = go.pop(); for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = a + c, z = b + d; if (Math.abs(x) > 140 || Math.abs(z) > 140 || seen.has(key(x, z)) || !ok(x, z)) continue; seen.add(key(x, z)); go.push([x, z]); } }
    out.cells = seen.size;
    const spots = { ...Object.fromEntries(Object.keys(S.from.at).map((k) => [k, { x: S.from.at[k][0], z: S.from.at[k][1] }])) };
    for (const [k, p] of Object.entries(spots)) {
      let near = 99;
      for (const c of seen) { const [a, b] = c.split(',').map(Number); near = Math.min(near, Math.hypot(a / 2 - p.x, b / 2 - p.z)); }
      const door = Math.min(...M.places.map((pl) => Math.hypot(pl.door.x - p.x, pl.door.z - p.z)));
      out[k] = { near: +near.toFixed(2), path: +M.pathDist(p.x, p.z).toFixed(2), door: +door.toFixed(2) };
    }
    return out;
  });
  assert(r.cells > 2000, `walked ${r.cells} cells`);
  for (const k of ['soulspire', 'starhop', 'echo', 'starlite', 'foothold', 'pod', 'beanopocene']) {
    assert(r[k], `no spot for ${k}`);
    assert(r[k].near < 1.4, `${k}: nearest place to stand ${r[k].near} m`);
    assert(r[k].path > 1.6, `${k}: ${r[k].path} m from a path`);
    assert(r[k].door > 2.5, `${k}: ${r[k].door} m from a door`);
  }
  await close(page);
});

await test('each thing says what it does, and its first use works', async () => {
  const page = await home(ALL);
  const spot = (k, dx, dz) => island(page, (I, S, G, [k, dx, dz]) => { const [x, z] = S.from.at[k]; return [x + dx, z + dz]; }, [k, dx, dz]);
  for (const [k, dx, dz, re] of [['starhop', 0, 1.4, /water the star tree/], ['echo', 0, 1.1, /echo stone/], ['starlite', 0, 1.1, /paint the cliff/], ['foothold', 0, 1.5, /call a supply pod/], ['beanopocene', 0, 1.7, /plant a tiny tree/]]) {
    const [x, z] = await spot(k, dx, dz);
    await tp(page, x, z, 0, -1); await sim(page, 0.2);
    const t = await useText(page);
    assert(re.test(t), `${k}: "${t}"`);
  }
  assert(!(await rawKeys(page)).length, 'raw keys');
  noErrors(page);
  await close(page);
});

await test('the Cinderpup: greets you, gets a name, is petted, comes along, digs, sleeps in its bed', async () => {
  const page = await home({ soulspire: ['morrow', 'quill', 'tansy', 'spire'] });
  const pup = () => island(page, (I) => { const p = I.worlds.pup, P = I.player; return { d: Math.hypot(p.x - P.x, p.z - P.z), state: p.state, with: !!p.P.with, pts: p.P.pts, name: p.P.name, bed: Math.hypot(p.x - p.bed.x, p.z - p.bed.z) }; });
  await tp(page, -14.5, -10.4);
  await sim(page, 3);
  assert((await pup()).d < 2.2, `it runs up to you: ${JSON.stringify(await pup())}`);
  assert(/say hello/.test(await useText(page)), await useText(page));
  await use(page, 0.5);
  await press(page, 'KeyS'); await sim(page, 0.2); await press(page, 'KeyE'); await sim(page, 0.6);
  let p = await pup();
  assert(p.name >= 0 && p.pts === 1, JSON.stringify(p));
  await toWalk(page);
  assert(/come with me/.test(await useText(page)), await useText(page));
  await use(page, 0.3);
  assert((await pup()).with, 'on a walk');
  // it follows, on a long way round corners, and never stands in you
  await tp(page, -12.5, -10, 1, 0); await sim(page, 0.5);
  await hold(page, 'KeyD', 2); await hold(page, 'KeyS', 1); await sim(page, 1.5);
  p = await pup();
  assert(p.d < 4 && p.d > 0.7, `follows: ${JSON.stringify(p)}`);
  // facing away from it, [E] is never the pup's
  await island(page, (I) => { const q = I.worlds.pup, P = I.player, d = Math.hypot(q.x - P.x, q.z - P.z) || 1; P.fx = -(q.x - P.x) / d; P.fz = -(q.z - P.z) / d; });
  assert(!/pup|home|Ember|Toast|Biscuit|Sparky/.test(await useText(page)), await useText(page));
  // petted again on the same day: no more points; three days a friend: it digs twice a day
  await island(page, (I) => I.worlds.pup.pet());
  assert((await pup()).pts === 1, 'once a day');
  const found = await island(page, (I, S, G) => {
    const q = I.worlds.pup, P = I.player, go = (n) => { for (let i = 0; i < n; i++) { q.walkT = 30; P.moving = 0; q.updateFind(0.1, P); } };
    P.x = -2; P.z = 9; q.x = -3.4; q.z = 9; go(40); const before = q.P.find.n; // (on grass)
    q.P.pts = 3; go(40); const one = q.P.find.n; go(60);
    return [before, one, q.P.find.n];
  });
  assert(found[0] === 0 && found[1] >= 1 && found[2] === 2, `finds: ${found}`);
  // home, and to bed at night
  await island(page, (I) => I.worlds.pup.walk(false));
  await setTime(page, at(2026, 6, 10, 23));
  await sim(page, 25);
  p = await pup();
  assert(p.bed < 0.3 && p.state === 'sleep', JSON.stringify(p));
  assert(await island(page, (I) => I.worlds.pup.disc.visible), 'its light after dark');
  await reload(page);
  p = await pup();
  assert(p.name >= 0 && p.pts === 3, `after a reload: ${JSON.stringify(p)}`);
  noErrors(page);
  await close(page);
});

await test('the Cinderpup reacts to a jump, and somersaults at level 10', async () => {
  const page = await home({ soulspire: ['spire', 'lvl10'] });
  await tp(page, -16.4, -10);
  await sim(page, 1);
  await press(page, 'Space');
  assert(await island(page, (I) => I.worlds.pup.flip > 0), 'a somersault');
  await sim(page, 1);
  assert(await island(page, (I) => I.reactToEmote('heart') >= 1), 'answers an emote');
  await close(page);
});

await test('the star tree grows over days, sooner with care, and bears fruit again and again', async () => {
  const page = await home({ starhop: ['pip1', 'party', 'bolt', 'stones'] });
  await tp(page, -3, 6.4, 0, -1); await sim(page, 0.3);
  const st = () => island(page, (I) => [I.worlds.tree.stage, I.worlds.tree.fruits]);
  assert((await st()).join() === '0,0', 'a seed');
  await use(page, 0.8);
  assert((await st())[0] === 1, 'watered: it sprouts');
  assert(/tomorrow/.test(await useText(page)), 'once a day');
  let day = 1;
  const next = async () => { await setTime(page, T0 + day++ * DAY); await sim(page, 2.2); await toWalk(page); await tp(page, -3, 6.4, 0, -1); await sim(page, 0.2); };
  for (; day < 3;) { await next(); await use(page, 0.8); }
  await next();
  assert((await st())[0] === 3, `a tree after three days with care: ${await st()}`);
  assert(/pick star fruit \(3\)/.test(await useText(page)), await useText(page));
  await use(page, 0.5);
  const n = await island(page, (I, S) => S.inv.filter((x) => x.id === 'starfruit').reduce((a, x) => a + x.n, 0));
  assert(n === 3, `fruit: ${n}`);
  assert((await st())[1] === 0, 'picked');
  await next(); await next();
  assert((await st())[1] === 1, 'one more after two days');
  // a wish at night, once
  await island(page, (I) => { I.worlds.tree.T.pick = 1e6; });
  await setTime(page, T0 + (day - 1) * DAY + 10 * 3600e3); await sim(page, 1.5); await toWalk(page);
  await island(page, (I, S) => { I.worlds.tree.T.pick = Math.floor(I.worlds.tree.T.since + day0()); function day0() { return 5; } I.worlds.tree.build(); });
  await tp(page, -3, 6.4, 0, -1); await sim(page, 0.2);
  let t = await useText(page);
  if (/pick/.test(t)) { await use(page, 0.5); t = await useText(page); }
  assert(/make a wish/.test(t), t);
  await use(page, 2);
  assert(!/make a wish/.test(await useText(page)), 'one wish a night');
  noErrors(page);
  await close(page);
});

await test('the painted cliff: your splashes stay, a colour for each mission, flowers come the day after', async () => {
  const page = await home({ starlite: WON.starlite });
  await tp(page, 1.5, -28.4, 0, -1); await sim(page, 0.3);
  await use(page, 0.4);
  assert(await island(page, (I) => I.mode === 'paint' && I.worlds.paint.colors().join() === '0,1,2,3,4'), 'painting, with all five colours');
  for (let i = 0; i < 5; i++) { await hold(page, i % 2 ? 'KeyW' : 'KeyD', 0.3); await press(page, 'KeyE'); await sim(page, 0.6); await press(page, 'Space'); }
  await press(page, 'KeyQ'); await sim(page, 0.3);
  const r = await island(page, (I, S) => ({ mode: I.mode, cam: !!I.camView, s: S.from.wall.s.length, cols: [...new Set(S.from.wall.s.slice(3).map((q) => q[2]))].sort().join() }));
  assert(r.mode === 'walk' && !r.cam && r.s === 8 && r.cols === '0,1,2,3,4', JSON.stringify(r));
  await setTime(page, T0 + DAY); await sim(page, 2.5); await toWalk(page);
  const fl = await island(page, (I) => I.worlds.paint.flowers.count);
  assert(fl === 3, `flowers: ${fl}`);
  await reload(page);
  const s = await island(page, (I, S) => [S.from.wall.s.length, I.worlds.paint.flowers.count]);
  assert(s.join() === '8,3', `after a reload: ${s}`);
  // never more than the wall holds
  const cap = await island(page, (I, S) => { const p = I.worlds.paint; for (let i = 0; i < 120; i++) { p.fly = { u: 0.5, v: 0.5, col: 0, seed: i, to: p.point(0.5, 0.5) }; p.land(); } return S.from.wall.s.length; });
  assert(cap === 90, `kept: ${cap}`);
  noErrors(page);
  await close(page);
});

await test('the beacon: a pod comes down, waits for you, is never on top of you, and takes days to come again', async () => {
  const page = await home({ foothold: ALL.foothold });
  const [x, z] = await island(page, (I, S) => S.from.at.foothold);
  await tp(page, x + 0.3, z + 1.4, 0, -1); await sim(page, 0.2);
  await use(page, 0.2);
  // stand right where it lands: you can still walk away
  const [px, pz] = await island(page, (I, S) => S.from.at.pod);
  await tp(page, px, pz, 1, 0); await sim(page, 5);
  assert(await island(page, (I) => I.worlds.mast.podObs.x > 1e4), 'not solid while you stand in it');
  await hold(page, 'KeyD', 0.7);
  const d = await island(page, (I, S) => Math.hypot(I.player.x - S.from.at.pod[0], I.player.z - S.from.at.pod[1]));
  assert(d > 1, `walked off: ${d}`);
  await sim(page, 0.2);
  assert(await island(page, (I) => I.worlds.mast.podObs.x < 1e4), 'solid now');
  await reload(page);
  await tp(page, px + 1.2, pz, -1, 0); await sim(page, 0.3);
  assert(/open the pod/.test(await useText(page)), await useText(page));
  const w0 = await island(page, (I, S) => S.inv.filter((q) => q.id === 'wood').reduce((a, q) => a + q.n, 0));
  await use(page, 0.4);
  const w1 = await island(page, (I, S) => S.inv.filter((q) => q.id === 'wood').reduce((a, q) => a + q.n, 0));
  assert(w1 - w0 === 9, `wood: ${w1 - w0}`);
  await tp(page, x + 0.3, z + 1.4, 0, -1); await sim(page, 0.2);
  assert(/in 2 days/.test(await useText(page)), await useText(page));
  await setTime(page, T0 + 2 * DAY); await sim(page, 2.5); await toWalk(page);
  await tp(page, x + 0.3, z + 1.4, 0, -1); await sim(page, 0.2);
  assert(/call a supply pod/.test(await useText(page)), await useText(page));
  noErrors(page);
  await close(page);
});

await test('the tiny world: a tree a day turns it green, and it keeps them', async () => {
  const page = await home({ beanopocene: ['win'] });
  const [x, z] = await island(page, (I, S) => S.from.at.beanopocene);
  for (let day = 0; day < 3; day++) {
    await setTime(page, T0 + day * DAY); await sim(page, 2.2); await toWalk(page);
    await tp(page, x, z + 1.6, 0, -1); await sim(page, 0.2);
    assert(/plant/.test(await useText(page)), await useText(page));
    await use(page, 2);
    assert(/spin/.test(await useText(page)), 'then it spins');
  }
  const r = await island(page, (I) => [I.worlds.world.D.trees, I.worlds.world.trees.count, +I.worlds.world.green.toFixed(2)]);
  assert(r[0] === 3 && r[1] === 3 && r[2] > 0.2, JSON.stringify(r));
  const s0 = await island(page, (I) => I.worlds.world.spin);
  await use(page, 0.1);
  assert(await island(page, (I) => I.worlds.world.spin) > s0 + 2, 'a spin');
  await reload(page);
  assert(await island(page, (I) => I.worlds.world.trees.count === 3), 'after a reload');
  noErrors(page);
  await close(page);
});

await test('the passport counts the wins, each once; the cabinet shows how many', async () => {
  const page = await home({ soulspire: ['morrow', 'spire'], starlite: WON.starlite });
  const r = await page.evaluate(async () => {
    const P = await import('/src/core/passport.js'), I = window.game.current, id = window.game.solo.profile.id;
    P.syncProfile(window.game, { quiet: true }); P.syncProfile(window.game, { quiet: true });
    const p = P.passport?.(id) || P.loadPassport?.(id) || JSON.parse(localStorage.getItem(`couch-party.passport.${id}`));
    return { m: Object.keys(p.mastery.reading || {}).filter((k) => /^soulspire:/.test(k)).sort(), stamps: Object.keys(p.stamps), info: I.worlds.cabinetInfo('soulspire'), none: I.worlds.cabinetInfo('foothold') };
  });
  assert(r.m.join() === 'soulspire:morrow,soulspire:spire' && r.stamps.includes('rpg') && r.stamps.includes('tactics'), JSON.stringify(r));
  assert(/2\/5/.test(r.info) && /whole game/.test(r.none), JSON.stringify(r));
  await close(page);
});

await test('you cannot build on top of the bed or the tree; an old yard piece there moves the new thing instead', async () => {
  const page = await home({ soulspire: ['morrow', 'quill', 'tansy', 'spire'] });
  assert(await island(page, (I) => I.worlds.blocks(-18, -11) && !I.worlds.blocks(-10, -14)), 'the bed is kept free');
  await close(page);
  const p2 = await open({});
  await startIsland(p2, { time: T0, save: (S) => { S.yardNext = 2; S.yard = [{ u: 1, id: 'yardLamp', x: -18.5, z: -11.5, r: 0 }, { u: 2, id: 'yardBench', x: -17.5, z: -10.5, r: 0 }]; } });
  await toWalk(p2);
  await tell(p2, { soulspire: WON.soulspire });
  const r = await island(p2, (I, S) => { I.worlds.takeNews(); const [x, z] = S.from.at.soulspire; return { x, z, yard: S.yard.length, gap: Math.min(...S.yard.map((p) => Math.hypot(p.x - x, p.z - z))), home: Math.hypot(x + 18, z + 11) }; });
  assert(r.yard === 2 && r.gap > 1.2 && r.home < 8, JSON.stringify(r));
  noErrors(p2);
  await close(p2);
});

done();
