// Laser Ducks: skies, the streak, the mail pigeon, the golden goose, gifts, and Baron Quack: a player with real keys
// beats him, and when he gets away the game simply goes on.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';

const page = await open();
await soloIsland(page);
await page.evaluate(() => window.game.startGame('duckhunt', { mode: 'B', rules: 'team' }));
await page.waitForFunction(() => window.game.current?.key === 'duckhunt' && !window.game.switching);
await sim(page, 9);
await page.waitForFunction(() => window.game.current.state === 'play', null, { timeout: 30000 });
const S = (js) => page.evaluate((js) => new Function('s', js)(window.game.current), js);
const press = async (code) => { await page.keyboard.down(code); await sim(page, 0.05); await page.keyboard.up(code); await sim(page, 0.05); };
/** A quiet flight: no ducks, the crosshair at (0, 9), plenty of shots. */
const quiet = () => S("s.phase = 'flight'; s.dogAnim = null; s.clearTargets(); for (const x of s.extras) s.scene.remove(x.model); s.extras = []; s.nextExtra = null; s.updatePhase = function (dt) { this.updateExtras(dt); }; s.mouseActive = false; const q = s.shooters[0]; q.x = 0; q.y = 9; q.vx = q.vy = 0; q.ammo = 99; q.streak = 0;");
const put = (kind, x = 0, y = 9) => S(`const d = s.shooters[0]; const m = d.cross.clone(); m.userData = { wings: [], parts: [] }; const e = s.extra('${kind}', m, d.cross.position.clone().set(${x}, ${y}, 0), d.cross.position.clone().set(0, 0, 0), 0.9); e.gift = 'ammo';`);

await test('six rounds, six skies', async () => {
  const seen = new Set();
  for (let r = 1; r <= 6; r++) seen.add(await S(`s.setLook(${r}); return s.look.sky.join() + s.look.sun.join()`));
  assert(seen.size === 6, seen.size);
});

await test('the streak doubles at three and ends with a shot into the sky; the pigeon costs points and the streak', async () => {
  await quiet();
  const m = [];
  for (let k = 0; k < 4; k++) { await put('gold'); await press('Space'); m.push(await S('return s.mult(s.shooters[0])')); }
  await press('Space');
  const miss = await S('return s.shooters[0].streak');
  await S('s.shooters[0].streak = 5; s.shooters[0].score = 2000;');
  await put('mail'); await press('Space');
  const mail = await S('return [s.shooters[0].score, s.shooters[0].streak]');
  assert(m.join() === '1,1,2,2' && miss === 0 && mail.join() === '1500,0', JSON.stringify([m, miss, mail]));
});

await test('the golden goose turns a miss into a hit; a gift lasts for the round', async () => {
  await quiet();
  await S("s.marks.forEach((q, i) => { q.state = i < 2 ? 'miss' : 'pending'; });");
  await put('gold'); await press('Space');
  const marks = await S("return s.marks.filter((q) => q.state === 'hit').length + '/' + s.marks.filter((q) => q.state === 'miss').length");
  await put('gift'); await press('Space');
  const a = await S('return [s.gift, s.ammoMax]');
  await S('delete s.updatePhase; s.extras = []; s.startRound(2);');
  const b = await S('return [s.gift, s.ammoMax]');
  assert(marks === '1/1' && a.join() === 'ammo,4' && b[0] === null && b[1] === 3, JSON.stringify([marks, a, b]));
});

await test('Baron Quack: a player with real keys pops the balloons, shoots down pies, and beats him; then the next round', async () => {
  await S('s.round = 3; s.setLook(3); s.dogAnim = null; s.dog.visible = false; s.extras = []; s.startBaron();');
  const r = await page.evaluate(async () => {
    const G = window.game, s = G.current, q = s.shooters[0], down = new Set();
    const key = (code, on) => { if (on === down.has(code)) return; on ? down.add(code) : down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
    let t = 0, k = 0, early = false, splats = 0, was = 0;
    while (t < 60 && s.phase === 'baron') {
      const B = s.baron, live = s.extras.filter((x) => x.state === 'fly' && !x.shut);
      const x = live.find((p) => p.kind === 'pie' && p.t > 0.6) || live.find((p) => p.kind === 'balloon') || live.find((p) => p.kind === 'baron');
      if (t < 1 && B.b.hp < B.b.max) early = true;
      const dx = x ? x.sx + x.svx * 0.1 - q.x : 0, dy = x ? x.sy + x.svy * 0.1 - q.y : 0;
      key('KeyA', dx < -0.4); key('KeyD', dx > 0.4); key('KeyW', dy > 0.4); key('KeyS', dy < -0.4);
      key('Space', !!x && Math.hypot(dx, dy) < 0.9 && k % 12 < 4);
      G.simulate(1 / 30, 1 / 30); t += 1 / 30; k++;
      const n = (s.splats || []).length; if (n > was) splats++; was = n;
      if (k % 60 === 0) await new Promise((z) => setTimeout(z, 0));
    }
    for (const c of [...down]) key(c, false);
    return { t: Math.round(t), down: s.baronsDown || 0, early, splats, round: s.round, phase: s.phase };
  });
  console.log(`   (measured: ${JSON.stringify(r)})`);
  assert(r.down === 1 && !r.early && r.round === 4 && r.phase === 'walk', JSON.stringify(r));
});

await test('left alone he throws pies, gets away, and the game goes on', async () => {
  await S('s.round = 3; s.dogAnim = null; s.dog.visible = false; s.extras = []; s.startBaron();');
  await sim(page, 20);
  const mid = await S('return (s.splats || []).length');
  await sim(page, 36);
  const end = await S('return [s.state, s.round, s.phase, s.baronsDown]');
  assert(mid > 0 && end[0] === 'play' && end[1] === 4 && end[2] !== 'baron' && end[3] === 1, JSON.stringify([mid, end]));
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
