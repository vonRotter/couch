// The underwater round (tests/underwater/LOG.md): every crab type has a body that sits on the floor and that the
// camera sees, the swim stroke (lying along the way it swims, kicking in turn, the arms pulling, upright when still,
// a breath of bubbles), the dive's ends are rock you bump against (no invisible walls: a face where the bean stops,
// in view before it gets there), the glow cave's roof is a ceiling, the surface a ceiling, Reduce flashing (no
// moving caustics, no breathing shafts, steady plankton), simple graphics (no post-processing, the cheap sea), the
// Game Hall's and the cottage's looks, and no console errors.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';

const SUMMER = [2026, 11, 18], WINTER = [2026, 12, 1];
const GEAR = (S) => { S.sea.suit = true; S.sea.flippers = true; S.sea.tank = true; S.sea.seaLamp = true; };
const X_MIN = -46, X_MAX = 62, REACH = 0.62;
const errors = [];

async function dive(page, date, hour, save = GEAR) {
  await startIsland(page, { time: at(...date, Math.floor(hour), Math.round((hour % 1) * 60)), save });
  await island(page, (I) => { I.today?.close?.(); if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; } I.startDive(); });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'DiveScene' && !window.game.switching, null, { timeout: 30000 });
  await page.evaluate(() => { window.game.loop = () => {}; }); // (the test drives the clock)
  await sim(page, 1.5);
}
const dv = (page, fn, arg) => page.evaluate(([src, arg]) => { const C = window.game.current; return (0, eval)(`(${src})`)(C, C.diver, window.game, arg); }, [String(fn), arg]);
const key = (page, code, down) => page.evaluate(([code, down]) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })), [code, down]);
const place = (page, x, y, dir = 1) => dv(page, (C, D, G, [x, y, dir]) => { D.x = x; D.y = y; D.vx = 0; D.vy = 0; D.dir = dir; C.camPos.set(x, Math.min(-0.3, y + 0.8), 14); G.simulate(0.3, 1 / 30); }, [x, y, dir]);

/**
 * Every crab now in the sea, with how it sits and whether the camera sees its body: [{ what, x, bottom, floor,
 * top, seen }]. A crab's body: its meshes other than its shadow, its help bubble and its net.
 */
const crabCheck = (page) => page.evaluate(async () => {
  const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n))); // (the game's own)
  const C = window.game.current, K = C.crabs, cam = C.camera;
  window.game.renderer.render(C.scene, cam); // (matrices up to date)
  C.scene.updateMatrixWorld(true);
  const list = [];
  for (const w of K.walkers) list.push([w.kind + (w.g.userData.shellSlot?.children.length ? ' in a shell' : ''), w.g]);
  for (const o of K.list) {
    if (o.g) list.push([o.type === 'find' ? 'a shell to find' : `${o.kind} (${o.type}${o.style ? ' ' + o.style : ''})`, o.g]);
    for (const b of o.babies || []) list.push(['a baby crab', b.g]);
    for (const p of o.parents || []) list.push(['a parent crab', p]);
  }
  const rc = new THREE.Raycaster();
  const out = [];
  for (const [what, g] of list) {
    const box = new THREE.Box3(), mine = [];
    g.traverse((o) => {
      if (!o.isMesh || o === g.userData.shadow || o.material?.transparent) return;
      for (let q = o; q && q !== g; q = q.parent) if (q === g.userData.tangle || q.userData?.tangle) return;
      mine.push(o);
      box.expandByObject(o, true); // (precise: a turned sphere's box would reach below it)
    });
    const x = g.position.x, floor = K.floorY(x), low = Math.min(K.floorY(box.min.x), K.floorY(box.max.x), floor); // (on a slope its low side is lower)
    // look at the body from the camera (nine points over it): most of it is seen (sea grass may cross a little)
    const meshes = [];
    C.scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible && !(o.material?.transparent) && o.material?.visible !== false) meshes.push(o); });
    let hits = 0, hid = 0, by = null;
    for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.3, 0.55, 0.8]) {
      const p = new THREE.Vector3(box.min.x + (box.max.x - box.min.x) * fx, box.min.y + (box.max.y - box.min.y) * fy, (box.min.z + box.max.z) / 2);
      rc.set(cam.position, p.clone().sub(cam.position).normalize());
      const hit = rc.intersectObjects(meshes, false)[0];
      let mine = false;
      for (let q = hit?.object; q; q = q.parent) if (q === g) mine = true;
      if (mine) hits++; else if (hit && hit.point.z > box.max.z) { hid++; by = hit.point.toArray().map((v) => +v.toFixed(1)); } // (in front of it: hidden; behind: the ray missed its shape)
    }
    const seen = hits >= 3 && hid <= 3;
    out.push({ hits, hid, by: seen ? undefined : by, what, x: +x.toFixed(1), bottom: +box.min.y.toFixed(2), floor: +floor.toFixed(2), low: +low.toFixed(2), top: +box.max.y.toFixed(2), meshes: mine.length, seen });
  }
  return out;
});

