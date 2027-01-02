// Bubble Buddies: the Bubble Tower in free play (rooms, new grumbles, magic bubbles, treats, hearts, the storm cloud,
// the King, starting higher up), and the story stage's three waves as before.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
const start = async (opts = {}) => {
  await page.evaluate((o) => window.game.startGame('bubble', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'bubble' && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
    const k = window.game.current;
    window.game.ui.banner = () => Promise.resolve();
    window.game.ui.countdown = () => new Promise(() => {});
    window.run = (sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); if (each?.(t)) return t; } return sec; };
    // a floor with nobody on it yet
    window.floor = (n, room) => { for (const e of k.enemies) e.mesh.removeFromParent(); k.enemies = []; for (const b of k.bubbles) b.mesh.removeFromParent(); k.bubbles = []; k.timers.length = 0; k.floor = n; k.showRoom(room); k.startFloorWave(); k.spawnQueue = 0; k.magicT = 999; k.input = () => null; for (const e of k.ents) Object.assign(e, { state: 'play', invuln: 0 }); };
    window.foe = (kind, x, y) => { k.spawnList = [kind]; k.spawnEnemy(); const e = k.enemies.at(-1); e.grace = 0; e.body.x = x; e.body.y = y; return e; };
  });
};
const play = () => page.evaluate(() => { const k = window.game.current; k.state = 'play'; k.timers.length = 0; k.onStart(); });

await hub(page, 1);
await start(); await play();

await test('free play is the tower: eight floors, hearts, and every room has a way up to every platform', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, bad = [];
    for (let i = 0; i < 4; i++) {
      k.showRoom(i);
      const tops = k.solids.filter((s) => s.oneWay).map((s) => ({ x0: s.x, x1: s.x + s.w, y: s.y + s.h })), reach = [{ x0: -13, x1: 13, y: 0 }];
      for (let g = 0; g < 9; g++) for (const p of tops) if (!reach.includes(p) && reach.some((q) => p.y - q.y < 4.6 && p.y > q.y - 9 && p.x0 < q.x1 + 3 && p.x1 > q.x0 - 3)) reach.push(p);
      if (reach.length !== tops.length + 1) bad.push(i);
    }
    k.showRoom(0);
    return { tower: k.tower, hearts: k.hearts, bad };
  });
  assert(r.tower && r.hearts === 6 && !r.bad.length, JSON.stringify(r));
});

await test('hints over your own head: blow a bubble, jump into the one with a grumble in it, and wriggle out of your own', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], was = [k.state, k.bubbles]; k.state = 'play'; k.bubbles = [];
    const out = [k.hintFor(e)]; e.blown = true; out.push(k.hintFor(e)); k.bubbles = [{ trapped: {} }]; out.push(k.hintFor(e)); e.popped = true; out.push(k.hintFor(e));
    e.state = 'bubbled'; out.push(k.hintFor(e)); e.state = 'play'; [k.state, k.bubbles] = was;
    return out.join();
  });
  assert(r === 'bub.h.blow,,bub.h.pop,,bub.h.out', r);
});

await test('hoppers crouch, then leap at you; flyers go through the platforms and stay inside', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(2, 0); k.ents[0].body.x = 9; k.ents[0].body.y = 0; k.ents[0].invuln = 99;
    const h = window.foe('h', -6, 0.01), f = window.foe('f', 3, 9); let low = 1, high = 0, out = 0, dirs = new Set();
    window.run(9, () => { low = Math.min(low, h.mesh.scale.y); high = Math.max(high, h.body.y); if (Math.abs(f.body.x) > 13 || f.body.y < 0 || f.body.y > 15) out++; dirs.add(Math.sign(f.fy)); });
    return { low, high, out, dirs: dirs.size };
  });
  assert(r.low < 0.7 && r.high > 1.2 && !r.out && r.dirs === 2, JSON.stringify(r));
});

