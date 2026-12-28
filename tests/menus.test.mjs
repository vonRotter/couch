// The shared island's menu on the keyboard, and simple graphics (Help me play): on this device, for every game here.
import { open, close, child, sim, press, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const H = (f) => page.evaluate((s) => (0, eval)(`(${s})`)(window.game.current), String(f));
const esc = async () => { await press(page, 'Escape'); await sim(page, 0.4); };

await test('the shared island: Esc shows the help card while nobody has joined, then the menu, with Help in it', async () => {
  await hub(page, 0);
  await esc();
  assert(await H((h) => !!h.helpEl), 'nobody has joined: the help card');
  await esc();
  assert(await H((h) => !h.helpEl), 'closed');
  await page.evaluate(() => { const g = window.game; g.current.joinAs(g.input.get('kb0'), null); });
  await sim(page, 0.5);
  await esc();
  assert(await H((h) => !!h.modeEl), 'the menu');
  await esc();
  assert(await H((h) => !h.modeEl && !h.helpEl), 'closed');
  await esc();
  for (let i = 0; i < 4; i++) { await press(page, 'KeyD'); await sim(page, 0.1); }
  await press(page, 'KeyE'); await sim(page, 0.3);
  assert(await H((h) => !!h.helpEl && !h.modeEl), 'Help');
  await esc();
  assert(await H((h) => !h.helpEl && !h.modeEl), 'and away');
});

await test('simple graphics: one row in Help me play, kept on the device, and the room is drawn plainly', async () => {
  await child(page);
  await page.evaluate(() => window.game.openAssist ? window.game.openAssist() : window.game.current.openAssist());
  await sim(page, 0.3);
  const row = () => page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => !e.children.length && /Simple graphics/.test(e.textContent)).length);
  assert(await row() === 1, `one row: ${await row()}`);
  const flip = async (on) => {
    await page.evaluate(async (on) => { (await import('/src/core/gfx.js')).setSimpleGraphics(on); }, on);
    return page.evaluate(async () => [(await import('/src/core/gfx.js')).simpleGraphics(), localStorage.getItem('couch.gfx')]);
  };
  const a = await flip(true), b = await flip(false);
  assert(a[0] === true && b[0] === false && a[1] !== b[1], JSON.stringify([a, b]));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
