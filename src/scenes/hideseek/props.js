import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo, faceted } from '../../core/palette.js';
import { makeFlower, seeded } from '../../core/world.js';

// ---------- props (decoys and disguises share these builders, so they look identical) ----------

export const geo = (key, make) => sharedGeo(`hs-${key}`, make);
export const sphere = (r, w = 14, h = 10) => geo(`sph${r}|${w}`, () => new THREE.SphereGeometry(r, w, h));
export const cylinder = (key, rt, rb, h, seg = 16) => geo(key, () => new THREE.CylinderGeometry(rt, rb, h, seg));

export function part(g, geometry, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

const PROP_BUILDERS = {
  gnome(g) {
    part(g, cylinder('gnBoots', 0.3, 0.3, 0.1), 0x6b4a32, 0, 0.05, 0);
    part(g, cylinder('gnCoat', 0.24, 0.33, 0.46), 0x3a86ff, 0, 0.32, 0);
    part(g, cylinder('gnBelt', 0.26, 0.27, 0.07), 0x5a3a22, 0, 0.36, 0);
    part(g, sphere(0.2), 0xffd2b0, 0, 0.66, 0);
    const beard = part(g, geo('gnBeard', () => new THREE.ConeGeometry(0.2, 0.36, 14)), COLORS.white, 0, 0.5, 0.1);
    beard.rotation.x = Math.PI;
    part(g, sphere(0.06), COLORS.blush, 0, 0.64, 0.2);
    for (const s of [-1, 1]) part(g, sphere(0.03, 8, 6), COLORS.ink, s * 0.08, 0.71, 0.17);
    const hat = part(g, geo('gnHat', () => new THREE.ConeGeometry(0.22, 0.56, 14)), 0xff4d5e, 0, 1.0, -0.02);
    hat.rotation.x = -0.12;
  },
  pumpkin(g) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lobe = part(g, sphere(0.26), 0xff8c2a, Math.cos(a) * 0.15, 0.26, Math.sin(a) * 0.15);
      lobe.scale.set(0.85, 0.95, 0.85);
    }
    part(g, sphere(0.3), 0xff9a3c, 0, 0.27, 0).scale.set(1, 0.92, 1);
    const stem = part(g, cylinder('pkStem', 0.04, 0.06, 0.2, 8), 0x6b8e23, 0.02, 0.58, 0);
    stem.rotation.z = -0.2;
    const leaf = part(g, sphere(0.12), COLORS.leaf, -0.12, 0.53, 0.05);
    leaf.scale.set(1.2, 0.3, 0.8);
    leaf.rotation.z = 0.4;
  },
  bush(g) {
    const blobs = [[0, 0.42, 0, 0.5, COLORS.leaf], [0.32, 0.3, 0.1, 0.36, COLORS.leafLight], [-0.3, 0.3, -0.05, 0.38, COLORS.leaf], [0.05, 0.62, -0.08, 0.32, COLORS.leafLight]];
    for (const [x, y, z, r, c] of blobs) {
      const b = part(g, geo('bushBlob', () => faceted(new THREE.IcosahedronGeometry(1, 1))), c, x, y, z);
      b.scale.setScalar(r);
    }
    for (const [x, y, z] of [[0.2, 0.7, 0.3], [-0.3, 0.55, 0.3], [0.45, 0.45, 0.25]]) part(g, sphere(0.06, 8, 6), 0xff7eb6, x, y, z);
  },
  pot(g) {
    part(g, cylinder('potBody', 0.3, 0.22, 0.42), 0xd9714a, 0, 0.21, 0);
    part(g, cylinder('potRim', 0.34, 0.34, 0.1), 0xe88a5f, 0, 0.43, 0);
    part(g, cylinder('potSoil', 0.29, 0.29, 0.04), 0x6b4a32, 0, 0.47, 0);
    const rand = seeded(9); // fixed seed: every pot gets the same flowers
    for (const [x, z, s] of [[0, 0, 1.4], [0.14, 0.1, 1.15], [-0.13, 0.08, 1.2]]) {
      const f = makeFlower(rand);
      f.position.set(x, 0.46, z);
      f.scale.setScalar(s);
      g.add(f);
    }
  },
  can(g) {
    part(g, cylinder('canBody', 0.25, 0.27, 0.44), 0x3ddc97, 0, 0.22, 0);
    part(g, cylinder('canTop', 0.2, 0.25, 0.08), 0x2fbf7f, 0, 0.48, 0);
    const spout = part(g, cylinder('canSpout', 0.035, 0.055, 0.52, 8), 0x3ddc97, 0.36, 0.42, 0);
    spout.rotation.z = -0.95;
    const rose = part(g, cylinder('canRose', 0.09, 0.05, 0.08, 10), 0xffd23f, 0.57, 0.58, 0);
    rose.rotation.z = -0.95;
    const handle = part(g, geo('canHandle', () => new THREE.TorusGeometry(0.17, 0.04, 8, 16, Math.PI)), 0x2fbf7f, -0.06, 0.5, 0);
    handle.rotation.z = 0.15;
  },
  // ----- the toy room -----
  teddy(g) {
    part(g, sphere(0.3), 0xb9773f, 0, 0.3, 0).scale.set(1, 1.05, 0.9);
    part(g, sphere(0.2), 0xe6b27a, 0, 0.28, 0.13).scale.set(0.95, 1.05, 0.7);
    part(g, sphere(0.25), 0xb9773f, 0, 0.72, 0);
    part(g, sphere(0.11), 0xe6b27a, 0, 0.66, 0.19);
    part(g, sphere(0.04, 8, 6), COLORS.ink, 0, 0.7, 0.29);
    for (const s of [-1, 1]) {
      part(g, sphere(0.1), 0xb9773f, s * 0.19, 0.91, 0);
      part(g, sphere(0.032, 8, 6), COLORS.ink, s * 0.1, 0.78, 0.21);
      part(g, sphere(0.12), 0xb9773f, s * 0.3, 0.4, 0.1).scale.set(0.9, 1.4, 0.9);
      part(g, sphere(0.14), 0xb9773f, s * 0.2, 0.1, 0.22).scale.set(1, 0.8, 1.3);
    }
    part(g, sphere(0.08), 0xff5d73, 0, 0.52, 0.22).scale.set(1.9, 0.8, 0.6);
  },
  blocks(g) {
    const cube = geo('cube', () => new RoundedBoxGeometry(0.36, 0.36, 0.36, 2, 0.05));
    for (const [x, y, z, c, r] of [[-0.19, 0.18, 0.02, 0xff5d73, 0.1], [0.2, 0.18, -0.03, 0x4cc9f0, -0.15], [0.01, 0.54, 0, 0xffc93c, 0.4], [0, 0.9, 0.01, 0x3ddc97, -0.2]]) part(g, cube, c, x, y, z).rotation.y = r;
  },
  ball(g) {
    part(g, sphere(0.4, 22, 16), 0xffffff, 0, 0.4, 0);
    for (let i = 0; i < 3; i++) part(g, geo(`ballS${i}`, () => new THREE.SphereGeometry(0.405, 10, 16, (i * Math.PI * 2) / 3, Math.PI / 3)), [0xff5d73, 0x3a86ff, 0xffc93c][i], 0, 0.4, 0);
    part(g, cylinder('ballCap', 0.09, 0.09, 0.03), 0xff8c42, 0, 0.8, 0);
  },
  robot(g) {
    part(g, geo('roBody', () => new RoundedBoxGeometry(0.46, 0.42, 0.34, 2, 0.06)), 0x8ea6c9, 0, 0.36, 0);
    part(g, geo('roHead', () => new RoundedBoxGeometry(0.36, 0.28, 0.3, 2, 0.06)), 0xb9cbe6, 0, 0.74, 0);
    part(g, cylinder('roAnt', 0.02, 0.02, 0.2, 8), 0x5a5170, 0, 0.96, 0);
    part(g, sphere(0.06, 10, 8), 0xff5d73, 0, 1.07, 0);
    part(g, geo('roPanel', () => new RoundedBoxGeometry(0.26, 0.16, 0.04, 1, 0.02)), 0xffc93c, 0, 0.38, 0.17);
    for (const s of [-1, 1]) {
      part(g, sphere(0.055, 10, 8), 0x2ee6c8, s * 0.09, 0.75, 0.15);
      part(g, cylinder('roArm', 0.06, 0.06, 0.32, 10), 0x5a7096, s * 0.29, 0.34, 0.02);
      part(g, geo('roFoot', () => new RoundedBoxGeometry(0.17, 0.16, 0.26, 1, 0.04)), 0x5a7096, s * 0.13, 0.08, 0.03);
    }
  },
  drum(g) {
    part(g, cylinder('drBody', 0.36, 0.36, 0.42, 22), 0xe0262f, 0, 0.27, 0);
    for (const y of [0.07, 0.48]) part(g, cylinder('drRim', 0.39, 0.39, 0.08, 22), 0xffc93c, 0, y, 0);
    part(g, cylinder('drSkin', 0.35, 0.35, 0.04, 22), 0xfff3dc, 0, 0.53, 0);
    for (const s of [-1, 1]) { const st = part(g, cylinder('drStick', 0.025, 0.025, 0.5, 8), 0xa0704a, s * 0.08, 0.6, 0); st.rotation.set(Math.PI / 2, 0, s * 0.5); part(g, sphere(0.055, 10, 8), 0xa0704a, s * 0.2, 0.6, 0.22); }
  },
  // ----- the museum at night -----
  vase(g) {
    part(g, geo('vase', () => new THREE.LatheGeometry([[0.001, 0], [0.18, 0], [0.2, 0.06], [0.36, 0.34], [0.33, 0.58], [0.15, 0.8], [0.14, 0.9], [0.23, 1.0], [0.19, 1.0], [0.1, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 22)), 0x3f7fd6);
    part(g, geo('vaseBand', () => new THREE.TorusGeometry(0.355, 0.03, 8, 26).rotateX(Math.PI / 2)), 0xfff3dc, 0, 0.4, 0);
    part(g, geo('vaseBand2', () => new THREE.TorusGeometry(0.24, 0.025, 8, 26).rotateX(Math.PI / 2)), COLORS.gold, 0, 0.7, 0);
  },
  bust(g) {
    part(g, geo('buBase', () => new RoundedBoxGeometry(0.56, 0.34, 0.5, 2, 0.04)), 0x8b8fa6, 0, 0.17, 0);
    part(g, sphere(0.27), 0xe4e6ee, 0, 0.5, 0).scale.set(1.1, 0.7, 0.8);
    part(g, sphere(0.23), 0xe4e6ee, 0, 0.84, 0).scale.set(0.95, 1.1, 0.95);
    part(g, sphere(0.06, 10, 8), 0xe4e6ee, 0, 0.82, 0.22);
    for (const s of [-1, 1]) part(g, sphere(0.035, 8, 6), 0x9a9fb8, s * 0.09, 0.88, 0.19);
    part(g, geo('buWreath', () => new THREE.TorusGeometry(0.21, 0.045, 8, 20).rotateX(Math.PI / 2 - 0.2)), COLORS.gold, 0, 0.98, -0.01);
  },
  helmet(g) {
    part(g, cylinder('heStand', 0.26, 0.32, 0.4), 0x7a4a34, 0, 0.2, 0);
    part(g, sphere(0.28), 0xaeb6c6, 0, 0.62, 0).scale.set(1, 1.15, 1);
    part(g, cylinder('heNeck', 0.27, 0.31, 0.14), 0x8d96aa, 0, 0.45, 0);
    part(g, geo('heSlit', () => new RoundedBoxGeometry(0.36, 0.07, 0.1, 1, 0.03)), COLORS.ink, 0, 0.66, 0.22);
    const plume = part(g, sphere(0.16), 0xff3b5c, 0, 0.98, -0.08);
    plume.scale.set(0.45, 1, 1.6);
  },
  globe(g) {
    part(g, cylinder('glFoot', 0.26, 0.3, 0.08), 0x7a4a34, 0, 0.04, 0);
    part(g, cylinder('glPole', 0.05, 0.07, 0.3, 10), 0x7a4a34, 0, 0.2, 0);
    part(g, sphere(0.33, 20, 14), 0x4cc9f0, 0, 0.64, 0);
    for (const [a, h, r] of [[0.3, 0.1, 0.17], [1.9, -0.05, 0.2], [3.4, 0.12, 0.15], [4.9, -0.08, 0.18]]) part(g, sphere(0.2), 0x5fd16f, Math.cos(a) * 0.2, 0.64 + h, Math.sin(a) * 0.2).scale.setScalar(r / 0.2);
    const ring = part(g, geo('glRing', () => new THREE.TorusGeometry(0.39, 0.03, 8, 28, Math.PI)), COLORS.gold, 0, 0.64, 0);
    ring.rotation.z = -Math.PI / 2 + 0.35;
  },
  chest(g) {
    part(g, geo('chBody', () => new RoundedBoxGeometry(0.74, 0.36, 0.48, 2, 0.04)), 0x8a5230, 0, 0.19, 0);
    const lid = part(g, geo('chLid', () => new THREE.CylinderGeometry(0.24, 0.24, 0.74, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2)), 0xa0643a, 0, 0.37, 0);
    lid.rotation.x = 0;
    for (const s of [-1, 1]) part(g, geo('chBand', () => new RoundedBoxGeometry(0.09, 0.4, 0.51, 1, 0.02)), COLORS.gold, s * 0.25, 0.2, 0);
    part(g, geo('chLock', () => new RoundedBoxGeometry(0.14, 0.17, 0.06, 1, 0.02)), COLORS.gold, 0, 0.33, 0.25);
  },
};

const PROP_SCALE = 1.2;

export function makeProp(key) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); // scaled inside, so boing squash can use g.scale freely
  inner.scale.setScalar(PROP_SCALE);
  PROP_BUILDERS[key](inner);
  g.add(inner);
  return g;
}
