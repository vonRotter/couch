import { field, wayFrom, middle, reach, inside } from './carry.js';
import { worth } from './things.js';

// Grumbles who carry: a helper on a team with too few hands, and the whole other team when everybody plays together.
// They press the same buttons as everybody else. What they are best at is taking the free end of what a friend drags.

const FREE = 0.5, LOAD = 0.72;

/** One step for a grumble: { ix, iz, a, b }. */
export function think(k, e, dt) {
  const out = { ix: 0, iz: 0, a: false, b: false }, B = (e.brain ||= { t: 0, goal: null, F: null, spot: null, stuck: 0, x: e.x, z: e.z, wait: 0 });
  const go = (x, z, r, things, every = 0.5) => {
    B.t -= dt;
    if (B.t <= 0 || !B.F || Math.hypot(B.F.tx - x, B.F.tz - z) > 1.2) { B.F = Object.assign(field(k.map, x, z, r, things), { tx: x, tz: z }); B.t = every * (0.8 + Math.random() * 0.4); }
    return wayFrom(B.F, e.x, e.z);
  };
  const walk = (w) => { if (w) { out.ix = w[0]; out.iz = w[1]; } };
  const loose = k.things.filter((p) => p.size === 'long' && !p.hold[0] && !p.hold[1] && !p.fly);
  // going nowhere for a while: let go, or think of something else
  B.stuck = Math.hypot(e.x - B.x, e.z - B.z) < 0.25 ? B.stuck + dt : 0;
  if (B.stuck === 0) { B.x = e.x; B.z = e.z; }

  const p = e.held;
  if (p) {
    const mate = p.size === 'long' ? p.hold[1 - e.end] : null;
    if (mate && !mate.bot && mate.team === e.team) { // a person has the other end: they lead
      out.ix = mate.ix; out.iz = mate.iz;
      B.stuck = 0;
      return out;
    }
    if (mate && mate.bot && mate.team === e.team && e.end === 1) { // two grumbles: the first one leads, the other follows
      const d = Math.hypot(mate.x - e.x, mate.z - e.z) || 1;
      out.ix = ((mate.x - e.x) / d) * 0.6; out.iz = ((mate.z - e.z) / d) * 0.6;
      return out;
    }
    const H = k.map.homes[e.team];
    if (!B.spot) B.spot = freeSpot(k, H, p);
    const m = middle(p), deep = { x0: H.x0 + 1.3, x1: H.x1 - 1.3, z0: H.z0 + 0.8, z1: H.z1 - 0.8 }; // (not in the doorway)
    const here = p.size === 'long' ? inside(p, B.stuck > 0.9 ? H : deep) : Math.abs(e.x - B.spot.x) + Math.abs(e.z - B.spot.z) < 1.3 || (B.stuck > 0.7 && inHouse(H, e.x, e.z, 1));
    if (here) { B.spot = null; B.stuck = 0; out.b = true; B.wait = (1 - e.skill) * (1 + Math.random() * 1.6); return out; } // (and a breather: shorter for a good one)
    if (B.stuck > 2.2) { B.stuck = 0; B.spot = null; if (Math.random() < 0.5 || mate) { out.b = true; B.wait = 0.5; } return out; }
    walk(go(B.spot.x, B.spot.z, p.size === 'small' ? FREE : LOAD, loose.filter((q) => q !== p)));
    if (p.size === 'long') { const r = Math.hypot(B.spot.x - m.x, B.spot.z - m.z); if (r < 0.5) out.b = true; }
    return out;
  }

  B.spot = null;
  if ((B.wait -= dt) > 0 || e.dizzy > 0) return out;
  // somebody from the other team comes past with their arms full
  if (e.dashCd <= 0 && Math.random() < dt * (0.4 + e.skill * 4)) {
    const f = k.ents.find((q) => q.team !== e.team && q.held && q.safe <= 0 && Math.hypot(q.x - e.x, q.z - e.z) < 2.3);
    if (f) { const d = Math.hypot(f.x - e.x, f.z - e.z) || 1; out.ix = (f.x - e.x) / d; out.iz = (f.z - e.z) / d; out.a = true; return out; }
  }
  if (!B.goal || B.stuck > 1.2 || (B.look = (B.look || 0) - dt) <= 0 || !free(k, e, B.goal)) { B.goal = choose(k, e, B.stuck > 1.2 ? B.goal : null); B.look = 1.5 - e.skill * 0.8; B.F = null; B.stuck = 0; }
  const g = B.goal;
  if (!g) return out;
  const at = g.size === 'long' ? k.freeEnd(g, e) : g;
  if (reach(g, e.x, e.z) < 0.5) { out.b = Math.random() < dt * (4 + e.skill * 10); const d = Math.hypot(at.x - e.x, at.z - e.z) || 1; out.ix = ((at.x - e.x) / d) * 0.4; out.iz = ((at.z - e.z) / d) * 0.4; return out; }
  walk(go(at.x, at.z, FREE, loose.filter((q) => q !== g)));
  return out;
}

