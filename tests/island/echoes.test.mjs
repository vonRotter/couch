// Echo Runes with Wizard Wendeline (src/scenes/solo/echoes.js): she draws, you draw it back from memory; longer, quicker, and
// mirrored; one second look; the star spell for seven arrows; coins once a day; the falling stars.
import { open, close, startIsland, island, sim, at, press, shot, test, assert, done } from '../lively/helper.mjs';
import { oddSave, standAt, talkThrough } from '../lba2/lba2.mjs';

const page = await open();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await startIsland(page, { time: at(2026, 11, 18, 11), save: oddSave({ school: 0 }) });
await island(page, (I) => { I.odd.wizard.W.lessons.rain = true; I.odd.wizard.W.tried.rain = true; I.odd.wizard.W.met = true; I.mode = 'walk'; });
await sim(page, 1.5);
await island(page, (I) => { if (I.mode === 'today') { I.hud.setPanel(null); I.mode = 'walk'; } });
await page.evaluate(() => {
  const I = window.game.current, E = I.odd.wizard.echoes, step = { up: { stepY: 1 }, down: { stepY: -1 }, left: { stepX: -1 }, right: { stepX: 1 } };
  window.T = { I, E, W: I.odd.wizard,
    go: (inp = {}) => E.update(inp, 1 / 30),
    /** Play until the length, right every time; then `slips` wrong arrows. Returns what happened. */
    play: (to, slips = 0) => {
      const out = { lens: [], mirrors: [], shows: [] };
      let show = 0;
      for (let i = 0; i < 40000 && E.run; i++) {
        const R = E.run;
        if (R.phase === 'show') show++;
        if (R.phase !== 'draw') { T.go(); continue; }
        if (!R.i && out.lens[out.lens.length - 1] !== R.len) { out.lens.push(R.len); out.mirrors.push(R.mirror); out.shows.push(show); }
        show = 0;
        if (R.len > to) { if (!slips--) return out; const right = R.mirror ? R.seq[R.len - 1] : R.seq[0]; T.go(step[right === 'up' ? 'down' : 'up']); continue; }
        T.go(step[R.mirror ? R.seq[R.len - 1 - R.i] : R.seq[R.i]]);
      }
      return out;
    } };
});

await test('for real: a talk with Wendeline ends in her question, and a yes shows the first rune; the stick draws it back', async () => {
  await standAt(page, -17.6, 28.4, [-1, 0]);
  await island(page, (I) => I.interactions().b.fn());
  await talkThrough(page, 0);
  const a = await island(page, (I) => ({ mode: I.mode, len: I.odd.wizard.echoes.run?.len, html: I.hud.panel.innerText }));
  assert(a.mode === 'spell' && a.len === 3 && /Echo Runes/.test(a.html) && /Watch the rune/.test(a.html), JSON.stringify(a));
  await press(page, 'KeyW'); // (pressing while she draws does nothing)
  await sim(page, 0.1);
  assert((await island(page, (I) => I.odd.wizard.echoes.run.second)) === true, 'too early is not a slip');
  await sim(page, 5, 0.05);
  const seq = await island(page, (I) => (I.odd.wizard.echoes.run.phase === 'draw' ? I.odd.wizard.echoes.run.seq : null));
  assert(seq?.length === 3, JSON.stringify(seq));
  await shot(page, 'echo-runes');
  for (const d of seq) { await press(page, { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }[d]); await sim(page, 0.1, 0.05); }
  const b = await island(page, (I) => { const R = I.odd.wizard.echoes.run; return { best: R.best, phase: R.phase }; });
  assert(b.best === 3 && b.phase === 'clean', JSON.stringify(b));
  await sim(page, 1.2, 0.05);
  await press(page, 'KeyQ');
  await sim(page, 0.3, 0.05);
  const c = await island(page, (I) => ({ mode: I.mode, run: !!I.odd.wizard.echoes.run }));
  assert(!c.run && c.mode !== 'spell', JSON.stringify(c));
  await talkThrough(page);
});

