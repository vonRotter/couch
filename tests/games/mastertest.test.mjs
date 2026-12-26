// The master tests (src/scenes/learn/finale.js): the last act of Klokka (the clock tower), Pengebutikken (the shopping trip)
// and Rimord (the raft river). What they ask can always be done; a player who knows wins at every level and grade, and random
// buttons do not; a win is a grade up and five stars, a loss tells why and gives no stars on a child's own island.
import { open, close, sim, press, shot, test, assert, done } from '../lively/helper.mjs';
import { soloIsland, hub } from './games.mjs';

const page = await open();
await soloIsland(page);
const FILES = { klokka: 'clocktower', penger: 'market', rimord: 'raftriver' };

await test('the clock: a stroke counts as the nearest five minutes, and every asked time is a short way off', async () => {
  const bad = await page.evaluate(async () => {
    const { struck, towerTask, minutesOf, wayTo, TOWER } = await import('/src/scenes/learn/clocktower.js');
    const f = (x) => { const s = struck(x); return `${s.h}:${s.m}`; };
    if ([f(0), f(210), f(212.4), f(212.6), f(719), f(-3)].join(' ') !== '12:0 3:30 3:30 3:35 12:0 11:55') return [f(0), f(210), f(212.4), f(212.6), f(719), f(-3)].join(' ');
    if (wayTo(700, 20) !== 40 || wayTo(20, 700) !== -40) return 'the shorter way';
    let shifted = 0;
    for (const lv of ['easy', 'medium', 'hard']) for (const grade of [1, 2, 3]) {
      let now = 160;
      for (let i = 0; i < 600; i++) {
        const q = towerTask(lv, grade, i % TOWER.steps, now), at = minutesOf(q.h, q.m), way = Math.abs(wayTo(now, at));
        if (way < 20 || way > 95 || q.m % 5 || !q.text) return `${lv} ${grade}: ${JSON.stringify(q)} from ${now}`;
        if (q.d && (minutesOf(q.base.h, q.base.m) + q.d + 720) % 720 !== at) return `shift ${JSON.stringify(q)}`;
        if (q.d) shifted++;
        now = at;
      }
    }
    return shifted > 100 ? null : `few with before and after: ${shifted}`;
  });
  assert(!bad, bad);
});

await test('the shopping trip: the purse is enough for the cheapest way and for no other, at every level and grade', async () => {
  const r = await page.evaluate(async () => {
    const { makeTrip, waysToBuy } = await import('/src/scenes/learn/market.js');
    if (waysToBuy({ is: 1, bok: 1 }, [{ items: { is: 1 }, price: 4 }, { items: { bok: 1 }, price: 5 }, { items: { is: 1, bok: 1 }, price: 7 }]).join() !== '7,9,11,12') return { bad: 'ways' };
    let deals = 0, dealBest = 0, n = 0;
    for (const lv of ['easy', 'medium', 'hard']) for (let more = 0; more <= 4; more++) for (const kinds of [2, 3]) for (let i = 0; i < 120; i++) {
      const T = makeTrip(lv, more, kinds), ways = waysToBuy(T.need, T.offers);
      n++;
      if (T.offers.length < 4 || T.offers.length > 6 || ways[0] !== T.best || T.purse < ways[0] || T.purse >= ways[1] || T.offers.some((o) => o.price < 1)) return { bad: `${lv} ${more} ${kinds}: ${JSON.stringify(T)} ${ways}` };
      if (T.offers.some((o) => o.deal)) { deals++; if (waysToBuy(T.need, T.offers.filter((o) => !o.deal))[0] > T.best) dealBest++; }
    }
    return { n, deals, share: dealBest / deals };
  });
  assert(!r.bad, r.bad);
  assert(r.share > 0.25 && r.share < 0.8, `a package deal is sometimes the answer and sometimes not: ${JSON.stringify(r)}`);
});

