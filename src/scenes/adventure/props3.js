import * as THREE from 'three';
import { makeGrumble } from '../../core/critters.js';
import { toon, basic, sharedGeo, COLORS } from '../../core/palette.js';
import { mesh, boxG, cylG, coneG, sph, WOOD, WOOD_DARK } from './props.js';
import { makePuddingHouse, makeSock, makePeg, HOUSE_COLORS, CREAM, CARAMEL } from './props2.js';

// Models for scene 3 of The Secret of Pudding Island ("The Back"): the cliff that is a face, the captain who
// cannot stop laughing, Granny's scarf, and the things found on the beach. (y up, faces +z, small numbers.)

export const SKIN = 0xf7c6a0; // the island's own pudding
const SKIN_DARK = 0xe8a880;
const MOSS = 0x86c06a;

/** A knitted scarf: stripes along a list of points. */
export function makeScarf(points, { w = 0.34 } = {}) {
  const g = new THREE.Group();
  let n = 0;
  for (let i = 1; i < points.length; i++) {
    const a = new THREE.Vector3(...points[i - 1]), b = new THREE.Vector3(...points[i]);
    const len = a.distanceTo(b), k = Math.max(1, Math.round(len / 0.26));
    for (let j = 0; j < k; j++, n++) {
      const p = a.clone().lerp(b, (j + 0.5) / k);
      const m = mesh(boxG(w, 0.29, 0.07), toon(n % 3 === 2 ? 0xffd84a : n % 3 ? 0x7bd389 : 0x5fc0a0), p.x, p.y, p.z, false);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.scale.y = (len / k) / 0.27;
      g.add(m);
    }
  }
  for (const s of [-1, 0, 1]) g.add(mesh(cylG(0.02, 0.02, 0.2, 5), toon(0xffd84a), points.at(-1)[0] + s * 0.1, points.at(-1)[1] - 0.08, points.at(-1)[2] + 0.03, false));
  return g;
}

/**
 * The back of Pudding Island: a tall pudding cliff with the town on top. Two mossy boulders (closed eyes), a lump with
 * two warm holes (the nose), and a crack with a sign on it (the mouth). userData: lids, eyes, pupils, brows, nose,
 * mouth (the dark opening), crack, teeth, town, socks, statue spoon...
 */
