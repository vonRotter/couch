import * as THREE from 'three';
import { toon, COLORS } from '../../core/palette.js';
import { mesh, geo } from './models.js';

// Bean Brigade: the big pieces standing on the grass around the board, different for every island (they never
// stand on the board, and never in front of it). decorate(root, themeName) returns a function to call each frame.

const at = (g, x, z, ry = 0, s = 1) => { g.position.set(x, -0.72, z); g.rotation.y = ry; g.scale.setScalar(s); return g; };
const grp = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };

function barn() {
  const roof = mesh(geo.cone(0.78, 0.5, 4), 0xfff3dc, 0, 1.0, 0); roof.rotation.y = Math.PI / 4;
  return grp(mesh(geo.rbox(1, 0.78, 0.9, 0.05), 0xe0475a, 0, 0.39, 0), roof, mesh(geo.box(0.36, 0.5, 0.03), 0xfff3dc, 0, 0.25, 0.46, false), mesh(geo.box(0.05, 0.5, 0.04), 0xe0475a, 0, 0.25, 0.47, false));
}
function hay() {
  const b = mesh(geo.cyl(0.26, 0.26, 0.36, 14), 0xf2cf5b, 0, 0.26, 0); b.rotation.z = Math.PI / 2;
  return grp(b);
}
function cactus() {
  const g = grp(mesh(geo.cyl(0.14, 0.16, 0.9, 10), 0x4fae4a, 0, 0.45, 0), mesh(geo.sph(0.14, 10, 8), 0x4fae4a, 0, 0.9, 0), mesh(geo.sph(0.07, 8, 6), 0xff9fd0, 0, 1.05, 0, false));
  for (const s of [-1, 1]) {
    const a = mesh(geo.cyl(0.07, 0.07, 0.26, 8), 0x4fae4a, s * 0.22, 0.42 + s * 0.08, 0); a.rotation.z = Math.PI / 2;
    g.add(a, mesh(geo.cyl(0.07, 0.07, 0.32, 8), 0x4fae4a, s * 0.34, 0.56 + s * 0.08, 0), mesh(geo.sph(0.07, 8, 6), 0x4fae4a, s * 0.34, 0.72 + s * 0.08, 0));
  }
  return g;
}
function sphinx() { // a sleepy sand bean
  const g = grp(mesh(geo.rbox(0.6, 0.36, 1.1, 0.1), 0xe0b46a, 0, 0.18, 0), mesh(geo.sph(0.3, 14, 10), 0xeec27a, 0, 0.66, 0.34));
  for (const s of [-1, 1]) g.add(mesh(geo.rbox(0.16, 0.14, 0.5, 0.05), 0xe0b46a, s * 0.2, 0.07, 0.7), mesh(geo.box(0.1, 0.02, 0.02), COLORS.ink, s * 0.11, 0.68, 0.63, false), mesh(geo.box(0.1, 0.42, 0.24), 0x4cc9f0, s * 0.29, 0.6, 0.26));
  return g;
}
function snowman() {
  const g = grp(mesh(geo.sph(0.36, 14, 10), 0xffffff, 0, 0.3, 0), mesh(geo.sph(0.26, 14, 10), 0xffffff, 0, 0.78, 0), mesh(geo.sph(0.18, 12, 10), 0xffffff, 0, 1.14, 0), mesh(geo.cyl(0.13, 0.13, 0.2, 12), 0x3a3350, 0, 1.38, 0), mesh(geo.cyl(0.22, 0.22, 0.03, 12), 0x3a3350, 0, 1.28, 0));
  const nose = mesh(geo.cone(0.04, 0.2, 6), 0xff8c42, 0, 1.14, 0.24, false); nose.rotation.x = Math.PI / 2;
  const scarf = mesh(geo.tor(0.18, 0.05), 0xff5d73, 0, 0.98, 0, false); scarf.rotation.x = Math.PI / 2;
  g.add(nose, scarf);
  for (const s of [-1, 1]) g.add(mesh(geo.sph(0.025, 6, 4), COLORS.ink, s * 0.07, 1.2, 0.16, false));
  return g;
}
function igloo() {
  const dome = mesh(geo.sph(0.6, 16, 12), 0xe8f4ff, 0, 0, 0);
  const door = mesh(geo.cyl(0.24, 0.24, 0.4, 14), 0xd2e6f8, 0, 0.1, 0.55); door.rotation.x = Math.PI / 2;
  const hole = mesh(geo.cyl(0.17, 0.17, 0.42, 14), 0x3a4a78, 0, 0.1, 0.56, false); hole.rotation.x = Math.PI / 2;
  return grp(dome, door, hole);
}
function blocks() {
  const g = new THREE.Group();
  [[0, 0.27, 0, 0xff5d73], [0.58, 0.27, 0.05, 0x4cc9f0], [0.28, 0.81, 0.02, 0xffc93c]].forEach(([x, y, z, c], i) => {
    const b = grp(mesh(geo.rbox(0.54, 0.54, 0.54, 0.06), c, 0, 0, 0), mesh(geo.box(0.36, 0.36, 0.02), 0xffffff, 0, 0, 0.27, false), mesh(i === 0 ? geo.cyl(0.11, 0.11, 0.03, 16) : i === 1 ? geo.cyl(0.13, 0.13, 0.03, 3) : geo.box(0.18, 0.18, 0.03), c, 0, 0, 0.285, false));
    if (i < 2) b.children[2].rotation.x = Math.PI / 2;
    b.position.set(x, y, z); b.rotation.y = [0.1, -0.2, 0.3][i];
    g.add(b);
  });
  return g;
}
function top() {
  const s = grp(mesh(geo.cone(0.34, 0.4, 16), 0x9b5de5, 0, 0.26, 0), mesh(geo.cyl(0.36, 0.36, 0.1, 18), 0xffc93c, 0, 0.5, 0), mesh(geo.cyl(0.1, 0.34, 0.16, 16), 0x3ddc97, 0, 0.62, 0), mesh(geo.cyl(0.03, 0.03, 0.24, 8), 0xffffff, 0, 0.8, 0), mesh(geo.sph(0.06, 8, 6), 0xff5d73, 0, 0.94, 0));
  s.children[0].rotation.x = Math.PI;
  for (let i = 0; i < 4; i++) s.add(mesh(geo.box(0.1, 0.11, 0.02), 0xffffff, Math.sin(i * 1.571) * 0.36, 0.5, Math.cos(i * 1.571) * 0.36, false).rotateY(i * 1.571));
  const g = grp(s);
  g.userData.tick = (T) => { s.rotation.y = T * 6; s.rotation.z = Math.sin(T * 2.2) * 0.1; };
  return g;
}
function train() { // a wooden train that rolls back and forth
  const t = new THREE.Group();
  t.add(mesh(geo.box(0.8, 0.12, 0.4), 0xff5d73, 0, 0.2, 0), mesh(geo.cyl(0.17, 0.17, 0.46, 14), 0x4c8bd6, 0.14, 0.42, 0).rotateZ(Math.PI / 2), mesh(geo.rbox(0.3, 0.46, 0.4, 0.04), 0xffc93c, -0.26, 0.48, 0), mesh(geo.cyl(0.07, 0.05, 0.2, 10), 0x3a3350, 0.26, 0.66, 0));
  const wheels = [];
  for (const x of [-0.26, 0.02, 0.28]) for (const s of [-1, 1]) { const w = mesh(geo.cyl(0.12, 0.12, 0.05, 12), 0x3ddc97, x, 0.12, s * 0.22); w.rotation.x = Math.PI / 2; t.add(w); wheels.push(w); }
  const g = grp(t);
  g.userData.tick = (T) => { t.position.x = Math.sin(T * 0.5) * 2.4; t.scale.x = Math.cos(T * 0.5) < 0 ? -1 : 1; for (const w of wheels) w.rotation.y = -t.position.x * 6; };
  return g;
}
function honey() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const r = mesh(geo.tor(0.42 - i * 0.09, 0.15), i % 2 ? 0xf2b33c : 0xffc93c, 0, 0.14 + i * 0.22, 0); r.rotation.x = Math.PI / 2; g.add(r); }
  g.add(mesh(geo.sph(0.16, 10, 8), 0xffc93c, 0, 0.98, 0), mesh(geo.sph(0.15, 10, 8), 0x5a3a20, 0, 0.3, 0.47, false));
  return g;
}
function shroom() {
  const cap = mesh(geo.sph(0.42, 16, 10), 0xff5d9f, 0, 0.72, 0); cap.scale.y = 0.6;
  const g = grp(mesh(geo.cyl(0.13, 0.17, 0.7, 10), 0xfff0dc, 0, 0.35, 0), cap);
  for (const [x, z] of [[0, 0.3], [0.24, 0.1], [-0.22, 0.12]]) g.add(mesh(geo.sph(0.07, 8, 6), toon(0xfff3a0, { emissive: 0x554400 }), x, 0.88, z, false));
  return g;
}

