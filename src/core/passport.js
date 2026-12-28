// The genre passport: video-game genres (a stamp each) and play skills (bronze / silver / gold), per profile.
//
// The aim (the owner's): the game teaches children to play video games. Every game belongs to one GENRE and trains two or
// three SKILLS (the table GAMES below; written out in GENRES.md).
//   - a STAMP for a genre the first time one of its games is played properly (a level cleared, a match or a round
//     finished; a game with a page of its own: opening it);
//   - BRONZE in every skill of a game played properly;
//   - SILVER with 3 mastery points in that skill, GOLD with 8 from at least 2 different games. A mastery point is one
//     thing done well, counted once, so the same easy level never counts twice;
//   - TRIALS: a short challenge raises its skill straight to silver or gold.
//
// Couch notes what happens in its own games (report(): MiniGame.finish() and assist.js overcame()), and shows it on the
// parent page. The same record is read and written by the island (its own repo), which has the passport to look in, the
// trials to try, and activities of its own: so the tables here also know the names of what only happens there.
//
// Saved per profile in this browser only (localStorage 'couch-party.passport.<id>'). Guests earn nothing; on the shared
// island every player who joined as a profile is credited.

import { t } from './i18n.js';
import './passport-strings.js';

export const SKILLS = [
  { id: 'timing', icon: '⏱️' },
  { id: 'aiming', icon: '🎯' },
  { id: 'steering', icon: '🕹️' },
  { id: 'exploring', icon: '🧭' },
  { id: 'puzzles', icon: '🧩' },
  { id: 'planning', icon: '♟️' },
  { id: 'building', icon: '🧱' },
  { id: 'reading', icon: '👀' },
  { id: 'teamwork', icon: '🤝' },
  { id: 'memory', icon: '🧠' }, // the classic games round: remembering a tune, a pattern or the way (Echo Bells, Tunnel Trek)
];
const SKILL_IDS = SKILLS.map((s) => s.id);
export const MEDALS = ['', '🥉', '🥈', '🥇'];
export const LEVEL_NAMES = ['none', 'bronze', 'silver', 'gold'];
const SILVER_AT = 3, GOLD_AT = 8, GOLD_GAMES = 2;

/** The genres. */
export const GENRES = [
  { id: 'platformer', icon: '🦘' },
  { id: 'adventure', icon: '🗡️' },
  { id: 'pointclick', icon: '🔍' },
  { id: 'puzzle', icon: '🧩' },
  { id: 'tactics', icon: '♟️' },
  { id: 'rpg', icon: '🛡️' },
  { id: 'roguelite', icon: '💎' },
  { id: 'shooter', icon: '🎯' },
  { id: 'racing', icon: '🏁' },
  { id: 'sports', icon: '⚽' },
  { id: 'builder', icon: '🧱' },
  { id: 'party', icon: '🎉' },
  { id: 'life', icon: '🌱' },
  { id: 'learning', icon: '📚' },
  { id: 'arcade', icon: '🕹️' }, // the classic arcade games in the Game Hall
  { id: 'stealth', icon: '🤫' }, // the odd-adventure round: Sneaky mode on the solo island
];

