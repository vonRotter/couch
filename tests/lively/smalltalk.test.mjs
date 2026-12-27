// Your part in the conversations (solo/smalltalk.js): they ask about you and remember, news you tell travels, and a
// disagreement waits for your word. Answers are given with real keys.
import { open, close, startIsland, setTime, sim, island, dismiss, press, test, assert, done, at, DAY } from './helper.mjs';
import { rawKeys } from '../island/isl.mjs';

const page = await open(), D0 = at(2026, 11, 18, 11), DIR = process.env.SHOTS_DIR;
const shot = async (n) => { if (!DIR) return; await page.waitForTimeout(500); await page.screenshot({ path: `${DIR}/talk-${n}.png` }); };
const dlg = () => island(page, (I) => (I.dlg ? { key: I.dlg.lines[I.dlg.i].key, choices: I.dlg.lines[I.dlg.i].choices?.map((c) => c.text ?? c), text: I.hud.dialog.textContent } : null));
const met = `(S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'mumble', 'hoot']) S.npcs[id] = { pts: 45, talkAt: 0, giftAt: 0, ev: 9, q: 9, met: true }; S.friends = { known: {}, told: { hazel: 9, rosa: 9, bram: 9, grumbleton: 9, pip: 9, mumble: 9, hoot: 9 } }; }`;
/** Only your part of the talk: today's task, invitations, dramas, and projects are other tests' business. */
const quiet = () => island(page, (I) => { I.play.askLine = I.play.offer = () => null; I.village.talk = I.events.talk = I.odd.talk = I.story.talk = () => false; I.play.talk = () => false; I.village.reactLine = () => null; I.asks.requestDue = () => false; I.seasons.festTalk = I.seasons.birthdayLine = () => null; I.seaTalk = () => null; I.save.mail = []; for (const n of I.npcs) { n.sleep = false; } });
const talk = (id) => island(page, (I, S, G, id) => { const n = I.npc(id), P = I.player; n.sleep = false; n.route = []; P.x = n.x + 0.9; P.z = n.z + 0.9; P.lx = undefined; I.mode = 'walk'; I.talkTo(n); }, id);
const day = async (k) => { await setTime(page, D0 + k * DAY); await sim(page, 1, 0.1); await dismiss(page, 8); await quiet(); };
/** Walk away without an answer (nothing told). */
const bye = () => island(page, (I) => { for (const n of I.npcs) n.talking = false; I.dlg = null; I.hud.setDialog(null); I.mode = 'walk'; });
/** Read on until something to answer (or the end): every line said. */
async function readOn() { const out = []; for (let i = 0; i < 8; i++) { const d = await dlg(); if (!d) return out; out.push(d); if (d.choices) return out; await sim(page, 0.3); await press(page, 'KeyE'); await sim(page, 0.1); } return out; }
const answer = async (i) => { await sim(page, 0.3); for (let k = 0; k < i; k++) { await press(page, 'KeyS'); await sim(page, 0.1); } await sim(page, 0.2); await press(page, 'KeyE'); await sim(page, 0.1); return dlg(); };

await test('a villager asks about you once, answers what you said, and comes back to it days later', async () => {
  await startIsland(page, { time: D0, name: 'Ola', save: met }); await dismiss(page); await quiet();
  await talk('grumbleton');
  let l = await readOn(); let d = l.at(-1);
  assert(d.key === 'sm.q.pirate' && d.choices.length === 3, JSON.stringify(l));
  await shot('ask');
  d = await answer(1); assert(d?.key === 'sm.r.pirate.1', JSON.stringify(d));
  await readOn();
  await talk('pip'); l = await readOn(); assert(!l.some((x) => x.key?.startsWith('sm.q.')), 'one question at most every other day'); await dismiss(page);
  await day(1); await talk('grumbleton'); l = await readOn(); assert(!l.some((x) => /sm\.[ql]\./.test(x.key)), `not yet: ${JSON.stringify(l)}`); await dismiss(page);
  await day(4); await talk('grumbleton'); l = await readOn();
  assert(l[0].key === 'sm.l.pirate.1' && /Stormy Sock/.test(l[0].text), JSON.stringify(l)); await shot('back'); await dismiss(page);
  await day(6); await talk('grumbleton'); l = await readOn(); assert(!l.some((x) => /pirate/.test(x.key)), 'said once'); await dismiss(page);
});

