import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, sharedGeo } from '../../core/palette.js';
import { box, cyl, sph, cone, ico } from './models.js';

// Models for the things that came from the other worlds (worlds.js). Each is fused into as few meshes as it can be:
// one toon mesh with vertex colours, and one that glows after dark (WORLD_GLOW, gfxlook.js marks it), so a whole
// tree or mast costs two draw calls. Only what moves by itself is a mesh of its own.

const VTOON = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap });
export const WORLD_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Collects coloured parts and fuses them: add(geometry, colour, [x, y, z], { r: turn, s: size, glow }). */
export class Fuse {
  constructor() { this.solid = []; this.glow = []; }

  add(geo, color, at = [0, 0, 0], { r = [0, 0, 0], s = 1, glow = false, q = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    _s.set(...(Array.isArray(s) ? s : [s, s, s]));
    g.applyMatrix4(_m.compose(_p.set(...at), q || _q.setFromEuler(_e.set(...r)), _s));
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (glow ? this.glow : this.solid).push(g);
    return this;
  }

  /** The solid parts as one mesh (or null). */
  mesh(shadow = true) { return fused(this.solid, VTOON, shadow); }
  /** The glowing parts as one mesh (or null). */
  glowMesh() { return fused(this.glow, WORLD_GLOW, false); }
  /** Both in a group. */
  group(shadow = true) { const g = new THREE.Group(); for (const m of [this.mesh(shadow), this.glowMesh()]) if (m) g.add(m); return g; }
}

function fused(list, mat, shadow) {
  if (!list.length) return null;
  const geo = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  m.userData.own = true;
  return m;
}

/** Free the geometry a fused thing made (before it is built again). */
export function freeFused(root) { root?.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); }

/** A soft round light on the ground (not a real light): fades out from the middle. */
export function makeGlowDisc(color, r) {
  const g = new THREE.CircleGeometry(r, 24), n = g.attributes.position.count, col = new Float32Array(n * 4), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b, i === 0 ? 0.75 : 0], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.material.userData = { noCut: true };
  m.visible = false;
  return m;
}

/** A plump five-pointed star. */
export const starGeo = (r = 0.2) => sharedGeo(`wo-star${r}`, () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? r * 0.52 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.35, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.18, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -r * 0.18);
  g.computeVertexNormals();
  return g;
});

// ---------- Soulspire: the Cinderpup and its warm stones ----------

/**
 * The Cinderpup: a round little fire dog with big ears, a cream tummy and a flame for a tail. grown: the flame is gold
 * and it wears a small star. Moving parts: head, front and back legs, tail (userData).
 */