/** Every game -> { genre, skills, name? }. name: a text key for what is not a game with a name ('game.<key>') of its own. */
export const GAMES = {
  // the living room's toys, and games on the shared island
  platformer: { genre: 'platformer', skills: ['timing', 'steering'] },
  lighthouse: { genre: 'adventure', skills: ['exploring', 'puzzles', 'reading'] },
  adventure: { genre: 'pointclick', skills: ['puzzles', 'exploring'] },
  duckhunt: { genre: 'shooter', skills: ['aiming', 'timing'] },
  cave: { genre: 'roguelite', skills: ['exploring', 'timing', 'planning'] },
  guides: { genre: 'puzzle', skills: ['puzzles', 'planning'] },
  breach: { genre: 'tactics', skills: ['planning', 'reading'] },
  castle: { genre: 'builder', skills: ['building', 'planning', 'teamwork'] },
  keepsolo: { genre: 'rpg', skills: ['reading', 'planning'] },
  school: { genre: 'learning', skills: ['puzzles'], name: 'pp.g.school' },
  // games with a page of their own
  tachyon: { genre: 'shooter', skills: ['aiming', 'steering'] },
  starlite: { genre: 'tactics', skills: ['planning', 'building'] },
  foothold: { genre: 'tactics', skills: ['planning', 'reading'] },
  starhop: { genre: 'adventure', skills: ['exploring', 'steering'] },
  soulspire: { genre: 'rpg', skills: ['timing', 'reading', 'aiming'] },
  beanopocene: { genre: 'tactics', skills: ['planning', 'building', 'exploring'] },
  tenning: { genre: 'racing', skills: ['steering', 'timing'] },
  // the old games (the island's Game Hall)
  snake: { genre: 'arcade', skills: ['timing', 'planning'] },
  blocks: { genre: 'puzzle', skills: ['puzzles', 'planning'] },
  maze: { genre: 'puzzle', skills: ['exploring', 'memory'] },
  crates: { genre: 'puzzle', skills: ['planning', 'puzzles'] },
  simon: { genre: 'arcade', skills: ['memory', 'timing'] },
  lights: { genre: 'puzzle', skills: ['puzzles', 'planning'] },
  bonk: { genre: 'arcade', skills: ['timing', 'aiming'] },
  pong: { genre: 'sports', skills: ['timing', 'aiming'] },
  rocks: { genre: 'shooter', skills: ['aiming', 'steering'] },
  // what there is to do on the island
  farm: { genre: 'life', skills: ['planning'], name: 'pp.g.farm' },
  fishing: { genre: 'life', skills: ['timing'], name: 'pp.g.fishing' },
  dive: { genre: 'life', skills: ['exploring'], name: 'pp.g.dive' },
  cafe: { genre: 'life', skills: ['planning', 'timing'], name: 'pp.g.cafe' },
  build: { genre: 'builder', skills: ['building'], name: 'pp.g.build' },
  hops: { genre: 'platformer', skills: ['timing', 'steering'], name: 'pp.g.hops' },
  stones: { genre: 'party', skills: ['timing'], name: 'pp.g.stones' },
  kite: { genre: 'party', skills: ['steering'], name: 'pp.g.kite' },
  islplay: { genre: 'party', skills: ['exploring', 'aiming'], name: 'pp.g.islplay' },
  sneak: { genre: 'stealth', skills: ['reading', 'steering'], name: 'pp.g.sneak' },
  magicball: { genre: 'shooter', skills: ['aiming', 'planning'], name: 'pp.g.magicball' },
  // the shared island
  bubble: { genre: 'platformer', skills: ['timing', 'teamwork', 'reading'] },
  runner: { genre: 'platformer', skills: ['timing', 'steering'] },
  portal: { genre: 'puzzle', skills: ['puzzles', 'teamwork'] },
  splash: { genre: 'tactics', skills: ['aiming', 'planning'] },
  keep: { genre: 'rpg', skills: ['reading', 'teamwork'] },
  spacefall: { genre: 'shooter', skills: ['aiming', 'steering'] },
  dogfight: { genre: 'shooter', skills: ['aiming', 'steering'] },
  snowball: { genre: 'shooter', skills: ['aiming', 'teamwork'] },
  kart: { genre: 'racing', skills: ['steering', 'timing'] },
  slalom: { genre: 'racing', skills: ['steering', 'timing'] },
  space: { genre: 'racing', skills: ['steering'] },
  football: { genre: 'sports', skills: ['teamwork', 'steering'] },
  hockey: { genre: 'sports', skills: ['teamwork', 'aiming'] },
  golf: { genre: 'sports', skills: ['aiming', 'planning'] },
  party: { genre: 'party', skills: ['timing', 'reading'] },
  brawl: { genre: 'party', skills: ['reading', 'timing'] },
  paint: { genre: 'party', skills: ['steering', 'aiming'] },
  hideseek: { genre: 'party', skills: ['exploring', 'reading'] },
  cook: { genre: 'party', skills: ['teamwork', 'planning'] },
  boss0: { genre: 'platformer', skills: ['timing', 'teamwork'], name: 'pp.g.boss' },
  boss1: { genre: 'shooter', skills: ['aiming', 'teamwork'], name: 'pp.g.boss' },
  boss2: { genre: 'party', skills: ['teamwork', 'planning'], name: 'pp.g.boss' },
  boss3: { genre: 'racing', skills: ['steering', 'teamwork'], name: 'pp.g.boss' },
  spelling: { genre: 'learning', skills: ['puzzles'] },
  math: { genre: 'learning', skills: ['puzzles'] },
  learnmix: { genre: 'learning', skills: ['puzzles'] },
};

