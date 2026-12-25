// Bank Shots, the magic ball's game (src/scenes/solo/bankshots.js): from the sign with real keys; every board can be done with
// the throws it gives; golden bubbles need a bounce; spare throws; the walls are gone afterwards; coins once a day.
import { open, close, startIsland, island, sim, at, press, shot, test, assert, done } from '../lively/helper.mjs';
import { oddSave, standAt } from '../lba2/lba2.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 7, 8, 11), save: oddSave({ ball: 0 }) });
await sim(page, 1.5);
await island(page, (I, S) => { I.hud.setPanel(null); I.mode = 'walk'; if (!S.inv.some((x) => x.id === 'magicBall')) I.giveItems([['magicBall', 1]], true); });

await test('the sign: not before your first throw; then [B] starts it, the stick turns you, [B] throws, [C] stops', async () => {
  const before = await island(page, (I) => I.odd.ball.bank.here);
  await island(page, (I) => { I.odd.ball.B.throws = 1; });
  await sim(page, 0.2);
  await standAt(page, 5.4, -18.9, [0, -1]);
  const b = await island(page, (I) => I.interactions().b?.text);
  assert(!before && /Bank Shots/.test(b), `${before} ${b}`);
  await press(page, 'KeyE');
  await sim(page, 0.3);
  const a = await island(page, (I) => { const R = I.odd.ball.bank.run; return { mode: I.mode, n: R?.n, a: R?.a, left: R?.left, walls: R?.walls.length, x: I.player.x, pill: document.querySelector('.isl-bank').textContent }; });
  assert(a.mode === 'oddgame' && a.n === 1 && a.left === 1 && a.walls >= 1 && Math.abs(a.x - 0.5) < 0.01 && /Board 1/.test(a.pill), JSON.stringify(a));
  await page.keyboard.down('KeyD');
  await sim(page, 0.6);
  await page.keyboard.up('KeyD');
  await sim(page, 0.1);
  const turned = await island(page, (I) => ({ a: I.odd.ball.bank.run.a, x: I.player.x }));
  assert(turned.a > a.a + 0.15 && Math.abs(turned.x - 0.5) < 0.01, JSON.stringify(turned));
  await island(page, (I) => { const R = I.odd.ball.bank.run; R.a = R.solution[0]; });
  await sim(page, 0.05);
  await shot(page, 'bank-shots');
  await press(page, 'KeyE');
  await sim(page, 0.1);
  assert(await island(page, (I) => !!I.odd.ball.fly && I.odd.ball.bank.run.left === 0), 'thrown');
  await sim(page, 6, 0.05);
  const c = await island(page, (I) => { const R = I.odd.ball.bank.run; return { n: R.n, done: R.done, spare: R.spare }; });
  assert(c.done === 1 && c.n === 2 && c.spare === 3, JSON.stringify(c));
  await press(page, 'KeyQ');
  await sim(page, 0.3);
  const d = await island(page, (I) => ({ mode: I.mode, run: !!I.odd.ball.bank.run, best: I.odd.ball.B.bank.best }));
  assert(d.mode === 'walk' && !d.run && d.best === 1, JSON.stringify(d));
});

await page.evaluate(() => {
  window.game.loop = () => {};
  const I = window.game.current, M = I.odd.ball, K = M.bank;
  window.T = { I, M, K, throwAt: (a) => { K.run.a = a; let n = 0; K.updateMode('oddgame', { x: 0 }, { aPressed: true }, 1 / 60); while (M.fly && n++ < 900) { K.updateMode('oddgame', { x: 0 }, {}, 1 / 60); M.update(1 / 60); } return n; },
    to: (n) => { I.mode = 'walk'; if (K.run) K.end(); K.start(); K.run.n = n - 1; K.board(); return K.run; } };
});

await test('boards 1 to 12: the throws they were made from pop every bubble, with as many throws as the board gives', async () => {
  const r = await page.evaluate(() => {
    const out = [];
    for (let n = 1; n <= 12; n++) for (let k = 0; k < 3; k++) {
      const R = T.to(n); for (const b of R.bubbles) b.move = false;
      const total = R.bubbles.length, gold = R.bubbles.filter((b) => b.gold).length, th = R.left;
      for (const a of R.solution) T.throwAt(a);
      out.push({ n, total, gold, th, sol: R.solution.length, left: R.bubbles.filter((b) => !b.popped).length, spare: R.spare });
    }
    T.K.run.done = 0; T.K.end(); return out;
  });
  for (const q of r) assert(q.left === 0 && q.sol === q.th && q.gold === q.th && q.spare === 3 && (q.n < 7 || q.total >= 3), JSON.stringify(q));
  assert(r.some((q) => q.total > q.gold), 'blue ones too');
});

await test('a golden bubble does not pop for a ball that has not bounced, and does for the same ball after a bounce', async () => {
  const r = await page.evaluate(() => {
    const R = T.to(1), b = R.bubbles[0], t = T.K.targets()[0], ball = { hit: new Set([b.id]) }; t.hit({ bounced: false, ball }); const no = b.popped, again = !ball.hit.has(b.id); t.hit({ bounced: true, ball }); return { no, again, yes: b.popped };
  });
  assert(!r.no && r.again && r.yes, JSON.stringify(r));
});

await test('misses use up the throws and three spares, then it ends; no wall is left behind; coins once a day', async () => {
  const r = await page.evaluate(() => {
    const { I, K } = T, obs = I.map.obstacles, out = {}; I.mode = 'walk'; K.run.done = 0; K.end(); const n0 = obs.length;
    const miss = () => { let k = 0; while (K.run && k++ < 20) { for (const b of K.run.bubbles) { b.x = b.x0 = 40; } T.throwAt(0); } return k; };
    K.G.day = ''; const c0 = I.save.coins; K.start(); K.run.done = 5; out.throws = miss(); out.coins = I.save.coins - c0; out.left = obs.length - n0; out.mode = I.mode;
    const c1 = I.save.coins; K.start(); K.run.done = 5; miss(); out.again = I.save.coins - c1; out.cam = I.camOffset; return out;
  });
  assert(r.throws === 4 && r.coins === 40 && r.again === 0 && r.left === 0 && r.mode === 'walk' && !r.cam, JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