await test('the river: every rhyme leads on to a rhyme within reach, and no other raft rhymes', async () => {
  const bad = await page.evaluate(async () => {
    const { makeRiver, trollWord } = await import('/src/scenes/learn/raftriver.js'), { rhymes } = await import('/src/scenes/learn/rimord.js');
    for (const lv of ['easy', 'medium', 'hard']) for (let i = 0; i < 700; i++) {
      const word = trollWord(lv), from = i % 2 ? [i % 4] : null;
      const rows = makeRiver(word, lv, 2 + (i % 3), (r) => (r === 0 || i % 5 === 0 ? 2 : 1), from);
      const cols = rows.map((row) => row.map((q, c) => (q.ok ? c : -1)).filter((c) => c >= 0));
      if (rows.some((row) => row.length !== 4 || row.some((q) => q.ok !== rhymes(q.word, word)))) return `${word}: ${JSON.stringify(rows)}`;
      if (from && !cols[0].some((c) => Math.abs(c - from[0]) <= 1)) return `first row from ${from}: ${cols}`;
      for (let r = 1; r < rows.length; r++) if (!cols[r - 1].every((c) => cols[r].some((d) => Math.abs(c - d) <= 1))) return `${word}: ${JSON.stringify(cols)}`;
    }
    return null;
  });
  assert(!bad, bad);
});

