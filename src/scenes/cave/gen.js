import { seeded } from '../../core/world.js';

// The caves themselves, as data (no three.js here): room pieces, the layout, the movement model that proves the way out, where
// dangers, treasure, and critters go, and the hand-made levels.

const RW = 10, RH = 8; // room size in tiles
export const DEPTHS = [{ cols: 4, rows: 4 }, { cols: 4, rows: 5 }, { cols: 5, rows: 5 }];
export const TL = { EMPTY: 0, DIRT: 1, ROCK: 2, LADDER: 3, VINE: 4, PLAT: 5, GOLD: 6, MUD: 7, HONEY: 8, MUSH: 9, SPIKE: 10, CSPIKE: 11, GOO: 12, CRUMB: 13 };
export const SOLID = [false, true, true, false, false, false, true, false, false, true, false, false, false, true];
export const CLIMBY = [false, false, false, true, true, false, false, false, false, false, false, false, false, false];
export const BREAKABLE = [false, true, false, false, false, false, true, false, false, false, true, true, false, true];
// Cells that cost a heart: floor spikes, ceiling spikes and hot goo / icy water.
export const HAZ = [false, false, false, false, false, false, false, false, false, false, true, true, true, false];
const SAFE_DROP = 8; // longest fall (in rows) the solvability model may use; real falls hurt above HURT_FALL

// Legend: # dirt, g dirt with gold inside, ? maybe dirt, H ladder, V vine, = wooden ledge,
// m bouncy mushroom, u mud, h honey, * gem, $ gold, C crate, o snowball.
// Path rooms keep the left/right edges open on rows 5-6 (floor on row 7). U rooms have row 0
// open in columns 3-6; D rooms have a hole in row 7 inside columns 3-6.
const ROOMS = {
  LR: [
    ['##########', '###....###', '#.$..*...#', '#.####.$.#', '..........', '..........', '....m.....', '##########'],
    ['##########', '##......##', '#...**...#', '....##....', '...####...', '..######..', '.########.', '##########'],
    ['##########', '#..$..$..#', '#.======.#', '#........#', '..#....#..', '..#hhhh#..', '..######..', '##########'],
    ['##########', '#..*.$*..#', '#H######H#', '#H......H#', '.H......H.', '.H......H.', '.H..o...H.', '##########'],
    ['##########', '####..####', '##......##', '#...$*...#', '..........', '...#..#...', 'uu.#..#.uu', '##########'],
    ['##########', '#V......V#', '#V..**..V#', '#V.====.V#', '..........', '..........', '....??....', '##########'],
    ['##########', '#.C....###', '#####H.$.#', '#....H...#', '.....H....', '...#.H.#..', '...#.H.#..', '##########'],
  ],
  LRD: [
    ['##########', '#.$....$.#', '#.##..##.#', '#........#', '..........', '..........', '..........', '###....###'],
    ['##########', '##..*...##', '#...##...#', '#.......$#', '...====...', '..........', '..........', '##......##'],
    ['##########', '#$......$#', '##..**..##', '#........#', '..........', '..#....#..', '..##..##..', '###....###'],
    ['##########', '#*..##..*#', '#..####..#', '#........#', '..........', '....H.....', '....H.....', '###.H..###'],
    ['##########', '#..#..#..#', '#$.#..#.$#', '#..#..#..#', '#=.#..#.=#', '..........', '..o....o..', '#####..###'],
  ],
  LRU: [
    ['###....###', '#........#', '#.$....*.#', '#..####..#', '..........', '..........', '..........', '##########'],
    ['###....###', '##......##', '#...==...#', '#........#', '..*....*..', '...#..#...', '...#uu#...', '##########'],
    ['###....###', '#........#', '#..V..V..#', '#..V..V..#', '...V..V...', '..........', '.$..oo..$.', '##########'],
    ['###....###', '#........#', '#........#', '#.##..##.#', '..#....#..', '..........', '.m......m.', '##########'],
    ['###....###', '#g......g#', '##......##', '#...##...#', '...####...', '..........', '.hh....hh.', '##########'],
  ],
  LRUD: [
    ['###....###', '#........#', '#.##..##.#', '#........#', '..........', '...=..=...', '..........', '###....###'],
    ['###....###', '#..#..#..#', '#.*#..#*.#', '#.##..##.#', '....==....', '..........', '..........', '##......##'],
    ['###....###', '#........#', '#.$.##.$.#', '#..####..#', '..........', '.==....==.', '..........', '####..####'],
    ['###.H..###', '#...H..*.#', '#.$.H....#', '#.##H###.#', '....H.....', '....H.....', '....H.....', '###.H..###'],
  ],
  SIDE: [
    ['##########', '#gg####gg#', '##########', '####gg####', '##########', '#g######g#', '##########', '##########'],
    ['##########', '##..*...##', '#..####..#', '#$......$#', '...####...', '..........', '..C....*..', '##########'],
    ['##########', '#...##...#', '#.$....$.#', '#..====..#', '?........?', '?........?', '#hh.**.hh#', '##########'],
    ['##########', '#..*..*..#', '#H######H#', '#H......H#', '#H..C...H#', '.H......H.', '.H.uuuu.H.', '##########'],
    ['##########', '#**....**#', '#==....==#', '#........#', '#........#', '..........', '...m..m...', '##########'],
    ['##########', '##########', '###....###', '##..**..##', '#........#', '..........', '..o....o..', '##########'],
    ['##########', '#V.V..V.V#', '#V.V..V.V#', '#..V..V..#', '..........', '...$..$...', '....CC....', '##########'],
    ['####..####', '#........#', '#.*....*.#', '#...##...#', '..........', '..........', '...g##g...', '##########'],
  ],
};