export const gameName = (key) => t(GAMES[key]?.name || `game.${key}`);

/** The trials: { id, skill, level (2 silver, 3 gold) }. */
export const TRIALS = [
  // in Couch's games (text: pp.tr.<id>)
  { id: 'sky.clean', skill: 'timing', level: 2 },
  { id: 'duck.r3', skill: 'aiming', level: 2 },
  { id: 'duck.perfect', skill: 'aiming', level: 3 },
  { id: 'guides.three', skill: 'puzzles', level: 2 },
  { id: 'castle.three', skill: 'building', level: 2 },
  { id: 'coop.one', skill: 'teamwork', level: 2 },
  { id: 'coop.five', skill: 'teamwork', level: 3 },
  // on the island
  { id: 'fish.three', skill: 'timing', level: 3 },
  { id: 'hop.clean', skill: 'steering', level: 2 },
  { id: 'hop.race', skill: 'steering', level: 3 },
  { id: 'lh.piece', skill: 'exploring', level: 2 },
  { id: 'chests.three', skill: 'exploring', level: 3 },
  { id: 'adv.noskip', skill: 'puzzles', level: 3 },
  { id: 'breach.clean', skill: 'planning', level: 2 },
  { id: 'breach.isle', skill: 'planning', level: 3 },
  { id: 'build.ten', skill: 'building', level: 3 },
  { id: 'ks.teddy', skill: 'reading', level: 2 },
  { id: 'lh.crystals', skill: 'reading', level: 3 },
  { id: 'snake.twenty', skill: 'planning', level: 2 },
  { id: 'blocks.ten', skill: 'puzzles', level: 2 },
  { id: 'maze.clean', skill: 'exploring', level: 2 },
  { id: 'crates.noundo', skill: 'planning', level: 2 },
  { id: 'simon.eight', skill: 'memory', level: 2 },
  { id: 'simon.twelve', skill: 'memory', level: 3 },
  { id: 'lights.par', skill: 'puzzles', level: 3 },
  { id: 'bonk.wall', skill: 'aiming', level: 2 },
  { id: 'pong.win', skill: 'timing', level: 2 },
  { id: 'rocks.wave', skill: 'steering', level: 2 },
  { id: 'ball.bells', skill: 'aiming', level: 3 },
  { id: 'sneak.moss', skill: 'reading', level: 2 },
];

// ---------- the store ----------

const KEY = (id) => `couch-party.passport.${id}`;
const DAYS_KEPT = 60;

function freshPassport() {
  return {
    v: 1,
    stamps: {}, // genre -> { at, game }
    games: {}, // game key -> { plays, proper, first, last }
    mastery: {}, // skill -> { 'game:what': at }
    trials: {}, // trial id -> at
    coop: {}, // co-op games finished together (2+ players): key -> at
    streak: {}, // running counts for trials (fish in a row)
    days: {}, // 'YYYY-MM-DD' -> { s: seconds, g: { key: seconds } }
    assists: [], // help offers taken: [{ kind, game, at }] (the newest 40)
    coach: { met: false, handed: {}, trial: null, told: {} }, // stamps Coach has handed out, the trial he gave
  };
}

/** Old or partial saves get every field (save compatibility). */
function clean(P) {
  const f = freshPassport();
  const out = P && typeof P === 'object' ? P : f;
  for (const k of Object.keys(f)) if (out[k] === undefined || out[k] === null || typeof out[k] !== typeof f[k] || Array.isArray(out[k]) !== Array.isArray(f[k])) out[k] = f[k];
  for (const k of Object.keys(f.coach)) if (out.coach[k] === undefined || (out.coach[k] === null && k !== 'trial')) out.coach[k] = f.coach[k];
  return out;
}

const cache = new Map();
export function loadPassport(id) {
  if (!id) return null;
  if (!cache.has(id)) {
    let P = null;
    try { P = JSON.parse(localStorage.getItem(KEY(id))); } catch { P = null; }
    cache.set(id, clean(P));
  }
  return cache.get(id);
}
function savePassport(id, P = loadPassport(id)) {
  if (!id || !P) return;
  try { localStorage.setItem(KEY(id), JSON.stringify(P)); } catch { /* storage unavailable */ }
}

// ---------- levels ----------

