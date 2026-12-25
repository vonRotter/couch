// Bean Brigade: conveyor belts, shell snails, knitting spiders, the Weather Squad (wind, frost, lightning), old saves,
// and proof that every battle can be won: the helper bean plays each of them. The rules are pure, so they run in node.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';
import * as R from '../../src/scenes/breach/rules.js';
import { ORDER, ISLANDS } from '../../src/scenes/breach/levels.js';
import { autoTurn, autoDeploy } from '../../src/scenes/breach/auto.js';
import { loadBreach } from '../../src/scenes/breach/save.js';

const FLAT = Array(8).fill('........');
/** A bare board: rows (partial map), mechs [[type, x, y, pow]], bugs [[type, x, y]]. */
function board(map, mechs, bugs = []) {
  const s = R.makeBattle({ id: 'x', turns: 4, map, start: mechs.map(([, x, y]) => [x, y]), bugs: bugs.map(([type, x, y]) => ({ type, x, y })), waves: [0, 0, 0], pool: ['beetle'], objectives: [] },
    { mechs: mechs.map(([type, , , pow = 0]) => ({ type, hp: 0, move: 0, pow })), power: 7, seed: 3 });
  // the bugs' opening moves are undone, so every test knows where they stand
  R.bugs(s).forEach((b, i) => { b.x = bugs[i][1]; b.y = bugs[i][2]; b.intent = null; });
  s.spawns = [];
  R.mechs(s).forEach((m, i) => { m.x = mechs[i][1]; m.y = mechs[i][2]; });
  return s;
}
const row = (y, r, base = FLAT) => base.map((l, i) => (i === y ? r : l));

await test('every map is 8 by 8, and mechs land on free ground', () => {
  for (const { def } of ORDER) {
    assert(def.map.length === 8 && def.map.every((r) => r.length === 8), `${def.id}: size`);
    const s = R.makeBattle(def, { mechs: R.SQUADS.bonk.map((type) => ({ type, hp: 0, move: 0, pow: 0 })), power: 7, seed: 5, deploy: true });
    const spots = def.deploy || def.start;
    assert(spots.length >= 3, `${def.id}: landing zone`);
    for (const [x, y] of def.start) { const t = R.tileAt(s, x, y); assert(!R.solid(t) && t.t !== 'water' && t.t !== 'belt', `${def.id}: start ${x},${y} is ${t.t}`); }
  }
});

await test('a belt carries a whole queue one tile after the attacks, and off the end into the water', () => {
  const s = board(row(4, '.>>>~...'), [['punch', 0, 0], ['cannon', 1, 0], ['lob', 7, 7]], [['beetle', 2, 4], ['beetle', 3, 4]]);
  const [a, b] = R.bugs(s);
  const ev = R.endTurn(s);
  assert(ev.filter((e) => e.k === 'belt').length === 2, 'both ride');
  assert(!R.unitById(s, b.id), 'the front one sinks');
  assert(ev.some((e) => e.k === 'belt' && e.id === a.id && e.x === 3 && e.y === 4), 'the one behind follows');
  assert(R.objectiveStatus(s, { kind: 'drown', n: 1 }).done, 'counted as sunk');
});

await test('belts wait when something stands in the way, and nobody rides twice in a turn', () => {
  const s = board(row(4, '.>>>M...'), [['punch', 3, 4], ['cannon', 1, 4], ['lob', 7, 7]]);
  R.endTurn(s);
  const m = R.mechs(s);
  assert(m[0].x === 3 && m[1].x === 2, `${m[0].x}, ${m[1].x}`);
});

await test('a shell takes 1 off every hit, but bonks, water, and fire count in full', () => {
  const s = board(row(4, '...M....'), [['cannon', 0, 4], ['punch', 1, 0], ['lob', 7, 7]], [['snail', 2, 4]]);
  const b = R.bugs(s)[0];
  const ev = R.mechAct(s, R.mechs(s)[0].id, 2, 4);
  assert(ev.some((e) => e.k === 'clink'), 'clink');
  assert(b.hp === b.maxHp - 1, `only the bonk against the mountain hurts: ${b.hp}`);
});

await test('silk: a mech beside a spider can act but not walk, until the spider is gone', () => {
  const s = board(FLAT, [['punch', 3, 4], ['cannon', 0, 0], ['lob', 7, 7]], [['weaver', 4, 4]]);
  const m = R.mechs(s)[0];
  assert(R.held(s, m) && R.reach(s, m).size === 0, 'tied up');
  assert(!R.held(s, R.mechs(s)[1]), 'only next to it');
  assert(R.mechTargets(s, m).length > 0, 'it can act');
  R.mechAct(s, m.id, 4, 4);
  assert(!R.held(s, m), 'free again');
});

await test('Weather Squad: wind pushes the whole line, far ones first', () => {
  const s = board(row(4, '......~.'), [['gust', 0, 4], ['frost', 0, 0], ['spark', 7, 7]], [['beetle', 4, 4], ['beetle', 5, 4]]);
  const [a, b] = R.bugs(s).map((u) => u.id);
  R.mechAct(s, R.mechs(s)[0].id, 3, 4);
  assert(!R.unitById(s, b), 'the far one is blown into the water');
  assert(R.unitById(s, a).x === 5 && R.unitById(s, a).hp === 2, 'the near one takes its place, unhurt');
});