export function makeBigPudding() {
  const g = new THREE.Group();
  const body = new THREE.Group(); // everything that wobbles
  g.add(body);
  const skin = toon(SKIN);
  const main = mesh(sharedGeo('adv-bigP', () => new THREE.CylinderGeometry(3.7, 4.7, 5.0, 40)), skin, 0, 2.3, -4.0);
  main.receiveShadow = true;
  body.add(main);
  for (let i = 0; i < 3; i++) { // the ridges of a mould the size of a harbor
    const r = mesh(sharedGeo('adv-bigR', () => new THREE.TorusGeometry(1, 0.03, 8, 48)), toon(SKIN_DARK), 0, 0.02 + i * 1.9, -4.0, false);
    r.rotation.x = Math.PI / 2;
    r.scale.set(4.68 - i * 0.38, 4.68 - i * 0.38, 3);
    body.add(r);
  }
  // Caramel on top, with drips that look like a fringe
  body.add(mesh(cylG(3.72, 3.95, 0.5, 40), toon(CARAMEL), 0, 4.95, -4.0));
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.02 + i / 16 * 0.96), len = 0.45 + ((i * 7) % 5) * 0.16;
    const d = mesh(sph(0.36, 12, 10), toon(CARAMEL), Math.cos(a) * 3.76, 4.75 - len * 0.4, -4.0 + Math.sin(a) * 3.76, false);
    d.scale.set(0.95, 1 + len, 0.5);
    d.rotation.y = Math.PI / 2 - a;
    body.add(d);
  }
  // The town, very small, on top of its head
  const town = new THREE.Group();
  town.position.set(0, 5.2, -3.1);
  body.add(town);
  for (const [x, z, s, c] of [[-2.4, -0.4, 0.44, 0], [-1.35, -1.0, 0.5, 1], [-0.3, -0.7, 0.4, 2], [1.0, -1.1, 0.52, 3], [2.3, -0.5, 0.46, 4]]) {
    const h = makePuddingHouse(HOUSE_COLORS[c]);
    h.scale.setScalar(s);
    h.position.set(x, 0, z);
    town.add(h);
  }
  const socks = [];
  for (const x of [0.25, 1.75]) town.add(mesh(cylG(0.03, 0.04, 1.05, 6), toon(WOOD_DARK), x, 0.5, 0.35));
  town.add(mesh(cylG(0.01, 0.01, 1.5, 4), toon(0xffffff), 1.0, 0.98, 0.35, false).rotateZ(Math.PI / 2));
  for (const [x, c] of [[0.6, 0x4cc9f0], [1.4, 0x7bd389]]) { const s = makeSock(c); s.scale.setScalar(0.85); s.position.set(x, 0.98, 0.35); s.add(makePeg()); town.add(s); socks.push(s); }
  // The eyes, shut: two mossy boulders. The lids slide up when it wakes.
  const lids = [], pupils = [], brows = [], eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(s * 1.35, 3.25, -0.15);
    const white = mesh(sph(0.62, 24, 18), toon(0xffffff), 0, 0, -0.05, false);
    white.visible = false;
    const pupil = mesh(sph(0.27, 16, 12), toon(COLORS.ink), 0, 0, 0.46, false);
    pupil.add(mesh(sph(0.08, 8, 6), basic(0xffffff), 0.1, 0.11, 0.2, false));
    pupil.visible = false;
    const lid = mesh(sph(0.68, 20, 14), skin, 0, 0, 0);
    e.add(white, pupil, lid);
    const brow = new THREE.Group();
    for (let i = -2; i <= 2; i++) brow.add(mesh(sph(0.24 - Math.abs(i) * 0.03, 8, 6), toon(MOSS), i * 0.25, 0.08 - i * i * 0.03, 0, false));
    brow.position.set(0, 0.66, 0.4);
    e.add(brow);
    body.add(e);
    lids.push(lid); pupils.push(pupil); brows.push(brow); eyes.push(white);
  }
  // The nose: a lump with two holes that blow warm air
  const nose = new THREE.Group();
  nose.position.set(0, 2.3, 0.35);
  const lump = mesh(sph(0.52, 18, 14), skin, 0, 0, 0);
  lump.scale.set(1.15, 0.8, 0.8);
  nose.add(lump);
  for (const s of [-1, 1]) { const h = mesh(sph(0.13, 12, 10), toon(0x6a3f3a), s * 0.24, -0.16, 0.33, false); h.scale.set(1, 0.8, 0.5); nose.add(h); }
  body.add(nose);
  // The mouth: a long crack; behind it, once open, the dark and a row of white stones
  const crack = mesh(sharedGeo('adv-crack', () => new THREE.TorusGeometry(1.25, 0.045, 6, 30, Math.PI * 0.62)), toon(0x8a4a3a), 0, 2.22, 0.4, false);
  crack.rotation.z = Math.PI * 1.19;
  body.add(crack);
  const mouth = new THREE.Group();
  mouth.position.set(0, 0.95, 0.28);
  const dark = mesh(sph(0.95, 28, 18), toon(0x5a1f33), 0, 0, 0, false);
  dark.scale.set(1.45, 0.88, 0.42);
  mouth.add(dark);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.37; const th = mesh(sph(0.2, 10, 8), toon(0xffffff), x, 0.46 - x * x * 0.34, 0.32, false); th.scale.set(0.95, 1.0, 0.45); mouth.add(th); }
  const tongue = mesh(sph(0.6, 18, 10), toon(0xff7f9a), 0, -0.46, 0.2, false);
  tongue.scale.set(1.25, 0.42, 0.5);
  mouth.add(tongue);
  mouth.visible = false;
  body.add(mouth);
  // Rosy cheeks (from the beach: two pink bushes)
  for (const s of [-1, 1]) { const c = mesh(sph(0.42, 12, 8), toon(0xff9fb0), s * 2.35, 2.05, -0.35, false); c.scale.set(1, 0.65, 0.3); body.add(c); }
  g.userData = { body, lids, pupils, brows, eyes, nose, crack, mouth, tongue, town, socks };
  return g;
}

