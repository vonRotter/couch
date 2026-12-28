// The save and what Couch hears of: islands saved, the campaign won, and that one with skipped battles is not won.
import { open, close, ready, sim, test, assert, done } from './helper.mjs';

const page = await open();
const told = () => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island.from.beanbrigade'))?.done || {}).sort().join());
const clear = () => page.evaluate(() => localStorage.removeItem('p.tess-1.island.from.beanbrigade'));
/** Go from step a up to b, winning each battle at once (or skipping those in skip). */
const campaign = (diff, a, b, skip = []) => page.evaluate(([diff, a, b, skip]) => {
  const k = window.game.current;
  if (a === 0) k.newCampaign(diff, 'bonk', 5);
  for (let i = a; i < b; i++) {
    const run = k.save.run;
    run.shop = false;
    if (run.step !== i) throw new Error(`at ${run.step}, not ${i}`);
    if (skip.includes(i)) { k.skipBattle(); continue; }
    k.startBattle();
    k.battleWon();
  }
  return k.campaignDone;
}, [diff, a, b, skip]);
const ending = async () => {
  await page.evaluate(() => window.game.current.showEnding());
  await sim(page, 1);
  return page.evaluate(() => document.querySelector('#ui').innerText);
};
const title = async () => {
  await page.evaluate(() => { window.old = window.game.current; window.game.goHub(); });
  await page.waitForFunction(() => window.game.current !== window.old && !window.game.switching);
};

await test('islands saved are told; a skipped battle leaves its island out, also after a reload', async () => {
  await campaign('easy', 0, 4);
  const a = await told();
  await campaign('easy', 4, 5, [4]);
  await page.reload();
  await ready(page);
  const at = await page.evaluate(() => { const r = window.game.current.save.run; return `${r.step}/${r.skipped}/${window.game.current.menuSel.opts}`; });
  await campaign('easy', 5, 10);
  assert(a === 'isle1' && at === '5/4/continue,new' && (await told()) === 'isle1,isle3', `${a} ${at} ${await told()}`);
});

await test('the ending of a campaign with a skipped battle: finished, not won, and the card says so', async () => {
  assert(await campaign('easy', 10, 15), 'not the last battle');
  const say = await ending();
  assert((await told()) === 'finished,isle1,isle3,isle4' && /Battles skipped: 1/.test(say), `${await told()} ${say}`);
});

await test('every battle won: beaten; and on Hard: that too', async () => {
  for (const [diff, want] of [['easy', 'beaten,finished,isle1,isle2,isle3,isle4'], ['hard', 'beaten,finished,hard,isle1,isle2,isle3,isle4']]) {
    await clear();
    await title();
    await campaign(diff, 0, 15);
    const say = await ending();
    assert((await told()) === want && !/skipped/.test(say), `${diff}: ${await told()} ${say}`);
  }
});

await test('no console errors', async () => assert(!page.errors.length, page.errors.join('\n')));
await close(page);
done();