await test('Weather Squad: a frozen bug skips one attack and thaws; water turns to ice', () => {
  const s = board(row(1, '..~.....'), [['frost', 2, 6], ['gust', 0, 0], ['spark', 7, 7]], [['beetle', 2, 3]]);
  const b = R.bugs(s)[0];
  b.intent = { d: 1 };
  R.mechAct(s, R.mechs(s)[0].id, 2, 3);
  assert(b.frozen && !b.intent, 'frozen');
  const ev = R.endTurn(s);
  assert(!ev.some((e) => e.k === 'attack' && e.id === b.id), 'no attack');
  assert(ev.some((e) => e.k === 'thaw') && !b.frozen, 'thawed for its next move');
  const s2 = board(row(3, '..~.....'), [['frost', 2, 6], ['gust', 0, 0], ['spark', 7, 7]]);
  R.mechAct(s2, R.mechs(s2)[0].id, 2, 3);
  assert(R.tileAt(s2, 2, 3).t === 'ice', 'ice');
});

await test('Weather Squad: lightning jumps along everyone side by side, and spares mechs with Friendly Sparks', () => {
  for (const pow of [0, 2]) {
    const s = board(FLAT, [['spark', 1, 4, pow], ['gust', 4, 5], ['frost', 0, 0]], [['burrower', 2, 4], ['burrower', 3, 4], ['burrower', 4, 4], ['burrower', 6, 4]]);
    const m = R.mechs(s), hp = m[1].hp, far = R.bugs(s)[3];
    const ev = R.mechAct(s, m[0].id, 2, 4);
    assert(ev.filter((e) => e.k === 'hit' && e.n > 0).length === 4, 'three bugs and the friend are in the chain');
    assert(far.hp === far.maxHp, 'a gap stops it');
    assert(m[1].hp === (pow ? hp : hp - 1), `friend at power ${pow}: ${m[1].hp}`);
  }
});

await test('every battle can be won by the helper bean, with each squad', () => {
  const lost = [];
  for (const [step, { def, island }] of ORDER.entries()) {
    for (const [sq, team] of Object.entries(R.SQUADS)) {
      const up = Math.min(2, island); // about what the stars have bought by then
      let won = false;
      for (let k = 0; k < 4 && !won; k++) { // Easy lets you try again
        const s = R.makeBattle(def, { mechs: team.map((type) => ({ type, hp: up > 0 ? 1 : 0, move: up > 1 ? 1 : 0, pow: Math.max(0, up - 1) })), power: 6, seed: 40 + step + k * 131, deploy: !def.tutorial });
        if (s.phase === 'deploy') autoDeploy(s, def);
        for (let i = 0; i < 9 && s.phase === 'player'; i++) { autoTurn(s, def.objectives); if (s.phase === 'player') R.endTurn(s); }
        won = s.phase === 'won';
      }
      if (!won) lost.push(`${def.id}/${sq}`);
    }
  }
  assert(!lost.length, `never won: ${lost.join(', ')}`);
});

await test('old saves still load: a run at the old last battle goes on at Toy Works, medals and all', () => {
  const p = { medals: { bonk: 2 }, bestBattles: 11, done: true, run: { diff: 'easy', squad: 'twist', step: 10, power: 5, stars: 3, seed: 9, mechs: [{ ups: ['hp1'], hp: 1 }] } };
  const s = loadBreach({ progress: { breach: p } });
  assert(ORDER[s.run.step].def.id === 't1' && s.run.mechs[0].hp === 1 && s.run.stars === 3, 'run');
  assert(s.done && s.medals.bonk === 2 && s.medals.weather === 0, 'medals');
  assert(ISLANDS.at(-1).finale && ORDER.at(-1).def.id === 'h1', 'the queen is still last');
});

const page = await open();
await soloIsland(page);
await page.evaluate(() => window.game.startGame('breach', {}));
await page.waitForFunction(() => window.game.current?.constructor?.name === 'BreachScene' && !window.game.switching);

await test('the Weather Squad waits until a campaign is won', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, out = [];
    for (const done of [false, true]) {
      k.save.done = done; k.save.run = null; k.showSquads(); k.menuSel.i = 3;
      k.updateSquads({ a: true, dx: 0, dy: 0 });
      out.push(k.save.run?.squad || null);
    }
    return out;
  });
  assert(r[0] === null && r[1] === 'weather', JSON.stringify(r));
});

await test('a whole Toy Works battle plays on screen, from landing to the result card', async () => {
  const r = await page.evaluate(async () => {
    const A = await import('/src/scenes/breach/auto.js'), Ru = await import('/src/scenes/breach/rules.js');
    const k = window.game.current;
    k.newCampaign('easy', 'weather', 5); k.save.run.step = 11; k.startBattle();
    const run = () => { for (let i = 0; i < 4000 && k.view.busy; i++) k.update(1 / 20); };
    while (k.mode === 'deploy') { const m = k.depMech; if (!m) break; const p = A.deploySpot(k.bs, k.def, m.id); k.cursor = [...p]; k.updateDeploy({ a: true, dx: 0, dy: 0 }, 0.02); }
    for (let i = 0; i < 60 && k.mode === 'deploy'; i++) k.updateDeploy({ a: false, cHeld: true, dx: 0, dy: 0 }, 0.05);
    let turns = 0;
    while (k.mode === 'battle' && turns++ < 9) {
      run();
      for (const m of Ru.mechs(k.bs)) {
        const b = m.ko || k.bs.phase !== 'player' ? null : A.bestFor(k.bs, m.id, k.def.objectives);
        if (b?.move) { k.doMove(Ru.unitById(k.bs, m.id), ...b.move); run(); }
        if (b?.act) { k.doAct(Ru.unitById(k.bs, m.id), ...b.act); run(); }
      }
      if (k.mode === 'battle') { k.endTurn(); run(); }
    }
    return { mode: k.mode, turns, units: k.view.units.size, alive: k.bs.units.length };
  });
  assert(r.mode === 'result' || r.mode === 'lost', JSON.stringify(r));
  assert(r.units === r.alive, `one model per unit: ${JSON.stringify(r)}`);
  await sim(page, 1);
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
