// Solves a Portal Pals room for one player: breadth first over (player, two portals, crates), counting the portals
// shot. Returns { par, steps } or null. The rules are those of src/scenes/portal.js, one cell at a time.
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BEAM = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }, HOT = { '}': [1, 0], '{': [-1, 0], i: [0, -1], '!': [0, 1] };

export function solve(room, { limit = 6e6, portals = true, path = false } = {}) {
  const map = room.map, H = map.length, W = map[0].length, at = (c, r) => (r < 0 || r >= H || c < 0 || c >= W ? '#' : map[r][c]);
  const id = (c, r) => r * W + c, solid = (ch) => ch === '#' || ch === 'W' || ch in BEAM || ch in HOT && ch !== 'i' || ch === 'i' || (ch >= '1' && ch <= '4');
  const boxes0 = [], plates = [], lamps = [], beams = [], faces = [null], faceId = new Map();
  let start = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = map[r][c];
    if (ch === 'S' && !start) start = id(c, r);
    if (ch === 'X') boxes0.push(id(c, r));
    if (ch >= 'a' && ch <= 'd') plates.push([id(c, r), ch.toUpperCase()]);
    if (ch >= '1' && ch <= '4') lamps.push([id(c, r), 'ABCD'[ch - 1]]);
    if (ch in BEAM) beams.push([c, r, BEAM[ch], false]);
    if (ch in HOT) beams.push([c, r, HOT[ch], true]);
    if (ch === 'W') DIRS.forEach(([dc, dr], d) => { const o = at(c + dc, r + dr); if (!solid(o) && o !== ' ' && o !== 'G') { faceId.set(`${c},${r},${d}`, faces.length); faces.push([c, r, dc, dr]); } });
  }
  const pack = (p, a, b, bx) => `${p},${a},${b},${bx.join('.')}`;
  /** Which doors are open, and which cells are hot. */
  const world = (p, a, b, bx) => {
    let open = new Set(), hot;
    for (let n = 0; n < 4; n++) {
      const lit = new Set();
      hot = new Set();
      for (const [c0, r0, d0, isHot] of beams) {
        let c = c0, r = r0, [dc, dr] = d0;
        for (let k = 0; k < 120; k++) {
          c += dc; r += dr;
          const ch = at(c, r), cell = id(c, r);
          if (ch === 'W') {
            const f = faceId.get(`${c},${r},${DIRS.findIndex((q) => q[0] === -dc && q[1] === -dr)}`);
            const to = f && f === a && b ? faces[b] : f && f === b && a ? faces[a] : null;
            if (!to) break;
            [c, r, dc, dr] = to;
            continue;
          }
          if (ch >= '1' && ch <= '4') { if (!isHot) lit.add(cell); break; }
          if (solid(ch) || (ch >= 'A' && ch <= 'D' && !open.has(ch)) || bx.includes(cell)) break;
          if (isHot) hot.add(cell);
        }
      }
      const next = new Set('ABCD'.split('').filter((L) => { const ps = plates.filter((q) => q[1] === L), ls = lamps.filter((q) => q[1] === L); return ps.length + ls.length > 0 && ps.every((q) => bx.includes(q[0]) || p === q[0]) && ls.every((q) => lit.has(q[0])); }));
      const same = next.size === open.size && [...next].every((x) => open.has(x));
      open = next;
      if (same) break;
    }
    return { open, hot };
  };
  const seen = new Set();
  let now = [[start, 0, 0, boxes0, 0, null]], shots = 0;
  const add = (list, next, q, act) => list.push([...next, path ? { act, from: q } : null]);
  while (now.length) {
    const later = [];
    for (let q = 0; q < now.length; q++) {
      const [p, a, b, bx, n, how] = now[q], key = pack(p, a, b, bx);
      if (seen.has(key)) continue;
      seen.add(key);
      if (seen.size > limit) return { par: -1, steps: -1, seen: seen.size };
      const c = p % W, r = (p - c) / W;
      if (at(c, r) === 'E') { const acts = []; for (let h = how; h; h = h.from) acts.unshift(h.act); return { par: shots, steps: n, seen: seen.size, a: faces[a], b: faces[b], ...(path ? { acts } : {}) }; }
      const { open, hot } = world(p, a, b, bx);
      if (hot.has(p)) { if (p !== start) add(now, [start, a, b, bx, n + 1], how, ['burn', start]); continue; }
      const free = (c2, r2) => { const ch = at(c2, r2); return !solid(ch) && ch !== ' ' && ch !== 'G' && !(ch >= 'A' && ch <= 'D' && !open.has(ch)) && !bx.includes(id(c2, r2)); };
      const through = (c2, r2, d) => { const f = faceId.get(`${c2},${r2},${d ^ 1}`); return f && f === a && b ? faces[b] : f && f === b && a ? faces[a] : null; };
      DIRS.forEach(([dc, dr], d) => {
        const c2 = c + dc, r2 = r + dr, cell = id(c2, r2);
        if (free(c2, r2)) add(now, [cell, a, b, bx, n + 1], how, ['go', d, cell]);
        else if (at(c2, r2) === 'W') { const to = through(c2, r2, d); if (to) { const x = to[0] + to[2], y = to[1] + to[3], spot = [[x, y], ...DIRS.map(([i, j]) => [x + i, y + j])].find((q) => free(...q)); if (spot) add(now, [id(...spot), a, b, bx, n + 1], how, ['go', d, id(...spot)]); } } else if (bx.includes(cell)) {
          const c3 = c2 + dc, r3 = r2 + dr, ch = at(c3, r3), k = bx.indexOf(cell);
          let to = null;
          if (ch === 'W') { const f = through(c3, r3, d); if (f && free(f[0] + f[2], f[1] + f[3]) && id(f[0] + f[2], f[1] + f[3]) !== p) to = id(f[0] + f[2], f[1] + f[3]); } else if (ch === ' ') { if (!bx.some((x, j) => j !== k && x === boxes0[k]) && p !== boxes0[k]) to = boxes0[k]; } else if (free(c3, r3)) to = id(c3, r3);
          if (to !== null) { const nb = bx.slice(); nb[k] = to; add(now, [p, a, b, nb, n + 1], how, ['push', d, k, to]); } // (the player follows with the next step)
        }
        if (!portals) return;
        let x = c, y = r;
        for (;;) {
          x += dc; y += dr;
          const ch = at(x, y);
          if (ch === 'W') { const f = faceId.get(`${x},${y},${d ^ 1}`); if (f) { if (f !== a) add(later, [p, f, b === f ? 0 : b, bx, n + 1], how, ['shoot', d, 0]); if (f !== b) add(later, [p, a === f ? 0 : a, f, bx, n + 1], how, ['shoot', d, 1]); } break; }
          if (solid(ch) || (ch >= 'A' && ch <= 'D' && !open.has(ch))) break;
        }
      });
    }
    now = later;
    shots++;
  }
  return null;
}

if (process.argv[1]?.endsWith('portal-solver.mjs')) {
  const { ROOMS } = await import('../../src/scenes/portal/rooms.js');
  const pick = process.argv.slice(2).map(Number);
  ROOMS.forEach((m, i) => { if (pick.length && !pick.includes(i)) return; const bad = m.map.findIndex((l) => l.length !== m.map[0].length); const t = Date.now(), s = solve(m); console.log(i, bad >= 0 ? `ROW ${bad} WRONG LENGTH` : '', JSON.stringify(s), 'without portals:', JSON.stringify(solve(m, { portals: false })?.par ?? null), `${Date.now() - t} ms`); });
}
