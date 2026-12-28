// Post between the children on one device (core/post.js, solo/post.js): written at the mailbox with real keys, no typing; it
// lands in the other child's mailbox, gifts leave one bag and arrive in the other, and a beaten challenge sends word back.
import { open, close, startIsland, island, sim, at, test, assert, done, press } from '../lively/helper.mjs';
import { tp, toWalk, useText, use, rawKeys } from './isl.mjs';

const page = await open();
const T = at(2026, 11, 18, 11), DIR = process.env.SHOTS_DIR;
const shot = async (n) => { if (!DIR) return; await page.waitForTimeout(500); await page.screenshot({ path: `${DIR}/post-${n}.png` }); };
const ids = {};
const born = async (name, save) => { await startIsland(page, { time: T, name, save }); ids[name] = await page.evaluate(() => window.__testProfile.id); await toWalk(page); };
const home = async (name) => {
  await page.evaluate(async (id) => { window.__old = window.game.current; const P = await import('/src/core/profiles.js'); window.game.enterSolo(P.getProfile(id), 'kb0', { place: 'island' }); }, ids[name]);
  await page.waitForFunction(() => window.game.current !== window.__old && window.game.current?.constructor?.name === 'SoloIslandScene' && !window.game.switching && window.game.current.player);
  await sim(page, 2); await toWalk(page);
};
const MB = await page.evaluate(async () => (await import('/src/scenes/solo/map.js')).MAILBOX);
const toBox = async () => { await tp(page, MB.x, MB.z + 1.1, 0, -1); return useText(page); };
const view = () => island(page, (I) => ({ mode: I.mode, view: I.post.view, i: I.post.i, on: I.hud.panel.querySelector('.on')?.textContent, n: I.post.list?.length }));
/** Walk the cursor to the cell with this text, as a child would. */
async function cursor(text) {
  for (let k = 0; k < 40; k++) {
    const r = await island(page, (I, S, G, text) => {
      const P = I.post, want = P.list.findIndex((c) => (c.say || '').includes(text)), cols = P.view === 'to' ? 5 : P.view === 'words' ? 2 : 4;
      if (want < 0) return { none: P.list.map((c) => c.say) };
      if (want === P.i) return { there: true };
      for (const [key, dx, dy] of [['KeyD', 1, 0], ['KeyA', -1, 0], ['KeyS', 0, 1], ['KeyW', 0, -1]]) { const keep = [P.i, P.col], q = P.step(dx, dy, cols); [P.i, P.col] = keep; if (q === want) return { key }; }
      const row = (i) => P.list.slice(0, i).reduce((a, c) => a + (c.wide ? cols : 1), 0) / cols | 0;
      return { key: row(want) > row(P.i) ? 'KeyS' : row(want) < row(P.i) ? 'KeyW' : want > P.i ? 'KeyD' : 'KeyA' };
    }, text);
    assert(!r.none, `no "${text}" in ${JSON.stringify(r.none)}`);
    if (r.there) return;
    await press(page, r.key); await sim(page, 0.1);
  }
  assert(false, `the cursor never came to "${text}"`);
}
const pick = async (text) => { await cursor(text); await sim(page, 0.25); await press(page, 'KeyE'); await sim(page, 0.3); };

await test('alone on the device: the mailbox has nobody to write to, and nothing is said about post', async () => {
  await born('Ola', (S) => { S.inv.push({ id: 'radish', n: 4, slot: 1 }); S.sea.caught = 12; });
  assert(!/letter/i.test(await toBox()) || await island(page, (I, S) => S.mail.length > 0), await useText(page));
  assert(await island(page, (I, S) => !S.mail.some((m) => m.id === 'postHello')), 'no word about post');
});

await test('with another child: Grumbleton tells about the post once, then the mailbox offers to write', async () => {
  await born('Kari', (S) => { S.inv.push({ id: 'radish', n: 4, slot: 1 }); S.sea.caught = 12; S.npcs.hazel = { pts: 2000, talkAt: 0, giftAt: 0, ev: 9, q: 9, met: true }; });
  await page.evaluate(() => { const g = window.game; (g.roster.progress.arcade ||= {}).best = { snake: 9, blocks: 3 }; g.roster.progress.arcade.plays = { snake: 5 }; g.roster.progress.arcade.at = { snake: 5, blocks: 4 }; g.roster.save(); });
  assert(await island(page, (I, S) => S.mail.filter((m) => m.id === 'postHello').length) === 1, 'told');
  while (await island(page, (I, S) => S.mail.length)) { await toBox(); await use(page, 0.8); await shot('hello'); await press(page, 'KeyE'); await sim(page, 0.8); }
  await toWalk(page);
  assert(/write a letter/.test(await toBox()), await useText(page));
});

await test('a letter with words, news, and radishes: no typing, true news, and the bag gives what is sent', async () => {
  await use(page, 0.4); await shot('to');
  assert((await view()).view === 'to', JSON.stringify(await view()));
  await pick('Ola');
  const lines = await island(page, (I) => I.post.list.map((c) => c.say));
  assert(lines.some((l) => /caught 12 fish/.test(l)) && lines.some((l) => /Hazel/.test(l)) && lines.some((l) => /Wiggle Worm/.test(l)), lines.join(' | '));
  await cursor('Next'); await press(page, 'KeyE'); await sim(page, 0.3);
  assert((await view()).view === 'words', 'nothing said yet: no next');
  await pick('thinking of you'); await pick('12 fish'); await pick('just because'); await pick('Sleep well');
  assert(await island(page, (I) => I.post.draft.lines.length) === 3, 'three at most');
  await shot('words');
  assert(!(await rawKeys(page)).length, 'raw keys');
  await pick('Next'); await pick('radish'); await press(page, 'KeyE'); await sim(page, 0.3);
  await shot('with');
  await pick('Send');
  const r = await island(page, (I, S) => ({ mode: I.mode, left: S.inv.find((x) => x.id === 'radish')?.n }));
  assert(r.mode === 'walk' && r.left === 2, JSON.stringify(r));
});

