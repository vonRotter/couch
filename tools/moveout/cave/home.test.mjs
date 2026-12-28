// The title and what is kept: going on from a camp, levels, records, and what Couch hears of.
import { open, close, ready, sim, press, pause, pick, test, assert, done } from './helper.mjs';

const page = await open();
const S = (fn, arg) => page.evaluate(`(${fn})(window.game.current, ${JSON.stringify(arg ?? null)})`);
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('p.tess-1.crystalcaves'))?.progress.cave || {});
const told = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island.from.crystalcaves'))?.done || {}).sort().join());
const playing = async () => {
  await page.waitForFunction(() => window.game.current.state !== 'title' && !window.game.switching && window.game.current.state !== 'leaving', null, { timeout: 30000 });
  await page.evaluate(() => window.game.tutorialCard?.answer('skip'));
  await page.waitForFunction(() => window.game.current.state === 'play', null, { timeout: 30000 });
};
const title = () => page.waitForFunction(() => window.game.current.state === 'title' && !window.game.switching, null, { timeout: 30000 });
const text = () => page.evaluate(() => document.querySelector('.cave-title').innerText);

await test('the first time: one thing to choose, and it starts the first cave', async () => {
  await sim(page, 0.3);
  assert(await S((s) => s.items().join()) === 'new', await text());
  await press(page, 'Space');
  await playing();
  const r = await S((s) => [s.kind, s.depth, s.level, s.lights, s.constructor.name]);
  assert(r.join() === 'cave,0,1,3,CaveScene', r.join());
});

await test('a trip left in the second cave goes on from the camp before it, also after a reload', async () => {
  await S((s) => { for (const e of s.ents) s.enterExit(e); });
  for (let k = 0; k < 60 && (await S((s) => s.kind)) !== 'camp'; k++) { await sim(page, 0.2); await page.waitForTimeout(40); }
  assert((await told()) === 'cave1' && (await saved()).from === 1, `${await told()} ${JSON.stringify(await saved())}`);
  await pause(page);
  await pick(page, 'title');
  await title();
  await page.reload();
  await ready(page);
  await sim(page, 0.3);
  assert(await S((s) => s.items().join()) === 'go,new' && /Digby/.test(await text()), await text());
  await press(page, 'Space');
  await playing();
  const r = await S((s) => [s.kind, s.depth, s.ents[0].purse]);
  assert(r.join() === 'camp,1,30', r.join());
});

const win = async (gems) => {
  await S((s, gems) => { s.teamGems = gems; s.puppiesSaved = 1; s.end(); }, gems);
  await sim(page, 2);
  const card = await page.evaluate(() => document.querySelector('#ui').innerText);
  await press(page, 'Space');
  await title();
  await sim(page, 0.3);
  return card;
};
await test('out with the Heart: told, the next level opens, and only a whole trip sets a record', async () => {
  const card = await win(50);
  let v = await saved();
  assert(/Level 2 is open/.test(card) && v.wins === 1 && v.gems === 0 && v.from === 0 && v.open === 2 && v.pups === 1 && (await told()) === 'beaten,cave1', `${card} ${JSON.stringify(v)} ${await told()}`);
  assert(await S((s) => `${s.items()} ${s.level}`) === 'new,level 2', await text());
  await press(page, 'Space');
  await playing();
  await win(40);
  v = await saved();
  assert(v.gems === 40 && v.time > 0 && v.open === 3 && (await told()) === 'beaten,cave1,onego', JSON.stringify(v));
});

await test('levels: chosen with left and right, and each asks more', async () => {
  await press(page, 'KeyS');
  await press(page, 'KeyA'); await press(page, 'KeyA');
  assert(await S((s) => s.level) === 1, 'level 1');
  await press(page, 'KeyA');
  assert(await S((s) => s.level) === 3 && /two lights/.test(await text()), await text());
  await press(page, 'KeyW');
  await press(page, 'Space');
  await playing();
  assert(await S((s) => `${s.level} ${s.lights} ${s.rescueTime}`) === '3 2 330', 'the rules of level 3');
  const r = await page.evaluate(async () => {
    const C = await import('/src/scenes/cave.js'), n = (p) => { let k = 0; for (let s = 0; s < 6; s++) for (let d = 0; d < 3; d++) { const lv = C.generateCave(s * 31 + 3, d, p); if (!C.checkCave(lv)) k -= 1000; k += lv.bats.length + lv.grumbles.length + lv.plants.length + lv.stalactites.length; } return k; };
    return [n(1), n(4)];
  });
  assert(r[1] > r[0] + 8 && r[0] > 0, `dangers ${r}`);
});

await test('the hardest level won: all; nothing opens after it', async () => {
  await S((s) => { s.level = 5; });
  const card = await win(10);
  assert((await told()) === 'all,beaten,cave1,onego' && (await saved()).open === 5 && !/Level 6/.test(card), await told());
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
