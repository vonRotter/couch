// Snowball Fort: a light of its own on every map, a helper for everybody, the hints over your own head one at a time, the
// camera that comes closer where it can, and the faces on the results card.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
async function start(mode, map) {
  await page.evaluate((o) => window.game.startGame('snowball', o), { length: 150, mode, map });
  await page.waitForFunction(() => window.game.current?.key === 'snowball' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => { const k = window.game.current; k.picker?.onDone(); k.state = 'play'; k.playStart = k.time; window.game.ui.banner = () => Promise.resolve(); });
}

await hub(page, 2);
await test('two players get a helper each; the three maps have snow and light of their own', async () => {
  const seen = [];
  for (const map of ['meadow', 'creek', 'peaks']) {
    await start('targets', map);
    seen.push(await page.evaluate(() => { const k = window.game.current, d = k.field.material.map.image.getContext('2d').getImageData(512, 500, 1, 1).data; return { teams: [0, 1].map((i) => k.ents.filter((e) => e.team === i).length).join('v'), sun: k.lights.sun.color.getHexString(), ground: k.ground.material.color.getHexString(), snow: [...d].slice(0, 3).join(), stars: k.stars.visible }; }));
  }
  assert(seen.every((s) => s.teams === '2v2') && ['sun', 'ground', 'snow'].every((k) => new Set(seen.map((s) => s[k])).size === 3) && seen.map((s) => s.stars).join() === 'false,false,true', JSON.stringify(seen));
});

await test('the hint over your head says throw, then scoop, then the gift in your hand, then the wall, and each goes when you have done it', async () => {
  await start('targets', 'meadow');
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents.find((x) => x.p), out = [k.hintFor(e)];
    e.throws = 6; e.snow = 0; out.push(k.hintFor(e));
    e.scooped = true; e.power = 'boots'; out.push(k.hintFor(e));
    k.usePower(e); e.snow = 5; out.push(k.hintFor(e));
    e.walls = 1; out.push(k.hintFor(e));
    return out;
  });
  assert(r.join() === 'snowball.h.throw,snowball.h.scoop,snowball.h.gift,snowball.h.wall,', r.join());
});

await test('the camera comes closer on the hill when people are near each other, and stays back in Snow Targets', async () => {
  const near = async (mode) => {
    await start(mode, 'creek');
    return page.evaluate(() => { const k = window.game.current; k.ents.forEach((e, i) => Object.assign(e, { x: i % 2 ? 4 : -4, z: 0 })); for (let t = 0; t < 4; t += 1 / 60) { k.time += 1 / 60; k.update(1 / 60); } return k.cam.k; });
  };
  const hill = await near('koth'), targets = await near('targets');
  assert(hill < 0.85 && targets > 0.99, `${hill} ${targets}`);
});

await test('the results card shows the players as they look', async () => {
  await page.evaluate(() => window.game.current.end());
  await sim(page, 0.5);
  const r = await page.evaluate(async () => { const el = [...document.querySelectorAll('.result-card img.result-face')]; await Promise.all(el.map((i) => i.decode())); return { n: el.length, wide: el[0].naturalWidth, unlike: el[0].src !== el[1].src }; });
  assert(r.n === 2 && r.wide >= 200 && r.unlike, JSON.stringify(r));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
