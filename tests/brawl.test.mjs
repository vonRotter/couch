// Bonk Brawl: the Grumble Cup alone (three fights, three stages), the roll, the items, the stages' moving parts, and the
// votes with two players. Fights are played by the grumbles' own brain in the player's seat.
import { open, close, sim, test, assert, done } from './helper.mjs';
import { hub } from './games.mjs';

const page = await open();
await hub(page, 1);
const start = async (opts) => {
  await page.evaluate((o) => window.game.startGame('brawl', o), opts);
  await page.waitForFunction(() => window.game.current?.key === 'brawl' && !window.game.switching, null, { timeout: 60000 });
};

/** Play cup games with a brain of this skill in every player's seat; how many were won, and the fights reached. */
const cups = (skill, games) => page.evaluate(async ([skill, games]) => {
  const { BotBrain } = await import('/src/scenes/brawl/bot.js');
  const k = window.game.current, out = [], banner = window.game.ui.banner, end = k.end, stages = new Set();
  window.game.ui.banner = () => Promise.resolve();
  for (let g = 0; g < games; g++) {
    k.removeFoes(); k.setStage('meadow');
    Object.assign(k, { round: 0, over: false, cupWon: false, state: 'play' });
    let over = false, t = 0;
    k.end = () => { over = true; };
    for (const e of k.ents) e.stocks = 3;
    k.addFoes();
    const brains = k.ents.map(() => new BotBrain(skill));
    k.input = (p) => { const i = k.ents.findIndex((e) => e.p === p); return brains[i].input(k.ents[i], 1 / 60, k); };
    for (; !over && t < 420; t += 1 / 60) {
      k.time += 1 / 60;
      for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } }
      k.update(1 / 60);
      stages.add(k.stage.id);
    }
    out.push({ won: k.cupWon, round: k.round, over, t: Math.round(t) });
  }
  k.end = end; delete k.input; window.game.ui.banner = banner;
  return { out, stages: stages.size };
}, [skill, games]);

await test('alone it is the Grumble Cup: no votes, one beginner to start with', async () => {
  await start({});
  const r = await page.evaluate(() => { const k = window.game.current; return { mode: k.mode, bots: k.ents.filter((e) => e.bot).length, stage: k.stage.id }; });
  assert(r.mode === 'team' && r.bots === 1 && r.stage === 'meadow', JSON.stringify(r));
});

await test('the cup: good play wins most of them, every fight ends, and all three stages are used', async () => {
  const good = await cups(0.85, 6);
  assert(good.out.every((g) => g.over), JSON.stringify(good));
  assert(good.out.filter((g) => g.won).length >= 4 && good.stages === 3, JSON.stringify(good));
});

await test('the cup: a player who does nothing loses the first fight', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, end = k.end; let over = false;
    k.removeFoes(); k.setStage('meadow'); Object.assign(k, { round: 0, over: false, cupWon: false, state: 'play' });
    for (const e of k.ents) e.stocks = 3;
    k.addFoes(); k.end = () => { over = true; };
    for (let t = 0; !over && t < 300; t += 1 / 60) { k.time += 1 / 60; for (const l of [...k.timers]) { l.t -= 1 / 60; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 60); }
    k.end = end;
    return { over, won: k.cupWon, round: k.round };
  });
  assert(r.over && !r.won && r.round === 0, JSON.stringify(r));
});

await test('a roll moves you through a punch without being hit; standing still you are hit', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current;
    k.removeFoes(); k.setStage('meadow'); Object.assign(k, { round: 0, over: true, state: 'play' }); k.addFoes();
    const [e, foe] = k.ents, res = [];
    for (const roll of [false, true]) {
      k.place(e, 0); k.place(foe, 1.5); e.invuln = foe.invuln = 0; e.rollCd = 0; foe.facing = -1;
      const brain = foe.brain; foe.brain = { skill: 1, input: () => ({ x: 0, y: 0 }) };
      k.startAttack(foe, 'jab');
      let first = true;
      k.input = () => { const c = first && roll; first = false; return { x: 1, y: 0, cPressed: c }; };
      if (!roll) k.input = () => ({ x: 0, y: 0 });
      for (let i = 0; i < 24; i++) k.update(1 / 60);
      res.push({ dmg: e.damage, x: +e.body.x.toFixed(1) });
      foe.brain = brain; delete k.input;
    }
    return res;
  });
  assert(r[0].dmg > 0 && r[1].dmg === 0 && r[1].x > 2, JSON.stringify(r));
});

await test('items: the hammer has three swings, the bomb hits foes near it, and the heart takes damage away', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, [e, foe] = k.ents;
    k.over = false; e.stocks = foe.stocks = 9;
    foe.brain = { skill: 1, input: () => ({ x: 0, y: 0 }) };
    const run = (n, input) => { k.input = input || (() => ({ x: 0, y: 0 })); for (let i = 0; i < n; i++) { k.freeze = 0; k.update(1 / 60); } delete k.input; };
    const give = (kind) => { const it = k.items.drop(kind, e.body.x); it.y = e.body.y + 0.6; run(2); };
    k.place(e, -4); k.place(foe, 8); e.damage = 70;
    give('heart'); const heart = e.damage;
    give('hammer'); const held = e.item; let swings = 0;
    for (let i = 0; i < 5; i++) { let f = true; const had = e.item === 'hammer'; run(40, () => { const p = f; f = false; return { x: 0, y: 0, bPressed: p, b: false }; }); if (had) swings++; }
    k.place(e, -4); k.place(foe, 4.5); foe.invuln = 0; foe.damage = 0; e.facing = 1;
    give('bomb'); let f = true; run(80, () => { const p = f; f = false; return { x: 0, y: 0, bPressed: p }; });
    return { heart, held, swings, after: e.item, bomb: foe.damage };
  });
  assert(r.heart === 20 && r.held === 'hammer' && r.swings === 3 && r.after === null && r.bomb >= 18, JSON.stringify(r));
});

