// Games that were built into Couch and now live in repos of their own, on the same site. The passport and the play log
// still know them by their old keys, and each writes down its own play time.

/** The game's address on our site -> its old key. */
const OLD_KEY = { lighthousecaves: 'lighthouse', puddingisland: 'adventure', beanbrigade: 'breach', crystalcaves: 'cave', pillowkeep: 'keepsolo', aquarium: 'dive', grumbleguides: 'guides', knightsandbuilders: 'castle' };
export const oldKey = (repo) => OLD_KEY[repo] || repo;

/** The seconds a moved game wrote down for a day ('YYYY-MM-DD'): p.<id>.time.<game> = { v: 1, days: { day: seconds } }. */
function secondsOn(profileId, repo, day) {
  try { return Math.max(0, +JSON.parse(localStorage.getItem(`p.${profileId}.time.${repo}`))?.days?.[day] || 0); } catch { return 0; }
}

/** The passport's last days (lastDays: [{ day, s, g: { game: seconds } }]) with the time in the moved games added. */
export function withMovedTime(profileId, days) {
  return days.map((d) => {
    const g = { ...d.g };
    let s = d.s;
    for (const repo of Object.keys(OLD_KEY)) {
      const n = secondsOn(profileId, repo, d.day);
      if (n) { s += n; g[OLD_KEY[repo]] = (g[OLD_KEY[repo]] || 0) + n; }
    }
    return { ...d, s, g };
  });
}