export function makePup(grown = false) {
  const FUR = 0xff8c42, DARK = 0xc9502f, CREAM = 0xffdcb0, INK = 0x2b2340;
  const g = new THREE.Group(), body = new THREE.Group();
  body.position.y = 0.34;
  g.add(body);
  const b = new Fuse();
  b.add(sph(0.28, 14, 10), FUR, [0, 0, 0], { s: [0.9, 0.86, 1.2] });
  b.add(sph(0.2, 12, 8), CREAM, [0, -0.09, 0.08], { s: [0.86, 0.72, 1.2] });
  b.add(sph(0.12, 10, 8), CREAM, [0, 0.02, 0.27], { s: [1, 1.1, 0.7] });
  for (let i = 0; i < 3; i++) b.add(sph(0.05, 8, 6), DARK, [0, 0.215 - i * 0.012, 0.1 - i * 0.14], { s: [1.6, 0.5, 1] }); // ash stripes
  b.add(sharedGeo('wo-collar', () => new THREE.TorusGeometry(0.17, 0.034, 6, 16)), 0x3f7ae0, [0, 0.11, 0.2], { r: [1.15, 0, 0] });
  if (grown) b.add(starGeo(0.09), 0xffd23f, [0, 0.0, 0.37], { r: [-0.2, 0, 0] });
  else b.add(sph(0.045, 8, 6), 0xffd23f, [0, 0.0, 0.36]);
  body.add(b.mesh());

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.26);
  const h = new Fuse();
  h.add(sph(0.25, 16, 12), FUR, [0, 0.06, 0], { s: [1.05, 0.95, 0.95] });
  h.add(sph(0.12, 12, 8), CREAM, [0, -0.015, 0.19], { s: [1.15, 0.75, 1] });
  for (const k of [-1, 1]) h.add(sph(0.075, 8, 6), CREAM, [k * 0.18, -0.03, 0.08], { s: [1.1, 0.8, 0.9] });
  h.add(sph(0.045, 8, 6), INK, [0, 0.045, 0.31], { s: [1.2, 0.9, 0.8] });
  h.add(sph(0.045, 8, 6), 0xff7a8a, [0.02, -0.095, 0.26], { s: [0.9, 0.35, 1.3] }); // the tongue, a little to one side
  for (const k of [-1, 1]) {
    h.add(sph(0.056, 10, 8), INK, [k * 0.105, 0.1, 0.2], { s: [0.9, 1.15, 0.6] });
    h.add(sph(0.018, 6, 4), 0xffffff, [k * 0.105 + 0.018, 0.125, 0.238]);
    // big soft ears that flop out, dark at the tips
    h.add(sph(0.11, 10, 8), FUR, [k * 0.235, 0.2, -0.02], { r: [0, 0, -k * 0.75], s: [0.75, 1.25, 0.45] });
    h.add(sph(0.08, 10, 8), DARK, [k * 0.31, 0.275, -0.02], { r: [0, 0, -k * 0.75], s: [0.75, 1.0, 0.5] });
  }
  for (let i = 0; i < 3; i++) h.add(cone(0.05, 0.16, 6), 0xffc93c, [(i - 1) * 0.06, 0.32 - Math.abs(i - 1) * 0.03, -0.02], { r: [-0.25, 0, -(i - 1) * 0.35], glow: true }); // a little flame of hair
  head.add(...h.group().children);
  body.add(head);

  const pair = (z) => {
    const p = new THREE.Group(), f = new Fuse();
    p.position.set(0, -0.1, z);
    for (const k of [-1, 1]) { f.add(cyl(0.065, 0.06, 0.2, 8), FUR, [k * 0.13, -0.08, 0]); f.add(sph(0.08, 8, 6), DARK, [k * 0.13, -0.19, 0.025], { s: [1, 0.65, 1.25] }); }
    p.add(f.mesh());
    body.add(p);
    return p;
  };
  const front = pair(0.19), back = pair(-0.17);

  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.3);
  tail.rotation.x = -0.65;
  const f = new Fuse(), k = grown ? 1.35 : 1;
  const [A, B] = grown ? [0xffd23f, 0xfff3b0] : [0xff9f2e, 0xffd760];
  f.add(sph(0.1, 8, 6), A, [0, 0.06, 0], { s: k, glow: true });
  f.add(cone(0.11, 0.34, 7), A, [0, 0.24 * k, 0], { s: k, glow: true });
  f.add(cone(0.07, 0.24, 6), B, [0.05 * k, 0.2 * k, 0.05], { r: [0.2, 0, -0.35], s: k, glow: true });
  f.add(cone(0.06, 0.2, 6), B, [-0.06 * k, 0.18 * k, 0.03], { r: [0.1, 0, 0.45], s: k, glow: true });
  tail.add(f.glowMesh());
  body.add(tail);
  g.userData = { body, head, front, back, tail };
  return g;
}

/** What each rival's stone glows with once you have sent that rival away. */
export const STONE_COLORS = { morrow: 0x9cffb0, quill: 0xdfe8ff, tansy: 0xffb050 };

