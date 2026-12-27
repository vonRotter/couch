// Together on the shared island (src/scenes/hub/): towers, lifting a friend, answered emotes, crates and building, and
// what the four buildings do. Everything is done with real keys, three keyboard players (WASD, arrows, IJKL).
import { open, close, sim } from '../lively/helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const SHOT = process.env.SHOTS_DIR;
let ok = 0, all = 0;
const test = async (name, fn) => { all++; const t0 = Date.now(); try { await fn(); ok++; console.log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); } catch (e) { console.log(`FAIL ${name}: ${e.message}`); } };
const is = (v, what) => { if (!v) throw new Error(what); };
const K = [['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyE'], ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'ShiftRight'], ['KeyI', 'KeyK', 'KeyJ', 'KeyL', 'KeyU', 'KeyO']];
const [UP, DOWN, LEFT, RIGHT, A, B] = [0, 1, 2, 3, 4, 5];
const key = (codes, on) => page.evaluate(([codes, on]) => { for (const code of codes) window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); }, [codes, on]);
/** Hold some keys for a while: [[player, button], ...]. */
const hold = async (list, s) => { const codes = list.map(([p, k]) => K[p][k]); await key(codes, true); await sim(page, s); await key(codes, false); await sim(page, 1 / 30); };
const tap = (p, k) => hold([[p, k]], 1 / 30);
const H = (fn, arg) => page.evaluate(([src, arg]) => { const h = window.game.current; return (0, eval)(`(${src})`)(h, [...h.entities.values()].sort((a, b) => a.p.seq - b.p.seq), arg); }, [String(fn), arg]);
const place = (i, x, z, y = 0) => H((h, E, [i, x, z, y]) => { const e = E[i]; h.freeAll(e); Object.assign(e, { x, z, y, vx: 0, vy: 0, vz: 0, on: null, act: null }); }, [i, x, z, y]);
const shot = async (n, cam) => { if (!SHOT) return; if (cam) await H((h, E, [x, z, zoom, dy]) => { h.__cam ||= h.updateCamera; h.updateCamera = () => { h.camera.position.set(x, 13 * zoom + dy, z + 13 * zoom); h.camera.lookAt(x, 0.6 + dy, z); }; }, cam); await sim(page, 1 / 30); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOT}/${n}.png` }); if (cam) await H((h) => { h.updateCamera = h.__cam; }); };
/** The shared island anew, with a saved place, and three players. */
async function island(saved = {}, n = 3) {
  await hub(page, n);
  await page.evaluate((s) => { const R = window.game.roster; R.progress.place = { told: 1, ...s }; R.save(); window.game.openTogether(); }, saved);
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'HubScene' && !window.game.switching);
  await page.evaluate((n) => { const g = window.game, h = g.current; for (let i = 0; i < n; i++) { const p = g.roster.join(g.input.get(`kb${i}`)); h.spawn(p, -2 + i * 2, 4); } h.beachBall.x = 0; h.beachBall.z = 30; }, n);
  await sim(page, 0.3);
}
const FULL = { sites: { fire: 1, stage: 2, tree: 3, bridge: 3 }, colors: [0, 1, 2], crates: 0, log: [{ d: '2026-12-20', k: 'win', what: 'kart', who: ['Coral', 'Sunny'] }] };

await test('a tower: jump onto a friend, ride along, be tossed up, and the record is kept', async () => {
  await island();
  await place(0, 0, 4); await place(1, 0, 4, 1.6); await place(2, 0, 4, 3);
  await sim(page, 1.2);
  is(await H((h, E) => E[1].on === E[0] && E[2].on === E[1]), 'three on top of each other');
  await shot('tower', [0, 4, 0.6, 1]);
  await hold([[0, RIGHT]], 0.8);
  is(await H((h, E) => E[0].x > 3 && Math.abs(E[1].x - E[0].x) < 0.3 && Math.abs(E[2].x - E[0].x) < 0.4), `the tower walks along: ${await H((h, E) => E.map((e) => e.x.toFixed(2)).join(' '))}`);
  await tap(0, A); await sim(page, 0.25);
  is(await H((h, E) => E[0].y > 0.8 && E[2].y > 3), 'the one below jumps with everybody');
  await sim(page, 1.5);
  await tap(2, A); await hold([[2, LEFT]], 0.8);
  is(await H((h, E) => !E[2].on && E[2].y < 0.1), 'the top one can jump off');
  is(await H((h) => h.P.tower === 3), 'the record');
});

await test('a friend can be lifted, carried, thrown onto the trampoline, and can always jump free', async () => {
  await place(0, -4, 3); await place(1, -3.2, 3); await place(2, 6, 4); await sim(page, 0.1);
  await tap(0, B); await sim(page, 0.2);
  is(await H((h, E) => E[0].holds === E[1] && E[1].y > 1), 'lifted');
  await shot('lift', [-4, 3, 0.55, 0.5]);
  await tap(1, A); await sim(page, 0.1);
  is(await H((h, E) => !E[0].holds && !E[1].heldBy), 'jumped free');
  await sim(page, 1); await place(1, -3.2, 3); await tap(0, B); await sim(page, 0.1);
  is(await H((h, E) => !E[0].holds), 'not picked up again at once');
  await sim(page, 3); await place(1, -4.4, 3); await place(0, -4, 3); await tap(0, B); await hold([[0, LEFT]], 0.12);
  is(await H((h, E) => E[0].holds === E[1]), 'lifted again');
  await H((h) => { h.__b = 0; const t = h.trampoline; Object.defineProperty(t, 'squish', { get: () => t._s || 0, set: (v) => { if (v === 1) h.__b++; t._s = v; } }); });
  await hold([[0, B]], 0.35); await sim(page, 1.6);
  is(await H((h) => h.__b > 0), `bounced on the trampoline: ${await H((h, E) => `${E[1].x.toFixed(1)} ${E[1].z.toFixed(1)}`)}`);
  is(await H((h) => h.entities.size === 3), 'nobody left the game');
});

await test('emotes get an answer: high five, hug, dancing together, a giggle fit', async () => {
  const both = async (d) => { await place(0, -1, 6); await place(1, 1, 6); await place(2, 0.2, 7.2); await sim(page, 0.1); await H((h, E, d) => h.emotes.emote(E[0].p, E[0].ch, d), d); await sim(page, 1); };
  await both('wave');
  is(await H((h, E) => h.hints.get(E[1])?.el.style.display !== 'none' && /high five/i.test(h.hints.get(E[1]).el.textContent)), 'the friend sees how to answer');
  await H((h, E) => h.emotes.emote(E[1].p, E[1].ch, 'wave'));
  is(await H((h, E) => E[0].act && E[0].act === E[1].act), 'one act of two');
  await sim(page, 0.4); await shot('five', [0, 6, 0.55, 0.3]); await sim(page, 1.2);
  is(await H((h, E) => !E[0].act && h.P.five === 1), 'done, and counted');
  await both('heart'); await H((h, E) => h.emotes.emote(E[1].p, E[1].ch, 'heart')); await sim(page, 0.8); await shot('hug', [0, 6, 0.55, 0.3]);
  is(await H((h, E) => Math.hypot(E[0].x - E[1].x, E[0].z - E[1].z) < 1), 'close'); await sim(page, 1.5);
  await both('dance'); await H((h, E) => { h.emotes.emote(E[1].p, E[1].ch, 'dance'); }); await sim(page, 0.4); await H((h, E) => h.emotes.emote(E[2].p, E[2].ch, 'dance'));
  is(await H((h, E) => E[0].act?.who.length === 3), 'a third joins the dance'); await sim(page, 1); await shot('dance', [0, 6.4, 0.55, 0.3]); await sim(page, 5);
  await both('laugh'); await H((h, E) => h.emotes.emote(E[1].p, E[1].ch, 'laugh')); await sim(page, 0.8); await shot('laugh', [0, 6, 0.55, 0.3]); await sim(page, 2);
  is(await H((h, E) => E.every((e) => !e.act && Math.abs(e.ch.pivot.rotation.x) < 0.01)), 'back on their feet');
});

await test('crates: only for a game won by two or more; a lost game or one alone gives none', async () => {
  const run = (n, won) => page.evaluate(async ([n, won]) => {
    const g = window.game, { placeOf } = await import('/src/core/place.js');
    while (g.roster.players.length > n) g.roster.leave(g.roster.players.at(-1));
    const before = placeOf(g.roster.progress).crates, scene = { key: 'kart', wonIt: won };
    g.coopFinished(scene);
    return [placeOf(g.roster.progress).crates - before, !!scene.crateWon];
  }, [n, won]);
  await island();
  is((await run(3, false))[0] === 0, 'lost: none'); is((await run(2, true)).join() === '1,true', 'won: one'); is((await run(1, true))[0] === 0, 'alone: none');
});

await test('two carry a crate to the campfire and hammer it up; alone it hardly moves', async () => {
  await island({ crates: 2 });
  await place(0, -1.4, -4.3); await place(1, 1.4, -4.3); await place(2, 12, 8);
  await shot('crate', [0, -4, 0.7, 0]);
  await tap(0, B);
  is(await H((h, E) => E[0].busy === 'crate'), 'hold of it');
  const z0 = await H((h) => h.crates[0].z); await hold([[0, UP]], 1); const alone = z0 - await H((h) => h.crates[0].z);
  await H((h, E) => { const c = h.crates[0]; Object.assign(E[1], { x: c.x + 1.4, z: c.z }); }); await tap(1, B); const z1 = await H((h) => h.crates[0].z); await hold([[0, UP], [1, UP]], 1); const two = z1 - await H((h) => h.crates[0].z);
  is(alone > 0.5 && two > alone * 2, `alone ${alone.toFixed(1)} m, two ${two.toFixed(1)} m in a second`);
  await shot('carry', [0, -8, 0.8, 0]);
  const z2 = await H((h) => h.crates[0].z); await hold([[0, UP], [1, DOWN]], 0.8);
  is(Math.abs(z2 - await H((h) => h.crates[0].z)) < 1.5, 'pulling against each other goes nowhere');
  for (let i = 0; i < 12 && !(await H((h) => h.raising.fire)); i++) await hold([[0, UP], [1, UP]], 0.3);
  is(await H((h, E) => !!h.raising.fire && h.P.crates === 1 && h.P.sites.fire === 1 && !E[0].busy), 'delivered');
  await shot('hammer', [0, -21, 0.75, 0]);
  const need = await H((h) => h.raising.fire.need);
  await key([K[0][B], K[1][B]], true); await sim(page, 1 / 30); await key([K[0][B], K[1][B]], false); await sim(page, 0.3);
  is(await H((h) => h.raising.fire.hits) === 3, 'two hammers at once count double');
  for (let i = 0; i < need; i++) await tap(0, B);
  await sim(page, 1);
  is(await H((h) => h.sites.fire.on && !h.raising.fire && h.P.log.some((l) => l.k === 'built')), 'the campfire stands');
  is(await H((h, E) => h.crates.length === 1 && h.crates[0].home && h.entities.size === 3), 'the next crate waits, nobody left');
});

await test('the campfire: when everybody sits evening falls, it tells what happened, marshmallows toast, burn, and are given away', async () => {
  for (let i = 0; i < 3; i++) { await H((h, E, i) => { const s = h.sites.fire, q = s.seats[i + 1]; h.freeAll(E[i]); Object.assign(E[i], { x: s.x + q.x * 1.3, z: s.z + q.z * 1.3, y: 0 }); }, i); await sim(page, 0.05); await tap(i, B); }
  is(await H((h, E) => E.every((e) => e.busy === 'sit')), 'all sit');
  await sim(page, 3); is(await H((h) => h.eve > 0.95 && h.lights.sun.intensity < 0.6), 'evening');
  await sim(page, 4); is(await H((h) => h.sites.fire.say.textContent.length > 5), 'the fire tells');
  await key([K[0][B]], true); await sim(page, 3.2); await shot('fire', [0, -21, 0.62, 0]); await key([K[0][B]], false); await sim(page, 0.1);
  is(['gold', 'warm', 'brown'].includes(await H((h, E) => E[0].mState)), 'toasted');
  await sim(page, 0.3); const dir = await H((h, E) => (E[1].x > E[0].x ? 1 : -1)); await key([K[0][dir > 0 ? RIGHT : LEFT]], true); await sim(page, 0.1); await tap(0, B); await key([K[0][dir > 0 ? RIGHT : LEFT]], false);
  is(await H((h, E) => E[0].mState === 'none'), 'given away');
  await sim(page, 1.2); await key([K[1][B]], true); await sim(page, 8.5); await key([K[1][B]], false); await sim(page, 0.05);
  is(await H((h, E) => E[1].mState) === 'burnt', 'burnt when forgotten');
  for (let i = 0; i < 3; i++) await tap(i, A);
  await sim(page, 2.5); is(await H((h, E) => h.eve < 0.05 && E.every((e) => !e.busy) && h.scene.backgroundIntensity > 0.98), 'day again');
});

await test('the stage: two who play fill the meadow; hammering away does not count; the music comes back', async () => {
  await island(FULL);
  for (const [i, k] of [[0, 1], [1, 3]]) { await H((h, E, [i, k]) => { const S = h.sites.stage, q = S.spots[k]; Object.assign(E[i], { x: S.x + q.x, z: S.z + q.z + 0.3, y: 0.3 }); }, [i, k]); await sim(page, 0.05); await tap(i, B); }
  is(await H((h, E) => E[0].busy === 'play' && E[1].busy === 'play'), 'both at an instrument');
  await place(2, 26, 20);
  for (let s = 0; s < 24; s++) { await tap(0, [B, LEFT, RIGHT][s % 3]); await tap(1, [UP, B, DOWN][s % 3]); await sim(page, 0.5); }
  const crowd = await H((h) => h.sites.stage.fans.length); is(crowd >= 3, `listeners: ${crowd}`);
  await shot('stage', [18.6, 15, 0.85, 0]);
  for (let s = 0; s < 45 && !(await H((h) => h.P.gigs)); s++) { await tap(0, [B, LEFT][s % 2]); await tap(1, [UP, B][s % 2]); await sim(page, 0.55); }
  is(await H((h) => h.P.gigs === 1), 'a whole concert');
  const g0 = await H((h) => h.sites.stage.groove); await page.evaluate(([a, b]) => { // (as fast as a finger can, for six seconds)
    const k = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    for (let s = 0; s < 60; s++) for (const on of [true, false]) { k(a, on); k(b, on); window.game.simulate(0.05, 0.05); }
  }, [K[0][B], K[1][B]]); 
  const st = await H((h, E) => [h.sites.stage.groove, h.sites.stage.crowded, E[0].notes.length]); is(st[0] < g0 && st[1], `hammering away is not playing: ${g0} ${st}`);
  await tap(0, A); await tap(1, A); await sim(page, 0.5);
  is(await H((h, E) => !E[0].busy && !!h.game.audio.song), 'the island music again');
});

await test('the treehouse: a friend winds the lift, a balloon makes wet, the rope slide ends on the trampoline', async () => {
  await H((h, E) => { const S = h.sites.tree; h.freeAll(E[0]); h.freeAll(E[1]); Object.assign(E[0], { x: S.x + 2.1, z: S.z + 3.1, y: 0.2 }); Object.assign(E[1], { x: S.x + 4.3, z: S.z + 3.2, y: 0 }); });
  await sim(page, 0.3); await shot('lift0', [-20, -10, 0.9, 1]);
  await key([K[1][B]], true); await sim(page, 1.6); await shot('lift1', [-20, -10, 0.9, 1]); await sim(page, 2.2);
  is(await H((h, E) => E[0].y > 4), `wound up: ${await H((h, E) => E[0].y.toFixed(2))}`);
  await hold([[0, UP], [0, LEFT]], 0.35); await key([K[1][B]], false); await sim(page, 0.5);
  is(await H((h, E) => E[0].y > 4 && E[0].grounded), 'on the platform');
  await H((h, E) => { const S = h.sites.tree; Object.assign(E[0], { x: S.x - 1.5, z: S.z + 2.0, vx: 0, vz: 0 }); }); await tap(0, B);
  is(await H((h, E) => E[0].carry?.balloon), 'a balloon');
  await shot('top', [-21, -11, 0.75, 3.4]);
  await H((h, E) => { const S = h.sites.tree; Object.assign(E[1], { x: S.x - 1.5, z: S.z + 6.6, vx: 0, vz: 0 }); }); await hold([[0, DOWN]], 0.05); await tap(0, B); await sim(page, 1.6);
  is(await H((h, E) => h.toys.length === 4), 'burst');
  is(await H((h, E) => E[1].wet > 0 || E[0].wet > 0), 'somebody got wet');
  await H((h, E) => { const S = h.sites.tree; Object.assign(E[0], { x: S.x + 2.0, z: S.z + 0.5, y: 4.1, vx: 0, vz: 0 }); h.__b = 0; const q = h.trampoline; Object.defineProperty(q, 'squish', { get: () => q._s || 0, set: (v) => { if (v === 1) h.__b++; q._s = v; } }); });
  await sim(page, 0.1); await tap(0, B); is(await H((h, E) => E[0].busy === 'zip'), 'on the slide'); await sim(page, 1); await shot('zip', [-15, -5, 1.1, 1]); await sim(page, 4);
  is(await H((h) => h.__b > 0), 'boing');
});

await test('the bridge and the cannon: over to the islet, one aims, one flies, and the target counts', async () => {
  await H((h, E) => { for (const e of E) h.freeAll(e); Object.assign(E[0], { x: -34.6, z: 25.8, y: 0, vx: 0, vz: 0 }); }); // the shore end of the bridge
  await hold([[0, LEFT], [0, DOWN]], 2.6);
  is(await H((h, E) => { const I = h.sites.bridge.islet; return Math.hypot(E[0].x - I.x, E[0].z - I.z) < I.r + 0.1; }), `walked over: ${await H((h, E) => `${E[0].x.toFixed(1)} ${E[0].z.toFixed(1)}`)}`);
  await H((h, E) => { const S = h.sites.bridge, I = S.islet, s = Math.sin(S.yaw), c = Math.cos(S.yaw); Object.assign(E[0], { x: I.x - s * 2.1, z: I.z - c * 2.1, vx: 0, vz: 0, y: 0 }); Object.assign(E[1], { x: I.x + s * 2.1, z: I.z + c * 2.1, y: 0, vx: 0, vz: 0 }); });
  await tap(1, B); await tap(0, B);
  is(await H((h, E) => E[1].busy === 'inside' && E[0].busy === 'aim'), 'one in, one behind');
  await shot('cannon', [-44, 33, 0.8, 0]);
  await H((h) => { h.sites.bridge.target.position.set(-6, 0, 24); });
  for (let i = 0; i < 60; i++) { // steer the mark onto the target, as a player would
    const [dx, dz] = await H((h) => { const S = h.sites.bridge; return [S.target.position.x - S.mark.position.x, S.target.position.z - S.mark.position.z]; });
    if (Math.hypot(dx, dz) < 0.7) break;
    const l = []; if (Math.abs(dx) > 0.4) l.push([0, dx > 0 ? RIGHT : LEFT]); if (Math.abs(dz) > 0.4) l.push([0, dz > 0 ? DOWN : UP]);
    await hold(l, Math.min(0.4, Math.max(0.034, Math.hypot(dx, dz) / 26)));
  }
  await tap(0, B); await sim(page, 0.7); is(await H((h, E) => !!E[1].shot && E[1].y > 4), 'flying'); await shot('fly');
  await sim(page, 3);
  is(await H((h) => h.P.bulls === 1), `on the target: ${await H((h, E) => `${E[1].x.toFixed(1)} ${E[1].z.toFixed(1)}`)}`);
  await tap(0, A);
});

await test('when everything is built a crate is fireworks, and a player who leaves lets go of everything', async () => {
  await island({ ...FULL, crates: 1 });
  await place(0, -1.4, -4.3); await tap(0, B); await hold([[0, DOWN]], 1.6); await tap(0, B); await sim(page, 1.5);
  is(await H((h) => h.P.crates === 0 && !h.crates.length), 'gone off'); await shot('party', [0, -2, 1, 2]);
  await sim(page, 4); await place(0, 0, 5); await place(1, 0.8, 5); await tap(0, B); is(await H((h, E) => E[0].holds === E[1]), 'holding');
  await H((h, E) => h.despawn(E[0])); await sim(page, 0.5);
  is(await H((h, E) => h.entities.size === 2 && E.every((e) => !e.heldBy && e.y < 0.1)), 'let go');
});

await test('no console errors', async () => { is(!page.errors.length, page.errors.slice(0, 3).join(' | ')); });
console.log(`\n${ok}/${all} passed`);
await close(page);
process.exit(ok === all ? 0 : 1);
