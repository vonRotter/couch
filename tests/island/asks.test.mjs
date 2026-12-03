// Villagers' asks (the owner's report after an autumn start: "I can't give Hazel a lettuce", "everyone is asking for
// radishes", "each character has like 4 things they want at the same time"), solo/asks.js:
// - seasons: a crop that cannot grow now is swapped, when the ask is given, for one that grows now and is worth about the
//   same; the swap is saved (it holds when the season turns) and an old save's open out-of-season request is fixed on load;
// - one ask per villager across the systems (story and farming steps, a social happening on its day, the request chain,
//   today's little task), and the task list and the "!" follow it; a new island's first requests come one a day;
// - spread: Rosa no longer asks for radishes; in the first two weeks no crop is asked by more than two villagers.
// Two simulated fortnights (an autumn and a spring start, an eager child who talks to everyone every day and brings what
// can be grown) print the radish numbers and the most asks one villager had at once.
import { open, close, startIsland, island, sim, at, setTime, test, assert, done, DAY, dismiss } from '../lively/helper.mjs';
import { rawKeys } from './isl.mjs';

const page = await open();
// calendar.js: one season a week; the week of Monday 2026-11-23 is autumn (then winter), 2026-11-09 spring (then summer)
const AUTUMN = at(2026, 11, 23, 9), SPRING = at(2026, 11, 9, 9);
const DAYS = 14;
const WHO = ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'mumble', 'hoot'];

/** Talk a dialog through in the page: the first answer, but "no" to games and gifts (they would leave the island). */
const THROUGH = `(I) => {
  for (let k = 0; k < 60 && I.dlg; k++) {
    const d = I.dlg, L = d.lines[d.i];
    if (L.choices) d.choice = /^(play\\.|isl\\.giftAsk|isl\\.tut\\.yes)/.test(L.key || '') || (L.choices[0] || '').startsWith('isl.tut.') ? L.choices.length - 1 : 0;
    d.t = 1;
    I.updateDialog({ aPressed: true }, 0);
  }
  if (I.mode !== 'walk' && !I.dlg) { I.hud.setPanel(null); I.mode = 'walk'; }
}`;

/** The asks open for each villager, read from each system's own state (works with or without solo/asks.js). */
const RAW = `(I, S, P, today) => {
  const out = {};
  for (const id of ${JSON.stringify(WHO)}) {
    const a = [];
    if (S.intro && S.tut >= 1 && S.tut <= 6 && id === 'hazel') a.push('steps');
    if (S.intro && S.tut === 7 && id === 'rosa') a.push('steps');
    const st = S.story, c = I.story.chapter;
    if (c && ((st.phase === 'ready' && c.opener === id) || (st.phase === 'report' && c.closer === id) || (st.phase === 'quest' && I.story.stageGoals().some((g) => !st.goals[g.id] && (g.talk === id || g.bring === id))))) a.push('story');
    if (I.village.hasNews(id) || I.odd.hasNews(id)) a.push('social');
    if (S.quests[id] && !(id === 'hazel' && S.quests[id].n === 0 && a.includes('steps'))) a.push('request');
    if (P.taskOn() === id && S.play?.day === today && (S.play.task === 1 || S.play.task === 2)) a.push('little');
    out[id] = a;
  }
  return out;
}`;

/**
 * A new island from its welcome (the child says "I know how to play"), then every day at noon: bring what each open
 * request needs (only crops that grow this season: the child cannot grow the others), fetch today's little thing, talk
 * to everyone. Returns a log of the asks given and the asks open after every talk.
 */
