// Crate Shove's levels and rules, with nothing drawn (so a solver can check them: tests/arcade/cratesolver.mjs).
//
// '#' wall, ' ' floor, '.' spot, '$' crate, '*' crate on a spot, '@' you, '+' you on a spot
// '~' ice: a shoved crate slides on until something stops it or the ice ends (you walk on it as always)
// 'o' a hole: a crate falls in and fills it, and then it is floor. Nobody walks over an open hole.
export const CRATE_LEVELS = [
  // the plain dock
  ['#######', '#     #', '# @$ .#', '#     #', '#######'],
  ['######', '#    #', '# $  #', '#@ # #', '#  #.#', '######'],
  ['  ######', '  #    #', '### $$ #', '#  .#. #', '# @    #', '#####  #', '    ####'],
  ['#######', '#.   .#', '#  $  #', '#  $@ #', '#     #', '#######'],
  ['########', '#   #  #', '# $   .#', '#  ##$ #', '#.  @  #', '########'],
  ['#######', '##  . #', '#  $# #', '# #@$ #', '# .   #', '###   #', '  #####'],
  ['########', '#  .#  #', '# #$$  #', '#   .# #', '## @   #', ' #  ####', ' ####'],
  ['########', '#  .   #', '# $##$ #', '#  @   #', '# $##$ #', '#  .  .#', '###  . #', '  ######'],
  [' ######', ' #    #', '## ## #', '#  $  #', '# .#$.#', '# @   #', '#######'],
  ['#########', '#   #   #', '# $ . $ #', '#  ###  #', '#.  @  .#', '#  ###  #', '# $   $ #', '#   .   #', '#########'],
  // ice
  ['########', '#@     #', '# $~~~.#', '#  #   #', '# $~~~~#', '#     .#', '########'],
  ['########', '#.~~~###', '#.~~~~~#', '#. $$$ #', '# @ # ##', '#      #', '########'],
  ['########', '#     ##', '#   $  #', '# $  $ #', '# #~~~~#', '#. ~~~~#', '###@ ..#', '########'],
  ['########', '#~#~~~ #', '##~~~~ #', '#~##~~ #', '#  $ $ #', '#    $ #', '#..#.@ #', '########'],
  ['########', '#. #   #', '#.$$. @#', '#  # $##', '#~~~~~ #', '#~~~~~##', '###  # #', '########'],
  // holes
  ['########', '#  #   #', '#@$o  .#', '# $#   #', '#  #   #', '########'],
  ['########', '##o # ##', '##$$ $ #', '#      #', '### #  #', '#  .. @#', '########'],
  ['#########', '#   @## #', '#  $ #  #', '# $. oo #', '# # $#$ #', '#    # .#', '#########'],
  // both
  ['########', '#   #  #', '# $ # .#', '#.~~#$ #', '# ~~o  #', '# ~~#$ #', '# # # @#', '########'],
  ['#########', '#    # .#', '# #~~#$ #', '# ~~~oo #', '# $$ #  #', '# $ @#  #', '#   ## .#', '#########'],
];
/** The fewest moves each can be done in (checked by the solver). */
export const CRATE_PAR = [2, 7, 11, 12, 16, 21, 24, 31, 33, 37, 10, 20, 24, 31, 49, 12, 37, 48, 41, 83];

export function parseCrates(lines) {
  const H = lines.length, W = Math.max(...lines.map((l) => l.length));
  const wall = [], goals = [], boxes = [], ice = [], holes = [];
  let p = null;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = lines[r][c] || ' ';
    if (ch === '#') wall.push([c, r]);
    if (ch === '~') ice.push([c, r]);
    if (ch === 'o') holes.push([c, r]);
    if ('.*+'.includes(ch)) goals.push([c, r]);
    if ('$*'.includes(ch)) boxes.push([c, r]);
    if ('@+'.includes(ch)) p = [c, r];
  }
  // floor: what you can reach from the start (outside the walls stays empty)
  const floor = new Set();
  const at = ([c, r]) => r * W + c;
  const isWall = new Set(wall.map(at));
  const q = [p];
  floor.add(at(p));
  while (q.length) {
    const [c, r] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (r + dy) * W + c + dx;
      if (c + dx < 0 || r + dy < 0 || c + dx >= W || r + dy >= H || isWall.has(n) || floor.has(n)) continue;
      floor.add(n);
      q.push([c + dx, r + dy]);
    }
  }
  return { W, H, wall, goals, boxes, p, floor, isWall, ice, holes, isIce: new Set(ice.map(at)), isHole: new Set(holes.map(at)) };
}

const wallAt = (L, c, r) => c < 0 || r < 0 || c >= L.W || r >= L.H || L.isWall.has(r * L.W + c);
/** S: { p, boxes: [[c, r]], sunk: [bool] }. A sunk crate lies in the hole it filled. */
export const boxAt = (S, c, r) => S.boxes.findIndex(([x, y], i) => !S.sunk[i] && x === c && y === r);
export const openHole = (L, S, c, r) => L.isHole.has(r * L.W + c) && !S.boxes.some(([x, y], i) => S.sunk[i] && x === c && y === r);
export const allDone = (L, S) => L.goals.every(([c, r]) => boxAt(S, c, r) >= 0);

/** One step (or shove) in a direction: null when something is in the way, else { p, bi, to, sinks } (bi -1: no crate). */
export function shove(L, S, dx, dy) {
  const n = [S.p[0] + dx, S.p[1] + dy];
  if (wallAt(L, ...n) || openHole(L, S, ...n)) return null;
  const bi = boxAt(S, ...n);
  if (bi < 0) return { p: n, bi };
  const free = (c, r) => !wallAt(L, c, r) && boxAt(S, c, r) < 0;
  let to = [n[0] + dx, n[1] + dy];
  if (!free(...to)) return null;
  while (L.isIce.has(to[1] * L.W + to[0]) && free(to[0] + dx, to[1] + dy)) to = [to[0] + dx, to[1] + dy];
  return { p: n, bi, to, sinks: openHole(L, S, ...to) };
}