const page = await open();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await test('every crab type has a body, sits on the floor (also on the reef slope) and the camera sees it', async () => {
  await dive(page, WINTER, 11);
  // walkers stand still; a crab of every helped kind is spawned in the open
  const spots = await dv(page, (C) => {
    const K = C.crabs;
    // spots in the open (not behind a chest, a clam or a kelp: those stand in front of the lane)
    const busy = [...C.chests, ...C.clams, ...C.kelps].map((o) => o.x);
    const free = []; for (let x = -44; x < -11 && free.length < K.walkers.length; x += 0.5) if (busy.every((b) => Math.abs(b - x) > 1.8) && free.every((f) => x - f > 2.6)) free.push(x);
    for (const [i, w] of K.walkers.entries()) { if (free[i] !== undefined) w.x = w.hx = w.tx = free[i]; w.wait = 1e9; }
    const slope = K.walkers.find((w) => w.kind === 'lobster'); slope.x = slope.hx = slope.tx = 15; // (on the reef slope)
    for (const c of [
      { type: 'flip', kind: 'red', at: { x: 22 } }, { type: 'flip', kind: 'hermit', at: { x: 25 } }, { type: 'free', kind: 'lobster', style: 'net', at: { x: 28 } },
      { type: 'free', kind: 'red', style: 'net', at: { x: 31 } }, { type: 'home', kind: 'baby', n: 3, at: { x: 34 }, to: { x: 40 } }, { type: 'find', item: 'spiralShell', at: { x: 43 } },
    ]) K.list.push(K.spawn({ id: `t-${c.type}-${c.at.x}`, ...c }));
    return K.walkers.map((w) => w.x);
  });
  const kinds = await dv(page, (C) => C.crabs.walkers.map((w) => w.kind));
  for (const k of ['red', 'lobster', 'hermit']) assert(kinds.includes(k), 'a walker of every kind: ' + kinds);
  assert(kinds.includes('snow'), 'snow crabs walk in winter: ' + kinds);
  const all = [];
  for (const x of [...spots, 22, 25, 28, 31, 34, 40, 43]) {
    await place(page, x - 1.5, (await dv(page, (C, D, G, x) => C.crabs.floorY(x), x)) + 1.4, 1);
    const near = (await crabCheck(page)).filter((c) => Math.abs(c.x - x) < 1.2 && !all.some((a) => a.what === c.what && a.x === c.x));
    all.push(...near);
  }
  const what = all.map((c) => c.what);
  for (const k of ['red', 'snow', 'lobster', 'hermit in a shell', 'red (flip)', 'hermit (flip)', 'lobster (free net)', 'red (free net)', 'a baby crab', 'a parent crab', 'a shell to find']) assert(what.includes(k), `checked a ${k}: ${what}`);
  for (const c of all) {
    assert(c.meshes >= 3, 'a body: ' + JSON.stringify(c));
    assert(c.top - c.floor > 0.18, 'stands up off the floor: ' + JSON.stringify(c));
    assert(c.bottom > c.low - 0.2, 'not sunk into the floor: ' + JSON.stringify(c));
    assert(c.bottom < c.floor + 0.35 || /flip/.test(c.what), 'on the floor, not floating: ' + JSON.stringify(c));
    assert(c.seen, 'the camera sees its body: ' + JSON.stringify(c));
  }
});

await test('a hermit crab without its shell has a body too (the model)', async () => {
  const r = await page.evaluate(async () => {
    const { makeCrab } = await import('/src/scenes/solo/models7.js');
    const n = (g) => { let k = 0; g.traverse((o) => { if (o.isMesh) k++; }); return k; };
    return { bare: n(makeCrab('hermit')), shell: n(makeCrab('hermit', { shell: 'conchShell' })), body: !!makeCrab('hermit').userData.body };
  });
  assert(r.body && r.bare >= 8 && r.shell > r.bare, JSON.stringify(r));
});