function poolFor(nd) {
  if (nd.U && nd.D) return ROOMS.LRUD;
  if (nd.D) return [...ROOMS.LRD, ...ROOMS.LRUD];
  if (nd.U) return [...ROOMS.LRU, ...ROOMS.LRUD];
  return [...ROOMS.LR, ...ROOMS.LRU];
}

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

/** Room grid + tiles for one attempt (Spelunky-style path walk through the room grid). */
function layoutCave(rand, cols, rows, depth, forceSimple = false) {
  const need = Array.from({ length: rows }, () => Array(cols).fill(null)); // null = side room
  let c = Math.floor(rand() * cols), r = 0;
  const startRoom = { c, r };
  need[0][c] = { U: false, D: false };
  const path = [{ c, r }];
  let dir = c === 0 ? 1 : c === cols - 1 ? -1 : rand() < 0.5 ? -1 : 1;
  for (let guard = 0; guard < 200; guard++) {
    const atEdge = (dir < 0 && c === 0) || (dir > 0 && c === cols - 1);
    if (atEdge || rand() < 0.3) {
      if (r === rows - 1) break; // this room holds the exit
      need[r][c].D = true;
      r++;
      need[r][c] = { U: true, D: false };
      dir = c === 0 ? 1 : c === cols - 1 ? -1 : rand() < 0.5 ? -1 : 1;
    } else {
      c += dir;
      need[r][c] = { U: false, D: false };
    }
    path.push({ c, r });
  }
  const exitRoom = { c, r };

  const W = cols * RW + 2, H = rows * RH + 2;
  const grid = new Uint8Array(W * H).fill(TL.ROCK);
  const marks = [];
  const snowChance = [0.35, 0.55, 0.75][depth] ?? 0.6;
  for (let ry = 0; ry < rows; ry++) {
    for (let rx = 0; rx < cols; rx++) {
      const nd = need[ry][rx];
      // Last-resort layout: plain path rooms where every drop has a ladder.
      const simple = nd && (nd.U && nd.D ? ROOMS.LRUD[3] : nd.D ? ROOMS.LRD[3] : nd.U ? ROOMS.LRU[0] : ROOMS.LR[0]);
      let tpl = forceSimple && nd ? simple : pick(rand, nd ? poolFor(nd) : ROOMS.SIDE);
      if (rand() < 0.5) tpl = tpl.map((row) => row.split('').reverse().join(''));
      for (let y = 0; y < RH; y++) {
        for (let x = 0; x < RW; x++) {
          const ch = tpl[y][x];
          const gc = 1 + rx * RW + x, gr = 1 + ry * RH + y;
          let tile = TL.EMPTY;
          if (ch === '#') tile = TL.DIRT;
          else if (ch === 'g') tile = TL.GOLD;
          else if (ch === '?') tile = rand() < 0.5 ? TL.DIRT : TL.EMPTY;
          else if (ch === 'H') tile = TL.LADDER;
          else if (ch === 'V') tile = TL.VINE;
          else if (ch === '=') tile = TL.PLAT;
          else if (ch === 'u') tile = TL.MUD;
          else if (ch === 'h') tile = TL.HONEY;
          else if (ch === 'm') tile = TL.MUSH;
          else if (ch === '*' && rand() < 0.6) marks.push({ c: gc, r: gr, kind: 'gem' });
          else if (ch === '$' && rand() < 0.75) marks.push({ c: gc, r: gr, kind: 'gold' });
          else if (ch === 'C' && rand() < 0.55) marks.push({ c: gc, r: gr, kind: 'crate' });
          else if (ch === 'o' && rand() < snowChance) marks.push({ c: gc, r: gr, kind: 'snow' });
          grid[gr * W + gc] = tile;
        }
      }
    }
  }
  // A little gold glitters in exposed dirt everywhere.
  for (let r2 = 1; r2 < H - 1; r2++) {
    for (let c2 = 1; c2 < W - 1; c2++) {
      const i = r2 * W + c2;
      if (grid[i] !== TL.DIRT) continue;
      const open = !SOLID[grid[i - 1]] || !SOLID[grid[i + 1]] || !SOLID[grid[i - W]] || !SOLID[grid[i + W]];
      if (open && rand() < 0.05) grid[i] = TL.GOLD;
    }
  }
  return { W, H, grid, cols, rows, need, path, startRoom, exitRoom, marks, depth };
}

/**
 * Tile queries for a level; `ropes` is an optional Set of cell indices with hanging ropes.
 * mode.safe (default true): danger cells count as walls and long falls are not allowed, so every
 * route found never costs a heart. mode.open: crumbly floors are treated as already crumbled.
 */
export function caveQuery(lv, ropes = null, mode = {}) {
  const { W, H, grid } = lv;
  const safe = mode.safe !== false, open = !!mode.open;
  const at = (c, r) => {
    const tl = c < 0 || r < 0 || c >= W || r >= H ? TL.ROCK : grid[r * W + c];
    return open && tl === TL.CRUMB ? TL.EMPTY : tl;
  };
  const pass = (c, r) => { const tl = at(c, r); return !SOLID[tl] && !(safe && HAZ[tl]); };
  const climb = (c, r) => CLIMBY[at(c, r)] || !!(ropes && c >= 0 && c < W && ropes.has(r * W + c));
  // Something to stand on: solid ground, a wooden ledge or the top of a ladder/vine.
  const support = (c, r) => {
    const b = at(c, r + 1);
    return SOLID[b] || b === TL.PLAT || (CLIMBY[b] && !CLIMBY[at(c, r)]);
  };
  const stand = (c, r) => pass(c, r) && (climb(c, r) || support(c, r));
  // Landing here doesn't hurt, however far you fell.
  const soft = (c, r) => { const tl = at(c, r); return tl === TL.MUD || tl === TL.HONEY || at(c, r + 1) === TL.MUSH; };
  return { W, H, at, pass, climb, support, stand, soft, safe };
}