/** The learning mix with one round, ready in front of its master test; wins: how many were won before at this level. */
async function begin(key, level, wins = 0) {
  await page.evaluate(() => { window.game.current.__old = true; });
  await page.evaluate(([key, k, wins]) => { const g = window.game; if (g.solo) { g.roster.progress.school ||= {}; g.roster.progress.school.wins = { [k]: wins }; } g.startGame('learnmix', { rounds: [key], school: key }); }, [key, key + level, wins]);
  await page.waitForFunction(() => window.game.current?.pickLevels && !window.game.current.__old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(([level]) => {
    const k = window.game.current;
    for (const p of k.players) { p.eduLevel = level; k.scores.get(p).push(4); }
    k.pickLevels = null; k.game.ui.center.innerHTML = ''; k.round.prepare(); k.quickHowTo = true; k.nextRound();
    k.panelEl?.remove(); k.panelEl = null; k.state = 'play'; k.round.start();
  }, [level]);
}

/**
 * Play the master test to its end with a player who knows the answer and walks, or with random keys (seed). Only what a
 * player can do is used: the stick and jump.
 */
const act = (seed = 0) => page.evaluate(async (seed) => {
  const { rhymes } = await import('/src/scenes/learn/rimord.js'), { waysToBuy } = await import('/src/scenes/learn/market.js'), { minutesOf, wayTo } = await import('/src/scenes/learn/clocktower.js');
  const k = window.game.current, F = k.finale, dt = 1 / 30, key = F.constructor.key;
  let s = seed * 7919 + 1, mt = 0, mx = 0, my = 0, t = 0, wait = 0;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const real = k.input.bind(k);
  k.input = (p) => {
    const I = { ...real(p), x: 0, y: 0, stepX: 0, stepY: 0, aPressed: false }, e = F.ents.find((o) => o.p === p);
    if (!F.live) return I;
    if (seed) { if ((mt -= dt) <= 0) { mt = 0.3 + rnd() * 0.9; const a = rnd() * 6.28; mx = Math.cos(a); my = Math.sin(a); } I.x = mx; I.y = my; I.aPressed = rnd() < 0.05; return I; }
    const go = (x, z, v = 1) => { const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1; I.x = (dx / d) * v * Math.min(1, d * 1.5); I.y = (-dz / d) * v * Math.min(1, d * 1.5); return d; };
    if (key === 'klokka') {
      if (F.flashT > 0) return I;
      const T = F.truls;
      if (T.state === 'push') { go(T.x, T.z); return I; }
      const way = wayTo(F.min, minutesOf(F.task.h, F.task.m)), hand = (F.min / 60) * Math.PI * 2, off = Math.abs(way);
      if (off < 2) { if ((wait += dt) > 0.4) { I.aPressed = true; wait = 0; } return I; }
      wait = 0;
      const side = way > 0 ? -1 : 1, phi = Math.atan2(e.x, -e.z), rel = Math.atan2(Math.sin(phi - hand), Math.cos(phi - hand)), R = Math.hypot(e.x, e.z);
      const right = Math.sign(rel) === side && Math.abs(rel) < 2.4;
      if (!right) { const a = Math.abs(rel) < 2.4 && R < 6.4 ? phi : phi + side * 0.35; go(Math.sin(a) * 7, -Math.cos(a) * 7); return I; } // round the tip of the hand
      if (R > 6.1) { const a = hand + side * 0.7; go(Math.sin(a) * 3.6, -Math.cos(a) * 3.6); return I; }
      go(Math.sin(phi - side * 0.4) * 3.6, -Math.cos(phi - side * 0.4) * 3.6);
      const l = Math.hypot(I.x, I.y) || 1, v = off < 6 ? 0.35 : 1;
      I.x = (I.x / l) * v; I.y = (I.y / l) * v;
      return I;
    }
    if (key === 'penger') {
      if (F.pause) return I;
      const st = F.stalls.find((q) => { const h = { ...F.got }; for (const [n, c] of Object.entries(q.offer.items)) h[n] = (h[n] || 0) + c; return Object.keys(q.offer.items).some((n) => (F.got[n] || 0) < (F.trip.need[n] || 0)) && (waysToBuy(F.trip.need, F.trip.offers, h)[0] ?? 1e9) + q.offer.price <= F.purse; });
      const tz = st.z + 1.9, round = Math.abs(st.x) > 6 && Math.abs(st.x - e.x) < 12 && ((e.z - 1) * (tz - 1) < 0 || Math.abs(e.z - 1) < 1.4) && !(st.z === 1 && e.z > 2.3) && !(st.z < 0 && e.z < -0.4);
      const gx = round ? Math.sign(st.x) * 6 : st.x, d = go(gx, round && Math.abs(e.x - gx) > 0.5 ? e.z : tz);
      if (Math.abs(e.x) < 1.8 && Math.abs(e.z + 0.6) < 1.9 && Math.abs(gx - e.x) > 0.6) { I.x = Math.sign(gx - e.x); if (Math.abs(e.z + 0.6) < 1.7) I.y = -Math.sign(e.z + 0.6 || 1); } // round the basket
      if (d < 0.5 && !round) I.aPressed = true;
      return I;
    }
    if (F.pause || e.hop || e.over || e.wet > 0) return I;
    const row = F.rows[e.row + 1];
    if (!row) { I.aPressed = true; return I; }
    const q = row.filter((o) => !o.gone && rhymes(o.word, F.word)).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0], dx = q.x - e.x;
    if (e.row < 0) { if (Math.abs(dx) > 0.6) I.x = Math.sign(dx); } else if (Math.abs(dx) > 1) I.x = Math.sign(dx); else I.y = 1;
    if (F.target(e) === q) I.aPressed = true;
    return I;
  };
  while (k.state === 'play' && t < 220) { k.baseUpdate(dt); k.update(dt); t += dt; }
  k.input = real;
  return { won: F.won, step: F.step, hearts: F.hearts, left: Math.round(F.timeLeft), t: Math.round(t), state: k.state, why: F.why, grade: F.grade, stars: window.game.roster.stars, wins: window.game.roster.progress.school?.wins, title: document.querySelector('.results-title')?.textContent, sub: document.querySelector('.results-sub')?.textContent };
}, seed);

