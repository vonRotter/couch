// Learning games, the growing part: rows of three and their trickier tasks, the answer thief, Mattejakt's Grumble King,
// and Bokstavballonger's crow and word airship. The bots here play by the rules (walking to coins, touching balloons).
import { open, close, sim, press, test, assert, done } from '../lively/helper.mjs';
import { soloIsland } from './games.mjs';

const page = await open();
await soloIsland(page);

/** Start a learning game at a level (0-2) and skip its pickers and banners. */
async function start(key, level, rounds) {
  await page.evaluate(([key, rounds]) => window.game.startGame(key, rounds ? { rounds } : {}), [key, rounds]);
  await page.waitForFunction(() => window.game.current?.pickLevels && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate((level) => {
    const k = window.game.current, inp = k.input.bind(k);
    const set = () => { for (const p of k.players) p.eduLevel = level; };
    let first = true;
    k.input = () => ({ x: 0, y: 0, stepX: 0, stepY: 0, aPressed: first });
    k.pickLevels(); first = false; k.input = inp; set();
  }, level);
  for (let i = 0; i < 40; i++) { // the learning mix asks about its how-to cards first
    const ready = await page.evaluate((l) => { const k = window.game.current; for (const p of k.players) p.eduLevel = l; return k.state !== 'pick' && !!(k.ents?.[0]?.problem || k.ents?.[0]?.word || k.round?.ents[0].task); }, level);
    if (ready) break;
    if (rounds && i > 1) await press(page, 'Space');
    await sim(page, 0.2);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => { const k = window.game.current; k.panelEl?.remove(); k.panelEl = null; k.state = 'play'; k.playStart = k.time; k.round?.start(); });
}

await test('Mattejakt: every sum adds up at every level and step, within its range', async () => {
  const bad = await page.evaluate(async () => {
    const { makeProblem } = await import('/src/scenes/math.js');
    const out = [], kinds = new Set();
    for (const lv of ['easy', 'medium', 'hard']) for (const step of [0, 1, 3]) for (let i = 0; i < 1500; i++) {
      const p = makeProblem(lv, step);
      const [l, r] = p.text.replace('?', p.answer).replaceAll('−', '-').replaceAll('·', '*').replaceAll(':', '/').split('=');
      if (Math.abs(eval(l) - Number(r)) > 1e-9 || p.answer < 0 || !Number.isInteger(p.answer) || (p.text.match(/\?/g) || []).length !== 1) out.push(`${lv}/${step}: ${p.text} (${p.answer})`);
      if (p.answer > (lv === 'easy' ? 10 : lv === 'medium' ? 20 : 115)) out.push(`${lv}: too big ${p.text}`);
      if (step) kinds.add(lv + p.text.replace(/\d+/g, 'n'));
    }
    return { out: out.slice(0, 5), kinds: kinds.size };
  });
  assert(!bad.out.length, bad.out.join('; '));
  assert(bad.kinds >= 15, `variety: ${bad.kinds}`);
});

await test('the king\'s numbers can always be finished, however the coins are picked', async () => {
  const bad = await page.evaluate(async () => {
    const { coinFits, SUMS } = await import('/src/scenes/learn/sumboss.js');
    for (const [lv, S] of Object.entries(SUMS)) for (const need of [Infinity, 2, 3]) for (let target = S.min; target <= Math.min(S.max, need === Infinity ? S.max : need * S.coin); target++) for (let i = 0; i < 40; i++) {
      let left = target, k = need;
      for (let n = 0; left > 0; n++) {
        const ok = Array.from({ length: S.coin }, (_, v) => v + 1).filter((v) => !coinFits(v, left, k, S.coin));
        if (!ok.length || n > 60) return `${lv}: stuck at ${left} of ${target}, ${k} coins left`;
        left -= ok[Math.floor(Math.random() * ok.length)]; k--;
      }
      if (need !== Infinity && k !== 0) return `${lv}: ${target} without all its coins`;
    }
    return null;
  });
  assert(!bad, bad);
});

await test('clock and shop twists: the asked time and the change are right', async () => {
  const r = await page.evaluate(async () => {
    const { shiftTime } = await import('/src/scenes/learn/klokka.js'), { giveChange, LEVEL } = await import('/src/scenes/learn/penger.js');
    const a = [[12, 30, 60], [1, 0, -60], [12, 45, 30], [3, 5, -15], [11, 50, 15]].map((q) => { const s = shiftTime(...q); return `${s.h}:${s.m}`; }).join(' ');
    let ok = true;
    for (const [lv, L] of Object.entries(LEVEL)) for (let b = L.min; b <= L.max; b++) { const c = giveChange(lv, b); if (!(c.gave - c.cost === b) || c.cost < 0 || !c.gave) ok = false; }
    return { a, ok };
  });
  assert(r.a === '1:30 12:0 1:15 2:50 12:5', r.a);
  assert(r.ok, 'change');
});

await test('three in a row give a bonus point and a step up; a mistake breaks the row but takes no point', async () => {
  await start('math', 0);
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0];
    k.thief.wait = Infinity;
    const go = (c) => { e.x = c.x; e.z = c.z; e.vx = e.vz = 0; k.updatePlayers(0.001); };
    for (let i = 0; i < 3; i++) { go(k.coins.find((c) => c.value === e.problem.answer)); for (let t = 0; t < 30; t++) { e.x = 0; e.z = 7.5; k.updatePlayers(0.05); } }
    const three = [e.score, e.step];
    e.wrongCd = 0;
    go(k.coins.find((c) => c.value !== e.problem.answer));
    return { three, after: [e.score, e.step, e.row] };
  });
  assert(r.three[0] === 4 && r.three[1] === 1, JSON.stringify(r));
  assert(r.after[0] === 4 && r.after[1] === 0 && r.after[2] === 0, JSON.stringify(r));
});

