// Grumble Guides: a worked solution for every level, played by the real rules (job, cell, direction), and the picker.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';

// [job, column, row (or null), direction]: given to the first grumble that walks there, one after the other
const PLAN = [
  [['stopper', 27, null, 1]],
  [['bridge', 11, null, 1], ['bridge', 23, null, 1]],
  [['stairs', 13, null, 1], ['bridge', 25, null, 1]],
  [['tunnel', 10, null, 1], ['digger', 24, null, 1]],
  [['umbrella', 5, null, 1, 15], ['bridge', 15, null, 1], ['stairs', 21, null, 1], ['tunnel', 24, null, 1], ['digger', 34, null, 1]],
  [['climber', 8, null, 1], ['umbrella', 8, null, 1]],
  [['bridge', 4, null, 1], ['bridge', 19, 16, 1]],
  [['digger', 6, 12, 1], ['tunnel', 20, 12, 1]],
  [['popper', 10, 15, 1], ['popper', 20, 8, 1], ['popper', 22, 8, 1]],
  [['stairs', 16, 4, 1], ['bridge', 23, 9, 1]],
  [['bridge', 13, 12, 1]],
  [['tunnel', 3, 16, 1], ['climber', 13, 4, 1], ['umbrella', 14, 4, 1], ['bridge', 20, 4, 1], ['tunnel', 26, 4, 1]],
];

const page = await open();
await soloIsland(page);
for (const [i, plan] of PLAN.entries()) {
  if (process.env.LEVEL && +process.env.LEVEL !== i) continue;
  await test(`level ${i + 1}: the worked solution brings enough of them home`, async () => {
    await page.evaluate((n) => window.game.startGame('guides', { level: n }), i);
    await page.waitForFunction((n) => window.game.current?.key === 'guides' && window.game.current.levelIndex === n && !window.game.switching, i);
    await sim(page, 0.5);
    const r = await page.evaluate((plan) => {
      const s = window.game.current, e = s.ents[0], q = plan.map(([job, c, r, dir, n = 1]) => ({ job, c, r, dir, n })), log = [];
      s.levelDone = function (why) { this.levelOver = true; log.push(why); };
      const need = s.level.total;
      let T = 0;
      while (T < s.level.time && s.home < need) {
        s.simulate(1 / 30);
        T += 1 / 30;
        const a = q[0];
        if (!a) continue;
        const g = s.grumbles.find((g) => g.out && g.state === 'walk' && g.cx === a.c && (a.r === null || g.cy === a.r) && g.dir === a.dir && s.canTake(g, a.job));
        if (g) { s.assign(g, a.job, e); log.push(`${a.job}@${Math.round(T)}`); if (--a.n <= 0) q.shift(); }
      }
      s.frame();
      return { home: s.home, goal: s.level.goal, total: need, T: Math.round(T), time: s.level.time, left: q.length, stars: s.starsFor(s.home), log: log.slice(-6).join(' ') };
    }, plan);
    console.log(`   (${r.home} of ${r.total} home, goal ${r.goal}, after ${r.T} of ${r.time} s; ${r.log})`);
    assert(r.stars >= 1 && r.left === 0, JSON.stringify(r));
    await page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/gd${i + 1}.png` });
  });
}

const level = async (n) => {
  await page.evaluate((n) => window.game.startGame('guides', { level: n }), n);
  await page.waitForFunction((n) => window.game.current?.key === 'guides' && window.game.current.levelIndex === n && !window.game.switching && window.game.current.state !== 'results', n);
  await page.waitForFunction(() => { window.game.simulate(0.1, 1 / 30); return window.game.current.state === 'play'; }, null, { timeout: 20000 });
};

await test('Gum pop: a pop that takes nothing goes back into the bar, one that takes dirt is used up; pink shows beforehand exactly what goes', async () => {
  await level(8);
  const r = await page.evaluate(() => {
    const s = window.game.current, e = s.ents[0], put = (g, c, r) => { g.cx = g.px = c; g.cy = g.py = r; g.state = 'walk'; g.dir = 1; g.t = 0; g.anchor = { c, r, t: s.simTime }; };
    for (let i = 0; i < 90; i++) s.simulate(1 / 30);
    const g = s.grumbles[0], pop = () => { const n0 = s.counts.popper; s.assign(g, 'popper', e); const used = s.counts.popper; for (let i = 0; i < 60; i++) s.simulate(1 / 30); return [n0, used, s.counts.popper]; };
    put(g, 6, 8); const empty = pop();
    put(g, 10, 15);
    e.target = g; e.job = 'popper'; s.showPops();
    const pink = s.popMesh.count, before = s.grid.slice(), want = s.popCells(g).map(([c, r]) => r * 40 + c).sort().join();
    const real = pop(), went = [...before.keys()].filter((i) => before[i] !== s.grid[i]).sort().join();
    e.target = null; s.showPops();
    return { empty, real, pink, n: want.split(',').length, same: want === went, off: s.popMesh.count };
  });
  assert(r.empty.join() === '4,3,4' && r.real.join() === '4,3,3' && r.pink === r.n && r.n >= 6 && r.same && r.off === 0, JSON.stringify(r));
});

await test('losing: with every job used and no way home the level ends by itself, says why, and gives no star; with jobs left, or a Stopper to let go, it goes on', async () => {
  await level(8);
  await page.evaluate(() => { window.game.current.counts.popper = 1; });
  const run = (sec) => page.evaluate((sec) => { const s = window.game.current; for (let i = 0; i < sec * 10 && !s.levelOver; i++) s.update(0.1); return { over: s.levelOver, why: s.endReason, left: Math.round(s.timeLeft) }; }, sec);
  const a = await run(100);
  await page.evaluate(() => { const s = window.game.current, g = s.grumbles.find((q) => q.out && q.state === 'walk'); s.counts.popper = 0; g.state = 'stop'; g.activeJob = 'stopper'; });
  const b = await run(60);
  const s0 = await page.evaluate(() => { const s = window.game.current; for (const g of s.grumbles) if (g.state === 'stop') s.releaseStopper(g); return window.game.roster.stars; });
  const c = await run(60);
  await sim(page, 3);
  await page.waitForFunction(() => { window.game.simulate(0.1, 1 / 30); return window.game.current.state === 'results'; }, null, { timeout: 15000 });
  const d = await page.evaluate(async () => { const { t } = await import('/src/core/i18n.js'); return { stars: window.game.roster.stars, won: window.game.current.won, said: document.body.textContent.includes(t('guides.stuckWhy')) }; });
  assert(!a.over && !b.over && c.over && c.why === 'stuck' && c.left > 10, JSON.stringify([a, b, c]));
  assert(d.stars === s0 && d.won === false && d.said, JSON.stringify([s0, d]));
});

await test('an old save that had won level 5 can go on to level 6; the picker shows twelve levels', async () => {
  await page.evaluate(() => { window.game.roster.progress.guides = { unlocked: 4, stars: [3, 2, 1, 1, 1] }; window.game.startGame('guides', {}); });
  await page.waitForFunction(() => window.game.current?.key === 'guides' && window.game.current.state === 'select' && !window.game.switching);
  const r = await page.evaluate(() => [window.game.current.unlocked, document.querySelectorAll('.level-card').length]);
  await page.screenshot({ path: `${process.env.SHOTS || '/tmp'}/gd13.png` });
  assert(r.join() === '5,12', r.join());
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