/** Its bed: a ring of low, warm stones round a pillow of ash and moss. lit: the rivals whose stones glow; fire: a small hearth flame at the back. */
export function makeWarmStones(lit = [], fire = false) {
  const f = new Fuse();
  f.add(cyl(0.62, 0.66, 0.06, 18), 0x8a7f86, [0, 0.02, 0]);
  f.add(sph(0.5, 14, 6), 0xe8dcc8, [0, 0.03, 0.02], { s: [1, 0.2, 0.92] });
  const ids = Object.keys(STONE_COLORS);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, big = i % 3 === 0;
    const id = big ? ids[i / 3] : null, on = id && lit.includes(id);
    const at = [Math.cos(a) * 0.74, 0.08, Math.sin(a) * 0.74];
    f.add(ico(0.17, 1), big ? 0x6a6478 : i % 2 ? 0x9a94b2 : 0x857f98, at, { r: [i, i * 2, 0], s: big ? [1.1, 0.95, 1.1] : [0.95, 0.72, 0.95] });
    if (big) f.add(ico(0.085, 0), on ? STONE_COLORS[id] : 0x4a4458, [at[0], 0.23, at[2]], { r: [0.4, i, 0], glow: on });
  }
  if (fire) {
    f.add(cyl(0.16, 0.2, 0.12, 8), 0x5a5468, [0, 0.08, -0.98]);
    f.add(cone(0.13, 0.42, 7), 0xffa030, [0, 0.32, -0.98], { glow: true });
    f.add(cone(0.08, 0.28, 6), 0xffe070, [0.05, 0.27, -0.94], { r: [0, 0, -0.2], glow: true });
  }
  return f.group();
}

// ---------- Starhop: the star fruit tree ----------

/** Where the ripe fruits hang (full-grown). */
const FRUIT_AT = [[0.72, 1.5, 0.55], [-0.75, 1.72, 0.45], [0.1, 1.32, 0.86]];
/** The star lights of the star party. */
const LIGHTS_AT = [[0.95, 2.0, 0.2], [-0.95, 2.15, 0.1], [0.35, 2.75, 0.35], [-0.35, 2.55, 0.62], [0.68, 2.35, 0.62], [-0.55, 1.45, 0.72], [0.0, 2.05, 0.98], [0.45, 1.75, 0.88]];

