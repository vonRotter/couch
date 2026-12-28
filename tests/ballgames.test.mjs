// Mega Ball and Ice Hockey: the cup against grumble teams (three matches, better each time), strikers that score,
// super shots, the surprises, one against one with keepers, and hockey's story stage as before.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
/** Start a game with every player on team 0 (side: 'same') or split, past the team picker, ready to play. */
async function start(key, side = 'same', opts = { length: 150 }) {
  await page.evaluate(([key, o]) => window.game.startGame(key, o), [key, opts]);
  await page.waitForFunction((key) => window.game.current?.key === key && !window.game.switching, key, { timeout: 60000 });
  await page.evaluate((side) => {
    const k = window.game.current;
    if (k.picker) { k.ents.forEach((e, i) => k.setTeam(e, side === 'same' ? 0 : i % 2)); k.picker.onDone(); }
    k.state = 'play';
    window.game.ui.banner = () => Promise.resolve();
    window.run = (sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(t)) return t; } return sec; };
  }, side);
}

await hub(page, 1);
for (const key of ['football', 'hockey']) {
  await test(`${key}: alone you play a cup with a keeper and a buddy on your side, against a full team`, async () => {
    await start(key);
    const r = await page.evaluate(() => { const k = window.game.current; return { cup: k.cup, mine: k.ents.filter((e) => e.team === 0).map((e) => e.role || 'you').sort().join(), foes: k.ents.filter((e) => e.team === 1).map((e) => e.role).sort().join(), len: k.timeLeft }; });
    assert(r.cup && r.mine === 'keeper,striker,you' && r.foes === (key === 'football' ? 'keeper,striker' : 'keeper,striker,striker') && r.len <= 75, JSON.stringify(r));
  });

  await test(`${key}: winning a match leads to the next and better team; winning three wins the cup`, async () => {
    const r = await page.evaluate(() => {
      const k = window.game.current, seen = [];
      for (let m = 0; m < 3; m++) {
        seen.push([k.match, Math.max(...k.ents.filter((e) => e.bot && e.team === 1).map((e) => e.skill)), k.ents.filter((e) => e.team === 1).length, k.score.join('-')]);
        k.score = [2, 1]; k.frozen = 0; k.timeLeft = 0.01;
        window.run(4);
      }
      return { seen, state: k.state, won: k.cupWon };
    });
    assert(r.seen[0][1] < r.seen[1][1] && r.seen[1][1] < r.seen[2][1] && r.seen[1][3] === '0-0' && r.seen[2][2] === 3, JSON.stringify(r));
    assert(r.state === 'results' && r.won, JSON.stringify(r));
  });

  await test(`${key}: losing a match ends the cup; a draw goes on until somebody scores`, async () => {
    await start(key);
    const r = await page.evaluate(() => {
      const k = window.game.current;
      k.score = [1, 1]; k.frozen = 0; k.timeLeft = 0.01; window.run(0.2);
      const over = k.overtime; k.frozen = 0; k.timeLeft = 0.01; window.run(0.2);
      const still = k.state;
      k.score = [0, 1]; k.frozen = 0; k.timeLeft = 0.01; window.run(0.2);
      return { over, still, state: k.state, won: !!k.cupWon };
    });
    assert(r.over && r.still === 'play' && r.state === 'results' && !r.won, JSON.stringify(r));
  });

  await test(`${key}: the grumbles really play: against somebody who stands still, the best team scores`, async () => {
    await start(key);
    const r = await page.evaluate(() => {
      const k = window.game.current;
      if (k.cupLate) { k.ents.push(k.cupLate()); k.cupLate = null; } // the final's full team
      for (const e of k.ents) if (e.bot) e.skill = e.team ? 0.9 : 0;
      k.resetPlay();
      // (four goals take 107 s in the middle game and more than 240 s in one game of 25: 120 games)
      window.run(480, () => { k.timeLeft = 999; return k.score[1] >= 4; });
      return { score: k.score };
    });
    assert(r.score[1] >= 4 && r.score[1] > r.score[0], JSON.stringify(r));
  });

  await test(`${key}: a star makes the next shot a super shot, once`, async () => {
    const r = await page.evaluate((key) => {
      const k = window.game.current, e = k.ents[0], out = [];
      k.clearExtras(); k.starT = k.eventT = 99;
      k.ents = [e];
      const shot = () => {
        k.frozen = 0; Object.assign(e, { x: 0, z: 0, y: 0, vx: 0, vz: 0, dirX: 1, dirZ: 0, kickCd: 0, grabCd: 0 });
        if (key === 'football') { Object.assign(k.ball, { x: 2, y: 1.3, z: 0, vx: 0, vy: 0, vz: 0 }); k.kick(e); return Math.hypot(k.ball.vx, k.ball.vz); }
        k.puck.carrier = e; k.shoot(e, 0.5); return Math.hypot(k.puck.vx, k.puck.vz);
      };
      out.push(shot());
      k.addStar(5, 5); e.x = 5; e.z = 5; k.updateExtras(0.01);
      const has = e.super;
      out.push(shot(), shot());
      return { out, has };
    }, key);
    assert(r.has && r.out[1] > r.out[0] * 1.4 && Math.abs(r.out[2] - r.out[0]) < 0.1, JSON.stringify(r));
  });

  await test(`${key}: every surprise starts, does something, and goes away`, async () => {
    await start(key);
    const r = await page.evaluate((key) => {
      const k = window.game.current, out = {};
      for (const ev of key === 'football' ? ['mushrooms', 'moon', 'wind', 'stars'] : ['mushrooms', 'wind', 'stars']) {
        k.clearExtras(); k.starT = k.eventT = 999; k.timeLeft = 999; k.startEvent(ev);
        out[ev] = [k.bumpers.length, k.stars.length, !!k.wind, !!k.moon].map(Number).join('');
        window.run(120, () => { k.timeLeft = 999; k.eventT = k.starT = 999; return !k.event; });
        out[ev] += `>${[k.bumpers.length, !!k.wind, !!k.moon].map(Number).join('')}`;
      }
      return out;
    }, key);
    assert(r.mushrooms === '3000>000' && r.wind === '0010>000' && r.stars === '0400>000' && (key === 'hockey' || r.moon === '0001>000'), JSON.stringify(r));
  });
}

await hub(page, 2);
for (const key of ['football', 'hockey']) {
  await test(`${key}: one against one: no cup, a keeper each; together: a cup of three against three`, async () => {
    await start(key, 'split');
    const a = await page.evaluate(() => { const k = window.game.current; return { cup: !!k.cup, roles: [0, 1].map((t) => k.ents.filter((e) => e.team === t).map((e) => e.role || 'you').sort().join()) }; });
    assert(!a.cup && a.roles.every((q) => q === 'keeper,you'), JSON.stringify(a));
    await start(key, 'same');
    const b = await page.evaluate(() => { const k = window.game.current; return { cup: !!k.cup, mine: k.ents.filter((e) => e.team === 0).length }; });
    assert(b.cup && b.mine === 3, JSON.stringify(b));
  });
}

await test('hockey\'s story stage has no cup, stars, or surprises', async () => {
  await start('hockey', 'same', { coop: true, length: 90, campaign: true });
  const r = await page.evaluate(() => { const k = window.game.current; window.run(40); return { cup: !!k.cup, stars: k.stars?.length || 0, ev: !!k.event, stats: !!k.campaignStats(), len: k.matchTime }; });
  assert(!r.cup && !r.stars && !r.ev && r.stats && r.len === 90, JSON.stringify(r));
});

await sim(page, 1);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