const inHouse = (H, x, z, m) => x > H.x0 + m && x < H.x1 - m && z > H.z0 + m && z < H.z1 - m;
const free = (k, e, p) => k.things.includes(p) && !p.fly && !p.wet && (p.size === 'long' ? (!p.hold[0] && !p.hold[1]) || (!!(p.hold[0] || p.hold[1]) && !(p.hold[0] && p.hold[1]) && (p.hold[0] || p.hold[1]).team === e.team) : !p.by) && p.home !== e.team;

/** What to fetch: much for the way there and home. A friend who drags something alone comes first. */
function choose(k, e, not) {
  let best = null, most = -Infinity;
  const H = k.map.homes[e.team], hx = (H.x0 + H.x1) / 2, theirs = 0.25 + e.skill * 0.6;
  for (const p of k.things) {
    if (p === not || !free(k, e, p)) continue;
    const one = p.size === 'long' && (p.hold[0] || p.hold[1]);
    if (one) { const human = !one.bot; if (!human && k.ents.some((q) => q !== e && q.brain?.goal === p && !q.held)) continue; } else if (k.ents.some((q) => q !== e && q.bot && q.team === e.team && q.brain?.goal === p && !q.held) && p.size !== 'long') continue;
    const m = middle(p), there = Math.hypot(m.x - e.x, m.z - e.z), home = Math.abs(m.x - hx), pals = k.ents.filter((q) => q.team === e.team && q.bot && !q.held && q !== e).length;
    const pace = p.size === 'small' ? 0.86 : p.size === 'middling' ? 0.56 : one || pals ? 0.66 : 0.28;
    let v = worth(p.kind) / (2 + there + home / pace);
    if (p.size === 'long' && !one) v *= pals ? 0.55 : 0.7;
    if (one) v = one.bot ? v * 2.5 : 10 - there * 0.01;
    if (p.home === 1 - e.team) v *= theirs;
    v *= 1 + (Math.random() - 0.5) * (0.9 - e.skill * 0.6);
    if (v > most) { most = v; best = p; }
  }
  return best;
}

/** Somewhere at home with room for it. */
function freeSpot(k, H, p) {
  let best = null, most = -Infinity;
  const r = p.size === 'long' ? 2 : 1;
  for (let i = 0; i < 24; i++) {
    const x = H.x0 + r + Math.random() * (H.x1 - H.x0 - r * 2), z = H.z0 + r + Math.random() * (H.z1 - H.z0 - r * 2);
    let room = 3;
    for (const q of k.things) if (q !== p && !q.by) { const m = middle(q); room = Math.min(room, Math.hypot(m.x - x, m.z - z) - (q.size === 'long' ? 1.4 : 0.6)); }
    for (const w of k.map.walls) room = Math.min(room, Math.hypot(Math.max(w.x0 - x, 0, x - w.x1), Math.max(w.z0 - z, 0, z - w.z1)) * 1.3);
    const v = room * 1.5 - Math.abs(Math.abs(x) - 8.5) * 0.25;
    if (v > most) { most = v; best = { x, z }; }
  }
  return best;
}
