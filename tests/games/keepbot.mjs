// A robot team for the co-op Pillow Keep (runs in the page): finds its way with a search over the floor's tiles,
// fights what is close, steps out of pink floor shapes (skill: how often it notices), and wakes friends.
export const installKeepBot = (page) => page.evaluate(() => {
  window.keepBot = (k, skill = 0.8) => {
    const none = { x: 0, y: 0, a: false, b: false, c: false, aPressed: false, bPressed: false, cPressed: false, stepX: 0, stepY: 0 }, mem = new Map();
    const path = (e, x, z, doors = false) => {
      const block = new Set([...k.chests, ...k.nests.filter((n) => !n.done)].map((o) => k.tileR(o.z) * k.W + k.tileC(o.x))); const W = k.W, s = k.tileR(z) * W + k.tileC(x), from = new Int32Array(W * k.H).fill(-1), q = [s]; from[s] = s;
      for (let h = 0; h < q.length; h++) { const n = q[h], c = n % W, r = (n - c) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (r + b) * W + c + a; if (from[m] < 0 && !(block.has(m) && m !== k.tileR(e.z) * W + k.tileC(e.x)) && (k.walkable(c + a, r + b) || (doors && k.cell(c + a, r + b) === 3))) { from[m] = n; q.push(m); } } }
      const me = k.tileR(e.z) * W + k.tileC(e.x), nx = from[me]; if (nx < 0) return null; if (nx === me) return { x, z }; const c = nx % W; return { x: k.cx(c), z: k.cz((nx - c) / W) };
    };
    return (p) => {
      const e = k.ents.find((o) => o.p === p), out = { ...none }; if (!e || e.state !== 'walk') return out;
      const m = mem.get(e) || mem.set(e, { t: 0, to: null, seen: new Map() }).get(e); m.t -= 1 / 60;
      const go = (x, z, s = 1) => { const d = Math.hypot(x, z) || 1; out.x = (x / d) * s; out.y = (-z / d) * s; };
      for (const h of k.hazards.list) { if (h.shape !== 'circle' || h.fired) continue; if (!m.seen.has(h)) m.seen.set(h, Math.random() < skill); const dx = e.x - h.x, dz = e.z - h.z; if (m.seen.get(h) && Math.hypot(dx, dz) < h.r + 0.6) { go(dx || 0.1, dz || 0.1); return out; } }
      const nap = k.ents.find((o) => o.state === 'nap' && Math.hypot(o.x - e.x, o.z - e.z) < 9), far = { knight: 2.3, archer: 7, wizard: 6, bard: 5 }[e.cls];
      const foes = k.grumbles.filter((g) => g.state !== 'idle' || Math.hypot(g.x - e.x, g.z - e.z) < 6).map((g) => ({ x: g.x, z: g.z, d: Math.hypot(g.x - e.x, g.z - e.z), r: 0.4, s: g.state })); for (const n of k.nests) if (!n.done) foes.push({ x: n.x, z: n.z, d: Math.hypot(n.x - e.x, n.z - e.z) - 0.6, r: 1 }); if (k.boss?.awake) foes.push({ x: k.boss.x, z: k.boss.z, d: Math.hypot(k.boss.x - e.x, k.boss.z - e.z) - k.boss.r, r: 1 });
      if (e.lx !== undefined) m.still = Math.hypot(e.x - e.lx, e.z - e.lz) < 0.004 ? (m.still || 0) + 1 : 0; e.lx = e.x; e.lz = e.z; if (m.still > 90) { m.free = 40; m.a = Math.random() * 7; m.still = 0; } if (m.free > 0) { m.free--; go(Math.cos(m.a), Math.sin(m.a)); out.a = true; return out; }
      const f = foes.filter((o) => o.d < 9 && k.clearLine(e.x, e.z, o.x, o.z)).sort((a, b) => a.d - b.d)[0];
      if (f && !(nap && f.d > 3)) { const dx = f.x - e.x, dz = f.z - e.z; if (f.d > far) go(dx, dz); else { const back = skill > 0.6 && f.d < (e.cls === 'knight' ? 0.9 : 3) && f.s === 'walk' && e.cdA > 0.12; go(back ? -dx : dx, back ? -dz : dz, back ? 1 : 0.3); if (!back) out.a = e.cdA <= 0; if (e.cdB <= 0 && f.d < 4) out.bPressed = true; } return out; }
      let to = nap; if (!to) { const key = k.items.find((i) => i.kind === 'key' && path(e, i.x, i.z)), has = k.ents.find((o) => o.hasKey), door = k.doors.filter((d) => !d.open)[0]; const nearest = (l) => [...l].sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0]; const chest = nearest(k.chests.filter((c) => !c.open && path(e, c.x, c.z + 1.4))); if (key) to = key; else if (has && has !== e) to = has; else if (has && door) { m.doors = true; const at = k.doors.filter((d) => !d.open).map((d) => ({ x: d.x ?? d.cx, z: d.z ?? d.cz })); to = nearest(at.filter((a) => a.x !== undefined)) || k.stairs; } else to = chest ? { x: chest.x, z: chest.z + 1.1 } : k.stairs; }
      const s = path(e, to.x, to.z) || path(e, to.x, to.z, true); if (s) go(s.x - e.x, s.z - e.z); else go(to.x - e.x, to.z - e.z); out.cPressed = Math.random() < 0.05; return out;
    };
  };
});