async function fortnight(start) {
  await startIsland(page, { time: start, intro: false, name: 'Asker' });
  await sim(page, 1.5);
  await island(page, (I, S, G, src) => (0, eval)(`(${src})`)(I), THROUGH);
  const log = await island(page, (I, S) => ({ born: S.born, tut: S.tut, hazel: S.quests.hazel }));
  log.days = [];
  for (let d = 0; d < DAYS; d++) {
    await setTime(page, start + d * DAY + 3 * 3600e3);
    await sim(page, 1.5, 0.1);
    const day = await page.evaluate(async ([WHO, THROUGH, RAW]) => {
      const I = window.game.current, S = I.save;
      const P = await import('/src/scenes/solo/play.js'), N = await import('/src/scenes/solo/npcs.js'), It = await import('/src/scenes/solo/items.js'), C = await import('/src/scenes/solo/calendar.js');
      const through = (0, eval)(`(${THROUGH})`), raw = (0, eval)(`(${RAW})`);
      if (I.mode !== 'walk') { I.hud.setPanel(null); I.mode = 'walk'; I.dlg = null; I.hud.setDialog(null); }
      const today = C.dayKey(), season = C.seasonOf();
      const out = { di: C.dayIndex() - S.born, season, given: [], samples: [], shown: [], bang: [] };
      const needOf = (id, q) => q.need || N.NPCS[id].quests[q.n].need || [];
      const snap = () => JSON.stringify(S.quests);
      const sample = () => {
        out.samples.push(raw(I, S, P, today));
        if (I.asks) out.shown.push(Object.fromEntries(WHO.map((id) => [id, I.asks.shown(id)])));
      };
      sample();
      out.bang = WHO.filter((id) => I.hasNews(id));
      for (const id of WHO) {
        const n = I.npc(id);
        if (!n || n.sleep) continue;
        // bring what the open request needs, if it can be grown now (or found)
        const q = S.quests[id];
        if (q) {
          const def = N.NPCS[id].quests[q.n];
          if (def.find) S.inv.push({ id: def.find, n: 1 });
          else for (const [it, k] of needOf(id, q)) if (!It.CROPS[it] || S.unlocks.greenhouse || It.inSeason(it, season)) S.inv.push({ id: it, n: k });
        }
        // today's little thing: fetched
        if (P.taskOn() === id && S.play?.day === today && S.play.task === 1 && I.play.thing) I.play.pickThing();
        I.selectItem('zipzap');
        const before = snap();
        n.talking = false;
        I.talkTo(n);
        through(I);
        for (let k = 0; k < 6 && I.dlg; k++) through(I);
        if (snap() !== before) for (const [qid, qq] of Object.entries(S.quests)) if (JSON.stringify(qq) !== JSON.stringify(JSON.parse(before)[qid])) out.given.push({ id: qid, n: qq.n, need: needOf(qid, qq) });
        n.talking = false;
        sample();
      }
      return out;
    }, [WHO, THROUGH, RAW]);
    await sim(page, 0.5, 0.1);
    log.days.push(day);
  }
  log.errors = [...page.errors];
  return log;
}

/** Numbers from a fortnight's log. */
function numbers(log) {
  let radish = 0, maxOpen = 0, maxShown = 0, worst = null;
  const askers = {}; // crop -> villagers who asked for it
  if (log.hazel) { radish += 1; askers.radish = new Set(['hazel']); } // (her radish job from the welcome)
  let maxAll = 0, shownAll = 0; // the most asks open (and shown) at once on the whole island
  for (const d of log.days) {
    for (const g of d.given) for (const [it, k] of g.need) { if (it === 'radish') radish += k; (askers[it] ||= new Set()).add(g.id); }
    for (const s of d.samples) maxAll = Math.max(maxAll, Object.values(s).reduce((x, a) => x + a.length, 0));
    for (const s of d.samples) for (const [id, a] of Object.entries(s)) if (a.length > maxOpen) { maxOpen = a.length; worst = `${id} on day ${d.di}: ${a.join(' + ')}`; }
    for (const s of d.shown) shownAll = Math.max(shownAll, Object.values(s).filter(Boolean).length);
    for (const s of d.shown) for (const a of Object.values(s)) maxShown = Math.max(maxShown, a ? (Array.isArray(a) ? a.length : 1) : 0);
  }
  const firsts = log.days.map((d) => d.given.filter((g) => g.n === 0).map((g) => g.id));
  return { radish, maxOpen, worst, maxShown, maxAll, shownAll, askers: Object.fromEntries(Object.entries(askers).map(([k, v]) => [k, [...v]])), firsts };
}

