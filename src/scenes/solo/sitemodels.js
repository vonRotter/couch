import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, ico, WOOD, WOOD_DARK } from './models.js';

// The guest games' own places on the island (where they stand: map.js SITES; how they wake up when you come: sites.js).
// Each model is { props, live, obs, plats, ... }: props stand still and are merged with the island's; live is what moves
// or lights up; obs and plats are what is in the way and what you can stand on (site-local x, z). All of them face
// south (+z), where you come from and where the camera is.

const MATS = new Map();
const sharedMat = (c) => { if (!MATS.has(c)) { const m = toon(c).clone(); m.side = THREE.DoubleSide; m.userData = { shared: true }; MATS.set(c, m); } return MATS.get(c); };
const torus = (r, t, a = Math.PI * 2, n = 24) => sharedGeo(`st-tor${r}|${t}|${a}`, () => new THREE.TorusGeometry(r, t, 8, n, a));
const dome = (r) => sharedGeo(`st-dome${r}`, () => new THREE.SphereGeometry(r, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2));
const both = (c) => sharedMat(c); // (seen from both sides)
const own = (c) => new THREE.MeshBasicMaterial({ color: c }); // (its colour changes: not shared)
const turn = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
const grow = (m, x, y, z) => { m.scale.set(x, y, z); return m; };
/** A flat shape on the ground with a wavy edge (a dust patch, a puddle). */
function blobGeo(key, r, wave, n, seed) {
  return sharedGeo(`st-blob${key}`, () => {
    const s = new THREE.Shape();
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, q = r * (1 + wave * Math.sin(a * n + seed) + wave * 0.6 * Math.sin(a * (n + 3) + seed * 2)); if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q * Math.cos(a), q * Math.sin(a)); }
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  });
}
const spruce = (x, z, h) => { const g = new THREE.Group(); g.add(mesh(cyl(0.09, 0.13, 0.5, 6), 0x7a5636, 0, 0.25, 0)); for (let i = 0; i < 4; i++) g.add(mesh(cone(0.95 - i * 0.2, 1.0, 9), i % 2 ? 0x2c6a42 : 0x25593a, 0, 0.85 + i * 0.55, 0)); g.scale.setScalar(h / 3); g.position.set(x, 0, z); return g; };

// ---------- Soulspire: the dark spire over the river, its windows and the lamp at the top ----------