await test('the answer thief: steals a coin, everyone\'s answer stays available, and catching it pays', async () => {
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], T = k.thief;
    e.x = 0; e.z = 7.5; T.wait = 0;
    let stolen = false, missing = 0;
    for (let i = 0; i < 1200 && !stolen; i++) { T.update(0.05, true); stolen = T.state === 'run'; if (k.missingAnswers().length) missing++; }
    const s0 = e.score, value = T.load?.value;
    e.x = T.x; e.z = T.z; T.update(0.01, true);
    const back = k.coins.some((c) => c.value === value);
    for (let i = 0; i < 60; i++) T.update(0.05, true);
    return { stolen, missing, got: e.score - s0, back, state: T.state };
  });
  assert(r.stolen && r.missing === 0 && r.got === 1 && r.back && r.state === 'away', JSON.stringify(r));
});

for (const level of [0, 1, 2]) {
  await test(`the Grumble King can be beaten in time by a walking player (level ${level})`, async () => {
    if (level) await start('math', level);
    const r = await page.evaluate(() => {
      const k = window.game.current, e = k.ents[0];
      k.thief.stop(); k.timeLeft = 0.01;
      k.input = () => {
        const b = k.boss, o = { x: 0, y: 0, stepX: 0, stepY: 0 };
        if (!b) return o;
        // out of a ball's way first, then the nearest coin that fits, around the ones that do not
        const danger = b.balls.find((q) => Math.abs(q.z - e.z) < 1.5);
        let dx = 0, dz = 0;
        if (danger) dz = e.z >= danger.z ? (danger.z > 5.5 ? -1 : 1) : (danger.z < -5.5 ? 1 : -1);
        else {
          const c = k.coins.filter((q) => !b.fits(q.value)).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))[0];
          if (!c) return o;
          dx = c.x - e.x; dz = c.z - e.z;
          const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
          for (const q of k.coins) { const ax = e.x - q.x, az = e.z - q.z, ad = Math.hypot(ax, az); if (q !== c && b.fits(q.value) && ad < 1.7) { dx += (ax / ad) * 0.8 - (az / ad) * 0.5; dz += (az / ad) * 0.8 + (ax / ad) * 0.5; } }
        }
        const d = Math.hypot(dx, dz) || 1;
        return { ...o, x: dx / d, y: -dz / d };
      };
      for (let i = 0; i < 3600 && k.state === 'play'; i++) { k.time += 1 / 60; k.update(1 / 60); if (k.boss?.won) break; if (k.boss && !k.boss.flash) continue; else if (k.boss && k.boss.pause <= 0) { k.boss.flash = null; k.boss.next(); } }
      const out = { won: !!k.boss?.won, hearts: k.boss?.hearts, left: Math.round(k.timeLeft), state: k.state };
      return out;
    });
    assert(r.won, JSON.stringify(r));
  });
}