/**
 * Every move from a standing (or hanging) cell. emit(c, r, act) is called for each landing cell.
 * Jumps reach 3 tiles up (4 from a mushroom), need head room, and move at most 1-3 tiles sideways
 * at the top; falls go straight down and may grab a ladder on the way. This is deliberately a bit
 * weaker than the real controls, so anything it can do, players can do. In safe mode a fall may
 * be at most SAFE_DROP rows (from the top of the jump) unless it ends somewhere soft.
 */
export function caveMoves(q, c, r, emit) {
  const fallFrom = (c2, r2, act, fromRow) => {
    for (let rr = r2; rr < q.H; rr++) {
      if (!q.pass(c2, rr)) return;
      const sup = q.support(c2, rr);
      if (q.climb(c2, rr)) emit(c2, rr, act);
      else if (sup && (!q.safe || rr - fromRow <= SAFE_DROP || q.soft(c2, rr))) emit(c2, rr, act);
      if (sup) return;
    }
  };
  const hanging = q.climb(c, r);
  const below = q.at(c, r + 1);
  const K = below === TL.MUSH && !hanging ? 4 : 3;
  if (hanging) {
    if (q.pass(c, r - 1) && (q.climb(c, r - 1) || q.support(c, r - 1))) emit(c, r - 1, { kind: 'up' });
    if (q.pass(c, r + 1)) {
      if (q.stand(c, r + 1)) emit(c, r + 1, { kind: 'down' });
      else fallFrom(c, r + 1, { kind: 'down' }, r);
    }
  } else if (q.climb(c, r + 1)) {
    emit(c, r + 1, { kind: 'down' });
  }
  if (below === TL.PLAT) fallFrom(c, r + 1, { kind: 'drop' }, r);
  for (let k = 0; k <= K; k++) {
    if (k > 0 && !q.pass(c, r - k)) break;
    if (k > 0 && q.climb(c, r - k)) emit(c, r - k, { kind: 'jump', k, dir: 0, i: 0 });
    if (k > 0 && !q.pass(c, r - k - 1)) continue; // need head room to hop onto a ledge at this height
    if (k > 0 && q.at(c, r - k + 1) === TL.PLAT) emit(c, r - k, { kind: 'jump', k, dir: 0, i: 0 });
    // A one-tile hop can carry you three tiles sideways (over a small pit or a patch of spikes).
    const maxI = k === 0 ? (q.pass(c, r - 1) ? 3 : 1) : k >= K ? 1 : k === 1 ? 3 : 2;
    for (const dir of [-1, 1]) {
      for (let i = 1; i <= maxI; i++) {
        const cx = c + dir * i, ry = r - k;
        if (!q.pass(cx, ry)) break;
        if (i >= 2 && (!q.pass(cx, ry - 1) || !q.pass(cx - dir, ry - 1))) break; // long hops need head room all the way
        const act = { kind: k === 0 && i === 1 ? 'walk' : 'jump', k, dir, i };
        if (q.stand(cx, ry)) emit(cx, ry, act);
        else fallFrom(cx, ry, act, ry);
      }
    }
  }
}

/** Breadth-first search over the movement model. Returns { prev, act, seen }. */
export function caveSearch(q, from, stopAt = -1) {
  const n = q.W * q.H;
  const seen = new Uint8Array(n);
  const prev = new Int32Array(n).fill(-1);
  const act = new Array(n);
  const edges = new Map();
  const queue = [from];
  seen[from] = 1;
  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h];
    if (cur === stopAt) break;
    const out = [];
    caveMoves(q, cur % q.W, Math.floor(cur / q.W), (c, r, a) => {
      const i = r * q.W + c;
      out.push(i);
      if (seen[i]) return;
      seen[i] = 1;
      prev[i] = cur;
      act[i] = a;
      queue.push(i);
    });
    edges.set(cur, out);
  }
  return { seen, prev, act, edges, order: queue };
}

/**
 * Checks a level: can the exit be reached from the entrance, and can the exit still be reached
 * from every spot you can get to (no pits that need a rope)? Picks the exit if none is set.
 */