await test('the swim stroke: along the way it swims, flippers kicking in turn, arms pulling; upright when still', async () => {
  await place(page, -30, -6, 1);
  await key(page, 'KeyD', true);
  const frames = [];
  for (let i = 0; i < 40; i++) {
    frames.push(await dv(page, (C, D, G) => {
      G.simulate(1 / 30, 1 / 30);
      const S = C.swim;
      return { a: S.a, l0: S.legs[0].rotation.z, l1: S.legs[1].rotation.z, arm: S.arms[0].rotation.z, vx: D.vx };
    }));
  }
  await key(page, 'KeyD', false);
  const last = frames.slice(20);
  assert(last.every((f) => Math.abs(f.a) < 0.35), 'lies along the way it swims (right): ' + last.map((f) => f.a.toFixed(2)));
  const range = (k) => Math.max(...last.map((f) => f[k])) - Math.min(...last.map((f) => f[k]));
  assert(range('l0') > 0.5 && range('l1') > 0.5, `the legs kick: ${range('l0')} ${range('l1')}`);
  assert(last.some((f) => (f.l0 - 0.06 * -1) * (f.l1 - 0.06) < 0), 'in turn (one up, one down)');
  // (the arms reach forward and pull back: a fast pull, a slow recovery)
  assert(range('arm') > 1.0, 'the arms stroke: ' + range('arm'));
  // a turn passes over the top: swimming left, the angle goes through upright (never a flat flip)
  await key(page, 'KeyA', true);
  const turn = [];
  for (let i = 0; i < 30; i++) turn.push(await dv(page, (C, D, G) => { G.simulate(1 / 30, 1 / 30); return C.swim.a; }));
  await key(page, 'KeyA', false);
  assert(turn.some((a) => Math.abs(a - Math.PI / 2) < 0.5) && Math.abs(turn.at(-1) - Math.PI) < 0.4, 'turns over the top to face left: ' + turn.map((a) => a.toFixed(2)));
  // still: upright, a bob, and a breath of bubbles now and then
  const still = await dv(page, (C, D, G) => {
    G.simulate(2, 1 / 30);
    const ys = [];
    for (let i = 0; i < 60; i++) { G.simulate(1 / 30, 1 / 30); ys.push(C.diver.ch.group.position.y); }
    return { a: C.swim.a, bob: Math.max(...ys) - Math.min(...ys) };
  });
  assert(Math.abs(still.a - Math.PI / 2) < 0.3, 'upright when still: ' + still.a);
  assert(still.bob > 0.03, 'a gentle bob: ' + still.bob);
  const breaths = await dv(page, (C, D, G) => { let n = 0; const u = C.swim.update.bind(C.swim); C.swim.update = (...a) => { const r = u(...a); if (r) n++; return r; }; G.simulate(3.2, 1 / 30); C.swim.update = u; return n; });
  assert(breaths >= 2 && breaths <= 3, 'a breath every 1.5 s when still: ' + breaths);
});

await test('the ends of the dive are rock: the bean stops at the face with a bump, the camera shows the rock first', async () => {
  for (const [side, code, x0] of [[-1, 'KeyA', X_MIN + 9], [1, 'KeyD', X_MAX - 9]]) {
    await place(page, x0, -6, side);
    // the camera stops short of the end, so the rock face is already in view
    const view = await page.evaluate(async ([side, X_MIN, X_MAX, REACH]) => {
      const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n)));
      const C = window.game.current, D = C.diver;
      C.camera.updateMatrixWorld(true);
      const face = new THREE.Vector3(side < 0 ? X_MIN - REACH : X_MAX + REACH, D.y, 0).project(C.camera);
      return { ndc: face.x, camX: C.camera.position.x };
    }, [side, X_MIN, X_MAX, REACH]);
    assert(Math.abs(view.ndc) < 0.95, `the ${side < 0 ? 'west' : 'east'} rock is in view 9 m before the end: ${JSON.stringify(view)}`);
    await key(page, code, true);
    const r = await dv(page, (C, D, G) => { const b0 = C.bumpT ?? null; G.simulate(5, 1 / 30); return { x: D.x, bumped: C.bumpT !== b0 && C.bumpT !== undefined, camX: C.camera.position.x }; });
    await key(page, code, false);
    assert(Math.abs(r.x - (side < 0 ? X_MIN : X_MAX)) < 0.01, 'stops at the end: ' + JSON.stringify(r));
    assert(r.bumped, 'a bump at the rock: ' + JSON.stringify(r));
    assert(Math.abs(r.camX - (side < 0 ? X_MIN + 7.5 : X_MAX - 7.5)) < 0.3, 'the camera stays inside: ' + JSON.stringify(r));
    // the face is right there: from the bean's middle, along the way it swam, rock within its reach (no gap)
    const hit = await page.evaluate(async (side) => {
      const THREE = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n)));
      const C = window.game.current, D = C.diver, rc = new THREE.Raycaster();
      C.scene.updateMatrixWorld(true);
      const me = C.diver.ch.group, meshes = [];
      C.scene.traverse((o) => { if (o.isMesh && o.visible && !o.material?.transparent) { for (let q = o; q; q = q.parent) if (q === me) return; meshes.push(o); } });
      const out = [];
      for (const dy of [-0.4, 0, 0.4]) { rc.set(new THREE.Vector3(D.x, D.y + dy, 0), new THREE.Vector3(side, 0, 0)); out.push(rc.intersectObjects(meshes, false)[0]?.distance ?? 99); }
      return out;
    }, side);
    assert(hit.every((d) => d > REACH - 0.35 && d < REACH + 0.3), `the rock face where the bean stops (${side < 0 ? 'west' : 'east'}): ${hit}`);
  }
});

