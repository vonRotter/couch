// A cook that plays alone with the stick and the buttons: takes the oldest order, fetches, chops, fries, or boils each part,
// plates it, and serves it. Used by the tests to show that every kitchen can be played and every stop on the tour can be won.
export const COOKBOT = `(k, e, { slow = 0, throws = false } = {}) => {
  const CELL = 1.4; let path = null, goal = null, wait = 0, chop = null, stuck = 0, last = [0, 0];
  const idx = (x, z) => k.cellAt(x, z);
  const route = (st) => { const s = idx(e.x, e.z), key = (r, c) => r * 50 + c, from = new Map([[key(s.r, s.c), null]]), q = [[s.r, s.c]]; while (q.length) { const [r, c] = q.shift(); if (Math.abs(r - st.r) + Math.abs(c - st.c) === 1) { const out = [[r, c]]; let p = from.get(key(r, c)); while (p) { out.unshift(p); p = from.get(key(...p)); } return out; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const R = r + a, C = c + b; if (R < 0 || C < 0 || R >= k.D || C >= k.W || k.grid[R][C] || from.has(key(R, C))) continue; from.set(key(R, C), [r, c]); q.push([R, C]); } } return null; };
  const near = (f) => k.stations.filter(f).map((st) => ({ st, n: route(st)?.length ?? 99 })).sort((a, b) => a.n - b.n)[0]?.st;
  // one thing at a time: { st, press: 'a' | 'chop' }
  const plan = () => {
    const h = e.held, o = [...k.orders].sort((a, b) => a.time - b.time)[0]; if (!o) return null; const d = k.menu.find((m) => m.id === o.dish), S = k.stations;
    const free = () => near((s) => s.type === 'counter' && !s.item), plateAt = S.find((s) => s.item?.kind === 'plate' && (s.type === 'counter' || s.type === 'board'));
    if (h?.kind === 'plate' && k.dishOf(h) && k.orders.some((q) => q.dish === k.dishOf(h))) return { st: near((s) => s.type === 'hatch') };
    if (d.soup) {
      const pot = S.find((s) => s.type === 'pot' && s.pot.kind === d.soup) || S.find((s) => s.type === 'pot' && !s.pot.kind);
      if (h?.kind === 'plate') return h.parts.length ? { st: near((s) => s.type === 'bin') } : pot?.pot.ready ? { st: pot } : { st: free() };
      if (h && h.kind !== d.soup) return { st: near((s) => s.type === 'bin') };
      if (pot && pot.pot.count >= 3) return h ? { st: near((s) => s.type === 'bin') } : { st: pot.pot.ready || pot.pot.cook > 0.4 ? (plateAt && !plateAt.item.parts.length && !plateAt.item.soup ? plateAt : near((s) => s.type === 'plates')) : null };
      if (h) return h.state === 'chopped' ? { st: pot } : { st: near((s) => s.type === 'board' && !s.item), press: 'chop' };
      const b = S.find((s) => s.type === 'board' && s.item?.kind === d.soup); if (b) return { st: b, press: b.item.state === 'raw' ? 'chop' : 'a' };
      return { st: near((s) => s.type === 'crate' && s.ing === d.soup) };
    }
    const plate = h?.kind === 'plate' ? h : plateAt?.item, have = plate && !plate.soup && plate.parts.every((p) => d.parts.includes(p)) ? plate.parts : null;
    if (!have) { if (h?.kind === 'plate') return { st: near((s) => s.type === 'bin') }; if (h) return { st: free() }; if (plateAt) return { st: plateAt }; return { st: near((s) => s.type === 'plates') }; }
    const need = [...d.parts]; for (const p of have) need.splice(need.indexOf(p), 1);
    if (!need.length) return h === plate ? null : h ? { st: free() } : { st: plateAt };
    if (h === plate && h.kind === 'plate') { const done = S.find((s) => s.item && s.item.kind !== 'plate' && need.includes(s.item.kind + ':' + s.item.state) && s.type !== 'crate'); if (done) return { st: done }; const c = S.find((s) => s.type === 'crate' && need.includes(s.ing + ':raw')); return { st: c || free() }; }
    const [kind, state] = need[0].split(':');
    if (h) { if (h.kind !== kind) return need.includes(h.kind + ':' + h.state) ? { st: plateAt } : { st: near((s) => s.type === 'bin') }; if (h.state === state) return { st: plateAt }; if (state === 'fried' && (h.state === 'chopped' || k.menu && ING[kind].fry === 'raw')) return { st: near((s) => s.type === 'pan' && !s.item) }; return { st: near((s) => s.type === 'board' && !s.item), press: 'chop' }; }
    const pan = S.find((s) => s.type === 'pan' && s.item?.kind === kind); if (pan) return pan.item.state === 'fried' ? { st: pan } : pan.item.fry > 0.5 ? { st: pan, hold: true } : null;
    const b = S.find((s) => s.type === 'board' && s.item?.kind === kind); if (b) return { st: b, press: b.item.state === 'raw' ? 'chop' : 'a' };
    return { st: near((s) => s.type === 'crate' && s.ing === kind) };
  };
  const ING = k.constructor.ING;
  return () => {
    const out = { x: 0, y: 0, a: false, b: false, c: false, aPressed: false, bPressed: false, cPressed: false, stepX: 0, stepY: 0 };
    if (k.state !== 'play') return out;
    if (wait > 0) { wait -= 1 / 60; return out; }
    if (chop) { if (chop.item && chop.item.state === 'raw') { out.b = true; return out; } if (!chop.item && e.held) { out.b = true; out.bPressed = true; return out; } chop = null; return out; }
    const p = plan(); if (!p || !p.st) return out; const st = p.st;
    const c = idx(e.x, e.z), adj = Math.abs(c.r - st.r) + Math.abs(c.c - st.c) === 1;
    let tx, tz;
    if (adj) { tx = st.x; tz = st.z; const dx = tx - e.x, dz = tz - e.z, along = Math.abs(c.r - st.r) ? dx : dz; if (e.target === st && Math.abs(along) < 0.5) { if (p.hold) return out; if (p.press === 'chop') { chop = st; out.b = true; out.bPressed = true; return out; } out.aPressed = true; wait = 0.12 + slow; return out; } }
    else { const way = route(st); if (!way) return out; const n = way[Math.min(1, way.length - 1)]; tx = k.cx(n[1]); tz = k.cz(n[0]); if (way.length > 1) { const cur = way[0]; const ox = k.cx(cur[1]) - e.x, oz = k.cz(cur[0]) - e.z; if (cur[0] === n[0]) tz = k.cz(cur[0]); else tx = k.cx(cur[1]); if (cur[0] === n[0] && Math.abs(oz) > 0.25) tx = e.x + (tx - e.x) * 0.3; if (cur[1] === n[1] && Math.abs(ox) > 0.25) tz = e.z + (tz - e.z) * 0.3; } }
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz) || 1;
    out.x = dx / d; out.y = -dz / d; return out;
  };
}`;
