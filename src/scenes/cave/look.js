import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo, faceted } from '../../core/palette.js';

// What things in the caves look like: the puppy, hearts, the ghost, bats, pea plants, and spikes.

export const BEAN_SCALE = 0.78;

export const geo = {
  box: () => sharedGeo('caveBox', () => new THREE.BoxGeometry(1, 1, 2)),
  top: () => sharedGeo('caveTop', () => new RoundedBoxGeometry(1.04, 0.24, 2.08, 2, 0.08)),
  nugget: () => sharedGeo('caveNugget', () => faceted(new THREE.IcosahedronGeometry(0.13, 0))),
  sph: (r, w = 14, h = 10) => sharedGeo(`caveSph${r}|${w}`, () => new THREE.SphereGeometry(r, w, h)),
  cyl: (key, rt, rb, h, s = 10) => sharedGeo(`cave-${key}`, () => new THREE.CylinderGeometry(rt, rb, h, s)),
  rbox: (key, w, h, d, r = 0.06) => sharedGeo(`cave-${key}`, () => new RoundedBoxGeometry(w, h, d, 2, r)),
  cone: (key, r, h, s = 6) => sharedGeo(`cave-${key}`, () => new THREE.ConeGeometry(r, h, s)),
};

export function part(g, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

export function makePuppy() {
  const g = new THREE.Group();
  const fur = toon(0xf4d6a8), dark = toon(0x9a6440), ink = toon(COLORS.ink);
  const body = part(g, geo.sph(0.3), fur, 0, 0.3, 0);
  body.scale.set(1.35, 0.9, 0.95);
  body.castShadow = true;
  const head = part(g, geo.sph(0.25), fur, 0.36, 0.58, 0);
  head.castShadow = true;
  part(g, geo.sph(0.12), toon(0xfff3dc), 0.56, 0.52, 0).scale.set(1.1, 0.8, 0.9);
  part(g, geo.sph(0.055), ink, 0.67, 0.56, 0);
  for (const s of [-1, 1]) {
    const ear = part(g, geo.sph(0.12), dark, 0.3, 0.6, s * 0.21);
    ear.scale.set(0.7, 1.4, 0.45);
    ear.rotation.x = s * 0.4;
    part(g, geo.sph(0.045), ink, 0.52, 0.66, s * 0.11);
    for (const fx of [-0.22, 0.22]) part(g, geo.cyl('pupLeg', 0.07, 0.07, 0.22, 8), fur, fx, 0.1, s * 0.15);
  }
  const collar = part(g, sharedGeo('cavePupCollar', () => new THREE.TorusGeometry(0.17, 0.035, 6, 16)), toon(0xff5d73), 0.3, 0.42, 0);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.5;
  part(g, geo.sph(0.05), toon(COLORS.gold), 0.36, 0.33, 0);
  const tail = new THREE.Group();
  tail.position.set(-0.36, 0.42, 0);
  part(tail, geo.cyl('pupTail', 0.035, 0.05, 0.3, 6), dark, 0, 0.14, 0);
  tail.rotation.z = 0.6;
  g.add(tail);
  g.userData.tail = tail;
  return g;
}

export function makeHeart(color = 0xff5d73, emissive = 0x330011) {
  const g = new THREE.Group();
  const m = toon(color, { emissive });
  part(g, geo.sph(0.13), m, -0.09, 0.05, 0);
  part(g, geo.sph(0.13), m, 0.09, 0.05, 0);
  const tip = part(g, geo.cone('heartTip', 0.17, 0.22, 12), m, 0, -0.1, 0);
  tip.rotation.z = Math.PI;
  return g;
}

/** A player who ran out of hearts: see-through bean under a little white sheet. */
export function makeGhost(color) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  part(inner, sharedGeo('beanBody', () => new THREE.CapsuleGeometry(0.42, 0.36, 8, 18)), toon(color, { transparent: true, opacity: 0.45 }), 0, 0.6, 0);
  const sheet = toon(0xffffff, { transparent: true, opacity: 0.62 });
  part(inner, sharedGeo('caveGhostDome', () => new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), sheet, 0, 0.84, 0);
  part(inner, sharedGeo('caveGhostSkirt', () => new THREE.CylinderGeometry(0.5, 0.54, 0.44, 18, 1, true)), sheet, 0, 0.62, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    part(inner, geo.sph(0.1, 8, 6), sheet, Math.sin(a) * 0.5, 0.4, Math.cos(a) * 0.5);
  }
  for (const s of [-1, 1]) {
    const eye = part(inner, geo.sph(0.085, 10, 8), toon(COLORS.ink), s * 0.16, 0.95, 0.47);
    eye.scale.set(0.8, 1.25, 0.5);
    const arm = part(inner, geo.sph(0.12, 8, 6), sheet, s * 0.56, 0.7, 0.05);
    arm.scale.set(0.7, 1.2, 0.7);
  }
  part(inner, geo.sph(0.055, 8, 6), toon(COLORS.ink), 0, 0.78, 0.53).scale.set(1, 0.7, 0.5);
  g.userData.inner = inner;
  g.scale.setScalar(BEAN_SCALE);
  return g;
}