function soulspire() {
  const g = new THREE.Group(), live = new THREE.Group(), S1 = 0x4a4458, S2 = 0x3b3550, S3 = 0x302a46, TRIM = 0x6a6280;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; if (Math.sin(a) > 0.75) continue; g.add(grow(turn(mesh(ico(0.75), i % 2 ? S1 : S2, Math.cos(a) * 1.75, 0.2, Math.sin(a) * 1.75), i, i * 2, 0), 1, 0.8 + (i % 3) * 0.35, 1)); }
  let y = 0;
  for (const [rt, rb, h, c] of [[1.25, 1.6, 2.7, S2], [1.0, 1.18, 2.3, S3], [0.74, 0.92, 2.1, S2]]) {
    g.add(mesh(cyl(rt, rb, h, 8), c, 0, y + h / 2, 0)); y += h;
    g.add(mesh(cyl(rt + 0.2, rt + 0.06, 0.2, 8), TRIM, 0, y, 0));
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; g.add(turn(mesh(box(0.2, 0.26, 0.14), S1, Math.cos(a) * (rt + 0.1), y + 0.2, Math.sin(a) * (rt + 0.1)), 0, -a + Math.PI / 2, 0)); }
  }
  // the lamp room: four posts and a roof, open to all sides
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(mesh(cyl(0.07, 0.07, 0.9, 6), S1, Math.cos(a) * 0.5, y + 0.6, Math.sin(a) * 0.5)); }
  g.add(mesh(cone(0.95, 1.7, 8), 0x2b2340, 0, y + 1.85, 0), mesh(sph(0.1, 8, 6), COLORS.gold, 0, y + 2.75, 0));
  // a side turret, hanging on the wall
  g.add(mesh(cyl(0.42, 0.42, 1.1, 8), S1, 1.35, 3.9, 0.25), mesh(cone(0.42, 0.7, 8).clone().rotateX(Math.PI), S1, 1.35, 3.0, 0.25), mesh(cone(0.58, 1.0, 8), 0x2b2340, 1.35, 4.95, 0.25));
  // the door in its arch, the steps, and a crooked gate with a lantern on each post
  g.add(mesh(box(1.15, 1.75, 0.3), TRIM, 0, 0.95, 1.5), turn(mesh(cyl(0.575, 0.575, 0.3, 18), TRIM, 0, 1.82, 1.5), Math.PI / 2, 0, 0));
  g.add(mesh(box(0.8, 1.6, 0.1), 0x15111f, 0, 0.9, 1.63, false), turn(mesh(cyl(0.4, 0.4, 0.1, 18), 0x15111f, 0, 1.7, 1.63, false), Math.PI / 2, 0, 0));
  g.add(mesh(box(1.5, 0.16, 0.5), S1, 0, 0.08, 1.95), mesh(box(1.9, 0.08, 0.5), TRIM, 0, 0.04, 2.4, false));
  for (const s of [-1, 1]) {
    g.add(turn(mesh(cyl(0.12, 0.16, 1.7, 6), S1, s * 1.5, 0.85, 2.9), 0, 0, s * 0.06), mesh(box(0.34, 0.1, 0.34), TRIM, s * 1.45, 1.74, 2.9));
    for (let i = 0; i < 3; i++) g.add(turn(mesh(cyl(0.035, 0.035, 1.0 + (i % 2) * 0.2, 5), COLORS.ink, s * (1.85 + i * 0.3), 0.5, 2.9), 0, 0, s * (i - 1) * 0.07));
    g.add(mesh(box(0.95, 0.05, 0.05), COLORS.ink, s * 2.1, 0.72, 2.9, false));
  }
  // a bare tree
  const T = new THREE.Group(); T.add(turn(mesh(cyl(0.1, 0.18, 1.9, 6), 0x3a3038, 0, 0.9, 0), 0, 0, 0.12)); for (const [x, y2, r, l] of [[0.25, 1.9, -0.9, 0.9], [-0.35, 1.8, 0.8, 1.0], [0.0, 2.2, 0.15, 0.9]]) T.add(turn(mesh(cyl(0.03, 0.08, l, 5), 0x3a3038, x, y2, 0), 0.2, 0, r)); T.position.set(-2.6, 0, 0.9); g.add(T);
  const lit = [], win = (x, h, z, a, s = 1) => { const m = new THREE.Mesh(box(0.2 * s, 0.42 * s, 0.06), own(0x1d1830)); m.position.set(x, h, z); m.rotation.y = a; live.add(m); lit.push(m.material); };
  win(-0.42, 2.45, 1.16, -0.38); win(0.45, 3.5, 0.98, 0.4); win(-0.05, 4.3, 0.98, 0, 1.1); win(1.35, 3.95, 0.67, 0); win(-0.4, 5.5, 0.72, -0.4); win(0.28, 6.35, 0.72, 0.3);
  const flames = [-1, 1].map((s) => { const f = new THREE.Mesh(sph(0.13, 10, 8), own(0xcfe8ff)); f.position.set(s * 1.45, 1.96, 2.9); live.add(f); return f; });
  const lamp = new THREE.Mesh(sph(0.3, 14, 10), own(0x4a4a66)); lamp.position.set(0, y + 0.62, 0);
  const rays = new THREE.Group(); // (only once the last fight is won)
  const ray = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(sharedGeo('st-ray', () => new THREE.ConeGeometry(0.9, 5, 14, 1, true).rotateZ(Math.PI / 2).translate(2.6, 0, 0)), ray); m.rotation.y = s > 0 ? 0 : Math.PI; rays.add(m); }
  rays.position.copy(lamp.position); rays.visible = false; live.add(lamp, rays);
  return { props: g, live, lit, flames, lamp, rays, obs: [{ x: 0, z: 0, r: 1.95 }, { x: -1.5, z: 2.9, r: 0.2 }, { x: 1.5, z: 2.9, r: 0.2 }, { ax: -2.5, az: 2.9, bx: -1.7, bz: 2.9, r: 0.12 }, { ax: 1.7, az: 2.9, bx: 2.5, bz: 2.9, r: 0.12 }, { x: -2.6, z: 0.9, r: 0.25 }] };
}

// ---------- Foothold: a colony's first dome on a patch of red dust ----------