const runs = {};
await test('two simulated fortnights (autumn and spring starts): collect the asks', async () => {
  for (const [name, t0] of [['autumn', AUTUMN], ['spring', SPRING]]) {
    runs[name] = await fortnight(t0);
    const N = numbers(runs[name]);
    console.log(`   ${name} start: radishes asked ${N.radish}; most asks open for one villager at once ${N.maxOpen} (${N.worst}), shown at once ${N.maxShown}; most asks open on the island at once ${N.maxAll} (shown ${N.shownAll})`);
    console.log(`   ${name} start: first requests by day ${JSON.stringify(N.firsts)}; crops asked by ${JSON.stringify(N.askers)}`);
    assert(!runs[name].errors.length, runs[name].errors.join('\n'));
  }
});

await test('an autumn start never asks for lettuce outdoors; when the season turns the request follows what grows', async () => {
  const lettuce = (log) => log.days.flatMap((d) => d.given.filter((g) => g.need.some(([it]) => it === 'lettuce')).map((g) => `${g.id} day ${d.di} (${d.season})`));
  const autumnWeek = runs.autumn.days.filter((d) => d.season === 'autumn');
  const asked = lettuce({ days: autumnWeek });
  assert(!asked.length, `lettuce asked in autumn: ${asked.join(', ')}`);
  // Hazel's second request, given in autumn (lettuce swapped); in winter its stand-in stops growing and lettuce grows
  // again, so (with none of the stand-in in the bag) it asks for lettuce again (the owner: "swap when it can't grow")
  await startIsland(page, { time: AUTUMN, save: (S) => { S.npcs.hazel = { pts: 12, talkAt: 0, giftAt: 0, ev: 1, q: 1, met: true }; S.quests = {}; } });
  const r = await island(page, (I, S) => { const n = I.npc('hazel'); I.talkTo(n); for (let k = 0; k < 20 && I.dlg; k++) { I.dlg.t = 1; I.updateDialog({ aPressed: true }, 0); } return { q: S.quests.hazel, task: I.allTasks().find((x) => /Hazel/.test(x)) || '' }; });
  assert(r.q && r.q.n === 1 && r.q.need && !r.q.need.some(([it]) => it === 'lettuce'), `given in autumn: ${JSON.stringify(r)}`);
  assert(!/lettuce/i.test(r.task), r.task);
  await setTime(page, AUTUMN + 7 * DAY);
  await sim(page, 1.5, 0.1);
  const w = await island(page, (I, S) => ({ season: I.seasons.season, q: S.quests.hazel, task: I.allTasks().find((x) => /Hazel/.test(x)) || '' }));
  assert(w.season === 'winter' && JSON.stringify(w.q.need) === JSON.stringify([['carrot', 1], ['lettuce', 1]]), `winter: ${JSON.stringify({ w, was: r.q.need })}`);
});

