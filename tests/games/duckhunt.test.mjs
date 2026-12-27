// Laser Ducks: skies, the streak, the mail pigeon, the golden goose, gifts, and Baron Quack: a player with real keys
// beats him, and when he gets away the game simply goes on. A hunt: six rounds, three tries, and the airship with the eggs,
// won and lost; only a won hunt pays stars.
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

await test('the first rounds climb one step at a time, and the last ones are as hard as ever', async () => {
  const r = await page.evaluate(async () => {
    const { paceFor, quotaFor } = await import('/src/scenes/duckhunt.js'), R = [1, 2, 3, 4, 5, 6, 7, 8, 20];
    return { pace: R.map((x) => +paceFor(x).toFixed(2)), quota: R.map(quotaFor) };
  });
  assert(r.pace.join() === '0.7,0.9,1.1,1.3,1.4,1.5,1.6,1.7,2.2' && r.quota.join() === '4,5,6,7,8,8,9,9,9', JSON.stringify(r));
});

await test('a near miss says what went wrong: behind the duck, or too far ahead; nothing far from any duck', async () => {
  await quiet();
  const r = await S(`const q = s.shooters[0], out = []; const keep = s.targets;
    for (const [x, vx] of [[-2, 5], [2, 5], [2, -5], [-2, -5], [8, 5], [-2, 0]]) {
      s.targets = [{ state: 'fly', sx: 0, sy: 9, svx: vx, svy: 0, r: 0.9, ss: 1 }]; q.x = x; q.y = 9; q.missed = null; s.tellMiss(q); out.push(q.missed); }
    s.targets = keep; return out;`);
  assert(r.join() === 'behind,ahead,behind,ahead,,', JSON.stringify(r));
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

// ---------- the hunt: six rounds, three tries, and the last act ----------

/** The end of a round with so many hits, and what comes after it. */
const roundEnds = (round, hits) => page.evaluate(([round, hits]) => {
  const s = window.game.current;
  s.extras.forEach((x) => s.scene.remove(x.model)); s.extras = []; s.baron = null;
  s.startRound(round); s.dogAnim = null; s.dog.visible = false;
  s.marks.forEach((m, i) => { m.state = i < hits ? 'hit' : 'miss'; }); s.tally();
  for (let i = 0; i < 100 && s.phase === 'tally'; i++) window.game.simulate(0.1, 1 / 30);
  return { phase: s.phase, round: s.round, tries: s.tries, state: s.state };
}, [round, hits]);
const again = async (opts = {}) => {
  await page.evaluate((o) => { window.old = window.game.current; window.game.startGame('duckhunt', { mode: 'A', rules: 'team', ...o }); }, opts);
  await page.waitForFunction(() => window.game.current?.key === 'duckhunt' && window.game.current !== window.old && !window.game.switching);
  await sim(page, 9);
  await page.waitForFunction(() => window.game.current.state === 'play', null, { timeout: 30000 });
};

await test('a round that falls short is flown again, twice; the third time the hunt is lost, and a lost hunt pays no stars', async () => {
  await again();
  // one hit short of what round 2 asks for, then just enough; and one short of round 3
  const a = await roundEnds(2, 4), b = await roundEnds(2, 5), c = await roundEnds(3, 0);
  const stars = await page.evaluate(() => { const r = window.game.roster, add = r.addStars.bind(r); window.paid = []; r.addStars = (n) => { window.paid.push(n); return add(n); }; return r.progress.duckhunt?.bestRound || 0; });
  const d = await roundEnds(3, 5);
  const end = await page.evaluate(() => ({ paid: window.paid, title: document.querySelector('.results-title')?.textContent, best: window.game.roster.progress.duckhunt.bestRound }));
  assert(a.round === 2 && a.tries === 2 && a.phase === 'walk' && b.round === 3 && b.tries === 2 && c.tries === 1 && c.round === 3, JSON.stringify([a, b, c]));
  assert(d.state === 'results' && end.paid.join() === '0' && /over/i.test(end.title) && end.best === Math.max(3, stars), JSON.stringify([d, end]));
});

await test('after the sixth round comes the airship: a loose egg is saved only with the dog under it; cream stops him', async () => {
  await again();
  const e = await roundEnds(6, 9);
  assert(e.phase === 'finale', JSON.stringify(e));
  const r = await page.evaluate(() => {
    const s = window.game.current, F = s.fin, q = s.shooters[0], go = (sec) => { for (let t = 0; t < sec; t += 1 / 30) window.game.simulate(1 / 60, 1 / 30); }, out = {};
    F.pieT = 1e9; s.mouseActive = false;
    const early = F.eggs[0]; s.hitExtra(early, q); out.early = early.state; // (still flying in: nothing to shoot yet)
    go(5);
    const side = (x) => { q.x = x; F.dogX = x * s.near; };
    const shoot = (x, off) => { side(x.pos.x + off); s.hitExtra(x, q); for (let i = 0; i < 90 && x.state !== 'done'; i++) { q.x = x.x0 + off; window.game.simulate(1 / 60, 1 / 30); } };
    shoot(F.eggs[3], 0); out.home = [F.saved, F.lost];
    shoot(F.eggs[2], F.eggs[2].pos.x > 0 ? -8 : 8); out.miss = [F.saved, F.lost];
    F.dogX = 0; const p = s.extra('pie', s.makePie(), F.ship.position, F.ship.position.clone(), 0.7); p.from = F.ship.position.clone(); p.to = p.from.clone().set(0, 3, 4.6); p.life = 0.3; q.x = 0; go(0.4); out.lick = F.lick > 1.5;
    q.x = 10; const x0 = F.dogX; go(1); out.stuck = Math.abs(F.dogX - x0) < 0.8; go(3); out.runs = F.dogX > 5;
    return out;
  });
  assert(r.early === 'fly' && r.home.join() === '1,0' && r.miss.join() === '1,1' && r.lick && r.stuck && r.runs, JSON.stringify(r));
});

await test('left alone the ropes are wound in: the third lost egg loses the hunt', async () => {
  const r = await page.evaluate(() => {
    const s = window.game.current; let t = 0; s.fin.pieT = 1e9; s.shooters[0].x = -11;
    while (t < 90 && s.state === 'play') { window.game.simulate(1 / 60, 1 / 30); t += 1 / 30; }
    return { t: Math.round(t), lost: s.fin.lost, won: s.won, state: s.state, retry: s.retryOptions().tour, title: document.querySelector('.results-title')?.textContent };
  });
  assert(r.state === 'results' && !r.won && r.lost === 3 && r.t < 60 && r.retry === 0 && /over/i.test(r.title), JSON.stringify(r));
});

await test('a player with real keys leads the dog, brings the eggs home and gets the golden one back; the next hunt goes on from there', async () => {
  let r;
  for (let n = 0; n < 3 && !r?.won; n++) { // (three goes: the wind and the pies differ)
    await again();
    await roundEnds(6, 9);
    r = await page.evaluate(async () => {
      const G = window.game, s = G.current, q = s.shooters[0], F = s.fin, down = new Set();
      const key = (code, on) => { if (on === down.has(code)) return; on ? down.add(code) : down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
      let t = 0, k = 0, gold = false; window.paid = [];
      while (t < 120 && s.state === 'play') {
        const pie = s.extras.find((x) => x.kind === 'pie' && x.state === 'fly' && x.t > 0.4 && Math.abs(x.to.x - F.dogX) < 2), loose = s.extras.find((x) => x.state === 'loose');
        const next = F.golden ? (F.baron.shut ? null : F.baron) : F.eggs.filter((x) => x.state === 'fly' && !x.shut).sort((a, b) => a.len / a.wind - b.len / b.wind)[0];
        const x = loose ? null : pie || next, tx = loose ? loose.x0 : x ? x.sx + x.svx * 0.1 : q.x, ty = x ? x.sy + x.svy * 0.1 : q.y, dx = tx - q.x, dy = ty - q.y;
        key('KeyA', dx < -0.35); key('KeyD', dx > 0.35); key('KeyW', dy > 0.35); key('KeyS', dy < -0.35);
        const under = !!x && (x === pie || (F.golden && x.hp > 1) || (Math.abs(F.dogX - x.pos.x * s.near) < 1.2 && F.lick <= 0));
        key('Space', under && Math.hypot(dx, dy) < 0.9 && k % 8 < 3);
        gold ||= F.golden;
        G.simulate(1 / 60, 1 / 30); t += 1 / 30; k++;
        if (k % 60 === 0) await new Promise((z) => setTimeout(z, 0));
      }
      for (const c of [...down]) key(c, false);
      return { t: Math.round(t), won: s.won, saved: F.saved, lost: F.lost, gold, paid: window.paid, retry: s.retryOptions().tour, best: G.roster.progress.duckhunt.bestRound, title: document.querySelector('.results-title')?.textContent };
    });
  }
  console.log(`   (measured: ${JSON.stringify(r)})`);
  assert(r.won && r.gold && r.saved >= 6 && r.paid[0] >= 3 && r.retry === 1 && r.best >= 7 && /home/i.test(r.title), JSON.stringify(r));
  await again({ tour: 1 });
  const s2 = await S('return [s.round, s.retryOptions().tour]');
  assert(s2.join() === '7,1', s2.join());
  assert(!page.errors.length, page.errors.join('\n'));
});
await close(page);
done();