function foothold() {
  const g = new THREE.Group(), live = new THREE.Group(), WHITE = 0xe8e2d6, GREY = 0x8d8a94;
  g.add(mesh(blobGeo('dust', 3.9, 0.07, 3, 1), 0xc07048, 0, 0.03, 0.3, false), mesh(blobGeo('dust2', 2.7, 0.08, 4, 2), 0xb0603a, 0.2, 0.045, 0.5, false));
  g.add(mesh(cyl(1.62, 1.72, 0.3, 24), GREY, 0, 0.15, -0.4), mesh(dome(1.5), 0xbfe4ee, 0, 0.3, -0.4));
  for (let i = 0; i < 4; i++) g.add(turn(mesh(torus(1.51, 0.045, Math.PI), WHITE, 0, 0.3, -0.4), 0, (i / 4) * Math.PI, 0));
  g.add(turn(mesh(torus(1.09, 0.04), WHITE, 0, 1.34, -0.4), Math.PI / 2, 0, 0));
  // the plants inside, seen as shapes on the glass, and the airlock in front
  g.add(mesh(box(1.25, 1.5, 1.1), WHITE, 0, 0.75, 1.15), mesh(box(1.4, 0.14, 1.2), 0xc8743a, 0, 1.55, 1.15), mesh(box(0.86, 1.2, 0.06), 0x2b3140, 0, 0.66, 1.7, false));
  for (const s of [-1, 1]) g.add(mesh(box(0.1, 1.3, 0.1), 0xc8743a, s * 0.52, 0.68, 1.72, false));
  g.add(mesh(box(1.3, 0.06, 0.7), GREY, 0, 0.06, 2.05, false));
  // crates, a drum and the mast for the dish
  g.add(turn(mesh(box(0.7, 0.55, 0.7), 0x6f7f5a, -2.2, 0.3, 0.9), 0, 0.4, 0), turn(mesh(box(0.5, 0.42, 0.5), 0x8d9a70, -2.15, 0.78, 0.85), 0, 0.1, 0), mesh(cyl(0.27, 0.27, 0.7, 14), 0xc8743a, -1.65, 0.37, 1.75));
  g.add(mesh(cyl(0.06, 0.09, 2.0, 8), GREY, 2.3, 1.0, -0.2)); for (let i = 0; i < 3; i++) { const a = i * 2.09; g.add(turn(mesh(cyl(0.03, 0.03, 0.9, 5), GREY, 2.3 + Math.cos(a) * 0.22, 0.38, -0.2 + Math.sin(a) * 0.22), -Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5)); }
  for (const [x, z, s] of [[2.8, 1.8, 0.3], [-3.0, -0.8, 0.42], [1.4, 2.8, 0.18], [-1.0, 3.2, 0.22]]) g.add(grow(mesh(ico(1), 0x9a5236, x, s * 0.4, z), s, s * 0.7, s));
  const door = mesh(box(0.8, 1.16, 0.08), 0x5a7d2a, 0, 0.66, 1.74, false); live.add(door); // slides up when you come
  const inside = new THREE.Mesh(box(0.78, 1.1, 0.02), own(0x3a4256)); inside.position.set(0, 0.66, 1.735); live.add(inside);
  const dish = new THREE.Group(); dish.add(turn(mesh(sharedGeo('st-dish', () => new THREE.SphereGeometry(0.72, 20, 8, 0, Math.PI * 2, 0, 0.95)), both(WHITE), 0, 0.12, -0.55), Math.PI / 2 + 2.9, 0, 0), turn(mesh(cyl(0.025, 0.025, 0.6, 5), GREY, 0, 0.12, 0.05), Math.PI / 2, 0, 0), mesh(sph(0.07, 8, 6), 0xff6a4a, 0, 0.12, 0.36)); dish.position.set(2.3, 2.1, -0.2); live.add(dish);
  const lamps = [-1, 1].map((s) => { g.add(mesh(cyl(0.04, 0.05, 1.0, 6), GREY, s * 1.15, 0.5, 2.35)); const m = new THREE.Mesh(sph(0.1, 10, 8), own(0xffa040)); m.position.set(s * 1.15, 1.08, 2.35); live.add(m); return m; });
  const flag = new THREE.Group(); flag.add(mesh(cyl(0.03, 0.03, 1.4, 6), 0xffffff, 0, 0.7, 0)); const cloth = mesh(box(0.6, 0.36, 0.03), 0xffc93c, 0.32, 1.2, 0); flag.add(cloth); flag.position.set(0, 1.75, -0.4); live.add(flag);
  return { props: g, live, door, inside, dish, lamps, cloth, obs: [{ x: 0, z: -0.4, r: 1.7 }, { x: 0, z: 1.15, hw: 0.68, hd: 0.58 }, { x: -2.1, z: 0.9, r: 0.48 }, { x: -1.65, z: 1.75, r: 0.3 }, { x: 2.3, z: -0.2, r: 0.35 }, { x: -1.15, z: 2.35, r: 0.12 }, { x: 1.15, z: 2.35, r: 0.12 }, { x: -3.0, z: -0.8, r: 0.36 }] };
}

// ---------- Tachyon: a landing pad among the trees, with a fighter that wakes up ----------

