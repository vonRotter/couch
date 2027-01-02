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
  await test(`${key}: one against one: no cup, a keeper and a buddy each; together: a cup of three against three`, async () => {
    await start(key, 'split');
    const a = await page.evaluate(() => { const k = window.game.current; return { cup: !!k.cup, roles: [0, 1].map((t) => k.ents.filter((e) => e.team === t).map((e) => e.role || 'you').sort().join()) }; });
    assert(!a.cup && a.roles.every((q) => q === 'keeper,striker,you'), JSON.stringify(a));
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

await test('the cup goes through the three places, one match in each', async () => {
  for (const [key, want] of [['football', 'garden,beach,moon'], ['hockey', 'village,lake,castle']]) {
    await start(key, 'same');
    const r = await page.evaluate(() => {
      const k = window.game.current, seen = [];
      for (let m = 0; m < 3; m++) { seen.push(k.placeId); if (m < 2) { k.score = [2, 1]; k.frozen = 0; k.timeLeft = 0.01; window.run(4); } }
      return { seen: seen.join(), groups: k.scene.children.filter((o) => o === k.place.group).length, left: k.scene.children.filter((o) => o.isGroup && o.children.length > 25).length };
    });
    assert(r.seen === want && r.groups === 1 && r.left === 1, `${key}: ${JSON.stringify(r)}`);
  }
});

await test('the beach: the crab sends the ball off, and the tide carries along what lies in it', async () => {
  await start('football', 'split', { length: 150, place: 'beach' });
  const r = await page.evaluate(() => {
    const k = window.game.current, b = k.ball, w = k.place.twist;
    k.clearExtras(); k.starT = k.eventT = 999; w.tideT = 999;
    k.ents.forEach((e) => { e.bot = false; e.p = null; }); // (nobody moves)
    k.input = () => null; k.hintFor = () => null;
    k.ents.forEach((e) => { e.x = -15; }); // (and nobody stands in the way)
    window.run(4);
    Object.assign(b, { x: w.m.x + 2.3, y: 1.3, z: w.m.z, vx: -6, vy: 0, vz: 0 });
    window.run(0.4);
    const crab = b.vx;
    Object.assign(b, { x: 9, y: 1.3, z: 8, vx: 0, vy: 0, vz: 0 }); w.walk = 0; w.tideT = 0;
    window.run(2.5);
    const carried = b.z, wet = w.water.visible;
    window.run(5);
    return { crab, carried, wet, dry: !w.water.visible };
  });
  assert(r.crab > 5 && r.carried < 5 && r.wet && r.dry, JSON.stringify(r));
});

await test('the moon: higher jumps, and a trampoline throws players and ball', async () => {
  const top = () => page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], b = k.ball, p = k.place.twist?.pads?.[0], out = {};
    k.clearExtras(); k.starT = k.eventT = 999; k.ents = [e]; let press = true;
    k.input = () => { const r = { x: 0, y: 0, aPressed: press }; press = false; return r; };
    Object.assign(e, { x: 0, z: 5 }); Object.assign(b, { x: 15, z: 0, y: 1.3, vx: 0, vz: 0, vy: 0 });
    out.jump = 0; window.run(2, () => { out.jump = Math.max(out.jump, e.y); });
    if (p) { Object.assign(e, { x: p.x, z: p.z }); out.pad = 0; window.run(1.5, () => { out.pad = Math.max(out.pad, e.y); }); e.x = 0; Object.assign(b, { x: p.x, z: p.z, y: 1.3, vx: 0, vz: 0, vy: 0 }); out.ball = 0; window.run(1.5, () => { out.ball = Math.max(out.ball, b.y); }); }
    return out;
  });
  await start('football', 'split', { length: 150, place: 'garden' }); const a = await top();
  await start('football', 'split', { length: 150, place: 'moon' }); const b = await top();
  assert(b.jump > a.jump * 1.3 && b.pad > b.jump * 1.3 && b.ball > 5, JSON.stringify([a, b]));
});

