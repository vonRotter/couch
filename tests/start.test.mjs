// The start screen (scenes/start.js): everyone on the rug in the living room, each over their own card, chosen with
// keys or with the mouse; a new player made with the mouse alone; the couch.
import { open, close, sim, press, shot, test, assert, done } from './helper.mjs';

const page = await open();
const scene = (name) => page.waitForFunction((n) => window.game?.current?.constructor?.name === n && !window.game.switching, name, { timeout: 60000 });
const again = async (names) => {
  await page.evaluate((names) => localStorage.setItem('couch-party.profiles', JSON.stringify(names.map((name, i) => ({ id: `${name}-${i}`, name, colorIndex: i % 6, hat: i, voice: false })))), names);
  await page.reload();
  await scene('StartScene');
  await sim(page, 0.5);
};
/** Where each figure's feet are drawn, and its card. */
const line = () => page.evaluate(() => {
  const s = window.game.current, cards = [...document.querySelectorAll('.prof-card')];
  s.camera.updateMatrixWorld();
  return s.figures.map((f, i) => { const v = f.group.position.clone().project(s.camera), r = cards[i].getBoundingClientRect(); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
});
const standing = (L, w, h) => L.every((q) => q.x > q.l && q.x < q.r && Math.abs(q.x - (q.l + q.r) / 2) < 12 && q.y < q.t + 14 && q.l >= 0 && q.r <= w && q.b <= h);

await test('nobody yet: a doll to be painted, and the couch', async () => {
  await sim(page, 0.5);
  assert(await page.evaluate(() => window.game.current.figures.length) === 2, 'not two');
  assert(standing(await line(), 1280, 720), JSON.stringify(await line()));
});

await test('everyone stands over their own card, in a wide, a small, and an old square window', async () => {
  for (const names of [['Tess', 'Ola'], ['Tess', 'Ola', 'Kim', 'Ingeborg', 'Jo', 'Max', 'Noor', 'Liv']]) {
    for (const [width, height] of [[1280, 720], [1000, 750], [900, 560]]) {
      await page.setViewportSize({ width, height });
      await again(names);
      const L = await line();
      assert(standing(L, width, height), `${names.length} at ${width}x${height}: ${JSON.stringify(L)}`);
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await sim(page, 0.2);
  assert(standing(await line(), 1280, 720), 'not after the window grew');
  await shot(page, 'start');
});

await test('keys: right twice and [A], and that child comes in', async () => {
  await again(['Tess', 'Ola', 'Kim']);
  await press(page, 'KeyD'); await press(page, 'KeyD'); await press(page, 'Space');
  await scene('RoomScene');
  assert(await page.evaluate(() => window.game.solo.profile.name) === 'Kim', 'not Kim');
});

await test('the mouse alone: a new player, with a name and a colour, goes straight in', async () => {
  await again(['Tess']);
  await page.click('.prof-card.new');
  for (const ch of 'AB') await page.click(`.kbd-key:text-is("${ch}")`);
  await page.click('.kbd-key:text-is("OK")');
  await page.click('.prof-swatch:nth-child(4)');
  await scene('RoomScene');
  const p = await page.evaluate(() => window.game.solo.profile);
  assert(p.name === 'Ab' && p.colorIndex === 3, JSON.stringify(p));
});

await test('the mouse: play together opens the couch', async () => {
  await again(['Tess']);
  await page.click('.prof-card.together');
  await scene('NightScene');
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
