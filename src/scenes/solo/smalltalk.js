import { t } from '../../core/i18n.js';
import { say as speak } from '../../core/voice.js';
import { DEVICE_KEY } from '../../core/roster.js';
import { ARCADE } from '../arcade/defs.js';
import { dayIndex, dayRand } from './calendar.js';
import { npcState, heartsOf } from './npcs.js';
import { now } from './save.js';
import { rv } from './today.js';
import { DEBATES } from './strings18.js';

// Your part in the conversations. The villagers have lives of their own (village.js); here they want to know about yours:
// - They ask about you: ten questions in all, each once, at most one every other day. What you answer is remembered, and
//   the one who asked comes back to it days later (Grumbleton calls you by your pirate name).
// - You tell them news: true things you did lately (won or built something together on the shared island, a letter from
//   another child, a new fish, a high score, a big harvest, a new trophy). You choose whom to tell: each cares about
//   their own things. News travels: the day after, somebody else has heard it, and what Grumbleton passes on has grown.
// - They disagree, and want your word: some of the conversations you walk up to stop and wait for you (join, [B]).
//   Nothing is asked of you if you walk by. There are no wrong answers and no points on the screen.
//
// save.talk = { you: { q: { c, di, back } }, askDi, news: [{ k, v, di, told: [{ id, di }], heard }], tell: { id: di }, hear: { id: di }, seen: [], said: { debate: { c, di } } }

const ASKS = { hazel: ['bfast', 'field'], rosa: ['shop'], bram: ['dark', 'sail'], grumbleton: ['pirate'], pip: ['planet', 'space'], mumble: ['quiet'], hoot: ['thing'] };
const CARES = { hazel: ['harvest', 'letter'], rosa: ['built', 'harvest'], bram: ['letter', 'built'], grumbleton: ['fish', 'win'], pip: ['record', 'win'], mumble: ['letter', 'fish'], hoot: ['trophy', 'fish'] };
const ASK_EVERY = 2, BACK_AFTER = 3, FRESH = 5; // days
const GIFT_BACK = { 'bfast.2': ['strawberry', 1] }; // (Aunt Hazel remembers who had no breakfast)
const DEBATE_EVERY = 3;

export class SmallTalk {
  constructor(host) {
    this.host = host;
    const T = this.T;
    T.you ||= {}; T.news ||= []; T.tell ||= {}; T.hear ||= {}; T.seen ||= []; T.said ||= {}; T.askDi ??= -9;
  }

  get S() { return this.host.save; }
  get T() { return (this.S.talk ||= {}); }

  // ---------- news ----------

  /** Something you did, for you to tell (true things only). */
  add(k, v = {}) {
    const T = this.T, di = dayIndex();
    if (!this.S.intro) return;
    T.news = [...T.news.filter((n) => di - n.di <= FRESH && n.k !== k), { k, v, di, told: [], heard: false }].slice(-4);
    this.host.markDirty();
  }

  /** Somebody saw it and said so themselves (village.js reactLine): no news any more. */
  drop(k) { this.T.news = this.T.news.filter((n) => n.k !== k); }

  /** Home again: what happened on the shared island and in the Game Hall lately. */
  arrive() {
    const T = this.T, me = this.host.profile, at = now(), seen = (key) => { if (T.seen.includes(key)) return true; T.seen = [...T.seen, key].slice(-30); return false; };
    if (!me || !this.S.intro) return;
    let log = [];
    try { log = JSON.parse(localStorage.getItem(DEVICE_KEY))?.progress?.place?.log || []; } catch { /* nothing yet */ }
    for (const l of log.slice(-8)) {
      if (!l.who?.includes(me.name) || at - new Date(`${l.d}T12:00`).getTime() > 4 * 864e5 || seen(`${l.d}|${l.k}|${l.what}`)) continue;
      const who = l.who.filter((n) => n !== me.name).join(', ');
      if (l.k === 'win' && who) this.add('win', { what: `@game.${l.what}`, who });
      if (l.k === 'built') this.add('built', { what: `@sm.b.${l.what}` });
    }
    const A = this.host.game.roster.progress.arcade;
    for (const g of ARCADE) if (A?.best?.[g.key] > 1 && Date.now() - (A.at?.[g.key] || 0) < 2 * 864e5 && !seen(`rec|${g.key}|${A.best[g.key]}`)) this.add('record', { game: `@game.${g.key}`, n: A.best[g.key] });
  }

  text(kind, n, more = {}) { return t(`sm.${kind}.${n.k}`, { ...rv(n.v), ...rv(more) }); }

  // ---------- in a chat with one villager ----------