await test('the lake: puck and players go down one hole and come up through the other; a dash goes over', async () => {
  await start('hockey', 'split', { length: 150, place: 'lake' });
  const r = await page.evaluate(() => {
    const k = window.game.current, pk = k.puck, [h, o] = k.place.twist.holes, e = k.ents[0], out = {};
    k.clearExtras(); k.starT = k.eventT = 999; k.ents = [e]; k.input = () => ({ x: 0, y: 0 });
    Object.assign(e, { x: -9, z: 0 });
    Object.assign(pk, { x: h.x - 2, z: h.z, vx: 6, vz: 0, carrier: null }); window.run(0.5);
    out.down = pk.under > 0 && !k.puckMesh.visible; window.run(0.5); out.up = Math.sign(pk.z) === Math.sign(o.z) && pk.under <= 0 && k.puckMesh.visible;
    pk.x = 9; pk.z = 0; pk.vx = pk.vz = 0;
    Object.assign(e, { x: h.x, z: h.z, vx: 0, vz: 0 }); window.run(0.1); out.gone = e.dive > 0 && !e.ch.group.visible;
    window.run(1.1); out.back = !(e.dive > 0) && e.ch.group.visible && Math.sign(e.z) === Math.sign(o.z);
    Object.assign(e, { x: h.x - 1.5, z: h.z, vx: 15, vz: 0, dirX: 1, dirZ: 0, dashT: 0.25 }); window.run(0.3); out.over = !(e.dive > 0) && e.x > 1;
    return out;
  });
  assert(Object.values(r).every(Boolean), JSON.stringify(r));
});

await test('the castle: the turning stars bat the puck away, and nothing gets stuck in them', async () => {
  await start('hockey', 'split', { length: 150, place: 'castle' });
  const r = await page.evaluate(() => {
    const k = window.game.current, pk = k.puck, out = [];
    k.clearExtras(); k.starT = k.eventT = 999; k.ents = [];
    for (let i = 0; i < 24; i++) { Object.assign(pk, { x: -4, z: 4.7 * (i % 2 ? 1 : -1) + ((i % 5) - 2) * 0.5, vx: 9, vz: 0, carrier: null }); let hit = false; window.run(3, () => { hit ||= Math.abs(pk.vz) > 1; }); out.push([hit, Math.hypot(pk.x, Math.abs(pk.z) - 4.7)]); }
    return { hits: out.filter((o) => o[0]).length, stuck: out.filter((o) => o[1] < 0.55).length };
  });
  assert(r.hits >= 16 && r.stuck === 0, JSON.stringify(r));
});

await test('hockey: a tap towards a friend is a pass; the line over your head goes from getting the puck to shooting', async () => {
  await start('hockey', 'same', { length: 150 });
  const r = await page.evaluate(() => {
    const k = window.game.current, [a, b] = k.ents, pk = k.puck, out = {};
    k.ents = [a, b]; k.clearExtras(); k.starT = k.eventT = 999;
    out.first = k.hintFor(a);
    Object.assign(a, { x: -4, z: 0, dirX: 0.5, dirZ: -0.87, vx: 0, vz: 0 }); Object.assign(b, { x: -1.5, z: -5, vx: 0, vz: 0 });
    pk.carrier = a; out.then = k.hintFor(a);
    k.shoot(a, 0.05);
    const d = Math.hypot(2.5, 5), v = Math.hypot(pk.vx, pk.vz);
    out.aim = (pk.vx * 2.5 - pk.vz * 5) / d / v; out.passes = a.passes; out.after = k.hintFor(a);
    return out;
  });
  assert(r.first === 'hockey.h.get' && r.then === 'hockey.h.shoot' && r.aim > 0.99 && r.passes === 1 && r.after === null, JSON.stringify(r));
});

await test('the camera comes closer when everybody is near the ball, and goes back when they spread out', async () => {
  await start('football', 'split', { length: 150, place: 'garden' });
  const r = await page.evaluate(() => {
    const k = window.game.current, [a, b] = k.ents.filter((e) => e.p); k.ents = [a, b]; k.clearExtras(); k.starT = k.eventT = 999;
    const at = (x0, x1) => window.run(4, () => { a.x = x0; b.x = x1; a.z = b.z = 0; Object.assign(k.ball, { x: 0, z: 3, vx: 0, vz: 0 }); });
    at(-2, 2); const near = k.cam.k; at(-16, 16); return { near, far: k.cam.k };
  });
  assert(r.near < 0.72 && r.far > 0.97, JSON.stringify(r));
});

await sim(page, 1);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