/** stage 0: a glowing seed in the ground, 1: a sprout, 2: a sapling, 3: a tree (fruits: 0 to 3; lights: the party's). */
export function makeStarTree(stage, { fruits = 0, lights = false } = {}) {
  const BARK = 0x9a78c8, BARK2 = 0x7f5fb0, LEAF = 0x4fd0b8, LEAF2 = 0x7ce6c0, GOLD = 0xffe14a;
  const f = new Fuse();
  f.add(cyl(0.5, 0.58, 0.08, 16), 0x7a5636, [0, 0.03, 0]);
  if (stage === 0) {
    f.add(starGeo(0.17), GOLD, [0, 0.2, 0], { r: [-0.5, 0, 0.2], glow: true });
    f.add(cone(0.05, 0.16, 5), LEAF2, [0.1, 0.14, 0.02], { r: [0, 0, -0.7] });
  } else if (stage === 1) {
    f.add(cyl(0.035, 0.05, 0.5, 6), LEAF, [0, 0.3, 0]);
    for (const k of [-1, 1]) f.add(sph(0.14, 8, 6), LEAF2, [k * 0.16, 0.5, 0], { r: [0, 0, k * 0.5], s: [1.3, 0.35, 0.8] });
    f.add(starGeo(0.09), GOLD, [0, 0.66, 0.02], { glow: true });
  } else if (stage === 2) {
    f.add(cyl(0.07, 0.11, 0.9, 7), BARK, [0, 0.5, 0]);
    f.add(ico(0.42, 1), LEAF, [0, 1.1, 0], { s: [1, 0.9, 1] });
    f.add(ico(0.28, 1), LEAF2, [0.22, 1.35, 0.1]);
    f.add(starGeo(0.1), GOLD, [0.02, 1.68, 0.1], { glow: true });
  } else {
    // a trunk that leans one way and back, roots, and round clouds of leaves
    f.add(cyl(0.17, 0.26, 0.7, 8), BARK, [0.03, 0.38, 0], { r: [0, 0, 0.12] });
    f.add(cyl(0.13, 0.17, 0.75, 8), BARK, [0.0, 1.0, 0], { r: [0, 0, -0.14] });
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; f.add(cone(0.1, 0.36, 5), BARK2, [Math.cos(a) * 0.27, 0.12, Math.sin(a) * 0.27], { r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] }); }
    for (const [x, y, z, r, c] of [[0, 1.95, 0, 0.72, LEAF], [0.6, 1.8, 0.1, 0.5, LEAF2], [-0.62, 1.95, 0.05, 0.5, LEAF], [0.05, 2.5, 0.05, 0.5, LEAF2], [0.1, 1.75, 0.5, 0.45, LEAF]]) f.add(ico(r, 1), c, [x, y, z], { r: [x, y, z], s: [1, 0.88, 1] });
    for (const [x, y, z] of FRUIT_AT.slice(0, fruits)) f.add(starGeo(0.2), GOLD, [x, y, z], { r: [-0.15, x * 0.4, x * 0.3], glow: true }).add(cyl(0.012, 0.012, 0.16, 4), BARK2, [x, y + 0.24, z]);
    if (lights) LIGHTS_AT.forEach(([x, y, z], i) => f.add(starGeo(0.075), [0xffffff, 0xff9fd0, 0x9fe6ff, 0xfff3b0][i % 4], [x, y, z], { r: [0, x, i], glow: true }));
  }
  return f.group();
}

/** The hyperdrive's gift: a tilted ring of light round the crown, like a planet's. */
export function makeTreeRing() {
  const f = new Fuse();
  f.add(sharedGeo('wo-ring', () => new THREE.TorusGeometry(1.25, 0.035, 5, 40)), 0x9fe6ff, [0, 0, 0], { r: [Math.PI / 2, 0, 0], glow: true });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; f.add(sph(0.08, 8, 6), 0xffffff, [Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], { glow: true }); }
  return f.glowMesh();
}

/** An echo stone, as on the planets: a tall smooth stone with a singing spiral. */
export function makeEchoStone() {
  const f = new Fuse();
  f.add(cyl(0.34, 0.4, 0.1, 12), 0x857f98, [0, 0.04, 0]);
  f.add(sph(0.32, 12, 10), 0x6f6a9a, [0, 0.55, 0], { s: [0.9, 1.7, 0.62] });
  for (let i = 0; i < 11; i++) { const a = i * 0.72, r = 0.02 + i * 0.0155; f.add(sph(0.026, 6, 4), 0x9ff0ff, [Math.cos(a) * r, 0.68 + Math.sin(a) * r * 1.35, 0.2 - r * r * 1.2], { glow: true }); }
  return f.group();
}

// ---------- Starlite: the paint pot ----------