function tachyon() {
  const g = new THREE.Group(), live = new THREE.Group(), DARK = 0x2b3354;
  g.add(mesh(cyl(2.9, 3.05, 0.2, 6), DARK, 0, 0.08, 0), mesh(cyl(2.62, 2.62, 0.04, 6), 0x4a5484, 0, 0.19, 0, false), mesh(cyl(1.1, 1.1, 0.045, 6), 0x3b4570, 0, 0.195, 0, false));
  for (const s of [-1, 1]) g.add(mesh(box(0.14, 0.05, 1.5), 0xffd27a, s * 0.55, 0.2, 0, false)); g.add(mesh(box(1.0, 0.05, 0.14), 0xffd27a, 0, 0.2, 0, false));
  const edge = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const m = new THREE.Mesh(sph(0.13, 10, 8), own(0x35508a)); m.position.set(Math.sin(a) * 2.65, 0.26, Math.cos(a) * 2.65); live.add(m); edge.push(m.material); }
  // a fuel tank and a tool chest beside the pad
  g.add(turn(mesh(cyl(0.36, 0.36, 1.2, 14), 0xdfe6ff, -2.9, 0.5, -1.7), 0, 0.5, Math.PI / 2), mesh(box(0.5, 0.2, 0.7), DARK, -2.9, 0.12, -1.7), mesh(box(0.8, 0.5, 0.45), 0xc8352a, 3.0, 0.25, 1.4), mesh(box(0.82, 0.05, 0.47), 0xffffff, 3.0, 0.4, 1.4, false));
  const ship = new THREE.Group(), BLUE = 0x3b4fbf, LIGHT = 0x9fb0ff, WHITE = 0xe6ecff; // its nose to the south
  ship.add(turn(mesh(cone(0.4, 1.7, 8), WHITE, 0, 0, 1.45), Math.PI / 2, 0, 0), turn(mesh(cyl(0.4, 0.5, 1.5, 8), BLUE, 0, 0, -0.15), Math.PI / 2, 0, 0), turn(mesh(cyl(0.5, 0.36, 0.5, 8), WHITE, 0, 0, -1.15), Math.PI / 2, 0, 0));
  const wing = sharedGeo('st-wing', () => { const s = new THREE.Shape(); s.moveTo(0, 0.7); s.lineTo(1.75, -0.45); s.lineTo(1.75, -0.95); s.lineTo(0, -0.95); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2); });
  for (const s of [-1, 1]) {
    const w = mesh(wing, both(LIGHT), s * 0.32, 0.02, 0); w.scale.x = s; w.rotation.z = -s * 0.1; ship.add(w);
    ship.add(turn(mesh(cyl(0.07, 0.07, 1.1, 8), 0xffd27a, s * 2.0, -0.12, 0.55), Math.PI / 2, 0, 0), turn(mesh(cyl(0.2, 0.24, 0.8, 10), DARK, s * 0.62, 0.02, -1.0), Math.PI / 2, 0, 0));
    ship.add(turn(mesh(box(0.07, 0.6, 0.55), BLUE, s * 0.5, 0.45, -1.05), -0.35, 0, -s * 0.25));
  }
  const canopy = new THREE.Group(); canopy.add(grow(mesh(dome(0.3), toon(0x9ff0ff, { emissive: 0x224466 }), 0, 0, 0.42), 0.95, 1.15, 1.75)); canopy.position.set(0, 0.32, -0.32); ship.add(canopy);
  const fire = [-1, 1].map((s) => { const m = new THREE.Mesh(sharedGeo('st-fire', () => new THREE.ConeGeometry(0.17, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), own(0x7ff0ff)); m.position.set(s * 0.62, 0.02, -1.38); ship.add(m); return m; });
  const legs = new THREE.Group(); for (const [x, z] of [[0, 1.0], [-0.55, -0.8], [0.55, -0.8]]) legs.add(mesh(cyl(0.04, 0.04, 0.62, 6), 0xb8c0dc, x, 0.5, z), mesh(cyl(0.13, 0.15, 0.06, 8), 0xb8c0dc, x, 0.23, z)); live.add(legs);
  ship.position.y = 0.92; live.add(ship);
  return { props: g, live, edge, ship, canopy, fire, legs, obs: [{ ax: 0, az: -1.1, bx: 0, bz: 1.7, r: 0.5 }, { ax: -1.7, az: -0.5, bx: 1.7, bz: -0.5, r: 0.45 }, { x: -2.9, z: -1.7, r: 0.6 }, { x: 3.0, z: 1.4, hw: 0.42, hd: 0.25 }], plats: [{ x: 0, z: 0, r: 2.75, top: 0.2, block: false }] };
}

// ---------- Starhop: a little round planet you can climb to, where you weigh next to nothing ----------

