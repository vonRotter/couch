// The fewest moves for a Crate Shove level (breadth first over every step), or null. Used by games.test.mjs.
import { parseCrates, shove, allDone } from '../../src/scenes/arcade/games/cratelevels.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function solveCrates(lines, { max = 400000, path = false } = {}) {
  const L = parseCrates(lines), W = L.W;
  const key = (S) => S.p[1] * W + S.p[0] + '|' + S.boxes.map(([c, r], i) => (S.sunk[i] ? -1 : 1) * (r * W + c)).sort((a, b) => a - b).join();
  let from = [{ p: L.p, boxes: L.boxes, sunk: L.boxes.map(() => false), prev: null }];
  const seen = new Set([key(from[0])]);
  for (let n = 1; from.length; n++) {
    const next = [];
    for (const S of from) for (const d of DIRS) {
      const m = shove(L, S, ...d);
      if (!m) continue;
      const T = { p: m.p, boxes: S.boxes, sunk: S.sunk, prev: path ? S : null, d, push: m.bi >= 0 };
      if (m.bi >= 0) { T.boxes = S.boxes.map((b, i) => (i === m.bi ? m.to : b)); if (m.sinks) T.sunk = S.sunk.map((b, i) => b || i === m.bi); }
      const k = key(T);
      if (seen.has(k)) continue;
      if (allDone(L, T)) { if (!path) return { moves: n, seen: seen.size }; const steps = []; for (let q = T; q.prev; q = q.prev) steps.unshift({ d: q.d, push: q.push }); return { moves: n, seen: seen.size, steps }; }
      seen.add(k);
      if (seen.size > max) return null;
      next.push(T);
    }
    from = next;
  }
  return null;
}