export function analyseCave(lv, mode = { safe: false }) {
  const q = caveQuery(lv, null, mode);
  const { W } = lv;
  const start = lv.entrance.r * W + lv.entrance.c;
  const s = caveSearch(q, start);
  if (!lv.exit) {
    // Exit: the lowest reachable flat spot with room for a door in the exit room.
    const er = lv.exitRoom;
    let best = [], bestScore = -1;
    for (let r = 1 + er.r * RH; r < 1 + (er.r + 1) * RH; r++) {
      for (let c = 1 + er.c * RW; c < 1 + (er.c + 1) * RW; c++) {
        const i = r * W + c;
        if (!s.seen[i] || q.climb(c, r) || !q.pass(c, r - 1) || !SOLID[q.at(c, r + 1)] || q.at(c, r + 1) === TL.MUSH) continue;
        if (q.at(c, r) !== TL.EMPTY) continue;
        const flat = (q.stand(c - 1, r) ? 1 : 0) + (q.stand(c + 1, r) ? 1 : 0);
        const score = r * 4 + flat;
        if (score > bestScore) { bestScore = score; best = [i]; } else if (score === bestScore) best.push(i);
      }
    }
    if (!best.length) return { ok: false, reach: s.order.length, trapped: -1 };
    const ei = best[Math.floor(lv.rand() * best.length)];
    lv.exit = { c: ei % W, r: Math.floor(ei / W) };
  }
  const exitIdx = lv.exit.r * W + lv.exit.c;
  if (!s.seen[exitIdx]) return { ok: false, reach: s.order.length, trapped: -1 };
  // Reverse search from the exit over the edges we found.
  const back = new Map();
  for (const [from, outs] of s.edges) for (const to of outs) { if (!back.has(to)) back.set(to, []); back.get(to).push(from); }
  const co = new Uint8Array(W * lv.H);
  const queue = [exitIdx];
  co[exitIdx] = 1;
  for (let h = 0; h < queue.length; h++) for (const f of back.get(queue[h]) || []) if (!co[f]) { co[f] = 1; queue.push(f); }
  let trapped = 0;
  for (const i of s.order) if (!co[i]) trapped++;
  return { ok: true, reach: s.order.length, trapped, seen: s.seen, pathLen: pathLength(s.prev, exitIdx, start) };
}

function pathLength(prev, to, from) {
  let n = 0;
  for (let i = to; i !== from && i >= 0; i = prev[i]) n++;
  return n;
}

/**
 * Shortest list of moves [{ idx, act }] from a cell to the exit (empty if unreachable).
 * Prefers a route that never touches a danger; falls back to any route.
 */
export function routeToExit(lv, fromIdx, ropes = null, safeOnly = false) {
  for (const safe of safeOnly ? [true] : [true, false]) {
    const q = caveQuery(lv, ropes, { safe });
    const exitIdx = lv.exit.r * lv.W + lv.exit.c;
    if (!q.stand(fromIdx % lv.W, Math.floor(fromIdx / lv.W))) continue;
    const s = caveSearch(q, fromIdx, exitIdx);
    if (!s.seen[exitIdx]) continue;
    const out = [];
    for (let i = exitIdx; i !== fromIdx; i = s.prev[i]) out.push({ idx: i, act: s.act[i] });
    return out.reverse();
  }
  return [];
}

/**
 * The full danger check for a level with its exit set. It must hold in every "world":
 * - safe, crumbly floors intact and safe, crumbly floors gone: the exit is reachable without
 *   touching a danger or falling too far, and from every spot you can reach that way too
 *   (so no danger is ever forced on you);
 * - unsafe with crumbly floors gone: nowhere you could tumble into is a dead end.
 */
export function checkCave(lv) {
  const hasCrumb = lv.grid.includes(TL.CRUMB);
  const a = analyseCave(lv, { safe: true });
  if (!a.ok || a.trapped) return { ok: false, seen: a.seen };
  if (hasCrumb) {
    const b = analyseCave(lv, { safe: true, open: true });
    if (!b.ok || b.trapped) return { ok: false, seen: a.seen };
    const c = analyseCave(lv, { safe: false, open: true });
    if (!c.ok || c.trapped) return { ok: false, seen: a.seen };
  }
  return { ok: true, seen: a.seen, reach: a.reach, pathLen: a.pathLen };
}

/** How many of each danger a depth gets: more further down and with more players. */
export function dangerBudget(depth, players = 1) {
  const f = 1 + (Math.max(1, players) - 1) * 0.12;
  const n = (list) => Math.round(list[depth] * f);
  return {
    spikes: n([3, 5, 7]), goo: n([1, 2, 3]), ceiling: n([1, 2, 3]), crumbs: n([2, 3, 4]),
    stalactites: n([2, 4, 6]), bats: [1, 2, 3][depth] + Math.floor((players - 1) / 2),
    grumbles: [1, 2, 3][depth] + Math.floor((players - 1) / 3), plants: [1, 2, 3][depth] + Math.floor((players - 1) / 4),
    hearts: [1, 2, 2][depth] + Math.floor((players - 1) / 2),
  };
}

/** Builds a checked cave for one depth. Same seed (and player count), same cave. */
export function generateCave(seed, depth = 0, players = 1) {
  const rand = seeded((seed * 7919 + depth * 104729 + 12345) >>> 0);
  const { cols, rows } = DEPTHS[depth];
  let best = null;
  for (let attempt = 1; attempt <= 80; attempt++) {
    const lv = layoutCave(rand, cols, rows, depth, attempt === 80);
    lv.rand = rand;
    if (!placeEntrance(lv)) continue;
    const res = analyseCave(lv);
    lv.attempts = attempt;
    if (!res.ok) continue;
    lv.reach = res.reach;
    lv.trapped = res.trapped;
    lv.pathLen = res.pathLen;
    if (res.trapped === 0) {
      // Also needs a route to the exit (and back from anywhere) without long falls.
      const safe = checkCave(lv);
      if (safe.ok) {
        lv.safe = true;
        placeDangers(lv, players);
        const fin = checkCave(lv);
        decorate(lv, fin.seen, players);
        return hideTreasure(lv, seed);
      }
    }
    if (!best || res.trapped < best.trapped) { best = lv; best.seen = res.seen; }
  }
  // Very rare: no fully safe layout. Use the best one, without fixed dangers.
  best.safe = false;
  decorate(best, best.seen, players);
  return best;
}