/** Captain Haha, who fell in the harbor laughing. Sits in half a barrel. userData: inner, mouth, hat, arms. */
export function makeHaha() {
  const outer = new THREE.Group();
  const half = mesh(cylG(0.62, 0.5, 0.55, 18), toon(WOOD), 0, 0.28, 0);
  outer.add(half);
  for (const y of [0.12, 0.45]) outer.add(mesh(cylG(0.63 - (0.5 - y) * 0.2, 0.62 - (0.5 - y) * 0.2, 0.06, 18), toon(0x5a5f73), 0, y, 0, false));
  const g = makeGrumble(0x4fb0a8);
  g.scale.setScalar(1.35);
  g.position.y = 0.3;
  outer.add(g);
  // A big red beard, a striped shirt, and a tricorn with a crab-bitten edge
  for (const [x, y, r] of [[-0.2, 0.33, 0.13], [0, 0.26, 0.17], [0.2, 0.33, 0.13], [-0.1, 0.2, 0.12], [0.1, 0.2, 0.12]]) g.add(mesh(sph(r, 10, 8), toon(0xe8623a), x, y, 0.36));
  const mouth = mesh(sph(0.09, 10, 8), toon(0x7a1f3a), 0, 0.37, 0.5, false);
  mouth.scale.set(1.3, 0.9, 0.4);
  g.add(mouth);
  const hat = new THREE.Group();
  hat.position.set(0, 0.88, 0);
  const brim = mesh(cylG(0.46, 0.5, 0.06, 3), toon(0x2b2340), 0, 0, 0);
  hat.add(brim, mesh(cylG(0.2, 0.28, 0.22, 14), toon(0x2b2340), 0, 0.13, 0), mesh(cylG(0.285, 0.285, 0.05, 14), toon(COLORS.gold), 0, 0.05, 0, false));
  hat.rotation.y = Math.PI / 6;
  g.add(hat);
  // Tears of laughter
  const tears = [-1, 1].map((s) => { const m = mesh(sph(0.05, 8, 6), toon(0x8fd8ff), s * 0.34, 0.52, 0.36, false); m.scale.set(0.8, 1.4, 0.6); g.add(m); return m; });
  outer.userData = { inner: g, mouth, hat, tears };
  return outer;
}

/** A ship biscuit. Soggy it bends; dry it is as flat as the desert. */
export function makeBiscuit(dry = false) {
  const g = new THREE.Group();
  const col = toon(dry ? 0xf0cf8f : 0xc99a5a);
  const b = mesh(cylG(0.34, 0.34, 0.09, 24), col, 0, 0, 0);
  b.rotation.x = Math.PI / 2;
  g.add(b);
  for (let i = 0; i < 6; i++) g.add(mesh(sph(0.028, 6, 4), toon(0x8a5a32), Math.cos(i * 1.047) * 0.19, Math.sin(i * 1.047) * 0.19, 0.045, false));
  g.add(mesh(sph(0.028, 6, 4), toon(0x8a5a32), 0, 0, 0.045, false));
  if (!dry) for (const [x, y] of [[-0.12, -0.36], [0.14, -0.4], [0.02, -0.5]]) { const d = mesh(sph(0.05, 8, 6), toon(0x7ac8f0), x, y, 0.02, false); d.scale.y = 1.4; g.add(d); }
  else for (const [x, y, r] of [[0.1, 0.12, 0.6], [-0.1, -0.1, -0.5]]) g.add(mesh(boxG(0.22, 0.012, 0.01), toon(0xb07f42), x, y, 0.05, false).rotateZ(r));
  return g;
}

