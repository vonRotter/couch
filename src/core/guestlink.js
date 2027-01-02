// The games with pages of their own (each in its own repo): which are won, and which are another maker's.

/**
 * Games by other makers, on sites of their own. They open inside visit.html (a bar with the way home over the game's own
 * page), get no profile and no name. Only what is listed here can be opened that way.
 */
export const OUTSIDE = {
  tenning: { url: 'https://tenning.ymse.land/', css: '#b8332a' },
};

/** What winning the WHOLE game means (the owner's decision: a part of the way does not count): all of these events. */
const WON = {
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
  grumbleguides: ['beaten'], // the last level
  knightsandbuilders: ['beaten'], // the Golden Bean, to the princess
};

/**
 * Has this child won the whole game? A game writes down what is done in it, each thing once:
 * localStorage 'p.<id>.island.from.<game>' = { v: 1, done: { <event>: <ms> } }.
 */
export function guestWon(profileId, game) {
  if (!profileId || !WON[game]) return false;
  try {
    const done = JSON.parse(localStorage.getItem(`p.${profileId}.island.from.${game}`))?.done;
    return WON[game].every((id) => done[id] > 0);
  } catch { return false; } // (nothing there, or nothing we can read)
}