/** Tries spots for spikes, goo and crumbly floors, keeping each only if checkCave still passes. */
function placeDangers(lv, players) {
  const { W, H, grid, rand, depth } = lv;
  const budget = dangerBudget(depth, players);
  const ent = lv.entrance, ex = lv.exit;
  const q = caveQuery(lv, null, { safe: false });
  const seen = analyseCave(lv, { safe: true }).seen;
  const nearDoor = (c, r) => (Math.abs(c - ent.c) <= 3 && Math.abs(r - ent.r) <= 2) || (Math.abs(c - ex.c) <= 2 && Math.abs(r - ex.r) <= 2);
  const floorTile = (tl) => tl === TL.DIRT || tl === TL.ROCK || tl === TL.GOLD;
  // A cell on plain solid floor with open space above, where players actually walk.
  const floorSpot = (c, r) => grid[r * W + c] === TL.EMPTY && floorTile(q.at(c, r + 1)) && q.at(c, r - 1) === TL.EMPTY && seen[r * W + c] && !nearDoor(c, r);
  const shuffled = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const all = shuffled(Array.from({ length: W * H }, (_, i) => i));
  lv.dangers = { spikes: 0, goo: 0, ceiling: 0, crumbs: 0 };
  // Put a run of `tile` on cells, keep it if the cave still checks out.
  const tryRun = (cells, tile, key) => {
    const old = cells.map((i) => grid[i]);
    for (const i of cells) grid[i] = tile;
    if (checkCave(lv).ok) { lv.dangers[key]++; return true; }
    cells.forEach((i, k) => { grid[i] = old[k]; });
    return false;
  };
  const runFrom = (i, len, ok) => {
    const cells = [];
    for (let k = 0; k < len; k++) { const j = i + k; if (Math.floor(j / W) !== Math.floor(i / W) || !ok(j % W, Math.floor(j / W))) break; cells.push(j); }
    return cells;
  };
  const spread = (i, list, d) => list.every((j) => Math.abs((j % W) - (i % W)) + Math.abs(Math.floor(j / W) - Math.floor(i / W)) >= d);
  const placed = [];
  // Crumbly floors: dirt you walk on with a short drop below it.
  let left = budget.crumbs;
  for (const i of all) {
    if (left <= 0) break;
    const c = i % W, r = Math.floor(i / W);
    const crumbOk = (c2, r2) => {
      if (grid[r2 * W + c2] !== TL.DIRT || r2 >= H - 2 || nearDoor(c2, r2 - 1) || !seen[(r2 - 1) * W + c2] || q.at(c2, r2 - 1) !== TL.EMPTY) return false;
      if (Math.abs(c2 - ex.c) <= 1 && r2 - ex.r >= 1 && r2 - ex.r <= 2) return false; // the floor by the door
      // Something to land on 1-4 rows below.
      for (let k = 1; k <= 4; k++) { if (SOLID[q.at(c2, r2 + k)]) return k > 1; if (!q.pass(c2, r2 + k) || HAZ[q.at(c2, r2 + k)]) return false; }
      return false;
    };
    if (!crumbOk(c, r) || !spread(i, placed, 5)) continue;
    const cells = runFrom(i, 1 + Math.floor(rand() * 3), crumbOk);
    if (tryRun(cells, TL.CRUMB, 'crumbs')) { left--; placed.push(i); }
  }
  // Hot goo / icy water pools (2-3 wide), then spike patches (1-2 wide).
  for (const [key, tile, minLen, maxLen] of [['goo', TL.GOO, 2, depth >= 2 ? 3 : 2], ['spikes', TL.SPIKE, 1, 2]]) {
    left = budget[key];
    for (const i of all) {
      if (left <= 0) break;
      if (!floorSpot(i % W, Math.floor(i / W)) || !spread(i, placed, 4)) continue;
      const cells = runFrom(i, minLen + Math.floor(rand() * (maxLen - minLen + 1)), floorSpot);
      if (cells.length < minLen) continue;
      if (tryRun(cells, tile, key)) { left--; placed.push(i); }
    }
  }
  // Ceiling spikes: under solid rock, with at least two open rows below (so walking under is fine).
  left = budget.ceiling;
  const ceilOk = (c, r) => grid[r * W + c] === TL.EMPTY && floorTile(q.at(c, r - 1)) && q.at(c, r + 1) === TL.EMPTY && q.at(c, r + 2) === TL.EMPTY &&
    (seen[(r + 2) * W + c] || seen[(r + 3) * W + c] || seen[(r + 1) * W + c]) && !nearDoor(c, r) && !nearDoor(c, r + 2);
  for (const i of all) {
    if (left <= 0) break;
    if (!ceilOk(i % W, Math.floor(i / W)) || !spread(i, placed, 4)) continue;
    if (tryRun(runFrom(i, 1 + Math.floor(rand() * 3), ceilOk), TL.CSPIKE, 'ceiling')) { left--; placed.push(i); }
  }
}

function placeEntrance(lv) {
  const q = caveQuery(lv);
  const sr = lv.startRoom;
  let best = [], bestR = Infinity;
  for (let r = 1 + sr.r * RH; r < 1 + (sr.r + 1) * RH; r++) {
    for (let c = 1 + sr.c * RW; c < 1 + (sr.c + 1) * RW; c++) {
      if (q.at(c, r) !== TL.EMPTY || !q.pass(c, r - 1) || !SOLID[q.at(c, r + 1)] || q.at(c, r + 1) === TL.MUSH) continue;
      if (!q.stand(c - 1, r) || !q.stand(c + 1, r)) continue;
      if (r < bestR) { bestR = r; best = [c]; } else if (r === bestR) best.push(c);
    }
  }
  if (!best.length) return false;
  lv.entrance = { c: best[Math.floor(lv.rand() * best.length)], r: bestR };
  lv.exit = null;
  return true;
}