await test('chargers shake before they rush, and stand dizzy afterwards', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(4, 0); const p = k.ents[0]; p.body.x = -4; p.body.y = 0; p.invuln = 99;
    const c = window.foe('c', -11, 0.01); c.dir = 1; const seen = []; let wind = 0;
    window.run(6, () => { if (c.charge && seen.at(-1) !== c.charge) seen.push(c.charge); if (c.charge === 'wind') wind += 1 / 60; if (c.charge !== 'dizzy' && seen.length > 2) return true; p.body.x = -4; p.body.y = 0; p.body.vy = 0; });
    return { seen: seen.slice(0, 3).join(), wind };
  });
  assert(r.seen === 'wind,run,dizzy' && r.wind >= 0.5, JSON.stringify(r));
});

await test('a pot head: the first bubble takes the pot, the second one traps it', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(5, 0); const p = k.ents[0]; Object.assign(p, { facing: 1, invuln: 99 }); p.body.x = -10; p.body.y = 0;
    const e = window.foe('p', -7.5, 0.01), out = []; e.speed = 0;
    for (let i = 0; i < 2; i++) { p.facing = 1; k.shoot(p); window.run(0.5); out.push([!!e.pot, e.state]); }
    return out;
  });
  assert(!r[0][0] && r[0][1] === 'walk' && r[1][1] === 'trapped', JSON.stringify(r));
});

await test('popping several at once drops a treat; the treat works until you are hit', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(1, 0); const p = k.ents[0]; p.body.x = 12; p.body.y = 0;
    for (let i = 0; i < 3; i++) { const e = window.foe('w', -6 + i * 1.3, 5); e.state = 'trapped'; k.bubbles.push({ mesh: k.scene.children.find((o) => o.isMesh).clone(), owner: p, x: -6 + i * 1.3, y: 5, vx: 0, vy: 0, t: 0, state: 'float', trapped: e, seed: 0, squish: 0 }); }
    const s0 = p.score; k.popBubble(k.bubbles.at(-3), p); const q = k.treats.find((x) => !x.junk), kind = q?.kind;
    if (q) { q.body.x = p.body.x; q.body.y = p.body.y; } k.updateTreats(0.01); const has = p[kind];
    k.bubblePlayer(p); return { gone: k.enemies.filter((e) => e.state === 'gone').length, kind, has, after: p[kind], points: p.score - s0 };
  });
  assert(r.gone === 3 && r.kind && r.has && !r.after && r.points >= 700, JSON.stringify(r));
});

await test('magic bubbles: the bolt, the flood, and the starburst sweep grumbles away', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = {};
    for (const kind of ['bolt', 'flood', 'burst']) {
      window.floor(3, 0); k.waveDone = true; const p = k.ents[0]; p.body.x = -11; p.body.y = 0; p.facing = 1; p.invuln = 99;
      const e = window.foe('w', kind === 'burst' ? -5 : -4, kind === 'burst' ? 0.6 : 0.01); e.speed = 0; e.jumpT = 99;
      k.addMagic(kind); const b = k.bubbles.at(-1); Object.assign(b, { x: -8, y: 0.6 }); k.popBubble(b, p);
      window.run(2.5); out[kind] = e.state;
    }
    k.waveDone = false; return out;
  });
  assert(r.bolt === 'gone' && r.flood === 'gone' && r.burst === 'gone', JSON.stringify(r));
});

await test('too slow: the grumbles get angry, then the storm cloud comes, and leaves with the floor', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(1, 0); const p = k.ents[0]; const e = window.foe('w', 8, 0.01); const s = e.speed;
    p.invuln = 999; window.run(36); const angry = k.angry && e.speed > s; const no = !k.cloud; window.run(20); const yes = !!k.cloud; k.dropCloud(); return { angry, no, yes, gone: !k.cloud };
  });
  assert(r.angry && r.no && r.yes && r.gone, JSON.stringify(r));
});

