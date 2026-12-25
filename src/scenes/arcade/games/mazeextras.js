import { seeded } from '../../../core/world.js';

// What Tunnel Trek's later mazes have besides tunnels, worked out from the maze alone (nothing drawn):
//   crystals (level 3 on): three, in dead ends off the way; optional
//   gates (level 5 on, two from level 13): across the way, each with its own key somewhere on this side of it
//   moles (level 7 on, up to three): they wander, and a mole that bumps into you blows out your lamp: the map is gone
//   loops (level 9 on): a few walls knocked through, never past a gate
const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Steps from a tile to every tile it can reach (walls and shut tiles stop it): Map of tile index -> steps. */
export function spread(m, from, shut = new Set()) {
  const at = (c, r) => r * m.W + c, seen = new Map([[at(from.c, from.r), 0]]), q = [from];
  for (let i = 0; i < q.length; i++) for (const [dx, dy] of D) {
    const c = q[i].c + dx, r = q[i].r + dy, k = at(c, r);
    if (r < 0 || c < 0 || r >= m.H || c >= m.W || m.g[r][c] || seen.has(k) || shut.has(k)) continue;
    seen.set(k, seen.get(at(q[i].c, q[i].r)) + 1);
    q.push({ c, r });
  }
  return seen;
}

/** The way from start to end, tile by tile. */
export function wayOut(m, from = m.start, to = m.end) {
  const d = spread(m, to), way = [from];
  while (way.at(-1).c !== to.c || way.at(-1).r !== to.r) {
    const p = way.at(-1), here = d.get(p.r * m.W + p.c);
    const s = D.map(([x, y]) => ({ c: p.c + x, r: p.r + y })).find((q) => d.get(q.r * m.W + q.c) === here - 1);
    if (!s) return null;
    way.push(s);
  }
  return way;
}

export function mazeExtras(m, level, seed) {
  const rnd = seeded(seed + 5), at = (p) => p.r * m.W + p.c, un = (k) => ({ c: k % m.W, r: Math.floor(k / m.W) });
  const out = { crystals: [], gates: [], moles: [] };
  const way = wayOut(m), onWay = new Set(way.map(at)), taken = new Set([at(m.start), at(m.end)]);
  const exits = (p) => D.filter(([x, y]) => !m.g[p.r + y][p.c + x]).length;
  const ends = [];
  for (let r = 1; r < m.H; r += 2) for (let c = 1; c < m.W; c += 2) if (exits({ c, r }) === 1 && !taken.has(at({ c, r }))) ends.push({ c, r });
  const wants = level >= 12 ? [0.42, 0.78] : level >= 4 ? [0.62] : [];
  for (const f of wants) {
    let i = Math.round(way.length * f);
    if (i % 2 === 0) i++; // between two rooms, never in one
    out.gates.push({ ...way[i], kind: out.gates.length });
  }
  // each key: this side of its gate (and past the gate before), the dead end furthest off the way
  out.gates.forEach((g, n) => {
    const near = spread(m, m.start, new Set(out.gates.slice(n).map(at)));
    const off = (p) => Math.min(...way.map((w) => Math.abs(w.c - p.c) + Math.abs(w.r - p.r))) + rnd();
    const spots = ends.filter((p) => near.has(at(p)) && !taken.has(at(p)));
    const list = spots.length ? spots : [...near.keys()].map(un).filter((p) => !taken.has(at(p)) && at(p) !== at(m.start));
    g.key = list.sort((a, b) => off(b) - off(a))[0];
    taken.add(at(g.key));
  });
  if (level >= 2) {
    const free = ends.filter((p) => !taken.has(at(p)));
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    const rest = [...spread(m, m.start).keys()].map(un).filter((p) => p.c % 2 && p.r % 2 && !onWay.has(at(p)) && !free.some((q) => at(q) === at(p)));
    for (const p of [...free, ...rest]) if (out.crystals.length < 3 && !taken.has(at(p))) { out.crystals.push(p); taken.add(at(p)); }
  }
  if (level >= 8) { // loops: only between tunnels that belong to the same side of every gate
    const shut = new Set(out.gates.map(at)), side = new Map();
    let s = 0;
    for (const k of spread(m, m.start).keys()) if (!side.has(k) && !shut.has(k)) { for (const q of spread(m, un(k), shut).keys()) side.set(q, s); s++; }
    const walls = [];
    for (let r = 1; r < m.H - 1; r++) for (let c = 1; c < m.W - 1; c++) {
      if (!m.g[r][c] || (r + c) % 2 === 0) continue;
      const [a, b] = r % 2 ? [{ c: c - 1, r }, { c: c + 1, r }] : [{ c, r: r - 1 }, { c, r: r + 1 }];
      if (side.has(at(a)) && side.get(at(a)) === side.get(at(b)) && !taken.has(at(a)) && !taken.has(at(b))) walls.push({ c, r });
    }
    for (let i = 0; i < 3 + Math.floor((level - 8) / 2) && walls.length; i++) { const [w] = walls.splice(Math.floor(rnd() * walls.length), 1); m.g[w.r][w.c] = 0; }
  }
  const moles = level >= 16 ? 3 : level >= 11 ? 2 : level >= 6 ? 1 : 0;
  for (let i = 0; i < moles; i++) { const w = way[Math.floor(way.length * (0.4 + 0.25 * i))]; out.moles.push({ ...w }); }
  return out;
}
