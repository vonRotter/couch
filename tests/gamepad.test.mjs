// A sanity pass with a fake standard-mapping gamepad: Start pauses, A picks, and B never picks in any pause menu.
// Buttons (input.js PAD_BUTTONS): A 0, B 1, X 2, Y 3, View 8, Start 9, D-pad 12-15.
import { open, close, child, sim, test, assert, done } from './helper.mjs';

const page = await open();
await page.evaluate(() => {
  const pad = { id: 'Xbox test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) };
  window.__pad = pad;
  navigator.getGamepads = () => [window.__pad.on ? pad : null, null, null, null];
});
const BTN = { a: 0, b: 1, x: 2, y: 3, view: 8, start: 9, up: 12, down: 13 };
/** Press one pad button for a frame (and let go). */
async function tap(name) {
  await page.evaluate((i) => { const b = window.__pad.buttons[i]; b.pressed = true; b.value = 1; window.__pad.timestamp++; }, BTN[name]);
  await sim(page, 1 / 30);
  await page.evaluate((i) => { const b = window.__pad.buttons[i]; b.pressed = false; b.value = 0; window.__pad.timestamp++; }, BTN[name]);
  await sim(page, 1 / 30);
}
const paused = () => page.evaluate(() => !!window.game.pause);
const pauseOn = (item) => page.evaluate((item) => { const G = window.game; G.pause.index = G.pauseItems().indexOf(item); G.renderPause(); return G.pause.index; }, item);
const scene = () => page.evaluate(() => ({ name: window.game.current?.constructor?.name, key: window.game.current?.key ?? null, switching: window.game.switching }));
const waitScene = (name) => page.waitForFunction((n) => window.game.current?.constructor?.name === n && !window.game.switching, name, { timeout: 30000 });

/** The pause menu in the scene now: Start opens it; with "End" (or the last item) chosen, B closes it and picks nothing. */
async function bNeverPicks(label) {
  const s0 = await scene();
  await tap('start');
  assert(await paused(), `${label}: Start pauses`);
  const items = await page.evaluate(() => window.game.pauseItems());
  const risky = items.includes('end') ? 'end' : items.includes('retry') ? 'retry' : 'assist';
  await pauseOn(risky);
  await tap('b');
  await sim(page, 0.5);
  const s1 = await scene();
  assert(!(await paused()) && !(await page.evaluate(() => !!window.game.assistMenu)), `${label}: B closed the pause`);
  assert(s1.name === s0.name && s1.key === s0.key && !s1.switching, `${label}: B on "${risky}" picked nothing: ${JSON.stringify([s0, s1])}`);
  return items;
}

await test('a co-op game on the shared island (the pad as player 1): Start pauses, B never picks (on End), A picks Resume', async () => {
  await page.evaluate(() => { window.__pad.on = true; window.game.audio.ensure(); window.game.openTogether(); });
  await waitScene('HubScene');
  await sim(page, 0.3);
  await page.evaluate(() => { const g = window.game; for (const p of [...g.roster.players]) g.roster.leave(p); g.input.update(); g.roster.join(g.input.get('gp0')); });
  await sim(page, 0.3);
  await page.evaluate(() => window.game.startGame('bubble'));
  await page.waitForFunction(() => window.game.current?.key === 'bubble' && !window.game.switching && window.game.current.state === 'play', null, { timeout: 30000, polling: 100 }).catch(() => {});
  for (let i = 0; i < 80 && (await page.evaluate(() => window.game.current.state)) !== 'play'; i++) { await sim(page, 0.05); await page.waitForTimeout(50); }
  const items = await bNeverPicks('Bubble');
  assert(items.includes('retry') && items.includes('end'), items.join());
  await tap('start');
  await pauseOn('resume');
  await tap('a');
  assert(!(await paused()) && (await scene()).key === 'bubble', 'A picked Resume');
  // A on Retry restarts it
  await tap('start');
  await pauseOn('retry');
  await page.evaluate(() => { window.__old = window.game.current; });
  await tap('a');
  await page.waitForFunction(() => window.game.current !== window.__old && window.game.current?.key === 'bubble' && !window.game.switching, null, { timeout: 30000 });
  // and End goes home
  await sim(page, 0.5);
  await tap('start');
  await pauseOn('end');
  await tap('a');
  await waitScene('HubScene');
});

await test('the shared island itself: Start opens its menu, B closes it and picks nothing', async () => {
  await sim(page, 0.5);
  await tap('start');
  await sim(page, 0.4);
  const menu = () => page.evaluate(() => !!window.game.current.modeEl);
  assert(!(await paused()) && await menu(), 'its menu');
  await tap('b');
  await sim(page, 0.5);
  assert(!(await menu()) && (await scene()).name === 'HubScene' && !(await scene()).switching, 'closed, and still here');
});

await test('the living room: Start opens the menu, B closes it; in Help me play B steps back', async () => {
  await child(page, { name: 'Pad' });
  await page.evaluate(() => { window.game.roster.players[0].deviceId = 'gp0'; });
  await sim(page, 0.3);
  const mode = () => page.evaluate(() => window.game.current.mode);
  await tap('start'); await sim(page, 0.3);
  assert(!(await paused()) && (await mode()) === 'menu', 'the menu');
  await tap('b'); await sim(page, 0.3);
  assert((await mode()) === 'walk' && (await scene()).name === 'RoomScene', 'closed');
  await tap('start'); await sim(page, 0.3);
  await page.evaluate(() => { const r = window.game.current; r.list.i = r.list.rows().findIndex((x) => /Help me play/.test(x.text)); r.renderList(); });
  await tap('a'); await sim(page, 0.3);
  assert(await page.evaluate(() => !!window.game.assistMenu), 'A picked it');
  await tap('b'); await sim(page, 0.4);
  assert(!(await page.evaluate(() => !!window.game.assistMenu)), 'B closes it');
});

await test('a game from the living room: Start pauses, B never picks (on End), A on End goes home', async () => {
  await sim(page, 0.3);
  await page.evaluate(() => window.game.startGame('math'));
  await page.waitForFunction(() => window.game.current?.key === 'math' && !window.game.switching, null, { timeout: 30000 });
  await sim(page, 0.3);
  await page.evaluate(() => window.game.tutorialCard?.answer('skip'));
  await sim(page, 1);
  await bNeverPicks('Math');
  await tap('start');
  await pauseOn('end');
  await tap('a');
  await waitScene('RoomScene');
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
