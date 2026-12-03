// The island edge audit (the owner's standing rule: no invisible walls). For every obstacle on the solo island and
// Shell Isle (map.obstacles: circles, boxes, segments), walk round its edge where the bean can stand, and look
// straight at it from just outside (rays from the ankles to above the head): the first thing you can see should be at the
// edge, where the bean stops. A stop with nothing visible near it (a gap of more than GAP m at every height) is an
// invisible stop. Prints one line per obstacle with invisible stops (where, how much of its edge, the gap).
//   node tests/underwater/edges.mjs              (ISLAND_URL as the helper)
// The water's edge on land stays as it is (the owner's call), and terrain walls are the terrain itself: neither
// is an obstacle, so neither is audited here.
import { open, close, startIsland, at } from '../lively/helper.mjs';

export const GAP = 0.45;

export async function audit(page) {
  return page.evaluate(async (GAP) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
    const THREE = await import(url);
    const M = await import('/src/scenes/solo/map.js');
    const I = window.game.current, map = I.map, PR = 0.42, state = I.walkState;
    const rc = new THREE.Raycaster();
    const seen = (o) => {
      for (let q = o; q; q = q.parent) if (!q.visible) return false;
      if (!o.isMesh && !o.isInstancedMesh) return false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      return mats.some((m) => m && m.visible !== false && !(m.transparent && m.opacity < 0.15) && m.colorWrite !== false);
    };
    const player = I.player?.ch?.group || I.bean?.group;
    const meshes = [];
    I.scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && seen(o) && !(player && isIn(o, player))) meshes.push(o); });
    function isIn(o, p) { for (let q = o; q; q = q.parent) if (q === p) return true; return false; }
    const out = [];
    const dirs = [];
    const look = (px, pz, nx, nz) => {
      // the bean's middle where it stops (just outside), its front at the obstacle's edge; is that spot reachable?
      const sx = px + nx * (PR + 0.03), sz = pz + nz * (PR + 0.03);
      const g = map.floorAt(sx, sz, state.bridge);
      if (g < -0.3 && !map.deckAt(sx, sz, state.bridge)) return null; // (water)
      if (map.overlap(sx, sz, PR - 0.05, state, g) > 0.02) return null; // (something else stops it first)
      // from 0.9 m further out, look back at the edge
      const ox = px + nx * (PR + 0.9), oz = pz + nz * (PR + 0.9);
      let best = Infinity;
      for (const h of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1]) { // (a fence's rails are thin)
        rc.set(new THREE.Vector3(ox, g + h, oz), new THREE.Vector3(-nx, 0, -nz));
        rc.far = PR + 0.9 + 3;
        const hit = rc.intersectObjects(meshes, false)[0];
        const gap = hit ? hit.distance - (PR + 0.9) : 9;
        best = Math.min(best, gap);
      }
      return best;
    };
    map.obstacles.forEach((o, idx) => {
      if (o.rockfall && state.mine) return;
      if (o.burrow && !state.burrow) return;
      if (o.cafe && !state.cafe) return;
      if (o.top !== undefined && o.block === false) return;
      if (o.bottom !== undefined) return;
      const pts = [];
      if (o.r !== undefined && o.x !== undefined && o.hw === undefined) {
        const n = Math.max(8, Math.round(o.r * 10));
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([o.x + Math.cos(a) * o.r, o.z + Math.sin(a) * o.r, Math.cos(a), Math.sin(a)]); }
      } else if (o.hw !== undefined) {
        const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
        const W = (lx, lz) => [o.x + lx * c - lz * s, o.z + lx * s + lz * c];
        const N = (lx, lz) => [lx * c - lz * s, lx * s + lz * c];
        for (const [ax, az, len, along] of [[0, -o.hd, o.hw, 'x'], [0, o.hd, o.hw, 'x'], [-o.hw, 0, o.hd, 'z'], [o.hw, 0, o.hd, 'z']]) {
          const n = Math.max(2, Math.round(len * 3));
          for (let i = 0; i <= n; i++) {
            const t = -len * 0.85 + (i / n) * len * 1.7;
            const lx = along === 'x' ? t : ax, lz = along === 'x' ? az : t;
            const [nx, nz] = along === 'x' ? N(0, Math.sign(az)) : N(Math.sign(ax), 0);
            pts.push([...W(lx, lz), nx, nz]);
          }
        }
      } else if (o.ax !== undefined) {
        const dx = o.bx - o.ax, dz = o.bz - o.az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
        const n = Math.max(2, Math.round(L * 2));
        for (let i = 0; i <= n; i++) {
          const k = 0.05 + (i / n) * 0.9, px = o.ax + dx * k, pz = o.az + dz * k;
          for (const s of [-1, 1]) pts.push([px + s * nx * o.r, pz + s * nz * o.r, s * nx, s * nz]);
        }
      } else return;
      let n = 0, bad = 0, worst = 0, where = null;
      for (const [px, pz, nx, nz] of pts) {
        const gap = look(px, pz, nx, nz);
        if (gap === null) continue;
        n++;
        if (gap > GAP) { bad++; if (gap > worst) { worst = gap; where = [+px.toFixed(1), +pz.toFixed(1)]; } }
      }
      if (bad) out.push({ idx, kind: o.r !== undefined && o.hw === undefined && o.ax === undefined ? 'circle' : o.hw !== undefined ? 'box' : 'segment', at: o.x !== undefined ? [+o.x.toFixed(1), +o.z.toFixed(1)] : [+o.ax.toFixed(1), +o.az.toFixed(1), +o.bx.toFixed(1), +o.bz.toFixed(1)], size: o.r ?? [o.hw, o.hd], bad, of: n, worst: +Math.min(worst, 9).toFixed(2), where, tags: Object.keys(o).filter((k) => !['x', 'z', 'r', 'hw', 'hd', 'ax', 'az', 'bx', 'bz', 'rot'].includes(k)) });
    });
    void M; void dirs;
    return out;
  }, GAP);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // twice: a new island (things still shut), and everything open (the bridge, the mine, the burrow, the café)
  for (const open_ of [false, true]) {
    const page = await open();
    await startIsland(page, { time: at(2026, 7, 10, 12), save: open_ ? `(S) => { Object.assign(S.unlocks, { bridge: true, mine: true, burrow: true }); S.cafe.repaired = true; }` : null });
    const list = await audit(page);
    console.log(open_ ? '--- everything open' : '--- a new island');
    for (const o of list) console.log(JSON.stringify(o));
    console.log('obstacles with invisible stops:', list.length);
    await close(page);
  }
}