export const PLANET = { x: 0.6, z: -1.6, y: 4.0, r: 1.15 };
export const ROCKS = [[-2.5, 0.1, 1.25, 0.62], [-2.3, -2.4, 2.75, 0.6], [-0.9, -3.9, 4.2, 0.6]]; // x, z, top, radius
function starhop() {
  const g = new THREE.Group(), live = new THREE.Group();
  // the rocket, standing on its fins, its door open: the way in
  const R = new THREE.Group(), WHITE = 0xf6f3ff, RED = 0xff6b5a;
  R.add(mesh(cyl(0.62, 0.72, 1.7, 14), WHITE, 0, 1.25, 0), mesh(cyl(0.36, 0.62, 0.75, 14), WHITE, 0, 2.47, 0), mesh(cone(0.37, 0.7, 14), RED, 0, 3.18, 0), mesh(cyl(0.735, 0.735, 0.16, 14), 0xffc93c, 0, 0.62, 0), mesh(cyl(0.5, 0.36, 0.3, 14), 0x5b5670, 0, 0.27, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, f = mesh(sharedGeo('st-fin', () => { const s = new THREE.Shape(); s.moveTo(0, 1.0); s.quadraticCurveTo(0.6, 0.7, 0.75, -0.1); s.lineTo(0.45, 0.05); s.lineTo(0, 0.25); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05); }), RED, Math.cos(a) * 0.62, 0.1, -Math.sin(a) * 0.62); f.rotation.y = a; R.add(f); }
  R.add(turn(mesh(torus(0.24, 0.06), 0xffc93c, 0, 2.05, 0.66, false), -0.1, 0, 0), turn(mesh(cyl(0.23, 0.23, 0.05, 16), 0x4cc9f0, 0, 2.05, 0.65, false), Math.PI / 2 - 0.1, 0, 0), mesh(box(0.56, 0.95, 0.12), 0x2b2a55, 0, 1.2, 0.64, false), turn(mesh(box(0.5, 1.15, 0.07), 0x5b4fd8, 0, 0.42, 1.12), 1.0, 0, 0));
  R.position.set(2.2, 0, 0.9); g.add(R);
  // star flowers round the clearing, and a ring of pale moon stones
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2; g.add(grow(mesh(ico(0.26), i % 2 ? 0xcfc8ea : 0xb8b0dc, Math.cos(a) * 3.35 + 0.1, 0.06, Math.sin(a) * 3.2 - 0.9), 1, 0.6, 1)); }
  // the planet: green lands, a sea, trees on every side, and its small moon
  const P = new THREE.Group(), body = new THREE.Group(), r = PLANET.r; body.add(mesh(sph(r, 26, 18), 0x46b8e8));
  const at = (lat, lon, q = r) => new THREE.Vector3(Math.cos(lat) * Math.sin(lon) * q, Math.sin(lat) * q, Math.cos(lat) * Math.cos(lon) * q), up = new THREE.Vector3(0, 1, 0);
  for (const [la, lo, s] of [[1.35, 0, 0.78], [0.2, 0.6, 0.62], [-0.3, 2.5, 0.72], [0.35, 4.1, 0.58], [-0.9, 5.2, 0.55]]) { const m = mesh(sph(1, 16, 10), 0x6cc85c); m.position.copy(at(la, lo, r * 0.62)); m.scale.setScalar(s * 0.82); body.add(m); }
  for (const [la, lo, c] of [[0.25, 0.3, 0xff8fc4], [0.05, 0.95, 0x3f9f4a], [-0.35, 2.2, 0xff8fc4], [-0.2, 2.9, 0x3f9f4a], [0.45, 4.0, 0x3f9f4a], [0.2, 4.4, 0xff8fc4], [-0.95, 5.2, 0x3f9f4a]]) { const tr = new THREE.Group(); tr.add(mesh(cyl(0.04, 0.05, 0.3, 6), 0x7a5636, 0, 0.14, 0), mesh(sph(0.19, 10, 8), c, 0, 0.4, 0)); tr.position.copy(at(la, lo, r * 1.06)); tr.quaternion.setFromUnitVectors(up, tr.position.clone().normalize()); body.add(tr); }
  P.add(body); const moon = mesh(sph(0.24, 12, 10), 0xffc27a, 1.95, 0, 0), orbit = new THREE.Group(); orbit.add(moon); orbit.rotation.x = 0.35; P.add(orbit);
  P.position.set(PLANET.x, PLANET.y, PLANET.z); live.add(P);
  const rocks = ROCKS.map(([x, z, top, q], i) => { const m = new THREE.Group(); m.add(grow(mesh(ico(q, 1), 0xa79fcf, 0, -0.34, 0), 1.08, 0.6, 1.08), mesh(cyl(q * 0.92, q * 0.98, 0.12, 14), 0xd9d2f2, 0, -0.06, 0)); m.position.set(x, top, z); m.rotation.y = i; live.add(m); return m; });
  // the shadows under what floats (soft discs, so you see where to stand)
  for (const [x, z, , q] of [...ROCKS, [PLANET.x, PLANET.z, 0, 0.95]]) g.add(mesh(cyl(q, q, 0.02, 18), 0x6fae52, x, 0.03, z, false));
  return { props: g, live, P, body, orbit, rocks, obs: [{ x: 2.2, z: 0.9, r: 0.85 }], plats: [...ROCKS.map(([x, z, top, q]) => ({ x, z, r: q, top, bottom: top - 0.75, rock: true })), { x: PLANET.x, z: PLANET.z, r: 0.72, top: PLANET.y + r, bottom: PLANET.y - r, planet: true }] };
}

// ---------- Starlite: two colours meeting round a crystal, and the little machines that push them ----------

