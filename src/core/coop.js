import { t, addStrings } from './i18n.js';

// Rewards for playing together. Every player who joined the shared island as a profile gets something on their own
// island (the island repo) when a game is finished there (the results screen, not ending it from the pause menu):
// - coins: COOP_COINS for each game, once per game per real day (so playing the same game ten times in a row is not
//   ten rewards, but trying a different game is);
// - a badge the first time they finish a game together, and a decoration for their yard at 3 and 10 badges.
// Guests get nothing (they have no island). It is written to the child's mailbox, and the island takes the letters out:
//   p.<id>.coop = { badges: { key: day }, days: { key: day }, pending: [{ day, games, badges, coins, decos }] }

export const COOP_COINS = 15;
export const BADGE_DECOS = { 3: 'coopPennants', 10: 'coopTrophy' };

addStrings({
  en: {
    'coop.toast': 'A gift for playing together is on its way to {names}!',
    'coop.and': '{a} and {b}',
  },
  no: {
    'coop.toast': 'En gave for å spille sammen er på vei til {names}!',
    'coop.and': '{a} og {b}',
  },
});

/** The player's local day (with the tests' clock offset) as YYYY-MM-DD. */
export function today() {
  const d = new Date(Date.now() + (Number(globalThis.window?.__islandTimeOffset) || 0));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A child finished the co-op game `key`. Returns what they get ({ coins, badge, deco }), or null: nothing new today. */
export function coopReward(profileId, key) {
  const boxKey = `p.${profileId}.coop`, day = today();
  let c = null;
  try { c = JSON.parse(localStorage.getItem(boxKey)); } catch { /* a new one */ }
  c = { badges: {}, days: {}, pending: [], ...c };
  const coins = c.days[key] === day ? 0 : COOP_COINS, badge = !c.badges[key];
  if (!coins && !badge) return null;
  c.days[key] = day;
  if (badge) c.badges[key] = day;
  const deco = (badge && BADGE_DECOS[Object.keys(c.badges).length]) || null;
  // one letter a day: today's letter grows until the child is home to read it
  let L = c.pending.find((x) => x.day === day);
  if (!L) c.pending.push(L = { day, games: [], badges: [], coins: 0, decos: [] });
  if (!L.games.includes(key)) L.games.push(key);
  L.coins += coins;
  if (badge) L.badges.push(key);
  if (deco) L.decos.push(deco);
  try { localStorage.setItem(boxKey, JSON.stringify(c)); } catch { return null; }
  return { coins, badge, deco };
}

/** "Ola", "Ola and Kari", "Ola, Kari and Ida". */
export function nameList(names) {
  if (names.length < 2) return names[0] || '';
  return t('coop.and', { a: names.slice(0, -1).join(', '), b: names[names.length - 1] });
}