await test('news: you choose what to tell and whom, and it travels: grown, if Grumbleton had it', async () => {
  await startIsland(page, { time: D0, name: 'Kari', save: met }); await dismiss(page); await quiet();
  await island(page, (I, S) => { S.talk.askDi = 1e9; I.smalltalk.add('win', { what: '@game.kart', who: 'Ola' }); I.smalltalk.add('fish', { fish: '@isl.i.sardine' }); });
  await talk('grumbleton');
  let d = (await readOn()).at(-1);
  assert(/^sm\.ask/.test(d.key) && d.choices.length === 3 && /I won Kart Party together with Ola/.test(d.choices[0]), JSON.stringify(d));
  await shot('news');
  const p0 = await island(page, (I, S) => S.npcs.grumbleton.pts);
  d = await answer(0); assert(/^sm\.t\.grumbleton\.[01]$/.test(d.key), `he cares: ${JSON.stringify(d)}`); await readOn();
  assert(await island(page, (I, S) => S.npcs.grumbleton.pts) >= p0 + 4, 'closer');
  await talk('bram'); d = (await readOn()).at(-1); d = await answer(2); assert(!d, `nothing today ends the chat: ${JSON.stringify(d)}`); await dismiss(page);
  await talk('hoot'); let l = await readOn(); assert(!l.some((x) => /^sm\.[gx]/.test(x.key)), 'not the same day'); await bye();
  await day(1); await talk('hoot'); l = await readOn();
  assert(l[0].key === 'sm.x.win' && /a hundred pirates/.test(l[0].text) && /Ola/.test(l[0].text), JSON.stringify(l)); assert(!l.some((x) => x.choices?.some((c) => /Kart Party/.test(c))), 'he knows: no telling it again'); await shot('gossip'); await bye();
  await talk('rosa'); l = await readOn(); assert(!l.some((x) => /^sm\.[gx]\.win/.test(x.key)), 'heard from one, not from all'); await bye();
});

await test('true news only: a game won with another child, a building, and a high score come from the saves', async () => {
  const r = await page.evaluate(async () => {
    const g = window.game, I = g.current, { dayKey } = await import('/src/scenes/solo/calendar.js'); const { now } = await import('/src/scenes/solo/save.js');
    const d = dayKey(now()), k = 'couch-party.v1', s = JSON.parse(localStorage.getItem(k) || '{}');
    s.progress ||= {}; s.progress.place = { log: [{ d, k: 'win', what: 'hockey', who: ['Kari', 'Ola'] }, { d, k: 'win', what: 'football', who: ['Ola', 'Ida'] }, { d, k: 'built', what: 'tree', who: ['Kari', 'Ola'] }] }; localStorage.setItem(k, JSON.stringify(s));
    g.roster.progress.arcade = { best: { snake: 14 }, plays: { snake: 2 }, at: { snake: Date.now() } };
    I.save.talk.news = []; I.smalltalk.arrive(); const a = I.save.talk.news.map((n) => I.smalltalk.text('n', n)); I.save.talk.news = []; I.smalltalk.arrive(); return { a, again: I.save.talk.news.length };
  });
  assert(r.a.length === 3 && /Ice Hockey together with Ola/.test(r.a[0]) && /treehouse/.test(r.a[1]) && /14 in Wiggle Worm/.test(r.a[2]) && r.again === 0, JSON.stringify(r));
});