await test('season turns: a request whose crop stops growing changes (worth about the same), unless the bag holds it; a toast says so', async () => {
  const give = (hold) => `(S) => { const qi = 1; S.npcs.rosa = { pts: 40, talkAt: 0, giftAt: 0, ev: 3, q: qi, met: true }; S.quests = { rosa: { n: qi, need: [['pumpkin', 1]] } }; ${hold ? "S.inv.push({ id: 'pumpkin', n: 1 });" : ''} }`;
  const qi = await page.evaluate(async () => { const N = await import('/src/scenes/solo/npcs.js'); return N.NPCS.rosa.quests.findIndex((q) => q.need?.some(([it]) => it === 'pumpkin')); });
  assert(qi === 1, 'Rosa\'s pumpkin request is her second ' + qi);
  // given in autumn; winter comes while you play
  await startIsland(page, { time: AUTUMN + 5 * DAY, save: give(false) });
  const a = await island(page, (I, S) => S.quests.rosa.need);
  assert(JSON.stringify(a) === JSON.stringify([['pumpkin', 1]]), 'autumn: a pumpkin ' + JSON.stringify(a));
  await page.evaluate(() => { const ui = window.game.ui, was = ui.toast.bind(ui); window.__toasts = []; ui.toast = (m, ...r) => { window.__toasts.push(String(m)); return was(m, ...r); }; });
  await setTime(page, AUTUMN + 7 * DAY);
  await sim(page, 1.5, 0.1);
  const toast = await page.evaluate(() => window.__toasts.find((x) => /New season!/.test(x)) || window.__toasts.join(' | '));
  let seen = false;
  for (let i = 0; i < 12 && !seen; i++) { await dismiss(page); seen = await page.evaluate(() => document.body.textContent.includes('New season!')); if (!seen) await sim(page, 0.5, 0.1); }
  assert(seen, 'the toast is on screen (once the new day\'s board is put away)');
  const w = await island(page, (I, S) => ({ need: S.quests.rosa.need, season: I.seasons.season, task: I.allTasks().find((x) => /Rosa/.test(x)) || '' }));
  const { CROPS } = await page.evaluate(async () => ({ CROPS: (await import('/src/scenes/solo/items.js')).CROPS }));
  const val = w.need.reduce((v, [it, k]) => v + CROPS[it].sell * k, 0);
  assert(w.season === 'winter' && !w.need.some(([it]) => it === 'pumpkin') && w.need.every(([it]) => CROPS[it].seasons.includes('winter')) && val >= 84 && val <= 174, 'winter: ' + JSON.stringify({ w, val }));
  assert(/Rosa/.test(toast) && /×/.test(toast), 'the toast: ' + toast);
  // the same, but a pumpkin waits in the bag: the request stays
  await startIsland(page, { time: AUTUMN + 5 * DAY, save: give(true) });
  await setTime(page, AUTUMN + 7 * DAY);
  await sim(page, 1.5, 0.1);
  const h = await island(page, (I, S) => S.quests.rosa.need);
  assert(JSON.stringify(h) === JSON.stringify([['pumpkin', 1]]), 'a pumpkin in the bag: the request stays ' + JSON.stringify(h));
});

await test('one open ask per villager over two simulated weeks (the task list and the "!" follow it)', async () => {
  for (const [name, log] of Object.entries(runs)) {
    const N = numbers(log);
    assert(log.days.every((d) => d.shown.length), `${name}: no per-villager asks (solo/asks.js)`);
    assert(N.maxShown <= 1, `${name}: shown at once ${N.maxShown}`);
    // never two given asks at once (a request and a little task), and nothing given behind a story step or farming step
    for (const d of log.days) for (const s of d.samples) for (const [id, a] of Object.entries(s)) {
      const given = a.filter((x) => x === 'request' || x === 'little');
      assert(given.length <= 1, `${name} day ${d.di}: ${id} has ${a.join(' + ')}`);
    }
  }
});

await test('a new island\'s first requests come one a day in the first week', async () => {
  for (const [name, log] of Object.entries(runs)) {
    const N = numbers(log);
    const week = N.firsts.slice(0, 7);
    // day 0: Hazel's radish job from the welcome; then at most one villager's first request a day
    assert(week.every((f) => f.length <= 1), `${name}: ${JSON.stringify(week)}`);
    assert(week.flat().length >= 4, `${name}: they still come: ${JSON.stringify(week)}`);
  }
});

await test('radishes: Mumble and Hazel\'s tutorial radish only; no crop asked by more than two villagers in two weeks', async () => {
  for (const [name, log] of Object.entries(runs)) {
    const N = numbers(log);
    assert(N.radish <= 4, `${name}: ${N.radish} radishes`);
    assert(!(N.askers.radish || []).includes('rosa'), `${name}: Rosa asked for radishes`);
    for (const [crop, who] of Object.entries(N.askers)) assert(who.length <= 2, `${name}: ${crop} asked by ${who.join(', ')}`);
  }
});

