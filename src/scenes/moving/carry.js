// Moving Day's rules for carrying, without any drawing: what walls do to people and furniture, how a long thing turns
// through a door with somebody at each end, and who may take hold where.
//
// A thing is either round and small ({ x, z, r }), or long ({ ax, az, bx, bz, len, r }: its two ends). A long thing is
// carried by its ends: each end goes where the one who holds it walks, and the length between them stays the same. So
// two who pull in the same direction get somewhere, and one alone drags it after them.

export const MAN = 0.42; // how wide somebody is
export const GRIP = 0.34; // how far beyond the end they stand

/** Out of a wall { x0, x1, z0, z1 }: [dx, dz], or null. from: somebody inside the wall goes back to the side this is on. */
export function outOf(w, x, z, r, from = null) {
  const cx = Math.max(w.x0, Math.min(w.x1, x)), cz = Math.max(w.z0, Math.min(w.z1, z)), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
  if (d >= r) return null;
  if (d > 1e-5) return [(dx / d) * (r - d), (dz / d) * (r - d)];
  const ways = [[w.x0 - r - x, 0, from && from.x < w.x0], [w.x1 + r - x, 0, from && from.x > w.x1], [0, w.z0 - r - z, from && from.z < w.z0], [0, w.z1 + r - z, from && from.z > w.z1]];
  const ok = ways.filter((q) => q[2]), list = ok.length ? ok : ways;
  return list.reduce((a, b) => (Math.hypot(a[0], a[1]) <= Math.hypot(b[0], b[1]) ? a : b)).slice(0, 2);
}

/** Somebody or something round, out of all the walls and inside the fence. */
export function keepOut(o, r, map) {
  for (const w of map.walls) { const d = outOf(w, o.x, o.z, r); if (d) { o.x += d[0]; o.z += d[1]; } }
  o.x = Math.max(-map.hx + r, Math.min(map.hx - r, o.x));
  o.z = Math.max(-map.hz + r, Math.min(map.hz - r, o.z));
}

export const middle = (p) => (p.len ? { x: (p.ax + p.bx) / 2, z: (p.az + p.bz) / 2 } : p);

/** The circles a thing is made of, for everything that bumps into it. t: how far along it. */
export function circles(p) {
  if (!p.len) return [{ x: p.x, z: p.z, r: p.r, t: 0 }];
  const n = Math.max(2, Math.ceil((p.len - p.r * 2) / (p.r * 1.1)) + 1), out = [];
  for (let i = 0; i < n; i++) {
    const t = (p.r + ((p.len - p.r * 2) * i) / (n - 1)) / p.len;
    out.push({ x: p.ax + (p.bx - p.ax) * t, z: p.az + (p.bz - p.az) * t, r: p.r, t });
  }
  return out;
}

/** Push a thing at t along it (a long thing turns when it is pushed near an end). */
export function push(p, t, dx, dz) {
  if (!p.len) { p.x += dx; p.z += dz; return; }
  const a = 1 - t, b = t, k = 1 / (a * a + b * b);
  p.ax += dx * a * k; p.az += dz * a * k; p.bx += dx * b * k; p.bz += dz * b * k;
}

/** The length between the ends. hold: which ends somebody holds; a free end gives way. */
function stretch(p, hold) {
  const dx = p.bx - p.ax, dz = p.bz - p.az, d = Math.hypot(dx, dz) || 1e-5, k = (d - p.len) / d;
  const wa = hold[0] && !hold[1] ? 0.1 : hold[1] && !hold[0] ? 0.9 : 0.5;
  p.ax += dx * k * wa; p.az += dz * k * wa; p.bx -= dx * k * (1 - wa); p.bz -= dz * k * (1 - wa);
}

/** Where the one at end i (0 or 1) stands. */
export function gripAt(p, i) {
  const ux = (p.bx - p.ax) / p.len, uz = (p.bz - p.az) / p.len;
  return i ? { x: p.bx + ux * GRIP, z: p.bz + uz * GRIP } : { x: p.ax - ux * GRIP, z: p.az - uz * GRIP };
}

/** One step of a long thing: the ends want to go move[i] = [dx, dz]; walls, the fence, and its own length decide. */
export function haul(p, move, hold, map) {
  p.ax += move[0][0]; p.az += move[0][1]; p.bx += move[1][0]; p.bz += move[1][1];
  for (let n = 0; n < 5; n++) {
    stretch(p, hold);
    const m = middle(p), list = circles(p);
    for (const i of [0, 1]) if (hold[i]) list.push({ ...gripAt(p, i), r: MAN, t: i ? 1 + GRIP / p.len : -GRIP / p.len });
    for (const c of list) {
      let dx = 0, dz = 0;
      for (const w of map.walls) { const d = outOf(w, c.x + dx, c.z + dz, c.r, m); if (d) { dx += d[0]; dz += d[1]; } }
      const x = Math.max(-map.hx + c.r, Math.min(map.hx - c.r, c.x + dx)), z = Math.max(-map.hz + c.r, Math.min(map.hz - c.r, c.z + dz));
      dx = x - c.x; dz = z - c.z;
      if (dx || dz) push(p, c.t, dx * 0.9, dz * 0.9);
    }
  }
  stretch(p, [false, false]);
}