/** Admiral Custard's heroic spoon, out of his hand. */
export function makeBigSpoon() {
  const g = new THREE.Group(), stone = toon(0xd8cfc0);
  g.add(mesh(cylG(0.055, 0.07, 1.35, 10), stone, 0, 0, 0), mesh(cylG(0.09, 0.09, 0.08, 10), toon(0xa79e90), 0, -0.66, 0));
  const bowl = mesh(sph(0.26, 14, 10), stone, 0, 0.85, 0);
  bowl.scale.set(0.95, 1.3, 0.42);
  g.add(bowl);
  return g;
}

/** Somebody's secret cookie jar. */
export function makeJar() {
  const g = new THREE.Group();
  const glass = toon(0xbfe6f5, { transparent: true, opacity: 0.55 });
  for (let i = 0; i < 9; i++) { const c = mesh(cylG(0.13, 0.13, 0.05, 14), toon(i % 2 ? 0xc98a4a : 0xb87838), Math.cos(i * 2.4) * 0.16, 0.12 + i * 0.055, Math.sin(i * 2.4) * 0.16, false); c.rotation.set(i, i * 0.7, 0.4); g.add(c); }
  g.add(mesh(cylG(0.36, 0.34, 0.72, 20), glass, 0, 0.36, 0), mesh(cylG(0.3, 0.3, 0.12, 20), toon(0xff5d73), 0, 0.78, 0), mesh(sph(0.08, 10, 8), toon(COLORS.gold), 0, 0.88, 0));
  g.add(mesh(boxG(0.42, 0.24, 0.02), toon(0xfff3d6), 0, 0.38, 0.35, false));
  for (let i = 0; i < 3; i++) g.add(mesh(boxG(0.3 - i * 0.06, 0.025, 0.01), toon(0x5a4f7a), 0, 0.44 - i * 0.06, 0.365, false));
  return g;
}

/** The pink bell that hangs at the back of the cave. userData.swing swings. */
export function makePinkBell() {
  const g = new THREE.Group(), swing = new THREE.Group();
  g.add(swing);
  swing.add(mesh(cylG(0.22, 0.3, 0.7, 14), toon(0xff8fa8), 0, -0.3, 0), mesh(sph(0.42, 18, 14), toon(0xff7f9a), 0, -0.85, 0));
  swing.add(mesh(sph(0.1, 8, 6), toon(0xffc0cf), -0.14, -0.72, 0.34, false));
  g.userData = { swing };
  return g;
}

/** A washed-up crate of ship biscuits, lid off. */
export function makeCrate() {
  const g = new THREE.Group();
  g.add(mesh(boxG(1.0, 0.62, 0.8), toon(0xb98a5a), 0, 0.31, 0));
  for (const y of [0.08, 0.54]) g.add(mesh(boxG(1.05, 0.1, 0.85), toon(WOOD_DARK), 0, y, 0, false));
  g.add(mesh(boxG(0.86, 0.04, 0.66), toon(0x5a3a26), 0, 0.61, 0, false));
  for (const [x, z, r] of [[-0.22, 0.05, 0.3], [0.18, -0.08, -0.4], [0.05, 0.16, 0.9]]) { const b = makeBiscuit(); b.position.set(x, 0.68, z); b.rotation.set(-1.1, r, 0); b.scale.setScalar(0.72); g.add(b); }
  const lid = mesh(boxG(1.0, 0.08, 0.8), toon(0xc99a62), 0.72, 0.3, 0.1);
  lid.rotation.z = -1.1;
  g.add(lid);
  return g;
}

export { CREAM, coneG };
