import { guestDone } from './guestlink.js';

// Games that were built into Couch and now live in repos of their own, on the same site: they open like any guest game
// (main.js launchGuest) and tell what was done there (guestlink.js). The island was made while they were part of Couch
// and still looks for that in the profile's own save (Bram's crystals, the mail, the passport), so what they tell is
// written there, in the shape it had. It is only ever added to.

/** Couch's old key for a game -> its repo. */
export const MOVED = { lighthouse: 'lighthousecaves', adventure: 'puddingisland', breach: 'beanbrigade', cave: 'crystalcaves', keepsolo: 'pillowkeep' };
const OLD_KEY = { ...Object.fromEntries(Object.entries(MOVED).map(([k, v]) => [v, k])), aquarium: 'dive' };

/** The key the passport and the play log know a game by. */
export const oldKey = (repo) => OLD_KEY[repo] || repo;

const parts = (p) => [p.lighthouse, p.adventure, p.breach, p.keepSolo?.summary];

/** Write what the moved games tell into the profile's progress; true if anything is new. */
export function bridgeMoved(profileId, progress, store = globalThis.localStorage) {
  const before = JSON.stringify(parts(progress));
  const lh = guestDone(profileId, MOVED.lighthouse, store);
  if (lh.length) {
    const s = (progress.lighthouse ||= {});
    const n = lh.includes('beaten') ? 3 : lh.includes('crystal2') ? 2 : 1;
    s.crystals = Math.max(s.crystals || 0, n);
    if (n === 3) s.flags = { ...s.flags, beaten: true, finale: true };
  }
  const adv = guestDone(profileId, MOVED.adventure, store);
  if (adv.length) {
    const s = (progress.adventure ||= {});
    s.done = true;
    if (adv.includes('scene2') || adv.includes('finished')) s.done2 = true;
    if (adv.includes('finished')) s.done3 = true;
  }
  const br = guestDone(profileId, MOVED.breach, store);
  if (br.length) {
    const s = (progress.breach ||= {});
    let n = 0; // battles in a row that are known to be won (4, 3, 3, and 4 on the islands before the hive)
    for (const [i, size] of [4, 3, 3, 4].entries()) { if (!br.includes(`isle${i + 1}`)) break; n += size; }
    if (br.includes('beaten')) { n = 15; s.done = true; }
    s.bestBattles = Math.max(s.bestBattles || 0, n);
  }
  const pk = guestDone(profileId, MOVED.keepsolo, store);
  if (pk.length) {
    const s = ((progress.keepSolo ||= {}).summary ||= { best: 1, act1: false, final: false, deep: 0, acts: 0, tier: 0 });
    s.acts = Math.max(s.acts, pk.includes('beaten') ? 4 : pk.filter((e) => /^act\d$/.test(e)).length);
    s.act1 ||= pk.includes('act1');
    s.final ||= pk.includes('beaten');
  }
  return JSON.stringify(parts(progress)) !== before;
}

/** The seconds a moved game wrote down for a day ('YYYY-MM-DD'): p.<id>.time.<game> = { v: 1, days: { day: seconds } }. */
export function secondsOn(profileId, repo, day, store = globalThis.localStorage) {
  try { return Math.max(0, +JSON.parse(store.getItem(`p.${profileId}.time.${repo}`))?.days?.[day] || 0); } catch { return 0; }
}

/** The passport's last days (lastDays: [{ date, s, g: { game: seconds } }]) with the time in the moved games added. */
export function withMovedTime(profileId, days, store = globalThis.localStorage) {
  return days.map((d) => {
    const key = d.day; // (the same local calendar day as theirs)
    const g = { ...d.g };
    let s = d.s;
    for (const repo of Object.keys(OLD_KEY)) {
      const n = secondsOn(profileId, repo, key, store);
      if (n) { s += n; g[OLD_KEY[repo]] = (g[OLD_KEY[repo]] || 0) + n; }
    }
    return { ...d, s, g };
  });
}