await test('an old save with an open lettuce request in autumn is fixed on load (and Hazel says the stand-in)', async () => {
  await startIsland(page, { time: AUTUMN + 2 * DAY, save: (S) => { S.npcs.hazel = { pts: 14, talkAt: 0, giftAt: 0, ev: 1, q: 1, met: true }; S.quests = { hazel: { n: 1 } }; } });
  const r = await island(page, (I, S) => ({ q: S.quests.hazel, task: I.allTasks().find((x) => /Hazel/.test(x)) || '' }));
  assert(r.q.need && r.q.need.some(([it]) => it === 'carrot') && !r.q.need.some(([it]) => it === 'lettuce'), JSON.stringify(r));
  assert(!/lettuce/i.test(r.task) && /carrot/i.test(r.task), r.task);
  const said = await island(page, (I, S) => {
    const n = I.npc('hazel'); const keys = [];
    I.talkTo(n);
    for (let k = 0; k < 20 && I.dlg; k++) { const L = I.dlg.lines[I.dlg.i]; keys.push(L.key); I.dlg.t = 1; I.updateDialog({ aPressed: true }, 0); }
    return { keys, text: document.body.innerText };
  });
  assert(said.keys.some((k) => /q2\.wait/.test(k)), JSON.stringify(said.keys));
  // the hand-in takes the stand-in
  const done2 = await island(page, (I, S) => {
    for (const [it, k] of S.quests.hazel.need) S.inv.push({ id: it, n: k });
    const n = I.npc('hazel'); n.talking = false; I.talkTo(n);
    for (let k = 0; k < 20 && I.dlg; k++) { I.dlg.t = 1; I.updateDialog({ aPressed: true }, 0); }
    return { q: S.quests.hazel || null, st: S.npcs.hazel.q };
  });
  assert(!done2.q && done2.st === 2, JSON.stringify(done2));
});

await test('the rule in the task list and the "!": a story step first, the request waits; a little task waits for a request', async () => {
  // Hazel has her salad request; the story's first chapter asks you to talk to her: one line, the story's
  await startIsland(page, { time: AUTUMN + 2 * DAY, save: (S) => {
    S.npcs.hazel = { pts: 14, talkAt: 0, giftAt: 0, ev: 1, q: 1, met: true }; S.npcs.bram = { pts: 25, talkAt: 0, giftAt: 0, ev: 1, q: 1, met: true };
    S.quests = { hazel: { n: 1, need: [['carrot', 1], ['beet', 1]] } };
    S.story = { ch: 1, phase: 'quest', stage: 0, goals: {}, asked: {}, crumbs: [], stairs: false, festDay: '', stars: {}, filterTold: false, topVisits: 0 };
  } });
  const a = await island(page, (I) => ({ tasks: I.allTasks(), shown: I.asks.shown('hazel') }));
  assert(a.shown === 'story' && !a.tasks.some((x) => /Bring Aunt Hazel/.test(x)) && a.tasks.some((x) => /📖/.test(x)), JSON.stringify(a));
  const b = await island(page, (I) => { const n = I.npc('hazel'); I.talkTo(n); for (let k = 0; k < 20 && I.dlg; k++) { I.dlg.t = 1; I.updateDialog({ aPressed: true }, 0); } return { tasks: I.allTasks(), shown: I.asks.shown('hazel') }; });
  assert(b.shown === 'request' && b.tasks.some((x) => /Bring Aunt Hazel/.test(x)), JSON.stringify(b));
  // today's little task belongs to a villager with an open request: no "!" for it, no ask, not in the list
  const c = await page.evaluate(async () => {
    const I = window.game.current, S = I.save, P = await import('/src/scenes/solo/play.js');
    const who = P.taskOn(), N = await import('/src/scenes/solo/npcs.js');
    const def = N.NPCS[who].quests;
    S.npcs[who] = { pts: 0, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true };
    if (who === 'hoot') return { skip: true };
    S.quests[who] = { n: 0 };
    S.play = null;
    const n = I.npc(who);
    const news = I.play.hasNews(who), line = I.play.askLine(n);
    const ok = { who, news, line: !!line, tasks: I.allTasks() };
    delete S.quests[who];
    S.npcs[who].q = def.length; // (nothing more to ask)
    ok.newsAfter = I.play.hasNews(who);
    return ok;
  });
  if (!c.skip) assert(!c.news && !c.line && c.newsAfter, JSON.stringify(c));
});