/** A small cave bat (harmless looking until it swoops). */
export function makeBat() {
  const g = new THREE.Group();
  const fur = toon(0x5b3f8c), wingM = toon(0x7a5aa8);
  part(g, geo.sph(0.24), fur, 0, 0, 0).castShadow = true;
  part(g, geo.sph(0.15), toon(0x8f73c4), 0, -0.06, 0.12).scale.set(1, 0.9, 0.6);
  for (const s of [-1, 1]) {
    const ear = part(g, geo.cone('batEar', 0.08, 0.2, 5), fur, s * 0.12, 0.24, 0);
    ear.rotation.z = -s * 0.3;
    part(g, geo.sph(0.06, 8, 6), toon(COLORS.white), s * 0.08, 0.05, 0.2);
    part(g, geo.sph(0.03, 6, 4), toon(COLORS.ink), s * 0.08, 0.05, 0.25);
    const wing = new THREE.Group();
    wing.position.set(s * 0.18, 0.03, 0);
    const w = part(wing, geo.sph(0.2, 10, 6), wingM, s * 0.22, 0, 0);
    w.scale.set(1.3, 0.55, 0.15);
    g.add(wing);
    g.userData[s < 0 ? 'wl' : 'wr'] = wing;
  }
  return g;
}

/** A pea plant growing out of a wall, facing dir. */
export function makePlant(dir, color, peaColor) {
  const g = new THREE.Group();
  const leaf = toon(0x3f9a32);
  part(g, geo.cyl('plantStem', 0.07, 0.09, 0.3, 6), leaf, -dir * 0.05, 0, 0).rotation.z = Math.PI / 2;
  const head = new THREE.Group();
  head.position.x = dir * 0.22;
  part(head, geo.sph(0.27), toon(color), 0, 0, 0).castShadow = true;
  const mouth = part(head, geo.cyl('plantMouth', 0.13, 0.1, 0.26, 10), toon(color), dir * 0.27, 0, 0);
  mouth.rotation.z = Math.PI / 2;
  part(head, geo.sph(0.085, 10, 8), toon(COLORS.ink), dir * 0.4, 0, 0).scale.set(0.4, 1, 1);
  part(head, geo.sph(0.07, 8, 6), toon(peaColor), dir * 0.36, 0, 0.02);
  for (const s of [-1, 1]) {
    part(head, geo.sph(0.06, 8, 6), toon(COLORS.white), dir * 0.08, 0.18, s * 0.12);
    part(head, geo.sph(0.03, 6, 4), toon(COLORS.ink), dir * 0.11, 0.2, s * 0.12 + 0.03);
    const lf = part(g, geo.sph(0.14), leaf, -dir * 0.02, -0.2, s * 0.18);
    lf.scale.set(1.4, 0.45, 0.7);
    lf.rotation.y = s * 0.5;
  }
  g.add(head);
  g.userData.head = head;
  return g;
}

/** A patch of cartoon spikes (pointing up, or down when hanging from a ceiling). */
export function makeSpikes(down) {
  const g = new THREE.Group();
  part(g, geo.rbox('spikeBase', 1.0, 0.08, 1.6, 0.03), toon(0x6d6a80), 0, 0.04, 0);
  for (const z of [-0.4, 0.4]) {
    for (const x of [-0.3, 0, 0.3]) {
      const sp = part(g, geo.cone('spike', 0.14, 0.42, 7), toon(0xe6eaf5), x, 0.27, z + (x === 0 ? 0.08 : 0));
      sp.castShadow = true;
    }
  }
  if (down) g.rotation.z = Math.PI;
  return g;
}
