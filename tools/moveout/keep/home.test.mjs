// What Couch hears of: act bosses beaten, a boss let off with "Help me play", and the whole keep won.
import { open, close, sim, press, test, assert, done } from './helper.mjs';

const page = await open();
const K = (fn, arg) => page.evaluate(([src, arg]) => { const k = window.game.current; return (0, eval)(`(${src})`)(k, k.hs, arg); }, [String(fn), arg]);
const told = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island.from.pillowkeep'))?.done || {}).sort().join());

await sim(page, 0.5);
await press(page, 'Space');
await sim(page, 1);
/** Up to the boss of an act (0 to 3), and it goes to sleep: beaten, or let off (the offer after a few faints). */
const boss = async (act, skip = false) => {
  await K((k, hs, act) => {
    k.askTeach = () => {}; k.teach = null;
    if (k.kind === 'town') k.leaveTown(); else k.disposeWorld(k.snapshotWorld());
    k.enterFloorNow(act * 3 + 2, 7);
    k.moving = false;
    k.hero.st.maxHp = 1e5; k.hero.hp = 1e5;
  }, act);
  await sim(page, 0.2);
  await K((k, hs, skip) => { k.debugToBoss(); if (skip) k.bossGivesUp(); else k.boss.fallAsleep(); }, skip);
  for (let i = 0; i < 60 && !(await K((k) => !k.boss || k.boss.gone)); i++) await sim(page, 0.2);
  return K((k, hs) => hs.bosses.map(Number).join(''));
};

await test('bosses beaten are told; one let off with help is not', async () => {
  const a = await boss(0), t1 = await told();
  const b = await boss(1, true), t2 = await told();
  assert(a === '1000' && t1 === 'act1' && b === '1100' && t2 === 'act1', [a, t1, b, t2].join(' '));
});

await test('the last boss with one let off on the way: finished, not beaten; that one fought again: beaten', async () => {
  await boss(2);
  const a = await boss(3), t1 = await told();
  await boss(1);
  const t2 = await told();
  assert(a === '1111' && t1 === 'act1,act3,finished' && t2 === 'act1,act2,act3,beaten,finished', `${a} ${t1} ${t2}`);
});

await test('and the harder levels have marks of their own', async () => {
  await page.evaluate(async () => { const { setDifficulty } = await import('/src/scenes/keepsolo/save.js'); setDifficulty(window.game.current.hs, 1); });
  await boss(0);
  const a = await told();
  await K((k, hs) => { hs.bosses = [true, true, true, false]; });
  await boss(3);
  const b = await told();
  assert(!a.includes('nightmare') && b === 'act1,act2,act3,beaten,finished,nightmare', `${a} ${b}`);
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
