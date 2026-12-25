// Pillow Keep, the shared one: the dares between floors, their rewards, and what happens when everybody naps.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { hub } from './games.mjs';
import { installKeepBot } from './keepbot.mjs';

const page = await open();
await hub(page, 2);
await installKeepBot(page);
const at = async (opts = {}) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('keep', o); }, opts);
  await page.waitForFunction(() => window.game.current?.key === 'keep' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    const k = window.game.current;
    window.game.tutorialCard?.answer('skip');
    window.game.ui.banner = () => Promise.resolve(); window.game.ui.countdown = () => new Promise(() => {}); window.game.ui.wipe = (fn) => { fn?.(); return Promise.resolve(); };
    k.picker?.el.remove(); k.picker = null; k.state = 'play'; k.onStart(); k.input = () => null;
    window.run = (sec, each) => { for (let s = 0; s < sec; s += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(s)) return s; } return sec; };
    window.stairs = () => { k.grumbles.forEach((g) => k.level.remove(g.g)); k.grumbles = []; k.nests.forEach((n) => { n.done = true; }); k.ents.forEach((e, i) => { e.x = k.stairs.x + (i ? 0.5 : -0.5); e.z = k.stairs.z; e.state = 'walk'; }); };
  });
};

await test('on the stairs: two dares and a calm night, and the next floor is the one voted for', async () => {
  await at();
  const r = await page.evaluate(() => { const k = window.game.current, out = {}; window.stairs(); window.run(2); out.pick = k.picker.options.map((o) => o.value); out.floor = k.floorIndex; out.notes = k.picker.options.slice(0, 3).every((o) => o.note().length > 5); k.picker.el.remove(); const v = out.pick[0]; k.picker.onDone(v); window.run(1.5); out.now = [k.floorIndex, k.dare === v, k.moving]; return out; });
  assert(r.pick.length === 4 && r.pick[2] === 'calm' && r.pick[0] !== r.pick[1] && r.floor === 0 && r.notes && r.now.join() === '1,true,false', JSON.stringify(r));
});

const go = (dare) => page.evaluate((dare) => { const k = window.game.current; k.askDare = (f) => { k.dare = dare; f(); }; window.stairs(); window.run(2.6); }, dare);

await test('each dare changes the floor in its own way', async () => {
  const out = {};
  for (const d of ['calm', 'dark', 'crowd', 'tough', 'bell', 'quake']) {
    await at({ seed: 5 });
    await go(d === 'calm' ? null : d);
    out[d] = await page.evaluate(() => { const k = window.game.current; const o = { n: k.grumbles.filter((g) => !g.nest).length, hp: k.foeHp('basic', false), light: k.sun.intensity, bell: k.bellT > 100, drops: 0 }; const add = k.hazards.add.bind(k.hazards); k.hazards.add = (h) => { if (h.drop) o.drops++; return add(h); }; k.ents.forEach((e) => { e.inv = 99; }); window.run(9); return o; });
  }
  const c = out.calm;
  assert(out.dark.light < c.light / 4 && out.crowd.n > c.n * 1.3 && out.tough.hp > c.hp * 1.5 && out.bell.bell && !c.bell && out.quake.drops > 8, JSON.stringify(out));
});

await test('a dare that is done rewards everybody for the rest of the run; a late bell does not', async () => {
  const gain = async (d, late = false) => {
    await at({ seed: 5 });
    await go(d);
    return page.evaluate((late) => { const k = window.game.current, a = k.ents.map((e) => ({ ...e.st })); if (late) k.bellT = 0; k.payDare(); return { a: a[1], b: { ...k.ents[1].st }, n: k.dareDone }; }, late);
  };
  const dark = await gain('dark'), crowd = await gain('crowd'), bell = await gain('bell'), quake = await gain('quake'), late = await gain('bell', true);
  assert(dark.b.maxYawn > dark.a.maxYawn + 0.2 && crowd.b.dmg > crowd.a.dmg * 1.1 && bell.b.speed > bell.a.speed && quake.b.cdr > quake.a.cdr && bell.n === 1, JSON.stringify([dark, crowd, bell, quake]));
  assert(late.b.speed === late.a.speed && late.n === 0, JSON.stringify(late));
});

await test('everybody naps: back to the start of the floor with half of the coins; one napping friend is no loss', async () => {
  await at({ seed: 5 });
  const r = await page.evaluate(() => {
    const k = window.game.current, [a, b] = k.ents, out = {}; k.grumbles.forEach((g) => k.level.remove(g.g)); k.grumbles = []; k.nests.forEach((n) => { n.done = true; }); const x = a.x; a.coins = 9; b.coins = 4; a.x = k.stairs.x; a.z = k.stairs.z - 6; b.x = a.x + 3; b.z = a.z;
    k.updateStray = () => {}; k.nap(a); window.run(0.3); out.one = k.outs; k.nap(b); window.run(4); out.outs = k.outs; out.coins = [a.coins, b.coins].join(); out.home = Math.abs(a.x - x) < 1; out.state = [a.state, b.state, k.moving].join(); return out;
  });
  assert(r.one === 0 && r.outs === 1 && r.coins === '5,2' && r.home && r.state === 'walk,walk,false', JSON.stringify(r));
});

await test('the story keeps the keep as it was: no vote, no dares, no loss', async () => {
  await at({ campaign: true, seed: 5 });
  const r = await page.evaluate(() => { const k = window.game.current, n = k.packSize(3), y = k.foeYawn(1); k.ents.forEach((e) => k.nap(e)); window.run(1); const outs = k.outs; k.ents.forEach((e) => { e.state = 'walk'; }); k.state = 'play'; window.stairs(); window.run(2); return { n, y, outs, floor: k.floorIndex, picker: !!k.picker }; });
  assert(r.n === 3 && r.y === 1 && r.outs === 0 && r.floor === 1 && !r.picker, JSON.stringify(r));
});

await test('a robot team gets through the whole keep with dares', async () => {
  await at({ seed: 11 });
  const r = await page.evaluate(() => { const k = window.game.current, d = ['dark', 'crowd', 'tough', 'quake']; let i = 0, fin; k.askDare = (f) => { k.dare = d[i++]; f(); }; k.finish = (o) => { fin = o; k.state = 'x'; }; k.input = window.keepBot(k, 0.8); const s = window.run(1500, () => fin); return { s: Math.round(s), stars: fin?.stars, dares: k.dareDone, floors: k.floorTimes.length }; });
  assert(r.floors === 5 && r.dares === 4 && r.stars >= 4, JSON.stringify(r));
});

await sim(page, 0.3);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 5).join('\n')); });
await close(page);
done();