for (const key of Object.keys(FILES)) {
  await test(`${key}: a player who knows wins at every level and grade, in time`, async () => {
    for (const level of [0, 1, 2]) for (const wins of [0, 1, 2]) {
      await begin(key, level, wins);
      const s0 = await page.evaluate(() => window.game.roster.stars);
      const r = await act();
      assert(r.won && r.grade === wins + 1 && r.state === 'results' && r.stars === s0 + 5, `level ${level}: ${JSON.stringify(r)}`);
      assert(r.wins[key + level] === wins + 1 && /bestått!/.test(r.title), JSON.stringify(r));
    }
  });

  await test(`${key}: random buttons do not pass it; a loss says why, takes no grade, and gives no stars here`, async () => {
    let won = 0;
    for (let seed = 1; seed <= 5; seed++) {
      await begin(key, seed % 3, 1);
      const s0 = await page.evaluate(() => window.game.roster.stars);
      const r = await act(seed);
      if (r.won) { won++; continue; }
      assert(r.state === 'results' && r.stars === s0 && r.wins[key + (seed % 3)] === 1, JSON.stringify(r));
      assert(r.why && r.sub.includes(r.why) && /Ikke bestått/.test(r.title), JSON.stringify(r));
      assert(await page.locator('.results .crown-badge').count() === 0, 'a star on the card after a loss');
      if (seed === 5) await shot(page, `master-lost-${key}`);
    }
    assert(won <= 1, `${won} of 5 won with random buttons`); // (measured: 0-2 in 20 here, so one may be luck)
  });
}

await test('the clock: the long hand is pushed, the short one follows, and a stroke before anybody moved it costs nothing', async () => {
  await begin('klokka', 0);
  const r = await page.evaluate(() => {
    const k = window.game.current, F = k.finale, e = F.ents[0], out = {};
    F.ring(e);
    out.free = F.hearts;
    const a0 = F.min, h0 = F.short.rotation.y;
    // walk into the hand from the side before it: it turns clockwise, later
    const a = (F.min / 60) * Math.PI * 2 - 0.6;
    e.x = Math.sin(a) * 4; e.z = -Math.cos(a) * 4;
    k.input = () => { const f = Math.atan2(e.x, -e.z) + 0.4; const dx = Math.sin(f) * 4 - e.x, dz = -Math.cos(f) * 4 - e.z, d = Math.hypot(dx, dz) || 1; return { x: dx / d, y: -dz / d, stepX: 0, stepY: 0 }; };
    for (let i = 0; i < 30; i++) F.update(1 / 30, true);
    out.later = F.min - a0; out.short = h0 - F.short.rotation.y;
    out.side = Math.hypot(e.x, e.z) > 1;
    F.min = 200; F.touched = true; F.task = { h: 4, m: 30, d: 0, text: 'halv fem', say: '' };
    F.cool = 0; F.ring(e);
    out.hearts = F.hearts; out.says = e.flash; out.task = F.task.text; out.step = F.step;
    return out;
  });
  assert(r.free === 3 && r.later > 3 && Math.abs(r.short - (r.later / 720) * Math.PI * 2) < 1e-6 && r.side, JSON.stringify(r));
  assert(r.hearts === 2 && r.step === 0 && r.task === 'halv fem' && /ti på halv fire/.test(r.says), JSON.stringify(r));
});

await test('the shopping trip: money that is gone is gone; then the same trip again with a full purse', async () => {
  await begin('penger', 1);
  const r = await page.evaluate(async () => {
    const { waysToBuy } = await import('/src/scenes/learn/market.js');
    const k = window.game.current, F = k.finale, e = F.ents[0];
    const trip = JSON.stringify(F.trip);
    const dear = F.stalls.find((s) => { const h = { ...s.offer.items }; return (waysToBuy(F.trip.need, F.trip.offers, h)[0] ?? 1e9) + s.offer.price > F.trip.purse && s.offer.price <= F.purse; });
    F.buy(e, dear);
    const after = { hearts: F.hearts, purse: F.purse, says: F.flash };
    for (let i = 0; i < 120; i++) { k.baseUpdate(1 / 30); F.update(1 / 30, true); }
    return { ...after, again: F.purse === F.trip.purse && JSON.stringify(F.trip) === trip && !Object.keys(F.got).length, step: F.step, pause: F.pause };
  });
  assert(r.hearts === 2 && /rakk ikke/.test(r.says) && r.again && r.step === 0 && !r.pause, JSON.stringify(r));
});

