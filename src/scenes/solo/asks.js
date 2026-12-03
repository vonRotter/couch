import { t } from '../../core/i18n.js';
import { CROPS, CROP_IDS, inSeason } from './items.js';
import { NPCS, npcState, heartsOf } from './npcs.js';
import { dayIndex, seasonOf } from './calendar.js';
import { now, count } from './save.js';
import './strings16.js';

// What the villagers ask of you (the owner's decisions after a play-test that started in autumn: "I can't give Hazel a
// lettuce", "everyone is asking for radishes", "each character has like 4 things they want at the same time"):
//
// 1. Seasons: when an ask is given, a crop in it that cannot grow now (outdoors in this week's season; anything grows in
//    the child's greenhouse) is swapped for one that does and is worth about the same (the closest `sell`, never one the
//    same ask already wants; more of a cheaper one). The reward stays. The swap is saved with the ask (S.quests[id].need).
//    When the season turns and a crop in an open request cannot grow any more (and the bag does not hold enough of it),
//    it changes again and a toast says so (seasonCheck; the owner chose this after the first round); an old save's open
//    request with an out-of-season crop gets its swap when the island loads.
//    Rosa's cake (village.js) is the other ask with crops; little tasks, the story and the social happenings' things to
//    bring ask for none.
// 2. One ask per villager: each villager shows at most ONE ask at a time (the task list, the "!" over their head and what
//    they ask when you talk), the others wait (they are not lost). Priority, highest first:
//      story   the lighthouse story's step that needs them (story.js: the letter's opener, a goal, the closer)
//      steps   a farming step that needs them (steps 1-6 are Aunt Hazel's radish job, step 7 is Rosa's store)
//      social  a social happening's or a drama's beat for them today, a builder's ask for wood (village.js), the
//              odd-adventure round's news for them (odd.js)
//      request the request chain (npcs.js quests): one given and still open, else the next one when it is due
//      little  today's little task (play.js)
//    The first three open on their own, so one of them comes first even over a request already given (which waits,
//    hidden, until it is done: mostly a single talk). A request and a little task are only given to a villager who has
//    nothing else open, and an open one of the two keeps its place over the other.
//    A new island's first week: villagers' first requests come one a day (Aunt Hazel's radish job on the first day), so
//    the child meets them gradually.
// 3. Spread: in a new island's first two weeks no crop is asked for by more than two villagers (the swap avoids crops other
//    villagers ask for, and leaves out one that two already do).

export const ASK_ORDER = ['story', 'steps', 'social', 'request', 'little'];
const PUSHED = new Set(['story', 'steps', 'social']);
export const FIRST_WEEK = 7; // days: first requests one a day
export const SPREAD_DAYS = 14; // days: no crop asked for by more than two villagers
const SPREAD = 8; // coins of value a crop "costs" per other villager asking for it when a stand-in is picked

/** Can this crop grow now: outdoors in the season, or in the child's greenhouse? (Not a crop: yes.) */
export const growsNow = (S, crop, season = seasonOf(now())) => !CROPS[crop] || !!S.unlocks?.greenhouse || inSeason(crop, season);

/** Days since this island was made (null for an island from before S.born: never new). */
export const islandAge = (S, di = dayIndex()) => (Number.isFinite(S?.born) ? di - S.born : null);

const needOfQuest = (S, id) => {
  const q = S.quests?.[id], def = NPCS[id];
  if (q) return q.need || def?.quests[q.n]?.need || [];
  return def?.quests[S.npcs?.[id]?.q ?? 0]?.need || [];
};

/**
 * Crops villagers ask for: crop -> Set of villager ids. open: only requests given and still open (as given); otherwise
 * also each villager's next request in the chain. except: leave this villager out.
 */
export function askedBy(S, { except = null, open = false } = {}) {
  const out = {};
  for (const [id, def] of Object.entries(NPCS)) {
    if (id === except || !def.quests?.length || (open && !S.quests?.[id])) continue;
    for (const [it] of needOfQuest(S, id)) if (CROPS[it]) (out[it] ||= new Set()).add(id);
  }
  // a new island's first two weeks: also the crops asked for earlier (requests done since count too)
  if (!open && (islandAge(S) ?? 99) < SPREAD_DAYS) for (const [it, ids] of Object.entries(S.asks?.early || {})) for (const id of ids) if (id !== except) (out[it] ||= new Set()).add(id);
  return out;
}