/** The paint pot by the cliff: a big pot with a brush; its paint shows the colour picked (userData.paint). */
export function makePaintPot() {
  const g = new THREE.Group(), f = new Fuse();
  f.add(cyl(0.34, 0.28, 0.42, 16), 0xf4f0ff, [0, 0.23, 0]);
  f.add(cyl(0.36, 0.36, 0.05, 16), 0xc9c3d6, [0, 0.45, 0]);
  f.add(cyl(0.345, 0.32, 0.1, 16), 0x9b5de5, [0, 0.27, 0]);
  f.add(cyl(0.03, 0.03, 0.75, 6), 0xc68a52, [0.12, 0.72, -0.05], { r: [0.1, 0, -0.35] });
  f.add(cyl(0.05, 0.05, 0.1, 8), 0xffd23f, [0.0, 0.42, -0.02], { r: [0.1, 0, -0.35] });
  for (const [x, z, r, c] of [[0.5, 0.22, 0.16, 0xff7eb6], [-0.42, 0.34, 0.12, 0x4cc9f0], [0.3, 0.5, 0.09, 0xffd23f]]) f.add(cyl(r, r * 1.1, 0.02, 12), c, [x, 0.012, z]);
  g.add(f.mesh());
  const paint = new THREE.Mesh(cyl(0.31, 0.31, 0.02, 16), new THREE.MeshToonMaterial({ color: 0xffd23f, gradientMap: VTOON.gradientMap }));
  paint.position.y = 0.475;
  g.add(paint);
  g.userData.paint = paint.material;
  return g;
}

/** A small flower for the foot of the painted cliff (white petals: each copy has its own colour). */
export const wallFlowerGeo = () => sharedGeo('wo-flower', () => {
  const f = new Fuse();
  f.add(cyl(0.02, 0.025, 0.4, 5), 0x5aa83a, [0, 0.2, 0]);
  f.add(sph(0.07, 6, 4), 0x6abf45, [0.08, 0.14, 0], { s: [1.4, 0.3, 0.7] });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; f.add(sph(0.075, 6, 4), 0xffffff, [Math.cos(a) * 0.09, 0.43 + Math.sin(a) * 0.09, 0.02], { s: [1, 1, 0.5] }); }
  f.add(sph(0.05, 6, 4), 0xfff3b0, [0, 0.43, 0.06]);
  return f.mesh().geometry;
});
export const FLOWER_MAT = VTOON;

// ---------- Foothold: the colonists' beacon ----------

