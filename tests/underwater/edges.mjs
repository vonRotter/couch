// The island edge audit (the owner's standing rule: no invisible walls). For every obstacle on the solo island and
// Shell Isle (map.obstacles: circles, boxes, segments), walk round its edge where the bean can stand, and look
// straight at it from just outside (rays from the ankles to above the head, every 5 cm, from the deck where the bean
// stands on one; and a flat top within GAP of the stop counts, a table top's thin rim): the first thing you can see
// should be at the edge, where the bean stops. A stop with nothing visible near it (a gap of more than GAP m at every height) is an
// invisible stop. Prints one line per obstacle with invisible stops (where, how much of its edge, the gap).
//   node tests/underwater/edges.mjs              (ISLAND_URL as the helper; DETAIL=1 lists every invisible stop's
//                                                 point, outward normal and gap)
// The water's edge on land stays as it is (the owner's call), and terrain walls are the terrain itself: neither
// is an obstacle, so neither is audited here.
import { open, close, startIsland, at } from '../lively/helper.mjs';

export const GAP = 0.45;

export async function audit(page, { detail = false } = {}) {
  return page.evaluate(async ([GAP, detail]) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n));
    const THREE = await import(url);
    const I = window.game.current, map = I.map, PR = 0.42, state = I.walkState;
    const player = I.player?.ch?.group;
    const isIn = (o, p) => { for (let q = o; q; q = q.parent) if (q === p) return true; return false; };
    const seen = (o) => {
      for (let q = o; q; q = q.parent) if (!q.visible) return false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      return mats.some((m) => m && m.visible !== false && !(m.transparent && m.opacity < 0.15) && m.colorWrite !== false);
    };
    // every upright triangle you can see, in world space, filed in a 1 m grid (raycasting the whole island for every
    // ray is far too slow): flat ones (the ground, tops) never stop a bean walking, so they are left out
    if (I.crabs?.coveGroup) I.crabs.coveGroup.visible = true; // (hidden from far away only, to draw less)
    I.scene.updateMatrixWorld(true);
    const T = [], TF = [], grid = new Map(), gridF = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), Cv = new THREE.Vector3(), N = new THREE.Vector3(), m4 = new THREE.Matrix4();
    const file = (i, x0, x1, z0, z1, G = grid) => { for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) { const k = x * 4096 + z; let l = G.get(k); if (!l) G.set(k, l = []); l.push(i); } };
    // where a bean stands: the deck (a pier, a boat) or the ground
    const floor = (x, z) => { const d = map.deckAt(x, z, state.bridge); const g = map.floorAt(x, z, state.bridge); return d && d.y !== undefined ? Math.max(g, d.y) : g; };
    I.scene.traverse((o) => {
      if (!o.isMesh || !seen(o) || (player && isIn(o, player)) || o.isSkinnedMesh) return;
      const pos = o.geometry?.attributes?.position, idx = o.geometry.index;
      if (!pos) return;
      const n = o.isInstancedMesh ? (o.count <= 300 ? o.count : 0) : 1;
      for (let k = 0; k < n; k++) {
        m4.copy(o.matrixWorld);
        if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(k, im); m4.multiply(im); }
        const tc = idx ? idx.count / 3 : pos.count / 3;
        for (let t = 0; t < tc; t++) {
          const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          A.fromBufferAttribute(pos, a).applyMatrix4(m4); B.fromBufferAttribute(pos, b).applyMatrix4(m4); Cv.fromBufferAttribute(pos, c).applyMatrix4(m4);
          const x0 = Math.min(A.x, B.x, Cv.x), x1 = Math.max(A.x, B.x, Cv.x), z0 = Math.min(A.z, B.z, Cv.z), z1 = Math.max(A.z, B.z, Cv.z);
          if (x1 - x0 > 24 || z1 - z0 > 24) continue;
          N.subVectors(B, A).cross(Cv.clone().sub(A));
          const len = N.length();
          if (len < 1e-9) continue;
          if (Math.abs(N.y) / len > 0.95) {
            // a flat top (a table, a shelf, a step) a little above the ground where it is: seen from the side too
            const cx = (A.x + B.x + Cv.x) / 3, cz = (A.z + B.z + Cv.z) / 3, cy = (A.y + B.y + Cv.y) / 3, f = floor(cx, cz);
            if (cy < f + 0.08 || cy > f + 3 || x1 - x0 > 6 || z1 - z0 > 6) continue;
            const i = TF.length / 9;
            TF.push(A.x, A.y, A.z, B.x, B.y, B.z, Cv.x, Cv.y, Cv.z);
            file(i, x0, x1, z0, z1, gridF);
            continue;
          }
          const i = T.length / 9;
          T.push(A.x, A.y, A.z, B.x, B.y, B.z, Cv.x, Cv.y, Cv.z);
          file(i, x0, x1, z0, z1);
        }
      }
    });
    const ray = new THREE.Ray(), hitP = new THREE.Vector3();
    /** The first upright triangle along a level ray from o (dir: unit x, z), within far; its distance or Infinity. */
    const cast = (ox, oy, oz, dx, dz, far) => {
      ray.origin.set(ox, oy, oz); ray.direction.set(dx, 0, dz);
      const tried = new Set();
      let best = Infinity;
      for (let s = 0; s <= far + 0.5; s += 0.5) {
        const cx = Math.floor(ox + dx * s), cz = Math.floor(oz + dz * s);
        for (const [ex, ez] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const l = grid.get((cx + ex) * 4096 + cz + ez);
          if (!l) continue;
          for (const i of l) {
            if (tried.has(i)) continue;
            tried.add(i);
            A.fromArray(T, i * 9); B.fromArray(T, i * 9 + 3); Cv.fromArray(T, i * 9 + 6);
            if (ray.intersectTriangle(A, B, Cv, false, hitP)) { const d = hitP.distanceTo(ray.origin); if (d < best) best = d; }
          }
        }
        if (best < s - 1) break;
      }
      return best <= far ? best : Infinity;
    };
    /** Is there a flat top under (x, top, z), above `low`? */
    const dRay = new THREE.Ray();
    const down = (x, top, z, low) => {
      const l = gridF.get(Math.floor(x) * 4096 + Math.floor(z));
      if (!l) return false;
      dRay.origin.set(x, top, z); dRay.direction.set(0, -1, 0);
      for (const i of l) {
        A.fromArray(TF, i * 9); B.fromArray(TF, i * 9 + 3); Cv.fromArray(TF, i * 9 + 6);
        if (dRay.intersectTriangle(A, B, Cv, false, hitP) && hitP.y >= low) return true;
      }
      return false;
    };
    const out = [];
    const look = (px, pz, nx, nz) => {
      // the bean's middle where it stops (just outside), its front at the obstacle's edge; is that spot reachable?
      const sx = px + nx * (PR + 0.03), sz = pz + nz * (PR + 0.03);
      const g = floor(sx, sz);
      if (g < -0.3 && !map.deckAt(sx, sz, state.bridge)) return null; // (water)
      if (map.overlap(sx, sz, PR - 0.05, state, g) > 0.02) return null; // (something else stops it first)
      // from 0.9 m further out, look back at the edge, from the ankles to above the head (a fence's rails are thin)
      const ox = px + nx * (PR + 0.9), oz = pz + nz * (PR + 0.9);
      let best = Infinity;
      // (every 5 cm: a fence's rail is 10 cm, a shelf's board 6)
      for (let h = 0.05; h < 1.26; h += 0.05) best = Math.min(best, cast(ox, g + h, oz, -nx, -nz, PR + 0.9 + 3) - (PR + 0.9));
      // a flat top within GAP of the stop, from the ankles to above the head (a table top's thin rim)
      if (best > GAP) for (let d = 0; d <= GAP + 1e-6; d += 0.05) if (down(px - nx * d, g + 1.3, pz - nz * d, g + 0.05)) { best = d; break; }
      return Math.min(best, 9);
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
      const bads = [];
      for (const [px, pz, nx, nz] of pts) {
        if (o.top !== undefined && o.top - 0.34 <= map.floorAt(px + nx * 0.45, pz + nz * 0.45, state.bridge)) continue; // (you step up onto it here)
        const gap = look(px, pz, nx, nz);
        if (gap === null) continue;
        n++;
        if (gap > GAP) { bad++; bads.push([+px.toFixed(2), +pz.toFixed(2), +nx.toFixed(2), +nz.toFixed(2), +Math.min(gap, 9).toFixed(2)]); if (gap > worst) { worst = gap; where = [+px.toFixed(1), +pz.toFixed(1)]; } }
      }
      if (bad) out.push({ idx, kind: o.r !== undefined && o.hw === undefined && o.ax === undefined ? 'circle' : o.hw !== undefined ? 'box' : 'segment', at: o.x !== undefined ? [+o.x.toFixed(1), +o.z.toFixed(1)] : [+o.ax.toFixed(1), +o.az.toFixed(1), +o.bx.toFixed(1), +o.bz.toFixed(1)], size: o.r ?? [o.hw, o.hd], bad, of: n, worst: +Math.min(worst, 9).toFixed(2), where, tags: Object.keys(o).filter((k) => !['x', 'z', 'r', 'hw', 'hd', 'ax', 'az', 'bx', 'bz', 'rot'].includes(k)), ...(detail ? { bads } : {}) });
    });
    return out;
  }, [GAP, detail]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // twice: a new island (things still shut), and everything open (the bridge, the mine, the burrow, the café)
  for (const open_ of [false, true]) {
    const page = await open();
    await startIsland(page, { time: at(2026, 7, 10, 12), save: open_ ? `(S) => { Object.assign(S.unlocks, { bridge: true, mine: true, burrow: true }); S.cafe.repaired = true; }` : null });
    const list = await audit(page, { detail: !!process.env.DETAIL });
    console.log(open_ ? '--- everything open' : '--- a new island');
    for (const o of list) console.log(JSON.stringify(o));
    console.log('obstacles with invisible stops:', list.length);
    await close(page);
  }
}
