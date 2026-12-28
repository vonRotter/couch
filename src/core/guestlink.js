// What the guest games tell the solo island (the fairground's attractions open them on the same site).
//
// The contract: a guest game writes localStorage 'p.<profileId>.island.from.<game>' = { "v": 1, "done": { "<event>":
// <ms> } }, each event once, with the time it first happened, only when it was opened with a Couch profile. Only the
// game writes that key; Couch only reads it, and keeps what has already come to the island in the island's own save
// (S.from.got), so nothing comes twice. Missing, broken or unknown data means: nothing new.

/** Every game and event the island knows, in the order they matter there. Others are left alone. */
export const GUEST_EVENTS = {
  soulspire: ['morrow', 'quill', 'tansy', 'spire', 'lvl10'], // a rival sent away (three), the last fight, level 10
  starhop: ['pip1', 'hyperdrive', 'party', 'bolt', 'stones'], // Pip's first quest, the hyperdrive, the star party, all of Bolt's quests, every echo stone
  starlite: ['m1', 'm2', 'm3', 'm4', 'm5'], // story missions won
  foothold: ['held1', 'held2', 'held3', 'campaign'], // missions held, the campaign won with the habitat standing
  beanopocene: ['win', 'winCare', 'wonder'], // any victory, the caring one, your first wonder
  // games that moved out of Couch (core/moved.js)
  lighthousecaves: ['crystal1', 'crystal2', 'beaten', 'all'],
  aquarium: ['tank', 'races', 'gulper', 'beaten', 'all'], // everybody lives in the tank, ..., the whale is home
  puddingisland: ['scene1', 'scene2', 'finished', 'beaten'], // finished: at the end; beaten: with no puzzle skipped
  beanbrigade: ['isle1', 'isle2', 'isle3', 'isle4', 'finished', 'beaten', 'hard'], // (the same: no battle skipped)
  crystalcaves: ['cave1', 'cave2', 'beaten', 'onego', 'all'], // out with the Crystal Heart, ..., on the hardest level
  pillowkeep: ['act1', 'act2', 'act3', 'finished', 'beaten', 'nightmare', 'hell'], // beaten: all four bosses, none let off
};
/** The ones with something of their own on the island (scenes/solo/worlds.js). */
export const GUEST_GAMES = ['soulspire', 'starhop', 'starlite', 'foothold', 'beanopocene'];

/**
 * Guest games by other makers, on sites of their own. They open inside visit.html (a bar with the way home over the
 * game's own page), get no profile and no name, and tell the island nothing: nothing is promised for winning them.
 * Only what is listed here can be opened that way.
 */
export const OUTSIDE = {
  tenning: { url: 'https://tenning.ymse.land/', css: '#b8332a' },
};

/**
 * What winning the WHOLE game means (owner's decision: playing, or a part of the way, brings nothing home). Until all
 * of a game's events here are done, nothing from it comes to the island; then everything done there comes at once, and
 * what is done later adds to it.
 */
export const GUEST_WON = {
  soulspire: ['spire'], // the last fight, at the top (all three rivals come before it)
  starhop: ['party', 'bolt'], // every quest: Pip's, to the star party, and Bolt's
  starlite: ['m1', 'm2', 'm3', 'm4', 'm5'], // the whole story
  foothold: ['campaign'], // the campaign, with the habitat standing
  beanopocene: ['win'], // a victory (a game has no other end)
  lighthousecaves: ['beaten'],
  aquarium: ['beaten'],
  puddingisland: ['beaten'],
  beanbrigade: ['beaten'],
  crystalcaves: ['beaten'],
  pillowkeep: ['beaten'],
};

export const guestKey = (profileId, game) => `p.${profileId}.island.from.${game}`;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The events a guest game says are done, in our order (an empty list for anything we cannot read). */
export function guestDone(profileId, game, store = globalThis.localStorage) {
  if (!profileId || !GUEST_EVENTS[game]) return [];
  try {
    const done = JSON.parse(store.getItem(guestKey(profileId, game)))?.done;
    if (!isObj(done)) return [];
    return GUEST_EVENTS[game].filter((id) => Object.hasOwn(done, id) && Number.isFinite(done[id]) && done[id] > 0);
  } catch { return []; }
}

/** The island save's part about the guest games (made, or mended, on first use): { got: { game: [events] }, at, ... }. */
export function fromSave(S) {
  if (!isObj(S.from)) S.from = {};
  const F = S.from;
  for (const k of ['got', 'at', 'seen']) if (!isObj(F[k])) F[k] = {};
  for (const g of Object.keys(F.got)) if (!Array.isArray(F.got[g])) delete F.got[g];
  if (!Array.isArray(F.show)) F.show = [];
  return F;
}

/** Has this come to the island? (event: null: anything from that game) */
export function guestGot(S, game, event = null) {
  const got = S?.from?.got?.[game];
  return Array.isArray(got) && (event ? got.includes(event) : got.length > 0);
}

/**
 * Take what is new since last time, from the games that are won (GUEST_WON): marks it as come to the island and returns [{ game, events, first }] (first: the
 * first thing from that game ever). The caller saves the island right after, with what it gives for it.
 */
export function takeGuestNews(profileId, S, store = globalThis.localStorage) {
  const F = fromSave(S), out = [];
  for (const game of GUEST_GAMES) {
    const had = F.got[game] || [], events = guestDone(profileId, game, store).filter((id) => !had.includes(id));
    if (!events.length) continue;
    if (!had.length && !GUEST_WON[game].every((id) => events.includes(id))) continue; // (not won yet)
    F.got[game] = [...had, ...events];
    out.push({ game, events, first: !had.length });
  }
  return out;
}