/**
 * A stand-in for a crop: grows now, not in exclude, the closest sell value, crops other villagers ask for cost extra
 * (strict: left out when anything else is left). In a new island's first two weeks a crop two villagers already ask for
 * is left out.
 */
export function standIn(S, crop, { season = seasonOf(now()), others = {}, exclude = [], strict = false } = {}) {
  const n = (c) => others[c]?.size || 0;
  let list = CROP_IDS.filter((c) => c !== crop && !exclude.includes(c) && growsNow(S, c, season) && (c !== 'starfruit' || S.unlocks?.starfruit));
  if (strict && list.some((c) => !n(c))) list = list.filter((c) => !n(c));
  if ((islandAge(S) ?? 99) < SPREAD_DAYS && list.some((c) => n(c) < 2)) list = list.filter((c) => n(c) < 2);
  const v = CROPS[crop]?.sell || 0;
  const score = (c) => Math.abs(CROPS[c].sell - v) + SPREAD * n(c);
  list.sort((a, b) => score(a) - score(b) || CROP_IDS.indexOf(a) - CROP_IDS.indexOf(b));
  return list[0] || crop;
}

/** An ask's need with stand-ins for crops that cannot grow now. The same array back when nothing changes. */
export function seasonNeed(S, need, { who = null, season = seasonOf(now()) } = {}) {
  if (!need?.some(([it]) => !growsNow(S, it, season))) return need;
  const others = askedBy(S, { except: who });
  const used = need.map(([it]) => it);
  return need.map(([it, k]) => {
    if (growsNow(S, it, season)) return [it, k];
    const c = standIn(S, it, { season, others, exclude: used });
    used.push(c);
    // worth about the same: more of a cheaper stand-in (a pumpkin, 120, is 3 cabbages, 40 each), never fewer, at most 4x
    const n = Math.min(4 * k, Math.max(k, Math.round((k * (CROPS[it]?.sell || 0)) / (CROPS[c]?.sell || 1))));
    return [c, n];
  });
}