/** Two things that stand in each other push each other apart; share: how much of it the first one takes. */
export function apart(p, q, share = 0.5) {
  let hit = false;
  for (const a of circles(p)) {
    for (const b of circles(q)) {
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), over = a.r + b.r - d;
      if (over <= 0) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      push(p, a.t, -nx * over * share, -nz * over * share);
      push(q, b.t, nx * over * (1 - share), nz * over * (1 - share));
      hit = true;
      break;
    }
  }
  return hit;
}

/** How near somebody is to a thing (0: touching it). */
export function reach(p, x, z) { return Math.min(...circles(p).map((c) => Math.hypot(c.x - x, c.z - z) - c.r - MAN)); }

/** Is all of it inside a room { x0, x1, z0, z1 }? (For a long thing, both ends' circles.) */
export const inside = (p, h) => circles(p).every((c) => c.x > h.x0 && c.x < h.x1 && c.z > h.z0 && c.z < h.z1);

/** The way to (tx, tz): for every cell how far it is. things: what stands in the way, besides the walls. */
export function field(map, tx, tz, r, things = []) {
  const S = 0.5, nx = Math.round((map.hx * 2) / S), nz = Math.round((map.hz * 2) / S), far = new Float32Array(nx * nz).fill(Infinity), shut = new Uint8Array(nx * nz);
  const mark = (x0, x1, z0, z1, fn) => {
    for (let j = Math.max(0, Math.floor((z0 + map.hz) / S)); j <= Math.min(nz - 1, Math.floor((z1 + map.hz) / S)); j++) {
      for (let i = Math.max(0, Math.floor((x0 + map.hx) / S)); i <= Math.min(nx - 1, Math.floor((x1 + map.hx) / S)); i++) if (fn((i + 0.5) * S - map.hx, (j + 0.5) * S - map.hz)) shut[j * nx + i] = 1;
    }
  };
  for (const w of map.walls) mark(w.x0 - r, w.x1 + r, w.z0 - r, w.z1 + r, (x, z) => !!outOf(w, x, z, r));
  for (const p of things) for (const c of circles(p)) { const R = c.r + r * 0.7; mark(c.x - R, c.x + R, c.z - R, c.z + R, (x, z) => Math.hypot(x - c.x, z - c.z) < R); }
  const cell = (x, z) => Math.max(0, Math.min(nx - 1, Math.floor((x + map.hx) / S))) + nx * Math.max(0, Math.min(nz - 1, Math.floor((z + map.hz) / S)));
  const q = [cell(tx, tz)];
  far[q[0]] = 0;
  for (let k = 0; k < q.length; k++) {
    const c = q[k], i = c % nx, j = (c - i) / nx;
    for (const [di, dj, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) {
      const a = i + di, b = j + dj, n = a + nx * b;
      if (a < 0 || b < 0 || a >= nx || b >= nz || (shut[n] && far[c] > 3)) continue; // (the last steps may go up to what stands there)
      if (di && dj && (shut[i + nx * b] || shut[a + nx * j]) && far[c] > 3) continue;
      if (far[c] + l < far[n] - 0.01) { far[n] = far[c] + l; q.push(n); }
    }
  }
  return { far, nx, nz, S, cell, map };
}

/** From here, which way? [dx, dz] of length 1, [0, 0] at the end, or null when there is no way. */
export function wayFrom(F, x, z) {
  let c = F.cell(x, z), best = F.far[c];
  if (best === Infinity) { // (standing in something: to the nearest cell with a way)
    for (let r = 1; r < 5 && best === Infinity; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const n = F.cell(x + i * F.S, z + j * F.S); if (F.far[n] < best) { best = F.far[n]; c = n; } }
    if (best === Infinity) return null;
  } else {
    for (let k = 0; k < 3 && best > 0; k++) {
      const i = c % F.nx, j = (c - i) / F.nx;
      let to = c;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj;
        if (a >= 0 && b >= 0 && a < F.nx && b < F.nz && F.far[a + F.nx * b] < best) { best = F.far[a + F.nx * b]; to = a + F.nx * b; }
      }
      if (to === c) break;
      c = to;
    }
  }
  const i = c % F.nx, dx = (i + 0.5) * F.S - F.map.hx - x, dz = ((c - i) / F.nx + 0.5) * F.S - F.map.hz - z, d = Math.hypot(dx, dz);
  return d < 0.2 ? [0, 0] : [dx / d, dz / d];
}
