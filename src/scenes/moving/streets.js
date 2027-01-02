import * as THREE from 'three';
import { Build, picture } from '../room/build.js';
import { toon } from '../../core/palette.js';
import { makeTree, makeBush, makeFlower, makeCloud, seeded, skyTexture } from '../../core/world.js';
import { TEAM_COLORS } from '../../core/teams.js';

// Moving Day's three streets, seen from above like a doll's house without a roof: a house on each side (Team Sun to the
// left, Team Sea to the right, each the other's mirror image), and the removal van at the top of the street.

export const HX = 19, HZ = 11;
const W = 0.36; // how thick a wall is
export const HOUSE = { x0: 8.5, x1: 18, z0: -7.4, z1: 7.4 }; // the right one, inside; the left one is its mirror image

/**
 * A street: doors on the right house ([side, from, to], side: w(est, to the street), n(orth), s(outh)); inner walls of the
 * right house [x0, x1, z0, z1]; water in the street; ice: how well a foot holds outdoors (1 as usual).
 */
export const STREETS = {
  garden: { doors: [['w', 1.0, 4.4], ['s', 12.4, 15.6]], inner: [[13.2, 13.2 + W, -7.4, -1.8]], ice: 1 },
  canal: { doors: [['w', -5.4, -2.0], ['w', 2.6, 5.8]], inner: [[13.2, 13.2 + W, 1.6, 7.4]], ice: 1, water: { x0: -1.7, x1: 1.7, z0: -5.6, z1: HZ }, bridge: [0.2, 3.6] },
  snow: { doors: [['w', -1.7, 1.7], ['n', 12.4, 15.6]], inner: [[11.6, 14.8, 2.4, 2.4 + W]], ice: 0.16 },
};
export const STREET_IDS = Object.keys(STREETS);

/** The walls of a street as boxes { x0, x1, z0, z1, h }, both houses. */
export function wallsOf(id) {
  const S = STREETS[id], H = HOUSE, right = [];
  const row = (side, fix0, fix1, from, to, put) => {
    let at = from;
    for (const [, a, b] of S.doors.filter((d) => d[0] === side).sort((p, q) => p[1] - q[1])) { put(fix0, fix1, at, a); at = b; }
    put(fix0, fix1, at, to);
  };
  const upright = (x0, x1, z0, z1) => right.push({ x0, x1, z0, z1, h: 1.15 }), flat = (z0, z1, x0, x1) => right.push({ x0, x1, z0, z1, h: 1.15 });
  row('w', H.x0 - W, H.x0, H.z0 - W, H.z1 + W, upright);
  row('e', H.x1, H.x1 + W, H.z0 - W, H.z1 + W, upright);
  row('n', H.z0 - W, H.z0, H.x0, H.x1, flat);
  row('s', H.z1, H.z1 + W, H.x0, H.x1, flat);
  for (const [x0, x1, z0, z1] of S.inner) right.push({ x0, x1, z0, z1, h: 1.15 });
  const out = [...right, ...right.map((w) => ({ ...w, x0: -w.x1, x1: -w.x0 }))];
  out.push({ x0: -2.1, x1: 2.1, z0: -HZ - 1, z1: -7.9, h: 3, van: true });
  if (S.water) { // (a low railing; what is thrown goes over it, and into the water)
    const { x0, x1, z0, z1 } = S.water, [b0, b1] = S.bridge;
    for (const [a, b] of [[z0, b0], [b1, z1]]) out.push({ x0: x0 - 0.15, x1: x1 + 0.15, z0: a, z1: b, h: 0.5, water: true });
  }
  return out;
}

/** What scene and rules both use. */
export function streetMap(id) {
  const H = HOUSE, S = STREETS[id];
  return { id, hx: HX, hz: HZ, walls: wallsOf(id), homes: [{ x0: -H.x1, x1: -H.x0, z0: H.z0, z1: H.z1 }, { ...H }], ice: S.ice, water: S.water || null, bridge: S.bridge || null };
}

export const indoors = (x, z) => Math.abs(x) > HOUSE.x0 - W && Math.abs(x) < HOUSE.x1 + W && z > HOUSE.z0 - W && z < HOUSE.z1 + W;