/** "1 × carrot and 2 × beet" for a villager's line (the counter's form: item names have no plural). */
export function askList(need) {
  const parts = need.map(([it, k]) => `${k} × ${t(`isl.i.${it}`)}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}${t('isl.and')}${parts[parts.length - 1]}` : parts[0] || '';
}

export class Asks {
  constructor(host) {
    this.host = host;
  }

  get S() { return this.host.save; }

  /** The save's own record: first = the day the last first request was given (a new island's one-a-day rule). */
  get A() {
    const S = this.S;
    if (!S.asks || typeof S.asks !== 'object') S.asks = {};
    return S.asks;
  }

  /**
   * Requests and the season (the owner, after the first round: "swap when it can't grow"): an open request with a crop
   * that cannot grow now (outdoors this season; the greenhouse grows anything) and that the bag does not hold enough of
   * gets a new crop for it: the request's own crop if that grows again, else one of the season worth about the same
   * (seasonNeed). Saved with the request. Runs when the island loads (old saves too) and once a second (the season can
   * turn while you play). Returns the villagers whose request changed.
   */
  seasonCheck(season = seasonOf(now())) {
    const S = this.S, out = [];
    for (const [id, q] of Object.entries(S.quests || {})) {
      const def = NPCS[id]?.quests[q?.n];
      if (!def?.need?.some(([it]) => CROPS[it])) continue;
      const cur = q.need || def.need;
      const stuck = ([it, k]) => !growsNow(S, it, season) && count(S, it) < k;
      if (!cur.some(stuck)) continue;
      const fresh = seasonNeed(S, def.need, { who: id, season });
      const merged = new Map();
      cur.forEach((e, i) => { const [it, k] = stuck(e) ? fresh[i] || e : e; merged.set(it, (merged.get(it) || 0) + k); });
      const next = [...merged];
      if (JSON.stringify(next) === JSON.stringify(cur)) continue;
      q.need = next;
      out.push(id);
    }
    return out;
  }

  /** On load: see seasonCheck (an old save's open request is fixed the same way). */
  fixOld() { return this.seasonCheck(); }

  /** What an open request needs (as given, with its stand-ins). */
  need(id, n) {
    const q = this.S.quests[id];
    return (q && q.n === n && q.need) || NPCS[id].quests[n]?.need || [];
  }

  /** Was a crop in this open request swapped for the season? */
  swapped(id, n) {
    const q = this.S.quests[id];
    return !!(q && q.n === n && q.need && JSON.stringify(q.need) !== JSON.stringify(NPCS[id].quests[n]?.need));
  }

  /** Give a villager's request n: crops are saved as they are now, with stand-ins for any that cannot grow. */
  give(id, n) {
    const def = NPCS[id].quests[n];
    const q = { n };
    if (def.need?.some(([it]) => CROPS[it])) q.need = seasonNeed(this.S, def.need, { who: id }).map(([it, k]) => [it, k]);
    this.S.quests[id] = q;
    if (n === 0) this.A.first = dayIndex();
    // (a new island's first two weeks: remember who asked for which crop, so no crop is asked by more than two)
    if ((islandAge(this.S) ?? 99) < SPREAD_DAYS) for (const [it] of q.need || []) if (CROPS[it]) { const e = (this.A.early ||= {}); e[it] = [...new Set([...(e[it] || []), id])]; }
  }

  /** A new island's first week (one first request a day). */
  firstWeek() { const a = islandAge(this.S); return a !== null && a < FIRST_WEEK; }

  /** The next request in the chain may be asked: after the welcome, enough hearts, and in the first week one a day. */
  requestDue(id) {
    const S = this.S, def = NPCS[id];
    if (!S.intro || !def?.quests?.length || S.quests[id]) return false;
    const st = npcState(S, id), nq = def.quests[st.q];
    if (!nq || heartsOf(st) < (nq.minHearts || 0)) return false;
    if (st.q === 0 && this.firstWeek() && this.A.first === dayIndex()) return false; // (another one came today)
    return true;
  }

  /** The villager a farming step needs (steps 1-6: Aunt Hazel's radish job; 7: Rosa's store), or null. */
  stepsFor() {
    const S = this.S;
    if (!S.intro) return null;
    if (S.tut >= 1 && S.tut <= 6) return 'hazel';
    return S.tut === 7 ? 'rosa' : null;
  }

  /** Every ask open (or due) for a villager, by system, highest priority first (including the ones that wait). */
  open(id) {
    const host = this.host, S = this.S, out = [];
    if (host.story?.asks?.(id)) out.push('story');
    if (this.stepsFor() === id) out.push('steps');
    if (host.village?.hasNews(id) || host.village?.asksWood?.(id) || host.odd?.hasNews(id)) out.push('social');
    if (S.quests[id] || this.requestDue(id)) out.push('request');
    if (host.play?.asks?.(id)) out.push('little');
    return out;
  }

  /** The asks a villager has given you and that are still open: a request, today's little task. */
  given(id) {
    const out = [];
    if (this.S.quests[id]) out.push('request');
    if (this.host.play?.asks?.(id) === 'given') out.push('little');
    return out;
  }

  /** The one ask this villager shows now (task list, "!", talk), or null. */
  shown(id) {
    const o = this.open(id);
    return o.find((s) => PUSHED.has(s)) || this.given(id)[0] || o[0] || null;
  }

  /** Is this system's ask the one this villager shows? (Aunt Hazel's first request IS farming steps 1-6.) */
  mine(id, sys) {
    const s = this.shown(id);
    return s === sys || (sys === 'request' && s === 'steps' && id === 'hazel' && this.S.quests.hazel?.n === 0);
  }

  /** Asks that wait behind the one shown (for the Friends book). */
  waiting(id) { const s = this.shown(id); return this.open(id).filter((x) => x !== s); }
}