/** Treasure, crates, boulders, the lost puppy, hearts and critters, placed only where players can get. */
function decorate(lv, seen, players = 1) {
  const q = caveQuery(lv);
  const { W, rand } = lv;
  const ent = lv.entrance, ex = lv.exit;
  const nearDoor = (c, r) => (Math.abs(c - ent.c) <= 2 && Math.abs(r - ent.r) <= 1) || (Math.abs(c - ex.c) <= 1 && Math.abs(r - ex.r) <= 1);
  const used = new Set();
  lv.gems = [];
  lv.crates = [];
  lv.snowballs = [];
  for (const m of lv.marks) {
    const i = m.r * W + m.c;
    if (q.at(m.c, m.r) !== TL.EMPTY || nearDoor(m.c, m.r) || used.has(i)) continue;
    used.add(i);
    // (a safe start: no snowball that would roll at someone standing at the entrance, see placeCritters)
    if (m.kind === 'crate') { if (q.support(m.c, m.r)) lv.crates.push({ c: m.c, r: m.r }); } else if (m.kind === 'snow') { if (Math.abs(m.c - ent.c) > 9 || Math.abs(m.r - ent.r) > 3) lv.snowballs.push({ c: m.c, r: m.r }); }
    else lv.gems.push({ c: m.c, r: m.r, kind: m.kind });
  }
  // Spots on solid ground that players can reach.
  const floor = [];
  for (let i = 0; i < seen.length; i++) {
    if (!seen[i]) continue;
    const c = i % W, r = Math.floor(i / W);
    if (q.at(c, r) !== TL.EMPTY || !SOLID[q.at(c, r + 1)] || q.at(c, r + 1) === TL.MUSH || nearDoor(c, r) || used.has(i)) continue;
    floor.push(i);
  }
  for (const i of floor) if (rand() < 0.06) { used.add(i); lv.gems.push({ c: i % W, r: Math.floor(i / W), kind: 'gold' }); }
  const free = floor.filter((i) => !used.has(i));
  const take = (list) => {
    for (let tries = 0; tries < 40 && list.length; tries++) {
      const k = Math.floor(rand() * list.length);
      const i = list[k];
      list.splice(k, 1);
      if (!used.has(i)) { used.add(i); return { c: i % W, r: Math.floor(i / W) }; }
    }
    return null;
  };
  while (lv.crates.length < 2) {
    const s = take(free);
    if (!s) break;
    lv.crates.push(s);
  }
  // The puppy hides away from the doors, preferably in a side room.
  const far = free.filter((i) => {
    const c = i % W, r = Math.floor(i / W);
    return Math.abs(c - ent.c) + Math.abs(r - ent.r) > 12 && Math.abs(c - ex.c) + Math.abs(r - ex.r) > 6;
  });
  const roomOf = (i) => lv.need[Math.floor((Math.floor(i / W) - 1) / RH)]?.[Math.floor(((i % W) - 1) / RW)];
  const side = far.filter((i) => roomOf(i) === null);
  lv.puppy = take(side.length && rand() < 0.7 ? side : far.length ? far : free);
  placeCritters(lv, seen, players, used, free, take);
}