await test('Rosa asks for something in season (her lines say what), and no raw text keys in English and Norwegian', async () => {
  for (const [t0, season] of [[AUTUMN, 'autumn'], [SPRING, 'spring']]) {
    await startIsland(page, { time: t0, save: (S) => { S.npcs.rosa = { pts: 0, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true }; S.quests = {}; } });
    for (const lang of ['en', 'no']) {
      const r = await page.evaluate(async ([lang]) => {
        const i18n = await import('/src/core/i18n.js');
        i18n.setLang?.(lang);
        const I = window.game.current, S = I.save, n = I.npc('rosa'), texts = [];
        I.talkTo(n);
        for (let k = 0; k < 20 && I.dlg; k++) { const L = I.dlg.lines[I.dlg.i]; texts.push(I.hud.dialog.innerText || ''); I.dlg.t = 1; I.updateDialog({ aPressed: true }, 0); }
        if (I.mode !== 'walk') { I.hud.setPanel(null); I.mode = 'walk'; }
        return { q: S.quests.rosa, tasks: I.allTasks(), texts };
      }, [lang]);
      assert(r.q && r.q.need && !r.q.need.some(([it]) => it === 'radish'), `${season}: ${JSON.stringify(r.q)}`);
      if (season === 'spring') assert(r.q.need.some(([it]) => it === 'strawberry'), JSON.stringify(r.q));
      const raw = await rawKeys(page);
      assert(!raw.length, `${season} ${lang}: ${raw.join(', ')}`);
      assert(!r.tasks.join(' ').match(/\b(isl|vd)\.[a-z]+\.[a-z0-9.]+/), r.tasks.join(' | '));
      await page.evaluate(async () => { const i18n = await import('/src/core/i18n.js'); i18n.setLang?.('en'); });
      await island(page, (I, S) => { delete S.quests.rosa; S.npcs.rosa.q = 0; });
    }
  }
});

await test('a stand-in is worth about the same: more of a cheaper crop (a pumpkin in winter is 3 cabbages), said as "3 × cabbage"', async () => {
  const r = await page.evaluate(async () => {
    const A = await import('/src/scenes/solo/asks.js');
    const { CROPS } = await import('/src/scenes/solo/items.js');
    const S = { unlocks: {}, quests: {}, npcs: {} };
    const val = (need) => need.reduce((v, [it, k]) => v + CROPS[it].sell * k, 0);
    const out = [];
    for (const [need, season, gone] of [[[['pumpkin', 1]], 'winter', 'pumpkin'], [[['pumpkin', 1]], 'spring', 'pumpkin'], [[['carrot', 1], ['lettuce', 1]], 'autumn', 'lettuce'], [[['strawberry', 3]], 'winter', 'strawberry']]) {
      const got = A.seasonNeed(S, need, { season });
      out.push({ need, season, gone, got, before: val(need), after: val(got), list: A.askList(got) });
    }
    return out;
  });
  for (const x of r) assert(x.after >= x.before * 0.7 && x.after <= x.before * 1.45 && !x.got.some(([it]) => it === x.gone), JSON.stringify(x));
  assert(/^\d+ × \S/.test(r[0].list) && r[0].got[0][1] > 1, JSON.stringify(r[0]));
});

await test('no console errors', async () => {
  assert(!page.errors.length, page.errors.join('\n'));
});

await close(page);
done();