const LOOKS = {
  garden: { sky: ['#8fd3ff', '#eef8ff'], grass: '#8ccf6a', lawn: '#9bd97a', road: '#d9cbb6', stone: '#c9b89f', far: 0x6fb653 },
  canal: { sky: ['#ffd2a8', '#fff0dc'], grass: '#93b86a', lawn: '#a3c77a', road: '#d3a98a', stone: '#bf9072', far: 0x7ba35a },
  snow: { sky: ['#a9c4e8', '#eef4ff'], grass: '#eef4fb', lawn: '#f8fbff', road: '#cfe2f2', stone: '#b6d0e6', far: 0xe2ebf5 },
};
let TOON = null;
/** Many small parts as one toon mesh. */
export const toonMesh = (b) => { TOON ||= Object.assign(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap }), { userData: { shared: true } }); const m = b.mesh(); m.material = TOON; return m; };

const flatPicture = (w, h, draw) => { const m = picture(w, h, draw, { px: 48 }); m.rotation.x = -Math.PI / 2; m.material = Object.assign(new THREE.MeshToonMaterial({ map: m.material.map, gradientMap: toon(0xffffff).gradientMap })); m.receiveShadow = true; m.castShadow = false; return m; };

/** Everything that stands still in a street, and the van: { g, van, flags, water }. */
export function buildStreet(id) {
  const g = new THREE.Group(), L = LOOKS[id], S = STREETS[id], rand = seeded(id.length * 7 + 3), b = new Build();
  // the ground: lawn, the street with its stones, and paths to the doors
  const ground = flatPicture(HX * 2, HZ * 2, (x, w, h) => {
    const u = w / (HX * 2), X = (v) => (v + HX) * u, Z = (v) => (v + HZ) * u;
    x.fillStyle = L.grass; x.fillRect(0, 0, w, h);
    x.fillStyle = L.lawn; for (let i = 0; i < 19; i += 2) x.fillRect(X(-HX + i * 2), 0, 2 * u, h);
    const road = (x0, x1, z0, z1) => {
      x.fillStyle = L.road; x.fillRect(X(x0), Z(z0), (x1 - x0) * u, (z1 - z0) * u);
      x.strokeStyle = L.stone; x.lineWidth = u * 0.07;
      for (let j = 0, z = z0; z < z1 - 0.1; z += 0.9, j++) for (let a = x0 + (j % 2 ? 0 : 0.7); a < x1; a += 1.4) x.strokeRect(X(Math.max(x0, a - 1.4)), Z(z), (Math.min(x1, a) - Math.max(x0, a - 1.4)) * u, 0.9 * u);
    };
    road(-5.4, 5.4, -HZ, HZ);
    for (const [side, a, c] of S.doors) for (const s of [-1, 1]) {
      if (side === 'w') road(...(s > 0 ? [5.4, HOUSE.x0] : [-HOUSE.x0, -5.4]), a, c);
      else { const x0 = s > 0 ? a : -c, z = side === 's' ? [HOUSE.z1, HZ] : [-HZ, HOUSE.z0]; road(x0, x0 + c - a, ...z); road(...(s > 0 ? [5.4, x0] : [x0 + c - a, -5.4]), ...(side === 's' ? [HOUSE.z1 + 0.9, HZ] : [-HZ, HOUSE.z0 - 0.9])); }
    }
    // the floors: planks in the big room, tiles in the other, and a rug in the team's colour
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? HOUSE.x0 : -HOUSE.x1, wd = HOUSE.x1 - HOUSE.x0, hd = HOUSE.z1 - HOUSE.z0;
      x.fillStyle = s < 0 ? '#e8c48c' : '#d9c3a3'; x.fillRect(X(x0), Z(HOUSE.z0), wd * u, hd * u);
      x.strokeStyle = s < 0 ? '#d3a968' : '#c2a985'; x.lineWidth = u * 0.05;
      for (let z = HOUSE.z0, j = 0; z < HOUSE.z1; z += 0.62, j++) { x.beginPath(); x.moveTo(X(x0), Z(z)); x.lineTo(X(x0 + wd), Z(z)); for (let a = x0 + ((j * 1.7) % 3); a < x0 + wd; a += 3) { x.moveTo(X(a), Z(z)); x.lineTo(X(a), Z(z + 0.62)); } x.stroke(); }
      for (const [side, a, c] of S.doors) { // a mat inside every door
        x.fillStyle = s < 0 ? '#c9822f' : '#3f86a8';
        const e = (c - a) * 0.16;
        if (side === 'w') x.fillRect(X(s > 0 ? HOUSE.x0 + 0.25 : -HOUSE.x0 - 1.35), Z(a + e), 1.1 * u, (c - a - e * 2) * u);
        else x.fillRect(X((s > 0 ? a : -c) + e), Z(side === 's' ? HOUSE.z1 - 1.35 : HOUSE.z0 + 0.25), (c - a - e * 2) * u, 1.1 * u);
      }
      const cx = X(x0 + wd / 2), cz = Z(0), col = `#${new THREE.Color(TEAM_COLORS[s < 0 ? 0 : 1]).getHexString()}`;
      x.globalAlpha = 0.85; x.fillStyle = col; x.beginPath(); x.ellipse(cx, cz, 2.7 * u, 2.1 * u, 0, 0, 7); x.fill();
      x.globalAlpha = 1; x.strokeStyle = '#fff6e6'; x.lineWidth = u * 0.16; x.beginPath(); x.ellipse(cx, cz, 2.3 * u, 1.7 * u, 0, 0, 7); x.stroke();
    }
  });
  g.add(ground);
  const far = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(L.far));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.06; far.receiveShadow = true;
  g.add(far);

  // the houses: low walls with a white top, and posts with the team's colour at the doors
  for (const w of wallsOf(id)) {
    if (w.van || w.water) continue;
    const s = w.x0 < 0 ? 0 : 1, wd = w.x1 - w.x0, d = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
    b.box(wd, w.h, d, s ? 0x7cb9d8 : 0xf2c95e, cx, 0, cz, { round: 0.02 }).box(wd + 0.1, 0.12, d + 0.1, 0xfffaf0, cx, w.h, cz, { round: 0.04 });
  }
  for (const [side, a, c] of S.doors) for (const s of [-1, 1]) for (const v of [a - 0.12, c + 0.12]) {
    const [x, z] = side === 'w' ? [s * (HOUSE.x0 - W / 2), v] : [s * v, side === 's' ? HOUSE.z1 + W / 2 : HOUSE.z0 - W / 2];
    b.box(0.46, 1.75, 0.46, 0xfffaf0, x, 0, z, { round: 0.06 }).sph(0.26, s < 0 ? 0xffb020 : 0x2f9fd0, x, 1.95, z);
  }
  // the fence round the street
  for (let x = -HX - 0.3; x <= HX + 0.3; x += 1.05) for (const z of [-HZ - 0.35, HZ + 0.35]) if (!(z < 0 && Math.abs(x) < 2.6)) b.box(0.3, 0.8, 0.12, 0xfffaf0, x, 0, z, { round: 0.05 });
  for (const z of [-HZ - 0.35, HZ + 0.35]) for (const s of z < 0 ? [-1, 1] : [0]) { if (s) b.box(HX - 2.2, 0.12, 0.1, 0xf3e6d2, s * (HX / 2 + 1.5), 0.42, z); else b.box(HX * 2, 0.12, 0.1, 0xf3e6d2, 0, 0.42, z); }
  for (const x of [-HX - 0.35, HX + 0.35]) { b.box(0.1, 0.12, HZ * 2, 0xf3e6d2, x, 0.42, 0); for (let z = -HZ; z <= HZ; z += 1.05) b.box(0.12, 0.8, 0.3, 0xfffaf0, x, 0, z, { round: 0.05 }); }

  let water = null;
  if (S.water) {
    const { x0, x1, z0, z1 } = S.water, [b0, b1] = S.bridge, d = z1 - z0;
    water = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, d, 6, 40), toon(0x4bb6d8));
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0.03, (z0 + z1) / 2); water.receiveShadow = true;
    g.add(water);
    for (const [a, c] of [[z0, b0], [b1, z1]]) for (const s of [-1, 1]) {
      b.box(0.3, 0.16, c - a, 0xe9ddc8, s * (x1 + 0.1), 0, (a + c) / 2, { round: 0.04 }).box(0.1, 0.08, c - a, 0x5a6b78, s * (x1 + 0.1), 0.52, (a + c) / 2, { round: 0.02 });
      for (let z = a + 0.3; z < c; z += 1.1) b.box(0.09, 0.45, 0.09, 0x5a6b78, s * (x1 + 0.1), 0.1, z, { round: 0.02 });
    }
    b.box(x1 - x0 + 0.5, 0.08, 0.3, 0xe9ddc8, 0, 0, z0, { round: 0.03 });
    for (let i = 0, n = Math.round((b1 - b0) / 0.42); i < n; i++) b.box(x1 - x0 + 1.2, 0.07, 0.38, i % 2 ? 0xb9814f : 0xc78f5a, 0, 0, b0 + ((i + 0.5) * (b1 - b0)) / n, { round: 0.02 });
  }
  g.add(toonMesh(b));

  for (let i = 0; i < 26; i++) { // trees and bushes outside the fence
    const a = (i / 26) * Math.PI * 2, x = Math.cos(a) * (HX + 4 + rand() * 7), z = Math.sin(a) * (HZ + 4 + rand() * 6);
    if (z > 5 || (Math.abs(x) < 7 && z < 0)) continue;
    const t = makeTree(rand, 1.2 + rand() * 0.7, id === 'snow' ? [0xdfeaf5, 0xcfe0f0, 0xf4f9ff] : null);
    t.position.set(x, 0, z); g.add(t);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = i % 2 && id !== 'snow' ? makeFlower(rand) : makeBush(rand, 0.6); q.position.set(s * (6.3 + rand() * 1.2), 0, [-9.6, -8.6, 9.3, 10][i]); if (id === 'snow') q.traverse((o) => { if (o.isMesh) o.material = toon(0xe6f0fa); }); g.add(q); }
  for (let i = 0; i < 6; i++) { const c = makeCloud(rand, 2.4 + rand()); c.position.set(-45 + i * 18, 11 + rand() * 6, -38); g.add(c); }

  return { g, van: makeVan(), water, sky: () => skyTexture(...L.sky) };
}