/** Hearts to pick up and the moving dangers: stalactites, bats, grumbles and pea plants. */
function placeCritters(lv, seen, players, used, free, take) {
  const { W, H, rand, depth } = lv;
  const q = caveQuery(lv, null, { safe: false });
  const budget = dangerBudget(depth, players);
  const ent = lv.entrance, ex = lv.exit;
  const nearEnt = (c, r, d) => Math.abs(c - ent.c) <= d && Math.abs(r - ent.r) <= d;
  const nearExit = (c, r, d) => Math.abs(c - ex.c) <= d && Math.abs(r - ex.r) <= d;
  const rock = (c, r) => { const tl = q.at(c, r); return tl === TL.DIRT || tl === TL.ROCK || tl === TL.GOLD; };
  const open = (c, r) => q.at(c, r) === TL.EMPTY;
  const seenBelow = (c, r, n) => { for (let k = 0; k <= n; k++) if (r + k < H && seen[(r + k) * W + c]) return true; return false; };
  const cells = [];
  for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) cells.push(r * W + c);
  const shuffled = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const far = (i, list, d) => list.every((o) => Math.abs(o.c - (i % W)) + Math.abs(o.r - Math.floor(i / W)) >= d);

  // Hearts lie on safe floor away from the entrance.
  lv.hearts = [];
  const heartSpots = free.filter((i) => !used.has(i) && !nearEnt(i % W, Math.floor(i / W), 6));
  for (let k = 0; k < budget.hearts; k++) { const s = take(heartSpots); if (s) lv.hearts.push(s); }

  // Stalactites: under rock, above a clear drop with no ladders, over places people walk.
  lv.stalactites = [];
  for (const i of shuffled(cells.slice())) {
    if (lv.stalactites.length >= budget.stalactites) break;
    const c = i % W, r = Math.floor(i / W);
    if (!open(c, r) || !rock(c, r - 1) || !open(c, r + 1) || nearEnt(c, r, 3) || nearExit(c, r, 2)) continue;
    if (Math.abs(c - ent.c) <= 3 && ent.r - r >= 0 && ent.r - r <= 10) continue; // (a safe start: none above the entrance)
    let ok = false;
    for (let k = 1; k <= 8; k++) {
      const tl = q.at(c, r + k);
      if (CLIMBY[tl] || HAZ[tl] || tl === TL.PLAT) break;
      if (SOLID[tl]) { ok = k >= 3 && seen[(r + k - 1) * W + c]; break; }
    }
    if (ok && far(i, lv.stalactites, 3)) lv.stalactites.push({ c, r });
  }

  // Bats roost under rock with room to swoop below.
  lv.bats = [];
  for (const i of shuffled(cells.slice())) {
    if (lv.bats.length >= budget.bats) break;
    const c = i % W, r = Math.floor(i / W);
    // (a safe start: out of swooping reach (6) of the entrance, so the first moments and the tutorial are calm)
    if (!rock(c, r - 1) || Math.hypot(c - ent.c, r - ent.r) < 8 || nearExit(c, r, 2)) continue;
    let roomy = true;
    for (let dr = 0; dr <= 2 && roomy; dr++) for (let dc = -1; dc <= 1; dc++) if (!q.pass(c + dc, r + dr) || HAZ[q.at(c + dc, r + dr)]) roomy = false;
    if (roomy && seenBelow(c, r + 1, 5) && far(i, lv.bats, 8)) lv.bats.push({ c, r });
  }

  // Grumbles patrol flat floors with room to jump over them (two open rows above the floor).
  lv.grumbles = [];
  const walkable = (c, r) => open(c, r) && rock(c, r + 1) && q.pass(c, r - 1) && q.pass(c, r - 2) && !HAZ[q.at(c, r - 1)] && !HAZ[q.at(c, r - 2)] && seen[r * W + c];
  const runs = [];
  for (let r = 1; r < H - 1; r++) {
    for (let c = 1; c < W - 1; c++) {
      if (!walkable(c, r) || walkable(c - 1, r)) continue;
      let c1 = c;
      while (walkable(c1 + 1, r)) c1++;
      if (c1 - c + 1 >= 4 && !(r === ent.r && ent.c >= c - 5 && ent.c <= c1 + 5) && !nearEnt(c, r, 5) && !nearEnt(c1, r, 5)) runs.push({ c0: c, c1, r });
    }
  }
  for (const run of shuffled(runs)) {
    if (lv.grumbles.length >= budget.grumbles) break;
    if (lv.grumbles.some((g) => Math.abs(g.r - run.r) < 3 && Math.abs((g.c0 + g.c1) / 2 - (run.c0 + run.c1) / 2) < 8)) continue;
    lv.grumbles.push({ c0: run.c0, c1: run.c1, r: run.r });
  }

  // Pea plants grow out of a wall and spit along a floor lane you can hop over.
  lv.plants = [];
  for (const i of shuffled(cells.slice())) {
    if (lv.plants.length >= budget.plants) break;
    const c = i % W, r = Math.floor(i / W);
    if (!rock(c, r) || c <= 1 || c >= W - 2) continue;
    for (const dir of [-1, 1]) {
      const fc = c + dir;
      if (!open(fc, r) || !rock(fc, r + 1) || !seen[r * W + fc] || !q.pass(fc, r - 1)) continue;
      let len = 0;
      for (let k = 1; k <= 9; k++) {
        const lc = c + dir * k;
        if (!q.pass(lc, r) || HAZ[q.at(lc, r)] || CLIMBY[q.at(lc, r)]) break;
        if (q.support(lc, r) && !q.pass(lc, r - 1)) break; // needs room to hop over the peas
        if (nearEnt(lc, r, 2)) { len = 0; break; }
        if (nearExit(lc, r, 2)) break; // no peas flying around the door
        len = k;
      }
      if (len >= 4 && !nearExit(fc, r, 2) && lv.plants.every((p) => p.r !== r || Math.abs(p.c - c) > 6) && far(i, lv.plants, 6)) { lv.plants.push({ c, r, dir, len }); break; }
    }
  }
}

export const GEAR = {
  boots: { price: 36, color: 0x5fd068 },
  brolly: { price: 28, color: 0xff5d73 },
  gloves: { price: 42, color: 0xffa94d },
  magnet: { price: 24, color: 0xe5484d },
  hat: { price: 32, color: 0xffd23f },
  heart: { price: 45, color: 0xff7eb6 },
  bigbomb: { price: 26, color: 0x9b5de5 },
};
export const GEAR_IDS = Object.keys(GEAR);

const CHAR = { '#': 'DIRT', R: 'ROCK', H: 'LADDER', V: 'VINE', '=': 'PLAT', m: 'MUSH', x: 'CRUMB', '^': 'SPIKE', h: 'HONEY' };

/** Rows of text (without the rock frame) as a level like generateCave()'s: no treasure, no critters. */
function levelFrom(rows, depth) {
  const W = rows[0].length + 2, H = rows.length + 2;
  const grid = new Uint8Array(W * H).fill(TL.ROCK);
  const gems = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    grid[(y + 1) * W + x + 1] = TL[CHAR[ch] || 'EMPTY'];
    if (ch === '*' || ch === '$') gems.push({ c: x + 1, r: y + 1, kind: ch === '*' ? 'gem' : 'gold' });
  }));
  return { W, H, grid, depth, gems, crates: [], snowballs: [], hearts: [], stalactites: [], bats: [], grumbles: [], plants: [], puppy: null, need: [], safe: true, special: true };
}

const CAMP = [
  '########################',
  '####................####',
  '##....................##',
  '#......................#',
  '#......................#',
  '........................',
  '........................',
  '........................',
  '########################',
  '########################',
  '########################',
  '########################',
];