export const PUDDLES = [{ x: -1.35, z: 0.2, r: 1.75, c: 0xff6fb5 }, { x: 1.4, z: 0.0, r: 1.7, c: 0x35c3e8 }, { x: 0.3, z: 2.1, r: 0.8, c: 0xffd23f }];
function starlite() {
  const g = new THREE.Group(), live = new THREE.Group();
  const pud = PUDDLES.map((p, i) => { const m = mesh(blobGeo(`paint${i}`, p.r, 0.09, 4 + i, i * 2), p.c, p.x, 0.045 + i * 0.008, p.z, false); live.add(m); return m; });
  // the crystal on its stone, between the two
  g.add(mesh(cyl(0.55, 0.75, 0.35, 8), 0xfff2e2, 0, 0.17, -0.9), mesh(cyl(0.42, 0.42, 0.08, 8), 0xffe47a, 0, 0.38, -0.9, false));
  const crystal = mesh(sharedGeo('st-crystal', () => new THREE.OctahedronGeometry(0.55, 0).scale(0.8, 1.5, 0.8)), toon(0xb88aff, { emissive: 0x33205a }), 0, 1.55, -0.9); live.add(crystal);
  // each side's tower: a drum with a lid in its colour and a spout
  const COL = [[0xff6fb5, 0xb8256f], [0x35c3e8, 0x15799a]];
  for (const [i, s] of [-1, 1].entries()) { const T = new THREE.Group(); T.add(mesh(cyl(0.5, 0.6, 1.25, 12), 0xffffff, 0, 0.62, 0), mesh(cyl(0.53, 0.55, 0.3, 12), COL[i][0], 0, 0.85, 0, false), mesh(dome(0.54), COL[i][0], 0, 1.25, 0), mesh(sph(0.12, 8, 6), COL[i][1], 0, 1.82, 0), turn(mesh(cyl(0.12, 0.17, 0.55, 10), COL[i][1], -s * 0.6, 1.0, 0.15), 0, 0, s * 1.2)); T.position.set(s * 2.45, 0, -1.3); g.add(T); }
  // splashes on the grass
  for (const [x, z, q, c] of [[-2.9, 1.7, 0.3, 0], [-1.9, 2.4, 0.2, 0], [2.9, 1.5, 0.28, 1], [2.1, 2.2, 0.18, 1], [-3.2, 0.3, 0.16, 0], [3.2, -0.2, 0.18, 1]]) g.add(mesh(cyl(q, q, 0.03, 12), COL[c][0], x, 0.03, z, false));
  const bots = []; for (const [i, s] of [-1, 1].entries()) for (let k = 0; k < 2; k++) { const b = new THREE.Group(); b.add(mesh(cyl(0.24, 0.28, 0.14, 12), COL[i][1], 0, 0.1, 0), mesh(dome(0.24), COL[i][0], 0, 0.17, 0)); for (const e of [-1, 1]) b.add(mesh(sph(0.065, 8, 6), 0xffffff, e * 0.09, 0.27, 0.19, false), mesh(sph(0.03, 6, 5), COLORS.ink, e * 0.09, 0.27, 0.25, false)); b.userData = { side: s, k }; live.add(b); bots.push(b); }
  return { props: g, live, pud, crystal, bots, obs: [{ x: 0, z: -0.9, r: 0.72 }, { x: -2.45, z: -1.3, r: 0.62 }, { x: 2.45, z: -1.3, r: 0.62 }] };
}

// ---------- Beanopocene: a whole country on a hill no higher than you, and a glass to look at it with ----------