await test('the glow cave\'s roof is a ceiling, its mouth a wall; the surface a ceiling', async () => {
  await place(page, 52, -6, 1);
  await key(page, 'KeyW', true);
  const r = await dv(page, (C, D, G) => { G.simulate(3, 1 / 30); return { y: D.y, roof: C.sea.roofY(D.x) }; });
  await key(page, 'KeyW', false);
  assert(r.y <= r.roof - 0.84 && r.y > r.roof - 1.2, 'under the roof: ' + JSON.stringify(r));
  // from above the mouth, swimming right: the roof's face stops you
  await place(page, 40, -1.5, 1);
  await key(page, 'KeyD', true);
  const m = await dv(page, (C, D, G) => { const out = []; for (let i = 0; i < 90; i++) { G.simulate(1 / 30, 1 / 30); if (D.y > C.sea.roofY(D.x) - 0.85 + 0.01 && D.x > 46 - 0.62) out.push([D.x, D.y]); } return { x: D.x, y: D.y, inside: out.length }; });
  await key(page, 'KeyD', false);
  assert(m.inside === 0, 'never inside the roof rock: ' + JSON.stringify(m));
  // the surface: the bean never goes up through it (nor does the camera)
  await place(page, 0, -3, 1);
  await key(page, 'KeyW', true);
  const s = await dv(page, (C, D, G) => { G.simulate(3, 1 / 30); return { y: D.y, cam: C.camera.position.y }; });
  await key(page, 'KeyW', false);
  assert(s.y <= -0.7 && s.cam < 0, 'under the surface: ' + JSON.stringify(s));
});

await test('Reduce flashing: the caustics stand still, the shafts do not breathe, the plankton is steady', async () => {
  await close(page);
  const p = await open();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await dive(p, SUMMER, 22.5);
  const read = () => p.evaluate(() => { const C = window.game.current; window.game.simulate(0.5, 1 / 30); return { caus: C.sea.U.uCausT.value, shaft: C.sea.U.uShaft.value, plank: C.night.plankMat?.opacity }; });
  const a = await read(), b = await read();
  assert(a.caus !== b.caus && a.shaft === 1, 'moving normally: ' + JSON.stringify([a, b]));
  await p.evaluate(() => { const G = window.game, id = G.solo.profile.id; G.assist.saveSettings(id, { ...G.assist.profileSettings(id), calm: true }); G.applyScreenSettings(); });
  const c = await read(), d = await read(), e = await read();
  assert(c.caus === d.caus && d.caus === e.caus, 'caustics still: ' + JSON.stringify([c, d, e]));
  assert(c.shaft === 0 && d.shaft === 0, 'shafts steady');
  assert(c.plank === d.plank && d.plank === e.plank, 'plankton steady: ' + JSON.stringify([c, d, e]));
  await p.evaluate(() => { const G = window.game, id = G.solo.profile.id; G.assist.saveSettings(id, { ...G.assist.profileSettings(id), calm: false }); G.applyScreenSettings(); });
  await close(p);
});

