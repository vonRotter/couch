// The save and what Couch hears of: crystals brought home, the island saved, and everything found.
import { open, close, ready, sim, press, pause, pick, test, assert, done } from './helper.mjs';

const page = await open();
const L = (js) => page.evaluate((js) => new Function('L', js)(window.game.current.engine), js);
const told = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island.from.lighthousecaves'))?.done || {}).sort().join());

await test('a new game, left through the pause menu, is there to continue after a reload', async () => {
  await sim(page, 0.5);
  await press(page, 'Space');
  await sim(page, 0.5);
  await page.evaluate(() => window.game.tutorialCard?.answer('skip')); // (the first card: "I know how to play")
  await L("L.save.flags.intro = true; L.save.items.sword = true; L.save.shells = 33; L.loadRoom('o11', [8, 5], 'e'); L.mode = 'play';");
  await pause(page);
  await pick(page, 'title');
  await page.waitForFunction(() => !window.game.switching && window.game.current.engine.mode === 'title', null, { timeout: 30000 });
  await page.reload();
  await ready(page);
  const r = await L('return [L.hasSave, L.save.shells, L.title.options.map((o) => o.id).join("/")]');
  assert(r.join() === 'true,33,continue/new', r.join());
  assert((await told()) === '', `told: ${await told()}`);
});

await test('the first two crystals, the ending, and everything found are told, each when it is so', async () => {
  await sim(page, 0.5);
  await press(page, 'Space');
  await L('L.save.placed = 1; L.persist();');
  const a = await told();
  await L('L.save.placed = 3; L.finishGame();');
  const b = await told();
  await L('L.allFound = () => true; L.persist();');
  const c = await told();
  assert(a === 'crystal1' && b === 'beaten,crystal1,crystal2' && c === 'all,beaten,crystal1,crystal2', `${a} / ${b} / ${c}`);
});

await test('a new game after that takes nothing back', async () => {
  await L('L.newGame(); L.persist();');
  assert((await told()).startsWith('all,beaten'), await told());
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