await test('a challenge, and never more than five unopened letters from one child', async () => {
  await sim(page, 0.5); await toBox(); await use(page, 0.4); await pick('Ola'); await pick('Good luck'); await pick('Next');
  await pick('Wiggle Worm, 9'); await shot('dare'); await pick('Send');
  assert(await page.evaluate((id) => JSON.parse(localStorage.getItem(`couch-party.solo.${id}`)).progress.post.in.length, ids.Ola) === 2, 'two on the way');
  for (let i = 0; i < 4; i++) { await toWalk(page); await toBox(); await use(page, 0.4); await pick('Ola'); await pick('Good luck'); await pick('Next'); await pick('Send'); }
  assert(await page.evaluate((id) => JSON.parse(localStorage.getItem(`couch-party.solo.${id}`)).progress.post.in.length, ids.Ola) === 5, 'five at most');
  for (let i = 0; i < 3 && (await island(page, (I) => I.mode)) !== 'walk'; i++) { await press(page, 'KeyQ'); await sim(page, 0.4); }
  assert(await island(page, (I) => I.mode) === 'walk', 'the way back out');
});

await test('the other child finds the letters: reads, gets the radishes, keeps them, and the challenge is on the list', async () => {
  await page.evaluate((id) => { const k = `couch-party.solo.${id}`, s = JSON.parse(localStorage.getItem(k)); s.progress.post.in.length = 2; localStorage.setItem(k, JSON.stringify(s)); }, ids.Ola); // (two are enough to read)
  await home('Ola');
  assert(await island(page, (I, S) => S.mail.filter((m) => m.post).length) === 2, 'in the mailbox');
  await island(page, (I, S) => { S.mail = S.mail.filter((m) => m.post); }); // (the villagers' letters another time)
  const had = await island(page, (I, S) => S.inv.find((x) => x.id === 'radish')?.n || 0);
  if (await island(page, (I) => I.mode) === 'walk') { await toBox(); await use(page, 0.6); }
  await shot('read');
  const txt = await island(page, (I) => I.hud.panel.textContent);
  assert(/Kari/.test(txt) && /12 fish/.test(txt) && /2 × radish/i.test(txt), txt);
  await press(page, 'KeyE'); await sim(page, 0.8);
  assert(await island(page, (I, S) => S.inv.find((x) => x.id === 'radish')?.n) === had + 2, 'the radishes');
  if (await island(page, (I) => I.mode) === 'walk') { await toBox(); await use(page, 0.6); }
  await shot('read2');
  assert(/Can you beat it/.test(await island(page, (I) => I.hud.panel.textContent)), 'the challenge');
  await press(page, 'KeyE'); await sim(page, 0.8);
  const tasks = await island(page, (I) => I.allTasks().join(' | '));
  assert(/Beat Kari in Wiggle Worm: more than 9/.test(tasks), tasks);
  assert(await island(page, (I) => I.post.P.got.length) === 2, 'kept');
});

await test('the challenge beaten in the arcade: word goes back by itself, once; a lower score sends nothing', async () => {
  const play = (n) => page.evaluate(async (n) => { const A = await import('/src/scenes/arcade/runner.js'); const names = []; const fake = { game: window.game, key: 'snake' }; const toast = window.game.ui.toast; window.game.ui.toast = (x) => names.push(x); (A.ArcadeRunner || Object.values(A).find((c) => c.prototype?.answerDares)).prototype.answerDares.call(fake, n); window.game.ui.toast = toast; return names; }, n);
  assert((await play(9)).length === 0, 'as good is not better');
  const said = await play(14); assert(said.length === 1 && /Kari/.test(said[0]), JSON.stringify(said));
  assert((await play(20)).length === 0, 'once');
  await home('Kari');
  await island(page, (I, S) => { S.mail = S.mail.filter((m) => m.post); }); // (the villagers' letters another time)
  await toBox(); await use(page, 0.6); await shot('won');
  const txt = await island(page, (I) => I.hud.panel.textContent);
  assert(/You had 9\. I got 14/.test(txt), txt);
  await press(page, 'KeyD'); await sim(page, 0.4); await press(page, 'KeyE'); await sim(page, 0.4);
  const v = await view(); assert(v.view === 'words' && await island(page, (I) => I.post.draft.to) === ids.Ola, `write back at once: ${JSON.stringify(v)}`);
  await press(page, 'KeyQ'); await sim(page, 0.3); await pick('Old letters'); await shot('old');
  assert((await view()).view === 'old', 'the old letters');
});

await test('nobody can change anything on another island: only the post is written there', async () => {
  const keys = await page.evaluate(async (id) => { const k = `couch-party.solo.${id}`, before = JSON.parse(localStorage.getItem(k)).progress; const { sendPost } = await import('/src/core/post.js'); sendPost(window.game.roster, window.game.solo.profile, id, { lines: [{ k: 'hi' }] }); const after = JSON.parse(localStorage.getItem(k)).progress; return Object.keys(after).filter((q) => JSON.stringify(after[q]) !== JSON.stringify(before[q])); }, ids.Ola);
  assert(keys.join() === 'post', keys.join());
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 3).join('\n')); });
await close(page);
done();