function beanopocene() {
  const g = new THREE.Group(), live = new THREE.Group(), GRASS = [0x5aa84a, 0x76c063, 0x8fd16a];
  for (const [i, [r, h]] of [[2.15, 0.34], [1.6, 0.68], [0.98, 1.02]].entries()) g.add(mesh(cyl(r - 0.07, r, h, 22), GRASS[i], i * 0.12, h / 2, -i * 0.16), mesh(cyl(r + 0.005, r + 0.03, 0.07, 22), 0xb88a58, i * 0.12, h - 0.13, -i * 0.16, false));
  // fields, a lake, woods, and three villages in their own colours
  for (const [x, z, y, r, c, w] of [[-1.35, 1.12, 0.35, 0.3, 0xf0d060, 0.7], [-0.85, 1.4, 0.35, -0.1, 0xc8e070, 0.6], [1.5, 1.05, 0.35, 0.5, 0xf0d060, 0.6]]) for (let i = 0; i < 4; i++) g.add(turn(mesh(box(w, 0.05, 0.08), i % 2 ? c : 0xa8764a, x + Math.sin(r) * i * 0.11, y, z + Math.cos(r) * i * 0.11 - 0.15, false), 0, r, 0));
  g.add(grow(mesh(cyl(0.34, 0.34, 0.03, 18), 0x4a9fd8, 0.95, 0.695, 0.62, false), 1.2, 1, 0.75));
  const lights = own(0x6a5a48); // (their windows, one material: lit after dark)
  const house = (x, y, z, c, s = 1) => { const w = new THREE.Mesh(box(0.07, 0.08, 0.02), lights); w.position.set(x, y + 0.09 * s, z + 0.09 * s); live.add(w); g.add(mesh(box(0.2 * s, 0.17 * s, 0.17 * s), 0xfff6e0, x, y + 0.085 * s, z), turn(mesh(cone(0.18 * s, 0.17 * s, 4), c, x, y + 0.25 * s, z), 0, Math.PI / 4, 0)); };
  for (const [x, y, z, c, s] of [[-0.75, 0.68, 0.75, 0xff8c42, 1], [-1.0, 0.68, 0.45, 0xff8c42, 0.9], [-0.5, 0.68, 1.02, 0xff8c42, 0.85], [0.35, 1.02, 0.15, 0xd8443a, 1.2], [0.0, 1.02, 0.28, 0xd8443a, 1], [0.62, 1.02, -0.1, 0xd8443a, 0.95], [1.75, 0.34, 0.3, 0x4c8bd6, 1], [1.6, 0.34, 0.62, 0x4c8bd6, 0.85]]) house(x, y, z, c, s);
  g.add(mesh(cyl(0.1, 0.13, 0.5, 8), 0xe9dcc4, 0.2, 1.27, -0.35), mesh(cone(0.17, 0.26, 8), 0x8a5ad0, 0.2, 1.65, -0.35)); // the capital's tower
  for (const [x, y, z] of [[-1.75, 0.34, 0.1], [-1.6, 0.34, -0.4], [-1.85, 0.34, -0.2], [-0.6, 0.68, -1.0], [-1.1, 0.68, -0.5], [1.4, 0.68, -0.5], [1.2, 0.68, -0.85], [-0.45, 1.02, -0.45], [0.8, 0.34, 1.75]]) g.add(mesh(cone(0.13, 0.34, 7), 0x2f7a42, x, y + 0.2, z));
  g.add(mesh(cyl(0.06, 0.1, 0.42, 8), 0xffffff, -0.2, 1.22, 0.1), mesh(cone(0.09, 0.12, 8), 0xb8762f, -0.2, 1.48, 0.1));
  const mill = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = mesh(box(0.05, 0.3, 0.015), 0xffffff, 0, 0.16, 0, false), h = new THREE.Group(); h.add(b); h.rotation.z = (i / 4) * Math.PI * 2; mill.add(h); } mill.position.set(-0.2, 1.4, 0.21); live.add(mill);
  // the looking glass on its stand, in front: the way in
  g.add(mesh(cyl(0.2, 0.28, 0.12, 12), WOOD_DARK, 0, 0.06, 2.75), mesh(cyl(0.05, 0.06, 0.8, 8), WOOD, 0, 0.45, 2.75));
  const glass = new THREE.Group(); glass.add(mesh(torus(0.48, 0.06), COLORS.gold)); const pane = new THREE.Mesh(sharedGeo('st-pane', () => new THREE.CircleGeometry(0.46, 24)), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); glass.add(pane); glass.position.set(0, 1.32, 2.75); glass.rotation.x = -0.35; live.add(glass);
  // the people: on their way round the terraces
  const folk = []; for (let i = 0; i < 9; i++) { const c = [0xff8c42, 0xd8443a, 0x4c8bd6][i % 3], b = new THREE.Group(); b.add(mesh(sharedGeo('st-bean', () => new THREE.CapsuleGeometry(0.065, 0.08, 4, 10).translate(0, 0.105, 0)), c), mesh(sph(0.016, 6, 5), 0xffffff, -0.025, 0.15, 0.06, false), mesh(sph(0.016, 6, 5), 0xffffff, 0.025, 0.15, 0.06, false)); const T = [[1.88, 0.34, 0, 0], [1.32, 0.68, 0.12, -0.16], [0.82, 1.02, 0.24, -0.32]][i % 3]; b.userData = { r: T[0], y: T[1], cx: T[2], cz: T[3], a: i * 2.3, v: (i % 2 ? 1 : -1) * (0.16 + (i % 4) * 0.03) / T[0] }; live.add(b); folk.push(b); }
  return { props: g, live, mill, folk, glass, lights, obs: [{ x: 0, z: 0, r: 2.2 }, { x: 0, z: 2.75, r: 0.26 }] };
}

// ---------- Tenning: the end of a road that goes on somewhere else, and a small red car with its engine running ----------