await test('the river: a raft that does not rhyme is gone, you are back where you hopped from; a sunk raft comes up again', async () => {
  await begin('rimord', 0);
  const r = await page.evaluate(async () => {
    const { rhymes } = await import('/src/scenes/learn/rimord.js');
    const k = window.game.current, F = k.finale, e = F.ents[0], run = (n) => { for (let i = 0; i < n; i++) { k.baseUpdate(1 / 30); F.update(1 / 30, true); } };
    k.input = () => ({ x: 0, y: 0, stepX: 0, stepY: 0 });
    const bad = F.rows[0].find((q) => !rhymes(q.word, F.word)), good = F.rows[0].find((q) => rhymes(q.word, F.word));
    F.land(e, bad); const h1 = F.hearts; run(45);
    const back = e.row === -1 && bad.gone;
    F.land(e, good); const on = e.row === 0;
    run(Math.ceil(F.sinkTime * 30) + 2); const h2 = F.hearts; run(45);
    return { h1, back, on, h2, still: e.row === 0 && !good.gone && e.t < 2, live: F.live };
  });
  assert(r.h1 === 2 && r.back && r.on && r.h2 === 1 && r.still && r.live, JSON.stringify(r));
});

await test('after a loss, jump tries the same test again at once, and back goes home', async () => {
  await begin('klokka', 0);
  await page.evaluate(() => { const F = window.game.current.finale; F.hearts = 1; F.wrong('Slik var det.'); });
  await sim(page, 5);
  const lost = await page.evaluate(() => ({ state: window.game.current.state, foot: document.querySelector('.results-footer')?.textContent }));
  assert(lost.state === 'results' && /prøv mesterprøven en gang til/.test(lost.foot), JSON.stringify(lost));
  await page.evaluate(() => { window.__lost = window.game.current.finale; });
  await press(page, 'Space');
  await page.waitForFunction(() => window.game.current.finale !== window.__lost && window.game.current.state === 'howto', null, { timeout: 20000 });
  for (let i = 0; i < 60 && (await page.evaluate(() => window.game.current.state)) !== 'play'; i++) { await press(page, 'Space'); await sim(page, 0.3); await page.waitForTimeout(60); }
  const r = await page.evaluate(() => { const F = window.game.current.finale; return { key: F.constructor.key, hearts: F.hearts, live: F.live, state: window.game.current.state, card: !!document.querySelector('.ui-bar .edu-card.boss'), panels: document.querySelectorAll('.panel').length }; });
  assert(r.key === 'klokka' && r.hearts === 3 && r.live && r.state === 'play' && r.card && !r.panels, JSON.stringify(r));
  await page.evaluate(() => { const F = window.game.current.finale; F.hearts = 1; F.wrong('Slik var det.'); });
  await sim(page, 5);
  await press(page, 'KeyE');
  await page.waitForFunction(() => window.game.current.constructor.name === 'SoloIslandScene' && !window.game.switching, null, { timeout: 30000 });
});

await test('with real keys: after the round\'s score comes the master test with its own card; an older save without wins starts at the first', async () => {
  await page.evaluate(() => { const g = window.game; g.current.__old = true; g.roster.progress.school = { levels: { klokka: 1 }, plays: { klokka: 3 }, best: { klokka: 9 } }; g.startGame('learnmix', { rounds: ['klokka'], school: 'klokka' }); });
  await page.waitForFunction(() => window.game.current?.pickLevels && !window.game.current.__old && !window.game.switching, null, { timeout: 60000 });
  await press(page, 'Space');
  for (let i = 0; i < 400; i++) {
    const s = await page.evaluate(() => { const k = window.game.current; if (window.game.tutorialCard) window.game.tutorialCard.answer('skip'); if (k.state === 'play' && !k.finale) k.round.timeLeft = Math.min(k.round.timeLeft, 0.2); return k.state + (k.finale ? '!' : ''); });
    if (s === 'play!') break;
    if (s === 'howto!' && i % 2) await shot(page, 'master-card');
    if (/howto|scores/.test(s)) await press(page, 'Space');
    await sim(page, 0.4);
    await page.waitForTimeout(40);
  }
  const r = await page.evaluate(() => { const k = window.game.current; return { state: k.state, title: k.finale?.title, grade: k.finale?.grade, level: k.players[0].eduLevel, pill: document.querySelector('.ui-top').textContent, card: document.querySelector('.ui-bar .edu-card.boss')?.textContent }; });
  assert(r.state === 'play' && r.title === 'Tårnklokka' && r.grade === 1 && r.level === 1 && /Mesterprøve 1 av 3/.test(r.pill) && /Klokka skal være/.test(r.card), JSON.stringify(r));
});

