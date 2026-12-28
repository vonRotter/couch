// What is kept between trips, in roster.progress.cave:
//   from, fromLevel: the last camp reached (1, 2, or 3: the Crystal Heart) on a trip that was not finished, and its level
//   open: the hardest level that can be chosen (a win on it opens the next)     wins, pups: how many
//   gems, time: the best of trips made in one go

export const LEVELS = 5;

export function caveSave(roster) {
  const s = roster.progress.cave || {}, n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || lo));
  const open = n(s.open, 1, LEVELS);
  return { from: n(s.from, 0, 3), fromLevel: n(s.fromLevel, 1, open), open, wins: n(s.wins, 0, 1e6), pups: n(s.pups, 0, 1e6), gems: n(s.gems, 0, 1e6), time: n(s.time, 0, 1e6) };
}

export function keepCave(roster, patch) {
  roster.progress.cave = { ...caveSave(roster), ...patch };
  roster.save();
}

/** What a level asks of you: each one has everything before it as well. */
export const levelRules = (n) => ({ crowd: n >= 2 ? 3 : 0, lights: n >= 3 ? 2 : 3, late: n >= 4 ? 0.7 : 1, tide: n >= 5 ? 1.3 : 1 });