const SETS = {
  meadow: [[barn, 5.55, -3.6, -0.5, 1], [hay, 5.4, -2.2, 0.4, 1], [hay, 5.9, -1.8, 1.2, 0.8]],
  desert: [[sphinx, 5.6, -3.2, -0.6, 1.1], [cactus, -5.6, -3.4, 0.3, 1.1], [cactus, 5.5, -0.9, 1, 0.8], [cactus, -5.4, 0.6, 0.6, 0.7]],
  snow: [[igloo, 5.5, -3.3, -0.6, 1], [snowman, -5.5, -3.2, 0.5, 1], [snowman, 5.6, -1.4, -0.4, 0.7]],
  toys: [[blocks, 5.2, -3.6, -0.4, 1], [top, -5.5, -3.3, 0, 1.15], [train, -0.2, -4.75, 0, 0.9], [blocks, -5.9, -0.8, 0.5, 0.7]],
  hive: [[honey, 5.5, -3.4, -0.4, 1.2], [shroom, -5.5, -3.3, 0.2, 1.2], [shroom, -5.8, -1.9, 1, 0.8], [honey, 5.7, -1.6, -0.8, 0.8]],
};

/** Nothing else (trees, rocks) should grow within these spots: [x, z, radius]. */
export const decorSpots = (theme) => (SETS[theme] || []).map(([f, x, z]) => [x, z, f === train ? 3.2 : 0.95]);

export function decorate(root, theme) {
  const ticks = [];
  for (const [make, x, z, ry, s] of SETS[theme] || []) {
    const g = at(make(), x, z, ry, s);
    root.add(g);
    if (g.userData.tick) ticks.push(g.userData.tick);
  }
  return (T) => { for (const f of ticks) f(T); };
}