/** The removal van, with its back to the street. open(k): how far the doors and the ramp are out. */
function makeVan() {
  const g = new THREE.Group(), b = new Build(), R = 0xe8524f, C = 0xfff2dc;
  b.box(3.7, 2.5, 3.6, R, 0, 0.55, -10.1, { round: 0.12 }).box(3.74, 0.5, 3.64, C, 0, 1.3, -10.1, { round: 0.1 }).box(2.6, 0.05, 2.5, C, 0, 3.04, -10.1, { round: 0.02 }).box(1.5, 0.05, 0.5, R, 0, 3.08, -9.8, { round: 0.02 }).box(1.5, 0.05, 0.3, R, 0, 3.08, -10.25, { round: 0.02 }).box(3.3, 2.1, 0.06, 0x3d3a48, 0, 0.72, -8.29, { round: 0.02 });
  b.box(3.4, 1.7, 1.7, R, 0, 0.5, -12.6, { round: 0.25 });
  for (const s of [-1, 1]) for (const z of [-9.2, -12.3]) b.cyl(0.55, 0.55, 0.4, 0x3d3a48, s * 1.75, 0.35, z, { r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) b.sph(0.13, 0xff6b5a, s * 1.6, 0.75, -8.27, { s: [1, 1, 0.4] });
  g.add(toonMesh(b));
  const doors = [-1, 1].map((s) => { const q = new Build().box(1.62, 2.1, 0.1, R, -s * 0.81, 0, 0, { round: 0.04 }).box(1.62, 0.42, 0.12, C, -s * 0.81, 0.6, 0, { round: 0.03 }), m = toonMesh(q); m.position.set(s * 1.65, 0.72, -8.22); g.add(m); return m; });
  const ramp = toonMesh(new Build().box(2.4, 0.08, 1.7, 0x9aa3ad, 0, 0, 0.85, { round: 0.02 }));
  ramp.position.set(0, 0.55, -8.3); g.add(ramp);
  return { g, open: (k) => { doors.forEach((d, i) => { d.rotation.y = (i ? -1 : 1) * k * 1.9; }); ramp.rotation.x = 0.33; ramp.scale.z = Math.max(0.02, k); ramp.visible = k > 0.03; } };
}