await test('one arrow longer each round, quicker, and mirrored at six and eight; a second look, then the end', async () => {
  const r = await page.evaluate(() => {
    T.E.start(); const a = T.play(9, 0), beat9 = T.E.beat;
    T.go({ stepX: 0 }); const R = T.E.run, bad = R.seq[0] === 'up' ? { stepY: -1 } : { stepY: 1 };
    T.E.run.mirror = false; T.go(bad); const second = { phase: T.E.run?.phase, second: T.E.run?.second, len: T.E.run?.len };
    for (let i = 0; i < 2000 && T.E.run.phase !== 'draw'; i++) T.go();
    T.go(bad); return { a, beat9, second, over: !T.E.run, best: T.E.E.best, mode: T.I.mode, star: T.W.W.lessons.star };
  });
  assert(r.a.lens.join() === '3,4,5,6,7,8,9,10' && r.a.mirrors.join() === 'false,false,false,true,false,true,false,true', JSON.stringify(r));
  assert(r.beat9 < 0.55 && r.second.phase === 'show' && r.second.second === false && r.second.len === 10 && r.over && r.best === 9 && r.mode === 'dialog' && r.star, JSON.stringify(r));
  await talkThrough(page);
});

await test('coins once a day; the star spell only from seven arrows', async () => {
  const r = await page.evaluate(() => {
    const S = T.I.save, one = (to) => { const c = S.coins; T.I.mode = 'walk'; T.E.start(); T.play(to, 2); T.I.dlg = null; T.I.hud.setDialog?.(null); T.I.mode = 'walk'; return S.coins - c; };
    T.W.W.lessons.star = false; T.E.E.day = ''; const a = one(6), s6 = !!T.W.W.lessons.star, b = one(7); return { a, s6, b, s7: !!T.W.W.lessons.star };
  });
  assert(r.a === 36 && !r.s6 && r.b === 0 && r.s7, JSON.stringify(r));
});

await test('the star spell: stars fall where you can walk, are caught by running to them, and fade if you do not', async () => {
  const r = await page.evaluate(() => {
    const { I, E } = T, P = I.player, S = I.save, out = {};
    const run = (chase) => {
      P.x = -17; P.z = 31; I.groundCheck(P, I.walkState); I.mode = 'walk'; E.rain(10); const c = S.coins; let far = 0, blocked = 0, got = 0; const seen = new Set();
      for (let i = 0; i < 60 * 30 && E.stars; i++) {
        const Q = E.stars; got = Q.got;
        for (const o of Q.list) if (!seen.has(o)) { seen.add(o); far = Math.max(far, Math.hypot(o.x - P.x, o.z - P.z)); if (I.map.overlap(o.x, o.z, 0.4, I.walkState) > 0) blocked++; }
        const o = chase && Q.list[0];
        if (o) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (d > 0.3) { P.x += ((o.x - P.x) / d) * 6.2 / 60; P.z += ((o.z - P.z) / d) * 6.2 / 60; } }
        E.updateStars(1 / 60);
      }
      return { coins: S.coins - c, far, blocked, n: seen.size, done: !E.stars };
    };
    out.chase = run(true); out.still = run(false); return out;
  });
  assert(r.chase.done && r.chase.n === 10 && r.chase.coins >= 32 && r.chase.far < 6.1 && r.chase.blocked === 0 && r.still.coins === 0 && r.still.done, JSON.stringify(r));
});

await test('a quick rune without a slip is perfect: more stars; a slip is not', async () => {
  const r = await page.evaluate(() => {
    const { I, W, E } = T, go = (slip, wait) => { E.clearStars(); I.mode = 'walk'; W.startRune('star'); for (let i = 0; i < 10; i++) W.updateRune({}, 0.05); if (slip) W.updateRune({ stepY: -1 }, 0.05); for (const s of [{ stepY: 1 }, { stepX: -1 }, { stepY: -1 }, { stepX: 1 }, { stepY: 1 }]) W.updateRune(s, wait); return E.stars?.n; };
    const out = [go(false, 0.2), go(true, 0.2), go(false, 1)]; E.clearStars(); return out;
  });
  assert(r.join() === '14,10,10', JSON.stringify(r));
});

await test('no errors', async () => { assert(!errors.length, errors.join(' | ')); });
await close(page);
done();