/** The camp before cave `depth`: what Digby sells is drawn from the seed. */
export function campLevel(seed, depth) {
  const lv = levelFrom(CAMP, depth);
  const rand = seeded((seed * 31 + depth * 977 + 5) >>> 0);
  const pool = GEAR_IDS.slice();
  lv.stock = [];
  for (let k = 0; k < 3; k++) lv.stock.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  lv.stock.push('bundle', 'oil');
  lv.entrance = { c: 3, r: 8 };
  lv.exit = { c: 22, r: 8 };
  return lv;
}

// Pieces of the way up, 16 wide and 8 high. Each has footing on its bottom row and again near its top, so any piece
// fits on any other; the finished shaft is checked with the movement model all the same (see escapeLevel).
export const CLIMBS = [
  ['................', '................', '..====....====..', '...*........*...', '.....======.....', '................', '................', '##====.##.====##'],
  ['....V......V....', '....V......V....', '....V......V....', '....V..##..V....', '....V..##..V....', '....V......V....', '.......**.......', '..====....====..'],
  ['................', '................', '..====.##.====..', '.......##.......', '.....*....*.....', '................', '.....m....m.....', '#.====.##.====.#'],
  ['................', '.xxxx......xxxx.', '................', '.......$$.......', '....xxxxxxxx....', '................', '................', '..===......===..'],
  ['...H........H...', '...H........H...', '...H..####..H...', '...H...**...H...', '...H........H...', '...H........H...', '...H........H...', '##=H==....==H=##'],
  ['................', '..======........', '....*...........', '................', '......========..', '................', '......^.........', '..====####====..'],
  ['................', '###==......==###', '................', '...##......##...', '.......**.......', '.....======.....', '................', '#.====....====.#'],
  ['................', '....==....==....', '.....*....*.....', '..===..==..===..', '................', '.....======.....', '................', '.=====.##.=====.'],
  ['................', '...xx.####.xx...', '................', '................', '...====..====...', '......^..^......', '......####......', '.xx==......==xx.'],
];
const TOP = ['................', '................', '................', '................', '................', '....========....'];
const BASE = ['................', '.====......====.', '................', '................', '.....======.....', '................', '................', '################'];

/** The shaft out of the caves, from the Crystal Heart's hall to the door at the top. Checked: it can be climbed. */
export function escapeLevel(seed, pieces = 7, only = null, any = false) {
  const rand = seeded((seed * 131 + 77) >>> 0);
  for (let attempt = 0; attempt < 60; attempt++) {
    const rows = [...TOP];
    let last = -1;
    for (let k = 0; k < pieces; k++) {
      let i = only ? only[k % only.length] : Math.floor(rand() * CLIMBS.length);
      if (!only && i === last) i = (i + 1) % CLIMBS.length;
      last = i;
      rows.push(...(rand() < 0.5 || only ? CLIMBS[i] : CLIMBS[i].map((r) => [...r].reverse().join(''))));
    }
    rows.push(...BASE);
    const lv = levelFrom(rows, 2);
    lv.entrance = { c: 3, r: lv.H - 3 };
    lv.exit = { c: 8, r: TOP.length - 1 };
    lv.heart = { c: 9, r: lv.H - 3 };
    if (any || climbable(lv)) { lv.attempts = attempt + 1; return lv; }
  }
  return null;
}

/** Up the shaft without touching a danger, with the crumbly floors in place. */
export function climbable(lv) {
  const q = caveQuery(lv, null, { safe: true });
  const s = caveSearch(q, lv.entrance.r * lv.W + lv.entrance.c);
  return !!s.seen[lv.exit.r * lv.W + lv.exit.c];
}

/** A key and a locked chest on floor you can reach, far from each other (after everything else, with its own dice). */
export function hideTreasure(lv, seed) {
  const { W, H } = lv;
  const rand = seeded((seed * 57 + lv.depth * 13 + 3) >>> 0);
  const q = caveQuery(lv, null, { safe: true });
  const s = caveSearch(q, lv.entrance.r * W + lv.entrance.c);
  const taken = new Set();
  const busy = (c, r) => taken.add(r * W + c);
  for (const list of [lv.gems, lv.crates, lv.snowballs, lv.hearts]) for (const o of list) busy(o.c, o.r);
  if (lv.puppy) busy(lv.puppy.c, lv.puppy.r);
  const spots = [];
  for (let i = 0; i < W * H; i++) {
    if (!s.seen[i] || taken.has(i)) continue;
    const c = i % W, r = Math.floor(i / W);
    if (q.at(c, r) !== TL.EMPTY || ![TL.DIRT, TL.ROCK, TL.GOLD].includes(q.at(c, r + 1)) || !q.pass(c, r - 1)) continue;
    if (Math.abs(c - lv.entrance.c) + Math.abs(r - lv.entrance.r) < 9 || Math.abs(c - lv.exit.c) + Math.abs(r - lv.exit.r) < 5) continue;
    spots.push({ c, r });
  }
  lv.key = lv.chest = null;
  if (spots.length < 2) return lv;
  let best = null;
  for (let k = 0; k < 24; k++) {
    const a = spots[Math.floor(rand() * spots.length)], b = spots[Math.floor(rand() * spots.length)];
    const d = Math.abs(a.c - b.c) + Math.abs(a.r - b.r) + rand() * 8;
    if (!best || d > best.d) best = { a, b, d };
  }
  if (Math.abs(best.a.c - best.b.c) + Math.abs(best.a.r - best.b.r) < 8) return lv;
  lv.key = best.a;
  lv.chest = best.b;
  return lv;
}