await test('a cleared second floor takes you up to the next room, with hearts back', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; window.floor(1, 0); k.hearts = 2;
    window.run(9, () => k.floor === 2 && !k.ride && k.ents[0].state === 'play');
    const p = k.ents[0].body, a = { floor: k.floor, room: k.room, hearts: k.hearts, best: window.game.bubbleFloor, inside: Math.abs(p.x) < 13 && p.y > -1 };
    return a;
  });
  assert(r.floor === 2 && r.room === 1 && r.hearts === 5 && r.best === 2 && r.inside, JSON.stringify(r));
});

await test('the King: safe to touch while dizzy, bubbles fill him, three pops and the tower is won', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, p = k.ents[0]; window.floor(7, 3); const out = { pops: 0 };
    Object.assign(k.king, { mode: 'dizzy', t: 9, grace: 0, x: 5, y: 1.5 }); p.body.x = 5; p.body.y = 0.5; k.updateKing(1 / 60); out.dizzy = p.state;
    k.king.mode = 'fly'; k.updateKing(1 / 60); out.fly = p.state;
    for (let i = 0; i < 3 && k.king; i++) { Object.assign(p, { state: 'play', invuln: 9 }); k.king.grace = 0; let n = 0; while (k.king.mode !== 'full' && n < 99) { k.pumpKing(1); n++; } out.need = n; p.body.x = k.king.x; p.body.y = k.king.y; k.updateKing(1 / 60); out.pops++; }
    k.spawnQueue = 0; out.king = !!k.king; window.run(5); out.state = k.state; out.won = k.won; return out;
  });
  assert(r.dizzy === 'play' && r.fly === 'bubbled' && r.pops === 3 && r.need === 10 && !r.king && r.won && r.state === 'results', JSON.stringify(r));
});

await test('out of hearts ends it; next time you can start from the room you reached', async () => {
  await start(); await play();
  const a = await page.evaluate(() => { const k = window.game.current; window.floor(4, 2); window.game.bubbleFloor = 4; window.foe('w', 12, 6.6); k.hearts = 1; k.bubblePlayer(k.ents[0]); window.run(4); return { state: k.state, hearts: k.hearts }; });
  assert(a.state === 'results' && a.hearts === 0, JSON.stringify(a));
  await start();
  const b = await page.evaluate(() => { const k = window.game.current; const s = k.state, n = !!k.picker; k.picker.onDone(4); return { s, n, floor: k.floor, room: k.room }; });
  assert(b.s === 'vote' && b.n && b.floor === 4 && b.room === 2, JSON.stringify(b));
});

await test('a friend who frees you in time saves the heart', async () => {
  await hub(page, 2); await start();
  await page.evaluate(() => { const k = window.game.current; if (k.picker) k.picker.onDone(0); }); await play();
  const r = await page.evaluate(() => {
    const k = window.game.current, [a, b] = k.ents; window.floor(0, 0); window.foe('w', 12, 9.6); const h = k.hearts;
    a.body.x = -10; b.body.x = 5; k.bubblePlayer(a); window.run(0.3); b.body.x = a.body.x; b.body.y = a.body.y; window.run(0.1); const saved = k.hearts; const st = a.state;
    a.invuln = 0; b.body.x = 5; k.bubblePlayer(a); window.run(3.2); return { h, saved, st, lost: k.hearts };
  });
  assert(r.saved === r.h && r.st === 'play' && r.lost === r.h - 1, JSON.stringify(r));
});

await test('the story stage is still three waves without hearts', async () => {
  await start({ campaign: true }); await play();
  const r = await page.evaluate(() => { const k = window.game.current; k.input = () => null; window.run(4); const w = k.enemies.every((e) => !e.kind); k.bubblePlayer(k.ents[0]); window.run(4); return { tower: !!k.tower, w, n: k.enemies.length, state: k.state, stats: k.campaignStats() }; });
  assert(!r.tower && r.w && r.n > 0 && r.state === 'play' && r.stats.waves === 1, JSON.stringify(r));
});

await sim(page, 0.5);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