  /** Something they have heard about you, or remember: said first in a chat, at most once a day each. */
  hear(n) {
    const T = this.T, id = n.id, di = dayIndex();
    if (!ASKS[id] || T.hear[id] === di) return null;
    const line = (key, vars, fx) => { T.hear[id] = di; this.host.markDirty(); return { who: id, key, vars, fx }; };
    const q = ASKS[id].find((k) => T.you[k] && !T.you[k].back && di - T.you[k].di >= BACK_AFTER);
    if (q) {
      const Y = T.you[q], gift = GIFT_BACK[`${q}.${Y.c}`];
      Y.back = true;
      return line(`sm.l.${q}.${Y.c}`, null, gift ? () => this.host.grant({ items: [gift] }) : undefined);
    }
    for (const w of T.news) {
      const from = !w.heard && w.told.find((x) => x.di < di && x.id !== id);
      if (!from || w.told.some((x) => x.id === id)) continue;
      w.heard = id; // (and needs no telling)
      return line(`sm.${from.id === 'grumbleton' ? 'x' : 'g'}.${w.k}`, { ...rv(w.v), ...rv({ teller: `@isl.npc.${from.id}` }) });
    }
    return null;
  }

  /** The end of a chat: they ask about you, or for your news. A line with answers, or null. */
  offer(n) {
    const T = this.T, S = this.S, id = n.id, di = dayIndex(), host = this.host, st = npcState(S, id);
    if (!ASKS[id] || !S.intro || S.tut < 8 || T.tell[id] === di) return null;
    const after = () => { host.markDirty(); host.afterTalk(n); };
    const pts = (k) => host.addPts(id, k);
    const q = di - T.askDi >= ASK_EVERY && heartsOf(st) >= 1 && ASKS[id].find((k) => !T.you[k]);
    if (q) {
      T.tell[id] = di; T.askDi = di;
      return { who: id, key: `sm.q.${q}`, choices: [0, 1, 2].map((i) => `sm.a.${q}.${i}`), onChoice: (i) => {
        T.you[q] = { c: i, di, back: false };
        pts(3);
        host.say([{ who: id, key: `sm.r.${q}.${i}`, fx: () => { n.hop = 0.6; } }], after);
      } };
    }
    const news = T.news.filter((w) => di - w.di <= FRESH && w.told.length < 2 && w.heard !== id && !w.told.some((x) => x.id === id)).slice(-2);
    if (!news.length) return null;
    T.tell[id] = di;
    const say = news.map((w) => this.text('n', w));
    return { who: id, key: `sm.ask.${1 + (di + id.length) % 3}`, choices: [...say.map((text) => ({ text })), 'sm.nothing'], onChoice: (i) => {
      const w = news[i];
      if (!w) return; // (nothing today: the chat ends as it would)
      w.told.push({ id, di });
      const cares = CARES[id].includes(w.k);
      pts(cares ? 4 : 2);
      const k = (cares ? 0 : 2) + (T.takes = (T.takes || 0) + 1) % 2;
      host.say([{ who: id, key: `sm.t.${id}.${k}`, fx: () => { n.hop = cares ? 1 : 0.4; if (cares) host.game.audio.play('star'); } }], after);
    } };
  }

  // ---------- a disagreement (village.js: a conversation that waits for you) ----------

  /** Today's disagreement as a conversation topic, or null (one every third day, each once until all have been). */
  debate(at = now()) {
    const T = this.T, di = dayIndex(at), days = Object.values(T.said).map((s) => s.di);
    if (this.S.tut < 8 || (days.length && di - Math.max(...days) < DEBATE_EVERY)) return null;
    const fresh = DEBATES.filter((k) => !T.said[k]);
    const list = fresh.length ? fresh : DEBATES.filter((k) => di - T.said[k].di > 60);
    if (!list.length) return null;
    const k = list[Math.floor(dayRand(`debate:${di}`) * list.length)];
    return { id: `debate:${k}`, key: `d.${k}`, debate: k, n: 2 };
  }

  /** You step in: your answer, and what each of them says to it. */
  join(C) {
    const host = this.host, k = C.tp.debate, P = host.player, [a, b] = [C.a, C.b];
    C.phase = 'you'; C.t = 0;
    P.ch.face((a.x + b.x) / 2 - P.x, (a.z + b.z) / 2 - P.z);
    for (const n of [a, b]) n.model.face(P.x - n.x, P.z - n.z);
    host.say([{ who: a.id, key: 'sm.say', text: `${t(`vc.d.${k}.1`)} ${t('sm.say', { name: host.playerName })}`, choices: [0, 1, 2].map((i) => `sm.d.${k}.${i}`), onChoice: (i) => {
      this.T.said[k] = { c: i, di: dayIndex() };
      for (const n of [a, b]) host.addPts(n.id, 2);
      host.say([{ who: a.id, key: `sm.d.${k}.${i}.a`, fx: () => { a.hop = 0.5; } }, { who: b.id, key: `sm.d.${k}.${i}.b`, fx: () => { b.hop = 0.5; } }], () => { C.phase = 'over'; host.markDirty(); });
    } }]);
  }

  /** Nobody answered: they let it go (and it may come back another day). */
  letGo(C) { if (this.host.village.near(C)) speak(t('sm.never'), { speaker: `isl.${C.a.id}` }); }
}