export const MAST_H = 4.6;
/** The beacon mast: lamps (0 to 3) are the missions held. Its dish turns (userData.dish) and the flag waves (userData.flag). */
export function makeBeacon(lamps = 0, flag = false) {
  const g = new THREE.Group(), f = new Fuse(), STEEL = 0x8fa3b8, DARK = 0x5a6a80, WARN = 0xff8c42;
  f.add(cyl(0.62, 0.72, 0.16, 8), 0xb8c4d2, [0, 0.07, 0]);
  for (let i = 0; i < 4; i++) f.add(box(0.18, 0.1, 0.18), WARN, [Math.cos(i * 1.571 + 0.785) * 0.56, 0.17, Math.sin(i * 1.571 + 0.785) * 0.56]);
  // three legs that meet, with cross bars
  const top = MAST_H - 0.9;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.52, b = ((i + 1) / 3) * Math.PI * 2 + 0.52, at = (k, u) => new THREE.Vector3(Math.cos(k) * (0.44 - 0.3 * u), 0.14 + (top - 0.14) * u, Math.sin(k) * (0.44 - 0.3 * u));
    bar(f, at(a, 0), at(a, 1), 0.05, STEEL);
    for (let j = 0; j < 4; j++) bar(f, at(a, j / 4), at(b, (j + 1) / 4), 0.028, DARK);
  }
  f.add(cyl(0.2, 0.2, 0.1, 10), DARK, [0, top + 0.04, 0]);
  f.add(cyl(0.035, 0.05, 0.9, 6), STEEL, [0, top + 0.5, 0]);
  // the box with the call button, on the south leg side
  f.add(box(0.46, 0.5, 0.24), 0xf0f4fa, [0, 0.72, 0.42]).add(box(0.36, 0.16, 0.03), 0x2b3a55, [0, 0.84, 0.55]).add(cyl(0.07, 0.08, 0.05, 10), 0xff5d73, [0, 0.62, 0.55], { r: [Math.PI / 2, 0, 0] });
  // lamps down the mast: lit for each mission held
  for (let i = 0; i < 3; i++) {
    const y = 1.55 + i * 0.75, on = i < lamps;
    f.add(cyl(0.26 - i * 0.03, 0.26 - i * 0.03, 0.06, 10), DARK, [0, y - 0.12, 0]);
    f.add(sph(0.17, 10, 8), on ? [0x6fe3ff, 0x8affb0, 0xffd76a][i] : 0x6b7688, [0, y + 0.02, 0], { glow: on });
  }
  if (lamps >= 3) f.add(sph(0.12, 8, 6), 0xffffff, [0, MAST_H + 0.08, 0], { glow: true });
  else f.add(sph(0.08, 8, 6), 0xff5d73, [0, MAST_H + 0.02, 0]);
  g.add(...f.group().children);
  const d = new Fuse();
  d.add(sharedGeo('wo-dish', () => new THREE.SphereGeometry(0.42, 14, 6, 0, Math.PI * 2, 0, 0.95)), 0xf0f4fa, [0, 0, -0.1], { r: [-Math.PI / 2, 0, 0], s: [1, 0.7, 1] });
  d.add(cyl(0.018, 0.018, 0.34, 5), DARK, [0, 0, -0.32], { r: [Math.PI / 2, 0, 0] }).add(sph(0.05, 6, 4), WARN, [0, 0, -0.14]);
  const dish = d.mesh();
  dish.material = VTOON2;
  dish.position.set(0, top + 0.3, 0);
  g.add(dish);
  g.userData.dish = dish;
  if (flag) {
    const w = new Fuse();
    w.add(box(0.9, 0.52, 0.02), 0x2f7fd0, [0.47, 0, 0]).add(box(0.9, 0.1, 0.03), 0xffffff, [0.47, -0.21, 0]);
    // the colonists' sign: a little house on a round world
    w.add(cyl(0.16, 0.16, 0.035, 16), 0xffd76a, [0.45, 0.02, 0], { r: [Math.PI / 2, 0, 0] }).add(box(0.13, 0.1, 0.05), 0xffffff, [0.45, -0.01, 0]).add(cone(0.11, 0.09, 4), 0xff8c42, [0.45, 0.085, 0], { r: [0, 0.785, 0] });
    const m = w.mesh();
    m.position.set(0.03, MAST_H - 0.28, 0);
    g.add(m);
    g.userData.flag = m;
  }
  return g;
}
const VTOON2 = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: VTOON.gradientMap, side: THREE.DoubleSide }); // (the dish: seen from inside too)

const _a = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function bar(f, a, b, r, color) {
  const L = a.distanceTo(b);
  f.add(cyl(1, 1, 1, 6), color, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], { q: new THREE.Quaternion().setFromUnitVectors(_up, _a.subVectors(b, a).normalize()), s: [r, L, r] });
}

