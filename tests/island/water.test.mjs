// What you catch depends on the water: the town pond south of the square is not joined to the sea, so it gives
// still-water fish (minnow, carp, catfish, koi), never sardines or mackerel (the owner, after playing: "It really
// should be freshwater fish, right?"). The river and the sea keep their own fish.
import { open, close, startIsland, island, sim, at, test, assert, done } from '../lively/helper.mjs';
import { tp } from './isl.mjs';

const page = await open();
await startIsland(page, { time: at(2026, 11, 18, 11) });
await sim(page, 1);
const imp = (path, fn, arg) => page.evaluate(async ([path, src, arg]) => (0, eval)(`(${src})`)(await import(path), arg), [path, String(fn), arg]);

await test('casting into the town pond is pond water (not the sea)', async () => {
  const P = await imp('/src/scenes/solo/hopdata.js', (M) => M.POND);
  const out = [];
  // from the pond's bank on four sides, facing the middle
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = P.x + dx * (P.r + 1.6), z = P.z + dz * (P.r + 1.6);
    await tp(page, x, z, -dx, -dz);
    out.push(await island(page, (I) => I.fishSpot()?.where ?? null));
  }
  assert(out.every((w) => w === 'pond'), JSON.stringify(out));
});

await test('the pond gives only freshwater fish, at every hour and in every season', async () => {
  const r = await imp('/src/scenes/solo/sea.js', (M) => {
    const got = new Set();
    let n = 0;
    for (const season of ['spring', 'summer', 'autumn', 'winter']) for (let h = 0; h < 24; h++) for (let k = 0; k < 40; k++) {
      got.add(M.pickFish('pond', h, Math.random, season)); n++;
    }
    return { got: [...got], sea: [...got].filter((id) => !M.FISH[id] || M.FISH[id].where !== 'river'), n };
  });
  console.log(`   ${r.n} pond catches: ${r.got.join(', ')}`);
  assert(!r.sea.length && r.got.length >= 3, JSON.stringify(r));
});

await test('the river and the sea keep their fish; the fish log says carp live in the river or the town pond', async () => {
  const r = await imp('/src/scenes/solo/sea.js', (M) => {
    const of = (where) => { const s = new Set(); for (let h = 0; h < 24; h++) for (let k = 0; k < 30; k++) s.add(M.pickFish(where, h, Math.random, 'summer')); return [...s]; };
    return { river: of('river'), pier: of('pier') };
  });
  assert(r.river.includes('trout') && r.pier.includes('sardine') && !r.pier.some((id) => ['carp', 'koi', 'minnow'].includes(id)), JSON.stringify(r));
  const w = await page.evaluate(async () => { const I = await import('/src/core/i18n.js'); return [I.t('isl.where.riverPond'), I.t('isl.where.river')]; });
  assert(/pond/.test(w[0]) && w[1] === 'river', JSON.stringify(w));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