await test('the crow pops balloons; jumping on it leaves a golden balloon that fits', async () => {
  await start('spelling', 0);
  const r = await page.evaluate(() => {
    const k = window.game.current, e = k.ents[0], C = k.crow;
    C.wait = 0; C.update(0.01, true);
    C.x = 0; C.y = C.base; k.spawnJoker(0, 0).popped = true;
    const b = k.balloons.find((q) => !q.joker); b.x = C.x + C.dir * 0.8; b.y = C.y; const n = k.balloons.filter((q) => !q.popped).length;
    C.update(0.001, true);
    const popped = n - k.balloons.filter((q) => !q.popped).length;
    e.body.x = C.x; e.body.y = C.y + 0.3; e.body.vy = -5;
    C.update(0.001, true);
    const j = k.balloons.find((q) => q.joker && !q.popped);
    const open = e.word.open.size;
    e.body.x = j.x; e.body.y = j.y - 0.65; k.updateBalloons(0.001);
    return { popped, bounced: e.body.vy > 0, falls: C.fall > 0, open, after: e.word.open.size };
  });
  assert(r.popped >= 1 && r.bounced && r.falls, JSON.stringify(r));
  assert(r.after === r.open - 1, JSON.stringify(r));
});

for (const level of [0, 1, 2]) {
  await test(`the word airship: three whole words, presents, and a win (level ${level})`, async () => {
    for (let game = 0; game < 4; game++) {
    await start('spelling', level);
    const r = await page.evaluate(() => {
      const k = window.game.current, e = k.ents[0];
      k.timeLeft = 0.01;
      k.update(1 / 60);
      let t = 0, wait = 0, gifts = 0, lastDone = 0;
      // the bot reaches a letter it can see after about 1.6 s (a jump and a walk)
      for (; t < 90 && k.state === 'play' && !k.ship.won; t += 1 / 30) {
        k.time += 1 / 30; k.update(1 / 30);
        gifts = Math.max(gifts, k.ship.gifts.length);
        const need = k.needed(e), b = need && k.reachable().find((q) => q.letter === need);
        if (b) { wait += 1 / 30; if (wait > 1.6) { wait = 0; e.body.x = b.x; e.body.y = b.y - 0.65; e.body.vx = e.body.vy = 0; } }
        if (k.ship.done > lastDone) { lastDone = k.ship.done; k.ship.wordT = 0.01; }
      }
      return { won: k.ship.won, left: Math.round(k.timeLeft), t: Math.round(t), gifts, words: e.words };
    });
    assert(r.won && r.left > 0 && r.gifts > 0, JSON.stringify(r));
    if (process.env.SHOW) console.log(level, JSON.stringify(r));
    }
  });
}

for (const round of ['klokka', 'penger', 'rimord']) {
  await test(`${round}: with the twist on, the answer is always on the field and every task can be solved`, async () => {
    for (const level of [0, 1, 2]) {
      await start('learnmix', level, [round]);
      const r = await page.evaluate(() => {
        const k = window.game.current, R = k.round, e = R.ents[0];
        R.thief.stop();
        let twists = 0, solvedN = 0, stuck = null;
        for (let i = 0; i < 40 && !stuck; i++) {
          e.step = 2; e.row = 7;
          R.newTask(e); R.ensure(); e.doneT = 0;
          if (e.task.plus || e.task.change || e.task.left > 1) twists++;
          const s0 = e.score;
          for (let n = 0; n < 40 && e.doneT <= 0; n++) {
            const tl = R.tiles.find((q) => R.counts(e, q));
            if (!tl) { stuck = `no answer for ${JSON.stringify(e.task)}`; break; }
            R.onRight(e, tl);
          }
          if (e.score > s0) solvedN++;
          e.doneT = 0;
          while (R.tiles.length < R.tileCount) R.spawnTile();
        }
        return { twists, solvedN, stuck };
      });
      assert(!r.stuck && r.solvedN === 40 && r.twists > 5, `level ${level}: ${JSON.stringify(r)}`);
    }
  });
}

await sim(page, 1);
await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