/** A supply pod, and the parachute it comes down with (userData.chute). */
export function makePod() {
  const g = new THREE.Group(), f = new Fuse();
  f.add(cyl(0.42, 0.5, 0.5, 8), 0xf0f4fa, [0, 0.36, 0]).add(cyl(0.3, 0.42, 0.2, 8), 0xff8c42, [0, 0.71, 0]).add(cyl(0.505, 0.505, 0.08, 8), 0x5a6a80, [0, 0.34, 0]).add(cyl(0.08, 0.08, 0.08, 8), 0x5a6a80, [0, 0.84, 0]);
  for (let i = 0; i < 4; i++) f.add(box(0.12, 0.2, 0.12), 0x5a6a80, [Math.cos(i * 1.571 + 0.785) * 0.5, 0.1, Math.sin(i * 1.571 + 0.785) * 0.5]);
  f.add(sph(0.07, 8, 6), 0x8affb0, [0, 0.5, 0.47], { glow: true });
  g.add(...f.group().children);
  const c = new Fuse();
  c.add(sharedGeo('wo-chute', () => new THREE.SphereGeometry(1.15, 12, 5, 0, Math.PI * 2, 0, 1.25)), 0xff5d73, [0, 1.55, 0], { s: [1, 0.75, 1] });
  c.add(sharedGeo('wo-chute2', () => new THREE.SphereGeometry(1.16, 12, 3, 0, Math.PI * 2, 0, 0.5)), 0xffffff, [0, 1.55, 0], { s: [1, 0.76, 1] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; bar(c, new THREE.Vector3(Math.cos(a) * 0.1, 0.88, Math.sin(a) * 0.1), new THREE.Vector3(Math.cos(a) * 1.07, 1.84, Math.sin(a) * 1.07), 0.012, 0xffffff); }
  const chute = c.mesh();
  chute.material = VTOON2;
  g.add(chute);
  g.userData.chute = chute;
  return g;
}

// ---------- Beanopocene: the little world ----------

export const WORLD_R = 1.05;
const HILLS = [[1, 0.3, 0.5, 0.75], [-0.6, 0.55, 0.7, 0.62], [0.2, 0.9, -0.5, 0.7], [-0.9, -0.2, -0.4, 0.7], [0.4, -0.5, 0.85, 0.6], [0.5, -0.4, -0.9, 0.66], [-0.3, 0.2, 1, 0.5]].map(([x, y, z, r]) => [new THREE.Vector3(x, y, z).normalize(), r]);

/** Is this direction land on the little world? (0 or less: sea; higher: further inland) */
export function landAt(d) { let k = -1; for (const [c, r] of HILLS) k = Math.max(k, 1 - Math.acos(Math.min(1, c.dot(d))) / r); return k; }

/** The globe: low-poly land and sea; paintWorld gives it its colours. */
export function makeGlobe() {
  const geo = new THREE.IcosahedronGeometry(WORLD_R, 7), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = v.clone().normalize(), k = landAt(d); v.copy(d).multiplyScalar(WORLD_R * (k > 0 ? 1.02 + Math.min(0.06, k * 0.1) : 0.985)); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  const m = new THREE.Mesh(geo, VTOON);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Colour the globe: green 0 (dusty, grey-green sea) to 1 (fresh green, clear blue sea, white caps). */
export function paintWorld(globe, green) {
  const p = globe.geometry.attributes.position, c = globe.geometry.attributes.color, d = new THREE.Vector3(), col = new THREE.Color(), b = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    d.set(0, 0, 0);
    for (let j = 0; j < 3; j++) d.x += p.getX(i + j), d.y += p.getY(i + j), d.z += p.getZ(i + j);
    d.normalize();
    const k = landAt(d), n = Math.sin(d.x * 9 + d.z * 5) * Math.sin(d.y * 8 - d.x * 4) * 0.5 + 0.5;
    if (k <= 0) col.set(0x7f9aa0).lerp(b.set(k > -0.25 ? 0x6fdcf0 : 0x3fa9e6), green);
    else if (k < 0.12) col.set(0xcdb98a).lerp(b.set(0xf7e1a6), green);
    else col.set(n > 0.5 ? 0xb39a6a : 0xa58b60).lerp(b.set(n > 0.5 ? 0x7fd65a : 0x5fbf4a), Math.min(1, green * 1.35));
    for (let j = 0; j < 3; j++) c.setXYZ(i + j, col.r, col.g, col.b);
  }
  c.needsUpdate = true;
}

/** A tree for the little world (many copies: one draw call). */
export const tinyTreeGeo = () => sharedGeo('wo-tinytree', () => {
  const f = new Fuse();
  f.add(cyl(0.018, 0.024, 0.1, 5), 0x8a5a32, [0, 0.04, 0]);
  f.add(ico(0.075, 1), 0x3fa85a, [0, 0.13, 0]).add(ico(0.05, 1), 0x6fd06a, [0.025, 0.185, 0.01]);
  return f.mesh().geometry;
});
export const TREE_MAT = VTOON;

/** What the wins put on it: a bean town whose windows shine at night (win), flowers all over (care), a tiny wonder (wonder). */
export function makeWorldExtras({ win = false, care = false, wonder = false }) {
  const f = new Fuse(), up = new THREE.Vector3(0, 1, 0);
  const on = (dir, geo, color, y, o = {}) => { // a part standing on the ground at this direction, y above it
    const d = new THREE.Vector3(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(up, d);
    const off = new THREE.Vector3(...(o.off || [0, 0, 0])).applyQuaternion(q);
    f.add(geo, color, d.multiplyScalar(WORLD_R * 1.05 + y).add(off).toArray(), { q, s: o.s || 1, glow: !!o.glow });
  };
  if (win) for (const [i, c] of [0xff7a5c, 0x4cc9f0, 0xffd23f, 0x9b5de5].entries()) {
    // four round houses with pointed roofs, a lit window all round each and a light on every roof
    const off = [(i % 2 - 0.5) * 0.32, 0, (Math.floor(i / 2) - 0.5) * 0.32], dir = [1, 0.35, 0.55], h = i % 3 ? 0 : 0.06;
    on(dir, cyl(0.105, 0.115, 0.2 + h, 8), 0xfff3dc, 0.04 + h / 2, { off });
    on(dir, cyl(0.112, 0.112, 0.045, 8), 0xffe58a, 0.07 + h, { off, glow: true });
    on(dir, cone(0.155, 0.16, 8), c, 0.215 + h, { off });
    on(dir, sph(0.032, 6, 5), 0xffe58a, 0.31 + h, { off, glow: true });
  }
  if (care) for (let i = 0, n = 0; i < 90 && n < 26; i++) {
    const y = 1 - ((i + 0.5) / 90) * 2, a = i * 2.4, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (landAt(d) < 0.2) continue;
    n++;
    on(d.toArray(), sph(0.032, 6, 4), [0xff7eb6, 0xffffff, 0xffd23f, 0xc9a8ff][n % 4], 0.012, { s: [1.2, 0.6, 1.2] });
  }
  if (wonder) { // a tower of stacked pods with a star on top
    const dir = [-0.55, 0.62, 0.72];
    for (let i = 0; i < 4; i++) on(dir, sph(0.12 - i * 0.022, 10, 6), i % 2 ? 0xffd23f : 0xfff3dc, 0.06 + i * 0.12, { s: [1, 0.72, 1] });
    on(dir, ico(0.05, 0), 0xffffff, 0.54, { glow: true });
  }
  return f.group();
}

/** What it floats over: a mossy stone bowl. */
export function makeWorldStand() {
  const f = new Fuse();
  f.add(cyl(0.72, 0.85, 0.2, 12), 0x9a94b2, [0, 0.08, 0]).add(cyl(0.5, 0.66, 0.24, 12), 0xb8b2cc, [0, 0.28, 0]).add(cyl(0.42, 0.42, 0.03, 12), 0x5fbf4a, [0, 0.41, 0]);
  for (let i = 0; i < 5; i++) { const a = i * 1.3; f.add(sph(0.1, 8, 6), 0x6fc04a, [Math.cos(a) * 0.72, 0.16, Math.sin(a) * 0.72], { s: [1.3, 0.5, 1.3] }); }
  return f.mesh();
}

/** Three little clouds that drift round it. */
export function makeTinyClouds() {
  const f = new Fuse();
  for (const [a, y] of [[0.3, 0.35], [2.5, -0.25], [4.3, 0.6]]) for (let i = 0; i < 3; i++) f.add(sph(0.12 - Math.abs(i - 1) * 0.035, 8, 6), 0xffffff, [Math.cos(a + (i - 1) * 0.1) * 1.36, y + (i === 1 ? 0.03 : 0), Math.sin(a + (i - 1) * 0.1) * 1.36], { s: [1, 0.7, 1] });
  return f.mesh(false);
}