await test('Læringsmiks takes the three tests in turn, and the school house shows the ones passed', async () => {
  const r = await page.evaluate(async () => {
    const { LearnMixScene } = await import('/src/scenes/learnmix.js');
    const g = window.game, keys = [];
    for (let i = 0; i < 4; i++) { g.roster.progress.school = { plays: { learnmix: i }, levels: {}, best: {} }; keys.push(LearnMixScene.prototype.pickFinale.call({ game: g, schoolId: 'learnmix', order: ['klokka', 'penger', 'rimord'].map((key) => ({ key })) }).key); }
    return keys.join(' ');
  });
  assert(r === 'klokka penger rimord klokka', r);
  await soloIsland(page);
  const stars = await page.evaluate(() => {
    const I = window.game.current;
    I.game.roster.progress.school = { plays: { penger: 2 }, levels: { penger: 1 }, best: {}, wins: { penger1: 2, penger0: 3 } };
    I.school.open();
    const out = [...document.querySelectorAll('.isl-row.school .tests')].map((el) => el.querySelectorAll('.on').length).join(' ');
    return out;
  });
  await shot(page, 'master-school');
  await page.evaluate(() => window.game.current.school.close());
  assert(stars === '0 2 0', stars);
});

await test('Quizløpet in the school house: six of eight right passes and gives stars, five does not', async () => {
  const out = [];
  for (const right of [6, 5]) {
    await page.evaluate(() => { window.game.current.__old = true; window.game.startGame('party', { rounds: ['quiz'], size: 1, school: 'quiz' }); });
    await page.waitForFunction(() => window.game.current?.key === 'party' && !window.game.current.__old && window.game.current.round && !window.game.switching, null, { timeout: 60000 });
    out.push(await page.evaluate((right) => {
      const k = window.game.current, r = k.round, s0 = window.game.roster.stars;
      if (window.game.tutorialCard) window.game.tutorialCard.answer('skip');
      k.panelEl?.remove(); k.panelEl = null; k.state = 'play';
      r.mode = 'classic'; r.buildQuestions('classic'); r.qi = 0; r.ents[0].correct = right;
      const pill = k.quizPill(r);
      k.roundOver(); k.nextRound();
      return { pill, title: document.querySelector('.results:last-child .results-title')?.textContent, value: document.querySelector('.results:last-child .result-value')?.textContent, stars: window.game.roster.stars - s0, best: window.game.roster.progress.school.best.quiz };
    }, right));
  }
  assert(/6 to pass/.test(out[0].pill) && out[0].title === 'Quiz passed!' && out[0].value === '6 / 8' && out[0].stars === 5, JSON.stringify(out));
  assert(out[1].title === 'Not passed yet' && out[1].stars === 0 && out[1].best === 6, JSON.stringify(out));
});

await test('four on the shared island: everybody has to get over the river, one more heart, and three stars for trying', async () => {
  await hub(page, 4);
  await begin('rimord', 0);
  const r = await page.evaluate(() => {
    const F = window.game.current.finale;
    return { hearts: F.hearts, players: F.ents.length, badge: window.game.current.roundLabel() };
  });
  assert(r.hearts === 4 && r.players === 4 && /1 av 3/.test(r.badge), JSON.stringify(r));
  const w = await act();
  assert(w.won && w.step === 3, JSON.stringify(w));
  await shot(page, 'master-four');
  await begin('klokka', 0);
  const s0 = await page.evaluate(() => window.game.roster.stars);
  const l = await act(3);
  assert(!l.won && l.stars === s0 + 3, JSON.stringify(l));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
