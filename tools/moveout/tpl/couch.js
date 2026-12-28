// The link with Couch (vonrotter.github.io/couch), the living room this game is started from.
//
// Couch opens the game as ?profile=<id>&name=<name>&return=<url>&lang=en|no. Both live on the same site, so the
// child's profile (name, colour, hat, read-aloud, "Help me play") is read from the browser's own storage. The game
// keeps its save under that profile, and writes two small notes Couch reads and never changes:
//   p.<id>.island.from.<game> = { v: 1, done: { <event>: <ms> } }    what is done, each event once
//   p.<id>.time.<game>        = { v: 1, days: { 'YYYY-MM-DD': <s> } } seconds played per day (the parents' page)
// Opened without Couch, and with no profile on this device, the game simply keeps one save of its own.

const SESSION_KEY = 'couch.session';
const PROFILES_KEY = 'couch-party.profiles';
const SHARED_KEY = 'couch.profile';
const DAYS_KEPT = 60;

function readJSON(store, key) {
  try { return JSON.parse(store.getItem(key) ?? 'null'); } catch { return null; }
}
function writeJSON(store, key, v) {
  try { store.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable: this visit only */ }
}
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** Only send players back to Couch's own site (or a local dev server). */
function safeBack(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    const ok = (u.protocol === 'https:' || u.protocol === 'http:') &&
      (u.hostname === location.hostname || u.hostname === 'vonrotter.github.io' || u.hostname === 'localhost' || u.hostname === '127.0.0.1');
    return ok ? u.href : '';
  } catch {
    return '';
  }
}

function readSession() {
  const q = new URLSearchParams(location.search);
  const profile = q.get('profile');
  if (profile) {
    const s = { profile, name: q.get('name') ?? '', back: safeBack(q.get('return')), lang: q.get('lang') === 'no' ? 'no' : 'en' };
    writeJSON(sessionStorage, SESSION_KEY, s);
    // tidy the address bar; the tab remembers the profile for reloads
    for (const k of ['profile', 'name', 'return', 'lang']) q.delete(k);
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
    return s;
  }
  const s = readJSON(sessionStorage, SESSION_KEY);
  if (s?.profile) return s;
  // opened on its own on the same site: the profile that played last in Couch
  const shared = readJSON(localStorage, SHARED_KEY);
  return shared?.id ? { profile: shared.id, name: shared.name || '', back: '', lang: '' } : null;
}

export const couch = readSession();

/** The profile playing ({ id, name, colorIndex, hat, voice, babble, ... }), or null for a guest. */
export function couchProfile() {
  if (!couch) return null;
  const list = readJSON(localStorage, PROFILES_KEY);
  const p = Array.isArray(list) ? list.find((x) => x.id === couch.profile) : null;
  return p || { id: couch.profile, name: couch.name, colorIndex: 0, hat: 1, voice: false, babble: false };
}

/** Where "Back to Couch" leads: the page we came from, else Couch on its own site. */
export const homeUrl = () => couch?.back || 'https://vonrotter.github.io/couch/';

/** The key a save is kept under: the profile's own, or the game's when nobody is chosen. */
export const saveKey = (game) => (couch ? `p.${couch.profile}.${game}` : game);

/** Something worth knowing at home happened (each event once; never taken back). Guests have no home to tell. */
export function tell(game, event) {
  if (!couch) return;
  const key = `p.${couch.profile}.island.from.${game}`;
  const old = readJSON(localStorage, key);
  const done = isObj(old?.done) ? old.done : {};
  if (done[event]) return;
  writeJSON(localStorage, key, { v: 1, done: { ...done, [event]: Date.now() } });
}

/** Add seconds to today's play time. */
export function addPlayTime(game, seconds, now = new Date()) {
  if (!couch || !(seconds > 0)) return;
  const key = `p.${couch.profile}.time.${game}`;
  const old = readJSON(localStorage, key);
  const days = isObj(old?.days) ? old.days : {};
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  days[day] = Math.round(((days[day] || 0) + seconds) * 10) / 10;
  const list = Object.keys(days).sort();
  while (list.length > DAYS_KEPT) delete days[list.shift()];
  writeJSON(localStorage, key, { v: 1, days });
}