function tenning() {
  const g = new THREE.Group(), live = new THREE.Group(), ROAD = 0xd8b070;
  const strip = (w, c, y) => mesh(sharedGeo(`st-road${w}`, () => { const s = new THREE.CatmullRomCurve3([[-2.9, -1.9], [-1.2, 0.2], [0.6, 0.6], [3.4, 0.1]].map(([x, z]) => new THREE.Vector3(x, 0, z))).getPoints(24), v = [], id = []; s.forEach((p, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(24, i + 1)], d = new THREE.Vector3().subVectors(b, a).normalize(); for (const q of [-1, 1]) v.push(p.x - d.z * q * w / 2, 0, p.z + d.x * q * w / 2); if (i) { const k = i * 2; id.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(id); q.computeVertexNormals(); return q; }), both(c), 0, y, 0, false);
  g.add(strip(2.3, 0xb98f52, 0.05), strip(2.0, ROAD, 0.075));
  for (const [x, z, h] of [[-0.4, -2.0, 3.4], [1.1, -1.7, 2.6], [2.6, -1.9, 3.8]]) g.add(spruce(x, z, h));
  // the start gate over the road, black and white, with bunting-red posts
  for (const z of [-0.95, 1.35]) g.add(mesh(cyl(0.07, 0.09, 2.4, 8), 0xb8332a, 2.75, 1.2, z + 0.05));
  for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) g.add(mesh(box(0.08, 0.2, 0.3), (i + k) % 2 ? 0xffffff : COLORS.ink, 2.75, 2.2 + k * 0.2, -0.85 + i * 0.3, false));
  // the sign every Norwegian road has: watch out for the moose
  g.add(mesh(cyl(0.05, 0.06, 1.5, 6), 0x8d8a94, -1.55, 0.75, 1.75));
  const tri = (r, d) => sharedGeo(`st-tri${r}`, () => new THREE.CylinderGeometry(r, r, d, 3).rotateX(Math.PI / 2).rotateZ(0));
  g.add(turn(mesh(tri(0.62, 0.05), 0xc8352a, -1.55, 1.62, 1.8), 0, 0, 0), mesh(tri(0.49, 0.06), 0xffd23f, -1.55, 1.62, 1.805));
  const M = (w, h, x, y) => g.add(mesh(box(w, h, 0.07), COLORS.ink, -1.55 + x, 1.6 + y, 1.82, false)); M(0.26, 0.12, 0, -0.02); M(0.035, 0.16, -0.1, -0.14); M(0.035, 0.16, 0.1, -0.14); M(0.09, 0.09, 0.15, 0.07); M(0.12, 0.06, 0.2, 0.06); M(0.2, 0.03, 0.1, 0.17); M(0.03, 0.08, 0.02, 0.19); M(0.03, 0.08, 0.18, 0.2);
  // a milk platform with cans, as by the roads in the old days
  g.add(mesh(box(0.9, 0.08, 0.6), WOOD, -2.75, 0.55, 2.2)); for (const x of [-0.36, 0.36]) g.add(mesh(box(0.08, 0.55, 0.5), WOOD_DARK, -2.75 + x, 0.27, 2.2)); for (const x of [-0.2, 0.18]) g.add(mesh(cyl(0.12, 0.14, 0.32, 12), 0xc9c9d4, -2.75 + x, 0.75, 2.2), mesh(cyl(0.08, 0.08, 0.08, 12), 0xa8a8b8, -2.75 + x, 0.95, 2.2));
  const car = new THREE.Group(), body = new THREE.Group(), RED = 0xc8352a;
  body.add(mesh(sharedGeo('st-carBody', () => new THREE.CapsuleGeometry(0.36, 1.35, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.78, 1.35)), RED, 0, 0.5, 0), mesh(sharedGeo('st-carTop', () => new THREE.CapsuleGeometry(0.3, 0.45, 6, 14).rotateZ(Math.PI / 2).scale(1, 1.0, 1.25)), 0xffe9c4, -0.12, 0.86, 0), mesh(sharedGeo('st-carGlass', () => new THREE.CapsuleGeometry(0.31, 0.4, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.55, 1.22)), 0x2b3a4a, -0.12, 0.84, 0, false), mesh(box(0.1, 0.12, 0.92), 0xe8e8f0, 1.02, 0.36, 0), mesh(box(0.1, 0.12, 0.92), 0xe8e8f0, -1.02, 0.36, 0));
  const eyes = [-1, 1].map((s) => { const m = new THREE.Mesh(sph(0.1, 10, 8), own(0xfff0b8)); m.position.set(0.95, 0.54, s * 0.29); body.add(m); return m.material; });
  car.add(body); const wheels = []; for (const x of [-0.62, 0.62]) for (const z of [-0.46, 0.46]) { const w = mesh(cyl(0.24, 0.24, 0.17, 14), COLORS.ink, x, 0.25, z); w.rotation.x = Math.PI / 2; const h = mesh(cyl(0.11, 0.11, 0.18, 10), 0xe8e8f0, x, 0.25, z, false); h.rotation.x = Math.PI / 2; car.add(w, h); wheels.push(w); }
  car.position.set(0.5, 0.07, 0.6); car.rotation.y = 0.06; live.add(car);
  return { props: g, live, car, body, eyes, obs: [{ ax: -0.15, az: 0.62, bx: 1.15, bz: 0.55, r: 0.5 }, { x: 2.75, z: -0.9, r: 0.14 }, { x: 2.75, z: 1.4, r: 0.14 }, { x: -1.55, z: 1.75, r: 0.14 }, { x: -2.75, z: 2.2, hw: 0.47, hd: 0.32 }, { x: -0.4, z: -2.0, r: 0.3 }, { x: 1.1, z: -1.7, r: 0.3 }, { x: 2.6, z: -1.9, r: 0.3 }] };
}

const MAKE = { soulspire, foothold, tachyon, starhop, starlite, beanopocene, tenning };
export const makeSite = (key) => MAKE[key]();
