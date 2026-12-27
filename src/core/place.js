import { addStrings } from './i18n.js';
import { today } from './coop.js';

// "Our place": what a group builds together on the shared island (scenes/hub/place.js). Every game that two or more
// players WIN together (or play to its end against each other) leaves one crate of materials by the plaza. A game that
// was lost, or ended from the menu, leaves none. The group carries the crate to the building it wants; that is the vote.
// Saved with the shared island (progress.place), so it stands there the next time anyone plays together:
//   crates: waiting by the plaza; sites: parts built of each building; log: what the group has won and built, with the
//   day and the names (the campfire tells it); colors: the colours of everyone who won a crate (the flag's stripes);
//   tower, bulls, gigs, five: the group's records.

/** The buildings, and how many crates each takes. */
export const SITES = { fire: 1, stage: 2, tree: 3, bridge: 3 };
export const SITE_KEYS = Object.keys(SITES);
const LOG_MAX = 60;

addStrings({
  en: { 'place.won': 'A crate of materials for our place!' },
  no: { 'place.won': 'En kasse materialer til stedet vårt!' },
});

export function placeOf(progress) {
  const P = progress.place && typeof progress.place === 'object' ? progress.place : (progress.place = {});
  P.crates = Math.max(0, Math.floor(P.crates) || 0);
  P.sites ||= {};
  P.log ||= [];
  P.colors ||= [];
  return P;
}

export const isBuilt = (P, k) => (P.sites[k] || 0) >= SITES[k];
export const allBuilt = (P) => SITE_KEYS.every((k) => isBuilt(P, k));

/** Remember something the group did: { k: 'win' | 'built', what, who }. */
export function remember(P, k, what, who) {
  P.log.push({ d: today(), k, what, who: who.slice(0, 6) });
  // (the building days are kept for good; the oldest won games go first)
  while (P.log.length > LOG_MAX) P.log.splice(Math.max(0, P.log.findIndex((l) => l.k === 'win')), 1);
}

/** Two or more players won the game `key` on the shared island: one crate. Returns whether there was one. */
export function winCrate(roster, key) {
  if (roster.players.length < 2) return false;
  const P = placeOf(roster.progress);
  P.crates++;
  for (const p of roster.players) if (!P.colors.includes(p.colorIndex)) P.colors.push(p.colorIndex);
  remember(P, 'win', key, roster.players.map((p) => p.name));
  roster.save();
  return true;
}
