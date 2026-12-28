// The save and what Couch hears of: each scene, the end of the story, and that a story with skipped puzzles is not won.
import { open, close, ready, sim, pause, pick, test, assert, done } from './helper.mjs';
import { openPudding, doneTwo } from './puddingbot.mjs';

const page = await open();
const told = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island.from.puddingisland'))?.done || {}).sort().join());
const clear = () => page.evaluate(() => localStorage.removeItem('p.tess-1.island.from.puddingisland'));

await test('a story left through the pause menu is there to continue after a reload, with what Pip carries', async () => {
  await openPudding(page);
  await page.evaluate(async () => { const { adv } = window; await adv.start('new'); await adv.act('barrel'); });
  await page.evaluate(() => { window.game.current.engine.pip.position.set(1, 0, 0.8); });
  await pause(page);
  await pick(page, 'title');
  await page.waitForFunction(() => window.game.current !== window.adv.k && window.game.current.engine.mode === 'title');
  await page.reload();
  await ready(page);
  const r = await page.evaluate(() => { const e = window.game.current.engine; return [e.title.options.map((o) => o.id).join('/'), e.save.inventory.includes('duck'), e.save.pos[0]]; });
  assert(r.join() === 'continue/new,true,1', r.join());
  assert((await told()) === '', await told());
});

const end = (skip) => page.evaluate(async (skip) => {
  const { adv } = window, { e } = adv;
  await adv.start('continue');
  const m = await import('/src/scenes/adventure/skip.js');
  for (let i = 0; i < 9; i++) { const p = m.currentPuzzle(e); if (!p) break; m.skipPuzzle(e, p); if (!skip) delete e.save.helped; await adv.settle(p.id === 'isle' ? ['adv.isle.o.duel'] : []); }
  await new Promise((r) => setTimeout(r, 50));
  return document.querySelector('#ui').innerText;
}, skip);

await test('the end with puzzles skipped: finished, and the card says what is left to win it', async () => {
  await openPudding(page, doneTwo());
  const say = await end(true);
  assert((await told()) === 'finished', await told());
  assert(/Puzzles skipped: 7/.test(say), say);
});

await test('the end with every puzzle solved: beaten', async () => {
  await clear();
  await openPudding(page, doneTwo());
  const say = await end(false);
  assert((await told()) === 'beaten,finished', await told());
  assert(!/skipped/.test(say), say);
});

await test('no console errors', async () => { await sim(page, 0.2); assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