/** A game played properly counts for its skills; co-op play with friends counts for teamwork. */
function bronze(P, skill) {
  if (skill === 'teamwork' && Object.keys(P.coop).length) return true;
  return Object.entries(P.games).some(([k, g]) => g.proper && GAMES[k]?.skills.includes(skill));
}

/** 0 none, 1 bronze, 2 silver, 3 gold. */
export function skillLevel(P, skill) {
  if (!P) return 0;
  let lv = bronze(P, skill) ? 1 : 0;
  const keys = Object.keys(P.mastery[skill] || {});
  const games = new Set(keys.map((k) => k.split(':')[0]));
  if (lv && keys.length >= SILVER_AT) lv = 2;
  if (lv && keys.length >= GOLD_AT && games.size >= GOLD_GAMES) lv = 3;
  for (const tr of TRIALS) if (tr.skill === skill && P.trials[tr.id]) lv = Math.max(lv, tr.level);
  return lv;
}

/** What the passport shows: stamps, levels, trials (a snapshot to compare before/after). */
function snapshot(P) {
  return { stamps: new Set(Object.keys(P.stamps)), levels: Object.fromEntries(SKILL_IDS.map((s) => [s, skillLevel(P, s)])), trials: new Set(Object.keys(P.trials)) };
}
function news(before, P) {
  const out = [];
  for (const g of Object.keys(P.stamps)) if (!before.stamps.has(g)) out.push({ kind: 'stamp', genre: g });
  for (const id of Object.keys(P.trials)) if (!before.trials.has(id)) out.push({ kind: 'trial', id });
  for (const s of SKILL_IDS) { const lv = skillLevel(P, s); if (lv > before.levels[s]) out.push({ kind: 'skill', skill: s, level: lv }); }
  return out;
}

// ---------- recording ----------

const now = () => Date.now();

/** A game was played (properly or not). */
function played(P, key, proper = true) {
  const G = GAMES[key];
  if (!G) return;
  const g = (P.games[key] ||= { plays: 0, proper: 0, first: 0, last: 0 });
  g.plays++;
  g.last = now();
  if (!proper) return;
  g.proper++;
  if (!g.first) g.first = now();
  if (!P.stamps[G.genre]) P.stamps[G.genre] = { at: now(), game: key };
}
/** A properly-played mark from saved progress (no extra play counted when it is already there). */
function playedOnce(P, key) {
  if (P.games[key]?.proper) return;
  played(P, key, true);
}
function master(P, key, what, skills = GAMES[key]?.skills || []) {
  for (const s of skills) {
    const m = (P.mastery[s] ||= {});
    const k = `${key}:${what}`;
    if (!m[k]) m[k] = now();
  }
}
function trial(P, id) {
  if (!P.trials[id]) P.trials[id] = now();
}

/**
 * What one event means for a passport. ev: 'finish' (MiniGame results: d.key, d.n players, the scene's passportStats()),
 * 'overcame' (d.part: a Sky Hop level), 'launch' (d.key: a game with a page of its own).
 */
function apply(P, ev, d = {}) {
  switch (ev) {
    case 'finish': {
      const key = d.key;
      if (!GAMES[key]) return;
      const proper = d.proper !== false; // a game can say a finish did not count (lost the first level)
      played(P, key, proper);
      if (proper && d.n >= 2 && d.shared) {
        if (!P.coop[key]) P.coop[key] = now();
        master(P, 'coop', key, ['teamwork']);
        trial(P, 'coop.one');
        if (Object.keys(P.coop).length >= 5) trial(P, 'coop.five');
      }
      for (const w of d.mastery || []) master(P, key, w);
      if (key === 'platformer' && d.cleared && d.falls === 0) trial(P, 'sky.clean');
      if (key === 'duckhunt' && d.round >= 3) trial(P, 'duck.r3');
      if (key === 'duckhunt' && d.perfects > 0) trial(P, 'duck.perfect');
      if (key === 'guides' && d.stars >= 3) trial(P, 'guides.three');
      if (key === 'castle' && d.stars >= 3) trial(P, 'castle.three');
      return;
    }
    case 'overcame': playedOnce(P, 'platformer'); master(P, 'platformer', `lv${d.part.slice(4)}`); return;
    case 'launch': played(P, d.key, true); return;
  }
}

// ---------- who gets the credit ----------

