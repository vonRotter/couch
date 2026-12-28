// The links into Couch from the games that live elsewhere on our site (the island, mostly):
//   #solo                                         back in the living room, as the child who left it
//   ?together=<id>                                the shared island, with that child as player 1
//   ?play=<game>&opts=<json>&profile=<id>&return=<url>   one of Couch's own games for that child, and back again after it

/** Only send players back to our own site (or a local dev server). */
export function safeBack(url) {
  try {
    const u = new URL(url);
    const ok = (u.protocol === 'https:' && u.hostname === 'vonrotter.github.io') || u.host === location.host || u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    return ok && /^https?:$/.test(u.protocol) ? u.href : '';
  } catch { return ''; }
}

const word = (v) => typeof v === 'string' && /^\w{1,20}$/.test(v);
/** The options a link may give a game: words and small numbers, nothing else. */
function optsOf(text) {
  let o = null;
  try { o = JSON.parse(text || '{}'); } catch { /* none */ }
  const out = {};
  if (word(o?.mode)) out.mode = o.mode;
  if (word(o?.school)) out.school = o.school;
  if ([0, 1, 2].includes(o?.schoolLevel)) out.schoolLevel = o.schoolLevel;
  if (Array.isArray(o?.rounds) && o.rounds.length <= 8 && o.rounds.every(word)) out.rounds = o.rounds;
  if (Number.isInteger(o?.size) && o.size > 0 && o.size < 10) out.size = o.size;
  return out;
}

/** What this address asks for: { home } or { together: id } or { play, opts, profile, back }, or {}. */
export function readLink() {
  const q = new URLSearchParams(location.search), home = location.hash === '#solo';
  if (q.get('play')) return { play: q.get('play'), opts: optsOf(q.get('opts')), profile: q.get('profile'), back: safeBack(q.get('return')) }; // (kept in the address: a reload starts the game again)
  if (home || q.has('together')) history.replaceState(null, '', location.pathname);
  return home ? { home } : q.has('together') ? { together: q.get('together') } : {};
}
