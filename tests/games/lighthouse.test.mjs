// Lighthouse Caves: every map can still be finished (the solver), the screens around, the roll, the lunge, pebbles
// knocked back, and Runa's ring: a player with real keys wins the first trial, losing is not fainting, and the prize.
import { open, close, sim, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';
import { validateRooms } from '../../src/scenes/lighthouse/rooms.js';
import { checkWorld } from '../../src/scenes/lighthouse/solver.js';

await test('the maps are sound, and every order of keys reaches the end', () => {
  const bad = validateRooms(), r = checkWorld();
  assert(!bad.length && r.ok && !r.unreached.length && !r.traps.length, JSON.stringify([bad, r.failures, r.unreached, r.traps]));
});

const page = await open();
await soloIsland(page);
await page.evaluate(() => window.game.startGame('lighthouse'));
await page.waitForFunction(() => window.game.current?.key === 'lighthouse' && !window.game.switching);
await sim(page, 0.3);
const L = (js) => page.evaluate((js) => new Function('L', js)(window.game.current.engine), js);
const room = (id, c, r, js = '') => L(`L.hud.setTitle(null); L.trial = null; L.save.items.sword = true; L.save.flags.intro = true; L.save.maxHp = L.save.hp = 6; L.loadRoom('${id}', [${c}, ${r}], 'e'); L.mode = 'play'; L.hero.inv = 0; L.hero.t = 0; ${js}`);
const press = async (code, s = 0.05) => { await page.keyboard.down(code); await sim(page, s); await page.keyboard.up(code); await sim(page, 0.02); };

await test('outdoors you see the next screens; no live room is doubled, also while the view glides', async () => {
  await room('o11', 8, 5);
  await sim(page, 1);
  const seen = await L("return [...L.near].filter(([, g]) => g.visible).map(([k]) => k).sort().join()");
  await room('o11', 16, 5, 'L.hero.x = 8.3;');
  await page.keyboard.down('KeyD'); await sim(page, 0.4);
  const mid = await L("return [L.mode, L.near.get('o21').visible, L.near.has('o11') && L.near.get('o11').visible]");
  await sim(page, 0.6); await page.keyboard.up('KeyD');
  const after = await L("return [L.room.id, L.near.get('o21').visible]");
  assert(seen === 'o00,o01,o02,o10,o12,o20,o21,o22', seen);
  assert(mid[0] === 'scroll' && !mid[1] && !mid[2] && after[0] === 'o21' && !after[1], JSON.stringify([mid, after]));
});

await test('[B] on the run is a roll that no hit touches; standing still it does nothing', async () => {
  await room('h_trial', 6, 5);
  await press('KeyE');
  const still = await L('return L.hero.mode');
  await page.keyboard.down('KeyD'); await sim(page, 0.1);
  const x0 = await L('return L.hero.x');
  await page.keyboard.down('KeyE'); await sim(page, 0.1); await page.keyboard.up('KeyE');
  const r = await L('return { mode: L.hero.mode, hit: L.hurtHero(1, L.hero.x + 1, L.hero.z), hp: L.save.hp }');
  await sim(page, 0.3); await page.keyboard.up('KeyD');
  const x1 = await L('return [L.hero.x, L.hurtHero(1, L.hero.x + 1, L.hero.z)]');
  assert(still === 'walk' && r.mode === 'roll' && r.hit === false && r.hp === 6 && x1[0] - x0 > 2.2 && x1[1] === true, JSON.stringify([still, r, x0, x1]));
});

await test('three quick swings: the third is a lunge and hits twice as hard; a slow swing is not', async () => {
  const swing = async (gap) => {
    await room('h_trial', 6, 5);
    await L("window.hits = []; L.addEnemy({ x: L.hero.x + 1, z: L.hero.z, y: 0, r: 0.4, dead: false, flash: 0, parts() { return [this]; }, hurt(d) { window.hits.push(d); return 'hit'; }, update() {}, sync() {}, group: { parent: null } }, { enemies: L.room.enemies, group: { add() {} } });");
    for (let i = 0; i < 3; i++) { await press('Space'); await sim(page, gap); }
    return page.evaluate(() => window.hits.join());
  };
  const fast = await swing(0.25), slow = await swing(0.8);
  assert(fast === '1,1,2' && slow === '1,1,1', `${fast} / ${slow}`);
});

await test('a pebble met by the sword flies back and hits whoever spat it', async () => {
  await room('h_trial', 6, 5);
  const r = await page.evaluate(async () => {
    const eng = window.game.current.engine, foes = await import('/src/scenes/lighthouse/foes.js'), en = await import('/src/scenes/lighthouse/enemies.js');
    const s = foes.makeEnemy(eng, 'spitter', eng.hero.x + 4, eng.hero.z);
    s.think = () => {};
    eng.addEnemy(s);
    eng.addProjectile(new en.Pebble(eng, eng.hero.x + 1.6, eng.hero.z, -6, 0));
    return s.hp;
  });
  await press('Space'); await sim(page, 1);
  const hp = await L('return L.room.enemies.filter((e) => !e.dead).length');
  assert(r === 2 && hp === 0 && (await L('return L.save.hp')) === 6, JSON.stringify([r, hp]));
});

await test("Runa's ring: a player with real keys clears the first trial; you cannot walk out of it", async () => {
  await room('h_trial', 8, 3, 'L.save.shells = 0; L.hero.face = "n";');
  await press('KeyE'); await sim(page, 0.4); await press('Space'); await sim(page, 0.2);
  assert(await L('return !!L.trial'), 'the trial did not start');
  await L("L.hero.x = 0; L.hero.z = 2.5; L.hero.warpArmed = true; L.startWarp = (...a) => { window.left = a; };");
  await page.keyboard.down('KeyS'); await sim(page, 0.5); await page.keyboard.up('KeyS');
  assert(!(await page.evaluate(() => window.left)), 'walked out');
  await L('delete L.startWarp');
  const r = await page.evaluate(async () => {
    const G = window.game, L = G.current.engine, down = new Set();
    const key = (code, on) => { if (on === down.has(code)) return; on ? down.add(code) : down.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
    let t = 0, k = 0, tries = 1;
    while (t < 150 && !(L.save.flags.trial >= 1)) {
      const h = L.hero, foe = L.room.enemies.filter((e) => !e.dead).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
      let dx = 0, dz = 0, hit = false, b = false;
      k++;
      if (L.mode === 'dialog') { hit = k % 10 < 3; } else if (!L.trial) { tries++; L.startTrial(0); } else if (foe) {
        const x = foe.x - h.x, z = foe.z - h.z, d = Math.hypot(x, z);
        if (Math.abs(x) > Math.abs(z)) { dx = Math.sign(x); if (d > 1.4 && Math.abs(z) > 0.3) dz = Math.sign(z); } else { dz = Math.sign(z); if (d > 1.4 && Math.abs(x) > 0.3) dx = Math.sign(x); }
        if (d < 1.25) hit = k % 6 < 3;
        if (foe.state === 'charge' && d < 2.5) { b = k % 6 < 3; [dx, dz] = [dz, dx]; }
      }
      key('KeyA', dx < 0); key('KeyD', dx > 0); key('KeyW', dz < 0); key('KeyS', dz > 0); key('Space', hit); key('KeyE', b);
      G.simulate(1 / 30, 1 / 30); t += 1 / 30;
      if (k % 60 === 0) await new Promise((q) => setTimeout(q, 0));
    }
    for (const c of [...down]) key(c, false);
    return { t: Math.round(t), tries, won: L.save.flags.trial, shells: L.save.shells };
  });
  console.log(`   (measured: ${JSON.stringify(r)})`);
  assert(r.won === 1 && r.shells >= 40, JSON.stringify(r));
});

await test('losing a trial is not fainting; the third prize sends light out of the sword, only with full hearts', async () => {
  await sim(page, 0.5); await press('Space'); await sim(page, 0.3);
  await room('h_trial', 8, 5, 'L.startTrial(2);');
  await sim(page, 1.2);
  await L('L.save.hp = 1; L.hero.inv = 0; L.hurtHero(2, 0, 0);');
  await sim(page, 0.3);
  const lost = await L('return [L.mode, L.trial, L.save.hp, L.room.id]');
  assert(lost[0] === 'dialog' && !lost[1] && lost[2] === 6 && lost[3] === 'h_trial', JSON.stringify(lost));
  await press('Space'); await sim(page, 0.3);
  await room('h_trial', 8, 5, 'L.trial = { n: 2, wave: 4, t: 0, pause: true, cleared: 5 };');
  await sim(page, 0.5);
  assert(await L('return L.save.flags.blade && L.mode === "dialog"'), 'no blade');
  for (let i = 0; i < 2; i++) { await press('Space'); await sim(page, 0.4); }
  await L('L.hero.combo = 0; L.room.sparks = [];');
  await press('Space');
  const a = await L('return L.room.sparks.length');
  await sim(page, 1);
  await L('L.save.hp = 5');
  await press('Space');
  const b = await L('return L.room.sparks.length');
  assert(a === 1 && b === 0, JSON.stringify([a, b]));
  assert(!page.errors.length, page.errors.join('\n'));
});
await test("the third trial can be won with only a sword: pots come, turn a beetle over, and come again; they leave with the trial", async () => {
  await room('h_trial', 8, 5, 'L.save.items = { sword: true }; L.startTrial(2);');
  await L("L.hurtHero = () => false; window.pots = () => L.room.ents.filter((e) => e.t === 'pot').length; window.foe = (k) => L.room.enemies.find((e) => !e.dead && e.kind === k);");
  const { TRIALS } = await page.evaluate(async () => ({ TRIALS: (await import('/src/scenes/lighthouse/more.js')).TRIALS }));
  assert(TRIALS[2].flat().includes('beetle') && !TRIALS[0].flat().some((k) => ['beetle', 'wisp'].includes(k)), 'the waves');
  await sim(page, 1.4);
  assert(await page.evaluate(() => window.pots()) === 4, 'no pots');
  for (let i = 0; i < 70 && !(await page.evaluate(() => !!window.foe('beetle'))); i++) { await L("for (const e of L.room.enemies) if (!e.dead) e.die();"); await sim(page, 0.1); } // (on to the beetle's wave)
  // the sword alone does nothing
  const clang = await L("const b = window.foe('beetle'); L.room.enemies = [b]; b.think = function () { if (this.state === 'flipped') this.constructor.prototype.think.call(this, 1 / 60); }; return [b.hurt(2, b.x, b.z + 1, 'sword'), b.hp]");
  assert(clang[0] === 'clang' && clang[1] === 2, clang.join());
  // a pot from the wall, lifted and thrown with real keys
  await L("const p = L.room.ents.find((e) => e.t === 'pot' && e.r === 3), b = window.foe('beetle'); L.hero.x = p.x; L.hero.z = p.z + 1; L.hero.face = 'n'; L.hero.kb = null; L.hero.mode = 'walk'; b.kb.t = 0; b.x = p.x + 2.4; b.z = p.z + 1;");
  await press('KeyE'); await sim(page, 0.6);
  assert(await L("return L.hero.carry?.kind") === 'pot', 'not lifted');
  await L("L.hero.face = 'e';"); await press('KeyE'); await sim(page, 0.4);
  assert(await L("return window.foe('beetle').state") === 'flipped', 'not turned over');
  await L("const b = window.foe('beetle'); L.hero.x = b.x - 1; L.hero.z = b.z; L.hero.face = 'e';");
  await press('Space'); await sim(page, 0.5); await press('Space'); await sim(page, 0.1);
  assert(await L("return !window.foe('beetle')"), 'the sword did not finish it');
  // no pots left and a wisp in the ring: new pots, but not while there is one to throw
  const again = await page.evaluate(async () => {
    const L = window.game.current.engine, { makeEnemy } = await import('/src/scenes/lighthouse/foes.js');
    L.trial = { n: 2, wave: 1, t: 1, cleared: 1 }; L.room.enemies = []; L.clearPots();
    const w = makeEnemy(L, 'wisp', 0, 0); w.kind = 'wisp'; w.think = () => {}; L.addEnemy(w, L.room);
    const out = [window.pots()]; window.game.simulate(1, 1 / 60); out.push(window.pots()); window.game.simulate(1, 1 / 60); out.push(window.pots());
    L.endTrial(false); out.push(window.pots()); delete L.hurtHero; return out;
  });
  assert(again[0] === 0 && again[1] === 0 && again[2] >= 3 && again[3] === 0, again.join());
  await press('Space'); await sim(page, 0.3);
});

await test('losing a trial says in which wave, who it was and how to meet them; every foe has its line', async () => {
  await sim(page, 0.5); await press('Space'); await sim(page, 0.3);
  await room('h_trial', 8, 5, 'L.save.shells = 7; L.save.flags.trial = 1; L.startTrial(1);');
  await L("window.said = null; const say = L.say; L.say = (l) => { window.said = l; return say.call(L, l); };");
  await sim(page, 2.5);
  await L("L.trial.wave = 2; L.room.enemies.forEach((e) => { e.dead = true; });");
  const r = await page.evaluate(async () => {
    const L = window.game.current.engine, { makeEnemy } = await import('/src/scenes/lighthouse/foes.js'), { TRIALS } = await import('/src/scenes/lighthouse/more.js'), { t } = await import('/src/core/i18n.js');
    const e = makeEnemy(L, 'shellback', L.hero.x, L.hero.z); e.kind = 'shellback'; e.think = () => {}; L.addEnemy(e, L.room);
    L.save.hp = 1; L.hero.inv = 0; L.hero.dodge = 0; window.game.simulate(0.1, 1 / 60); delete L.say;
    return { mode: L.mode, said: window.said, shells: L.save.shells, trial: L.save.flags.trial, on: !!L.trial, none: [...new Set(TRIALS.flat(2)), 'wisp'].filter((k) => t(`lh.ring.why.${k}`).startsWith('lh.')) };
  });
  assert(r.mode === 'dialog' && !r.on && r.shells === 7 && r.trial === 1 && !r.none.length, JSON.stringify(r));
  assert(r.said.length === 2 && r.said[0].vars.n === 3 && r.said[1].key === 'lh.ring.why.shellback', JSON.stringify(r.said));
  for (let i = 0; i < 3; i++) { await press('Space'); await sim(page, 0.4); }
});

await test('a cleared wave gives one heart back from the second trial on, and all before the last of the third; none in the first', async () => {
  const after = async (n, wave) => { await room('h_trial', 8, 5, `L.startTrial(${n}); L.save.hp = 1; Object.assign(L.trial, { wave: ${wave}, t: 1 });`); await sim(page, 0.2); return L('const hp = L.save.hp; L.trial = null; return hp'); };
  const got = [await after(0, 0), await after(1, 0), await after(2, 1), await after(2, 3)];
  assert(got.join() === '1,3,3,6', got.join());
});

await test('a shellback stops for a moment before it turns to you, so there is time to get behind it', async () => {
  await room('h_trial', 8, 5);
  const r = await page.evaluate(async () => {
    const L = window.game.current.engine, { makeEnemy } = await import('/src/scenes/lighthouse/foes.js');
    L.hurtHero = () => false;
    const e = makeEnemy(L, 'shellback', -4, 0); L.addEnemy(e, L.room); let still = 0, best = 9, turns = 0, face = e.face;
    for (let i = 0; i < 600; i++) {
      L.hero.x = Math.sin(i / 25) * 4; L.hero.z = Math.cos(i / 25) * 2.5; L.save.hp = 6;
      const x = e.x, z = e.z; window.game.simulate(1 / 60, 1 / 60);
      still = Math.hypot(e.x - x, e.z - z) < 1e-4 && e.face === face ? still + 1 : still;
      if (e.face !== face) { best = Math.min(best, still / 60); still = 0; turns++; face = e.face; }
    }
    delete L.hurtHero; e.die();
    return { best, turns };
  });
  assert(r.turns >= 4 && r.best >= 0.3, JSON.stringify(r));
});
await close(page);
done();