/** The profiles an event counts for: the child playing alone, or everyone who joined as one. */
function creditIds(game) {
  if (!game) return [];
  if (game.solo?.profile) return [game.solo.profile.id];
  return [...new Set((game.roster?.players || []).filter((p) => p.profileId).map((p) => p.profileId))];
}

/**
 * Games report what happened. scene: a scene or the Game.
 * The news (new stamps, levels, trials) for the first credited profile is shown in a toast, unless quiet.
 */
export function report(scene, ev, data = {}, { quiet = false } = {}) {
  const game = scene?.game || scene;
  if (ev === 'overcame' && !String(data.part || '').startsWith('sky.')) return; // (a hit, a try: nothing to note)
  const ids = creditIds(game);
  let first = null;
  for (const id of ids) {
    const P = loadPassport(id);
    const before = snapshot(P);
    apply(P, ev, { ...data, shared: !game.solo });
    const got = news(before, P);
    savePassport(id, P);
    if (!first) first = got;
  }
  if (first?.length && !quiet) announce(game, first);
}

/** A short toast per piece of news (stamps first). */
function announce(game, list) {
  if (!game?.ui) return;
  const order = { stamp: 0, trial: 1, skill: 2 };
  const msgs = [...list].sort((a, b) => order[a.kind] - order[b.kind]).map(newsText);
  game.ui.toast(msgs.slice(0, 3).join(' · '), 3600);
  game.audio?.play?.('star');
}
function newsText(n) {
  if (n.kind === 'stamp') return `${GENRES.find((g) => g.id === n.genre)?.icon || '📘'} ${t('pp.t.stamp', { genre: t(`pp.genre.${n.genre}`) })}`;
  if (n.kind === 'trial') return `🏆 ${t('pp.t.trial', { trial: t(`pp.tr.${n.id}`) })}`;
  return `${MEDALS[n.level]} ${t('pp.t.skill', { skill: t(`pp.skill.${n.skill}`), level: t(`pp.lv.${LEVEL_NAMES[n.level]}`) })}`;
}

// ---------- help offers taken (the parent page) ----------

export function logAssist(id, kind, gameKey) {
  if (!id) return;
  const P = loadPassport(id);
  P.assists.push({ kind, game: gameKey || '', at: now() });
  if (P.assists.length > 40) P.assists.splice(0, P.assists.length - 40);
  savePassport(id, P);
}

// ---------- play time per profile per day ----------

/** 'YYYY-MM-DD' in local time. */
function dayOf(ms = now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const pending = new Map(); // profile id -> { s, g: { key: s } } not written yet
let flushT = 0;
const IDLE_AFTER = 180; // seconds without a button press: not counted as playing

/**
 * main.js calls this every frame with real seconds: time counts for the profiles playing (the solo profile, or
 * every profile joined on the shared island), by what is on screen (scene key).
 * Written to storage every 20 seconds and on flushPlayTime().
 */
export function tickPlayTime(game, dt, { key = null, idle = 0 } = {}) {
  if (dt <= 0 || idle > IDLE_AFTER) return;
  const ids = creditIds(game);
  for (const id of ids) {
    const e = pending.get(id) || { s: 0, g: {} };
    e.s += dt;
    if (key) e.g[key] = (e.g[key] || 0) + dt;
    pending.set(id, e);
  }
  flushT += dt;
  if (flushT >= 20) flushPlayTime();
}
export function flushPlayTime(at = now()) {
  flushT = 0;
  const day = dayOf(at);
  for (const [id, e] of pending) {
    const P = loadPassport(id);
    const D = (P.days[day] ||= { s: 0, g: {} });
    D.s = Math.round((D.s + e.s) * 10) / 10;
    for (const [k, s] of Object.entries(e.g)) D.g[k] = Math.round(((D.g[k] || 0) + s) * 10) / 10;
    // keep the last DAYS_KEPT days
    const keys = Object.keys(P.days).sort();
    while (keys.length > DAYS_KEPT) delete P.days[keys.shift()];
    savePassport(id, P);
  }
  pending.clear();
}

/** The last n days (oldest first): [{ day, s, g }]. */
export function lastDays(P, n = 14, at = now()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(at);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const k = dayOf(d.getTime());
    out.push({ day: k, date: d, s: P?.days?.[k]?.s || 0, g: P?.days?.[k]?.g || {} });
  }
  return out;
}