await test('simple graphics: the dive draws straight to the screen with the cheaper sea; each look switches', async () => {
  const p = await open({ query: '?gfx=none' });
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await dive(p, SUMMER, 11);
  const s = await p.evaluate(() => {
    const G = window.game, C = G.current;
    G.simulate(0.2, 1 / 30); C.render(G.renderer);
    return { composer: !!G.gfx.composer, simple: C.sea.shaftsSimple.visible, full: C.sea.shafts.visible, snow: C.sea.snow.visible, caus: C.sea.U.uCaus.value };
  });
  assert(!s.composer && s.simple && !s.full && !s.snow && s.caus === 0, 'simple: ' + JSON.stringify(s));
  // every look on and off in the dive (day and the glow cave), drawing each time
  const r = await p.evaluate(() => {
    const G = window.game, C = G.current, out = [];
    for (const on of [['glow'], ['life'], ['light'], ['mini'], ['glow', 'life', 'light', 'mini'], []]) {
      G.gfx.trial(on);
      for (const x of [0, 52]) { C.diver.x = x; C.diver.y = -6; G.simulate(0.2, 1 / 30); C.render(G.renderer); }
      out.push({ on: { ...G.gfx.on }, rim: (() => { let n = 0; C.diver.ch.group.traverse((o) => { if (o.material?.userData?.rimOf) n++; }); return n; })(), snow: C.sea.snow.visible, caus: C.sea.U.uCaus.value });
    }
    return out;
  });
  assert(r[1].snow && !r[0].snow, 'life: the specks ' + JSON.stringify(r));
  assert(r[2].rim > 0 && r[2].caus === 1 && r[0].rim === 0, 'light: the rim and the caustics ' + JSON.stringify(r));
  assert(r[5].rim === 0 && !r[5].snow, 'all off again ' + JSON.stringify(r));
  await close(p);
});

await test('the Game Hall and the cottage: their own looks (a grade, glowing lamps and screens, a warm rim, contact shading); simple graphics off', async () => {
  const p = await open();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await startIsland(p, { time: at(...WINTER, 21, 30), save: (S) => { S.unlocks.bridge = true; } });
  const where = async (w) => {
    await island(p, (I, S, G, w) => {
      if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; }
      const P = I.player;
      if (w === 'hall') { const pl = I.map.places.find((q) => q.id === 'arc-simon'); P.x = pl.door.x; P.z = pl.door.z + 0.6; }
      else { const e = I.builder.exitSpot; P.x = e.x - 1; P.z = e.z - 1.6; }
      I.snapCamera?.();
    }, w);
    await sim(p, 2.5);
    return island(p, (I, S, G) => {
      G.simulate(1.2, 1 / 30); I.render?.(G.renderer);
      const L = I.look, f = L.frameLook?.() || {};
      let rim = 0; I.player.ch.group.traverse((o) => { if (o.material?.userData?.rimOf) rim++; });
      return { k: L.indoorK, feet: L.inBlobs?.visible ? L.inBlobs.count : 0, tint: f.tint, tilt: f.tilt ?? 0, rim, simple: G.gfx.simple };
    });
  };
  const hall = await where('hall');
  assert(hall.k > 0.5 && hall.feet >= 3 && hall.rim > 0, 'the hall: ' + JSON.stringify(hall));
  const home = await where('home');
  assert(home.k === 1 && home.feet >= 1 && home.tint && home.tint[0] > home.tint[2], 'the cottage, warm at night: ' + JSON.stringify(home));
  // the miniature look stays off indoors
  await island(p, (I, S, G) => { G.gfx.trial(['glow', 'life', 'light', 'mini']); });
  const mini = await island(p, (I, S, G) => { G.simulate(1, 1 / 30); return I.look.frameLook().tilt ?? 0; });
  assert(mini < 0.05, 'no miniature look in the cottage: ' + mini);
  await close(p);
  const q = await open({ query: '?gfx=none' });
  q.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await startIsland(q, { time: at(...WINTER, 21, 30), save: (S) => { S.unlocks.bridge = true; } });
  const off = await island(q, (I, S, G) => {
    const e = I.builder.exitSpot; I.player.x = e.x - 1; I.player.z = e.z - 1.6; I.snapCamera?.();
    G.simulate(2.5, 1 / 30); I.render?.(G.renderer);
    let rim = 0; I.player.ch.group.traverse((o) => { if (o.material?.userData?.rimOf) rim++; });
    return { indoors: I.indoors, composer: !!G.gfx.composer, feet: !!I.look.inBlobs?.visible, rim };
  });
  assert(off.indoors && !off.composer && !off.feet && off.rim === 0, 'simple graphics indoors: ' + JSON.stringify(off));
  await close(q);
});

await test('no console errors', async () => {
  assert(!errors.length, errors.slice(0, 5).join('\n'));
});
done();