await test('a disagreement: two villagers stop and wait, you say what you think, and both answer', async () => {
  await startIsland(page, { time: D0, name: 'Ida', save: met }); await dismiss(page); await quiet();
  const start = () => island(page, (I) => {
    I.village.endChat(true); const a = I.npc('hazel'), b = I.npc('rosa'), P = I.player;
    for (const n of I.npcs) { n.route = []; if (n !== a && n !== b) n.x += 60; }
    Object.assign(a, { x: 6, z: 12, y: 0, sleep: false, inside: false }); Object.assign(b, { x: 7.4, z: 12, y: 0, sleep: false, inside: false }); P.x = 6.7; P.z = 14; P.lx = undefined; P.fx = 0; P.fz = -1;
    I.village.startChat({ tp: { ...I.smalltalk.debate(), id: 'debate:waffle', key: 'd.waffle', debate: 'waffle' }, a, b });
  });
  await start(); await sim(page, 9);
  assert(await island(page, (I) => I.village.chat?.phase) === 'ask', `waits: ${await island(page, (I) => I.village.chat?.phase)}`);
  const use = await island(page, (I) => I.interactions().b?.text); assert(/say what you think/.test(use), use);
  await shot('wait');
  await press(page, 'KeyE'); await sim(page, 0.4);
  assert((await dlg()).choices.length === 3, JSON.stringify(await dlg())); await shot('debate');
  let d = await answer(2); assert(d.key === 'sm.d.waffle.2.a' && /On top of/.test(d.text), JSON.stringify(d));
  const l = await readOn(); assert(l.at(-1).key === 'sm.d.waffle.2.b', JSON.stringify(l));
  await sim(page, 0.5);
  const s = await island(page, (I, S) => ({ said: S.talk.said.waffle?.c, chat: !!I.village.chat, busy: I.npc('hazel').busy, next: I.smalltalk.debate() }));
  assert(s.said === 2 && !s.chat && !s.busy && !s.next, JSON.stringify(s));
  // walking off costs nothing: they were heard, and it is not back tomorrow
  await island(page, (I, S) => { S.talk.said = {}; S.village.heard = []; }); await start(); await sim(page, 9); await island(page, (I) => { I.player.x = 6.7; I.player.z = 30; I.player.lx = undefined; }); await sim(page, 1);
  assert(await island(page, (I, S) => !I.village.chat && !Object.keys(S.talk.said).length && S.village.heard.length === 1 && !I.smalltalk.debate()), 'let go');
  // standing there without a word: they wait a while, then let it go
  await island(page, (I, S) => { S.village.heard = []; }); await start(); await sim(page, 34);
  assert(await island(page, (I, S) => !I.village.chat && /another day/.test(S.village.heard[0]?.texts.at(-1))), 'let go by themselves');
});

await test('every line of it in English and Norwegian fits what it needs (no raw keys, no empty holes)', async () => {
  const bad = await page.evaluate(async () => {
    const I18 = await import('/src/core/i18n.js'), M = await import('/src/scenes/solo/strings18.js'); const ST = window.game.current.smalltalk, out = []; const was = I18.getLang();
    const V = { win: { what: '@game.kart', who: 'Ola' }, built: { what: '@sm.b.tree' }, letter: { who: 'Ola' }, fish: { fish: '@isl.i.sardine' }, record: { game: '@game.snake', n: 14 }, harvest: {}, trophy: { item: '@isl.d.gnome' } };
    for (const lang of ['en', 'no']) { I18.setLang(lang); for (const [k, v] of Object.entries(V)) for (const kind of ['n', 'g', 'x']) { const s = ST.text(kind, { k, v }, { teller: '@isl.npc.hazel' }); if (/\{|@|^sm\./.test(s)) out.push(s); } if (M.DEBATES.length !== 8 || M.ASK_KEYS.length !== 10) out.push('count'); }
    I18.setLang(was); return out;
  });
  assert(!bad.length, bad.join(' | ')); assert(!(await rawKeys(page)).length, 'raw keys');
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 3).join('\n')); });
await close(page);
done();