await test('Twin Rocks: the lift carries a fighter; Cloud Ship: a cannonball is announced before it hits', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, [e, foe] = k.ents, idle = () => ({ x: 0, y: 0 });
    foe.brain = { skill: 1, input: idle }; k.input = idle; k.over = false;
    k.setStage('rocks'); k.place(foe, 8); k.place(e, 0); e.body.y = 6.8;
    let lo = 99, hi = -99, on = 0;
    for (let i = 0; i < 900; i++) { k.update(1 / 60); if (e.body.grounded && i > 200) { on++; lo = Math.min(lo, e.body.y); hi = Math.max(hi, e.body.y); } }
    k.setStage('ship'); k.place(e, 0); k.items.wait = 999;
    let warned = 0, hit = false;
    for (let i = 0; i < 6000 && !hit; i++) {
      k.place(foe, 8); foe.body.y = 30; foe.state = 'out'; foe.respawnT = 9; e.invuln = 0;
      const b = k.stage.balls[0]; if (b?.warn > 0) warned += 1 / 60;
      k.update(1 / 60); hit = e.damage > 0;
    }
    delete k.input;
    return { lo, hi, on, warned, hit };
  });
  assert(r.on > 600 && r.hi - r.lo > 5, JSON.stringify(r));
  assert(r.hit && r.warned > 1.2, JSON.stringify(r));
});

await test('Sky Meadow: the sails carry you round on a level board, and they turn faster in the last seconds', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current; k.removeFoes(); k.setStage('meadow'); k.state = 'play'; k.over = true; k.wild = 1; k.fightT = 0;
    const e = k.ents[0], board = k.solids.filter((s) => s.oneWay).sort((a, b) => a.y - b.y)[0];
    k.input = () => ({ x: 0, y: 0 });
    Object.assign(e, { state: 'play', hitstun: 0, attack: null }); Object.assign(e.body, { x: board.x + board.w / 2, y: board.y + board.h, vx: 0, vy: 0 });
    const from = [e.body.x, e.body.y], step = () => { const x = board.x, y = board.y; k.time += 1 / 60; k.update(1 / 60); return Math.hypot(board.x - x, board.y - y); };
    let slow = 0; for (let t = 0; t < 240; t++) slow = step();
    const rode = e.body.ground === board; k.wild = 1.45; const fast = step(); k.wild = 1; delete k.input;
    return { rode, went: Math.hypot(e.body.x - from[0], e.body.y - from[1]), faster: fast / slow };
  });
  assert(r.rode && r.went > 3 && r.faster > 1.5, JSON.stringify(r));
});

await test('hints over your own head: a punch first, a big one after three hits, a roll when you are hurt, and how to get back when you fall', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0]; k.over = false; k.state = 'play';
    Object.assign(e, { state: 'play', bonks: 0, smashed: false, rolled: false, flew: false, damage: 0 }); Object.assign(e.body, { y: 1, grounded: true });
    const out = [k.hintFor(e)];
    e.bonks = 3; out.push(k.hintFor(e));
    e.smashed = true; e.damage = 40; out.push(k.hintFor(e));
    Object.assign(e.body, { y: -1, grounded: false }); out.push(k.hintFor(e));
    e.flew = e.rolled = true; out.push(k.hintFor(e));
    return out.join();
  });
  assert(r === 'brawl.h.punch,brawl.h.smash,brawl.h.roll,brawl.h.back,', r);
});

await test('two players: vote for a way to fight and a stage; everyone for themselves ends with one left', async () => {
  await hub(page, 2);
  await start({});
  const v = await page.evaluate(() => ({ state: window.game.current.state, mode: window.game.current.mode }));
  assert(v.state === 'vote' && !v.mode, JSON.stringify(v));
  await start({ mode: 'all', stage: 'ship' });
  const r = await page.evaluate(() => {
    const k = window.game.current; k.state = 'play';
    const hit = k.foes(k.ents[0], k.ents[1]);
    k.ents[1].stocks = 1; k.ents[1].body.x = 30; k.update(1 / 60); k.update(1 / 60);
    return { n: k.ents.length, hit, state: k.state, stage: k.stage.id };
  });
  assert(r.n === 2 && r.hit && r.state === 'results' && r.stage === 'ship', JSON.stringify(r));
});

await test('two players together: you can not hit each other, and there are more grumbles', async () => {
  await start({ mode: 'team' });
  const r = await page.evaluate(() => { const k = window.game.current; const a = k.foes(k.ents[0], k.ents[1]); k.removeFoes(); k.round = 1; k.addFoes(); return { a, n: k.ents.filter((e) => e.bot).length }; });
  assert(!r.a && r.n === 4, JSON.stringify(r));
});

await sim(page, 1);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
