// Esc is what people expect of it: out walking it opens the menu (and closes it again), in a panel you opened it is one
// step back, in anything that runs on its own it pauses. The same on the shared island. Q still does the first two.
import { open, close, startIsland, island, sim, at, test, assert, done, press, shot } from '../lively/helper.mjs';
import { toWalk } from './isl.mjs';

const page = await open();
const mode = () => island(page, (I) => I.mode);
const paused = () => page.evaluate(() => !!window.game.pause);
const esc = async () => { await press(page, 'Escape'); await sim(page, 0.4); };

await test('out walking: Esc opens the menu, Esc closes it, and the keys on screen say so', async () => {
  await startIsland(page, { time: at(2026, 11, 18, 11), name: 'Esc' });
  await toWalk(page);
  await sim(page, 0.3);
  const keys = await page.evaluate(() => document.querySelector('.isl-keys').innerText);
  assert(/Esc: menu/.test(keys) && !/Q: menu|Esc help/.test(keys), keys);
  await esc();
  assert((await mode()) === 'menu' && !(await paused()), 'the menu');
  await shot(page, 'esc-menu');
  await esc();
  assert((await mode()) === 'walk' && !(await paused()), 'closed');
  await press(page, 'KeyQ'); await sim(page, 0.4);
  assert((await mode()) === 'menu', 'Q too');
  await press(page, 'KeyQ'); await sim(page, 0.4);
  assert((await mode()) === 'walk', 'and Q closes it');
});

await test('Help in the menu: a card, and Esc puts it away (no menu behind it)', async () => {
  await esc();
  await press(page, 'KeyW'); await sim(page, 0.2); // the last one: Help
  await press(page, 'KeyE'); await sim(page, 0.3);
  assert(await island(page, (I) => !!I.helpEl), 'the card');
  await esc();
  assert(!(await island(page, (I) => !!I.helpEl)) && (await mode()) === 'walk', 'gone');
});

const PANELS = {
  bag: (I) => I.openBag(), journal: (I) => I.journal.open(), map: (I) => I.journal.open('map'), shop: (I) => I.openShop(),
  cook: (I) => I.cafe.openCook(), bench: (I) => I.builder.openBench(), decorating: (I) => I.builder.startDecorate(),
};
for (const [name, fn] of Object.entries(PANELS)) {
  await test(`Esc closes: ${name}`, async () => {
    await toWalk(page);
    await island(page, fn);
    await sim(page, 0.6);
    const m = await mode();
    assert(m !== 'walk', 'it opened');
    await esc();
    assert((await mode()) === 'walk' && !(await paused()), `${m} -> ${await mode()}, paused ${await paused()}`);
  });
}

await test('fishing runs on its own: Esc pauses it, and Esc goes on', async () => {
  await toWalk(page);
  await island(page, (I) => { I.mode = 'fish'; I.fishing.start('river'); });
  await sim(page, 0.4);
  await press(page, 'Escape');
  assert(await paused(), 'paused');
  await press(page, 'Escape');
  assert(!(await paused()) && (await mode()) === 'fish', 'still fishing');
});

await test('the shared island: Esc opens the menu, with Help in it', async () => {
  await page.evaluate(() => window.game.openTogether());
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'HubScene' && !window.game.switching, null, { timeout: 30000 });
  const H = (f) => page.evaluate((s) => (0, eval)(`(${s})`)(window.game.current), String(f));
  await page.evaluate(() => { const g = window.game; for (const p of [...g.roster.players]) g.roster.leave(p); });
  await sim(page, 0.3);
  if (!(await page.evaluate(() => window.game.roster.players.length))) {
    await esc();
    assert(await H((h) => !!h.helpEl), 'nobody has joined: the help card');
    await esc();
    assert(await H((h) => !h.helpEl), 'closed');
  }
  await page.evaluate(() => { const g = window.game; g.current.joinAs(g.input.get('kb0'), null); });
  await sim(page, 0.5);
  await esc();
  assert(await H((h) => !!h.modeEl), 'the menu');
  await shot(page, 'esc-hub-menu');
  await esc();
  assert(await H((h) => !h.modeEl && !h.helpEl), 'closed');
  await esc();
  for (let i = 0; i < 5; i++) { await press(page, 'KeyD'); await sim(page, 0.1); }
  await press(page, 'KeyE'); await sim(page, 0.3);
  assert(await H((h) => !!h.helpEl && !h.modeEl), 'Help');
  await esc();
  assert(await H((h) => !h.helpEl && !h.modeEl), 'and away');
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
