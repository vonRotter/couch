// Who has won the game nights on this couch, kept with what the couch shares (progress.night):
// { champ: { id, name, day }, wins: { name: how many } }. The last champion wears the paper crown until somebody else wins.

/** { id, name, table: [[name, wins], ...] best first }. */
export function champion(game) {
  const N = game.roster.progress.night;
  return { id: N?.champ?.id || null, name: N?.champ?.name || '', table: Object.entries(N?.wins || {}).sort((a, b) => b[1] - a[1]) };
}

export function crownNight(game, { id, name, day }) {
  const P = game.roster.progress, N = P.night && typeof P.night === 'object' ? P.night : {};
  P.night = { champ: { id, name, day }, wins: { ...N.wins, [name]: (N.wins?.[name] || 0) + 1 } };
  game.roster.save();
}
