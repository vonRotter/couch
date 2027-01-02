import * as THREE from 'three';
import { KINDS, COATS, kindOf } from '../../core/animals.js';

// What there is to choose from at the mirror, and how each thing is built (Build, in the head's or the body's own
// space). A profile keeps numbers into these lists (profile.look), so new things go last.

export const EYES = [0x2b2340, 0x7a4524, 0x2f78c4, 0x3f9455, 0x7d8a99];
export const FACES = ['none', 'freckles', 'plaster', 'cat', 'star', 'rainbow'];
export const GLASSES = ['none', 'round', 'square', 'sun', 'star', 'swim'];
export const TOPS = ['hoodie', 'stripes', 'star', 'football', 'dungarees', 'dress', 'cape'];
export const TROUSERS = [0x4d5f86, 0x343848, 0xb5493a, 0x4f8a5c, 0xd8b98a, 0x7d5aa6, 0xe58fae, null]; // (the last: no trousers, as an animal may)
export const SHOES = [0xf2e6d0, 0xe0453f, 0x3f7fd0, 0xf0b93a, 0x3d3a48, 0x54a868, null]; // (and bare paws)

export const LISTS = { kind: KINDS, coat: COATS, eyes: EYES, face: FACES, glasses: GLASSES, top: TOPS, trousers: TROUSERS, shoes: SHOES };

/** What a profile looks like (nothing chosen yet: an animal of its own, always the same for that profile, in a jumper). */
export function lookOf(prof) {
  const L = prof?.look && typeof prof.look === 'object' ? prof.look : {}, own = { kind: KINDS.indexOf(kindOf(prof)), top: 1, trousers: TROUSERS.length - 1, shoes: SHOES.length - 1 };
  return Object.fromEntries(Object.entries(LISTS).map(([k, list]) => [k, Number.isInteger(L[k]) && L[k] >= 0 && L[k] < list.length ? L[k] : own[k] ?? 0]));
}

export const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
/** The next (or the one before) in a list. */
export const nextOf = (key, i, d) => (i + d + LISTS[key].length) % LISTS[key].length;

// ---------- the head (a ball of 0.4, a little wide, at 0) ----------

/** Where things sit on each head: the eyes (x, y, z), how big the glasses are on them, and how high a hat sits. */
const AT = {
  frog: { x: 0.205, y: 0.29, z: 0.236, hat: -0.03 },
  penguin: { x: 0.15, y: 0.03, z: 0.372 }, panda: { x: 0.165, y: 0.035, z: 0.368 }, dragon: { x: 0.18, y: 0.06, z: 0.34 },
};
export const placesOf = (kind) => ({ x: 0.165, y: 0.05, z: 0.35, hat: 0, ...AT[kind] });
/** How much higher or lower a hat sits on this head than on the plain one. */
export const hatLift = (prof) => placesOf(KINDS[lookOf(prof).kind]).hat;

const both = (fn) => { for (const s of [-1, 1]) fn(s); };
const smile = (b, c, y, z, r = 0.05) => b.tor(r, 0.01, c, 0, y, z, { arc: 2.2, r: [0.1, 0, Math.PI + 0.47], seg: 20 });
const ball = (b, c) => b.sph(0.4, c, 0, 0, 0, { s: [1.06, 0.92, 0.94], seg: 32 });
const INK = 0x2b2340;

/** The head of an animal, without its eyes (they blink: child.js). c: { fur, pale, dark }. */
export function headOn(b, kind, { fur, pale, dark }) {
  const nose = (c, y, z, k = 1) => b.sph(0.053 * k, c, 0, y, z, { s: [1.25, 0.85, 0.75] });
  if (kind === 'frog') {
    b.sph(0.4, fur, 0, 0, 0, { s: [1.12, 0.82, 0.95], seg: 32 }).sph(0.36, pale, 0, -0.1, 0.06, { s: [1.08, 0.62, 0.95], seg: 28 });
    both((s) => b.sph(0.135, fur, s * 0.21, 0.27, 0.1).sph(0.1, 0xffffff, s * 0.21, 0.29, 0.165));
    b.tor(0.33, 0.014, dark, 0, -0.005, 0.08, { arc: 2.1, r: [Math.PI / 2 + 0.1, 0, Math.PI / 2 - 1.05], seg: 30 });
    return;
  }
  ball(b, fur);
  if (kind === 'fox') {
    both((s) => b.sph(0.2, pale, s * 0.17, -0.15, 0.185, { s: [1, 0.72, 0.84], r: [0.2, s * 0.35, s * 0.35] })
      .add(new THREE.ConeGeometry(0.16, 0.36, 20), fur, s * 0.25, 0.42, -0.02, { s: [1, 1, 0.55], r: [0, 0, -s * 0.3] }).add(new THREE.ConeGeometry(0.09, 0.22, 16), dark, s * 0.25, 0.4, 0.05, { s: [1, 1, 0.4], r: [0, 0, -s * 0.3] }));
    b.sph(0.15, pale, 0, -0.11, 0.34, { s: [0.9, 0.7, 1.15] }); nose(INK, -0.06, 0.5); smile(b, dark, -0.15, 0.455);
  }
  if (kind === 'bear') {
    both((s) => b.sph(0.13, fur, s * 0.3, 0.3, -0.02, { s: [1, 1, 0.6] }).sph(0.075, pale, s * 0.3, 0.3, 0.05, { s: [1, 1, 0.4] }));
    b.sph(0.17, pale, 0, -0.1, 0.31, { s: [1.1, 0.82, 0.8] }); nose(INK, -0.035, 0.44, 1.05); smile(b, dark, -0.11, 0.437);
  }
  if (kind === 'panda') {
    both((s) => b.sph(0.135, dark, s * 0.3, 0.3, -0.02, { s: [1, 1, 0.6] }).sph(0.115, dark, s * 0.17, 0.02, 0.31, { s: [0.92, 1.2, 0.5], r: [0, s * 0.4, -s * 0.5] }));
    b.sph(0.14, shade(fur, 0.95), 0, -0.11, 0.32, { s: [1.1, 0.8, 0.8] }); nose(INK, -0.055, 0.43); smile(b, dark, -0.12, 0.425);
  }
  if (kind === 'rabbit') {
    both((s) => b.sph(0.11, fur, s * 0.16, 0.58, -0.03, { s: [0.85, 2.9, 0.6], r: [0, 0, -s * 0.13] }).sph(0.065, dark, s * 0.162, 0.58, 0.022, { s: [0.75, 3.3, 0.4], r: [0, 0, -s * 0.13] }).sph(0.085, pale, s * 0.062, -0.125, 0.345, { s: [1, 0.85, 0.7] }));
    nose(0xe58a92, -0.06, 0.4, 0.7); b.box(0.055, 0.06, 0.02, 0xffffff, 0, -0.245, 0.34, { round: 0.008 });
  }
  if (kind === 'cat') {
    both((s) => {
      b.add(new THREE.ConeGeometry(0.15, 0.28, 4), fur, s * 0.25, 0.39, 0, { s: [1, 1, 0.55], r: [0, 0, -s * 0.3] }).add(new THREE.ConeGeometry(0.09, 0.17, 4), 0xf3b3b0, s * 0.25, 0.375, 0.05, { s: [1, 1, 0.4], r: [0, 0, -s * 0.3] });
      b.sph(0.085, pale, s * 0.06, -0.12, 0.335, { s: [1, 0.8, 0.7] });
      for (const k of [-1, 1]) b.add(new THREE.CapsuleGeometry(0.006, 0.18, 3, 6), 0xfff6e6, s * 0.27, -0.1 + k * 0.03, 0.3, { r: [0, -s * 0.5, Math.PI / 2 + s * k * 0.14] });
    });
    nose(0xe58a92, -0.065, 0.39, 0.66);
    for (const x of [-0.1, 0, 0.1]) b.box(0.035, 0.13, 0.05, dark, x, 0.23 - Math.abs(x) * 0.3, 0.27, { r: [-0.72, 0, 0], round: 0.015 });
  }
  if (kind === 'dog') {
    both((s) => b.sph(0.13, dark, s * 0.4, 0.02, -0.01, { s: [0.5, 2, 1], r: [0, 0, s * 0.2] }));
    b.sph(0.115, dark, 0.175, 0.07, 0.3, { s: [1.05, 1.3, 0.5], r: [-0.1, 0.45, 0] });
    b.sph(0.17, pale, 0, -0.1, 0.315, { s: [1.05, 0.85, 0.95] }); nose(INK, -0.03, 0.465, 1.15); smile(b, dark, -0.12, 0.465, 0.06);
  }
  if (kind === 'penguin') {
    both((s) => b.sph(0.2, pale, s * 0.135, 0, 0.222, { s: [1, 1.25, 0.8] }).add(new THREE.ConeGeometry(0.03, 0.17, 10), fur, s * 0.035, 0.43, -0.02, { r: [0, 0, -s * 0.35] }));
    b.sph(0.22, pale, 0, -0.165, 0.185, { s: [1.1, 0.7, 0.85] }).add(new THREE.ConeGeometry(0.09, 0.2, 18), dark, 0, -0.07, 0.44, { s: [1.15, 1, 0.65], r: [Math.PI / 2, 0, 0] });
  }
  if (kind === 'mouse') {
    both((s) => b.sph(0.22, fur, s * 0.35, 0.29, -0.04, { s: [1, 1, 0.35], r: [0, s * 0.15, 0] }).sph(0.155, dark, s * 0.35, 0.29, 0.012, { s: [1, 1, 0.35], r: [0, s * 0.15, 0] }));
    b.sph(0.14, pale, 0, -0.11, 0.33, { s: [1, 0.8, 1.15] }); nose(dark, -0.075, 0.49, 0.9); smile(b, 0x6b4a44, -0.145, 0.45, 0.045);
  }
  if (kind === 'dragon') {
    both((s) => b.add(new THREE.ConeGeometry(0.06, 0.26, 14), pale, s * 0.2, 0.42, -0.03, { r: [-0.25, 0, -s * 0.3] }).add(new THREE.ConeGeometry(0.14, 0.28, 4), dark, s * 0.47, 0.08, -0.06, { s: [0.9, 1, 0.3], r: [0, 0, -s * 1.1] }).sph(0.02, shade(fur, 0.5), s * 0.07, -0.02, 0.475));
    b.sph(0.19, fur, 0, -0.08, 0.3, { s: [1.2, 0.72, 1] }).sph(0.17, pale, 0, -0.15, 0.3, { s: [1.2, 0.5, 1] });
    for (const [y, z, k] of [[0.34, -0.16, 1], [0.2, -0.31, 1.15], [0, -0.385, 1.15]]) b.add(new THREE.ConeGeometry(0.085, 0.18, 4), dark, 0, y, z, { s: [0.45 * k, k, k], r: [-0.5 - (0.34 - y) * 3, 0, 0] });
  }
}

/** The tail, on the body (it stands from 0.42 up). */
export function tailOn(b, kind, { fur, pale, dark }) {
  if (kind === 'fox') b.sph(0.17, fur, 0.05, 0.5, -0.42, { s: [0.9, 1.9, 0.9], r: [-0.6, 0, -0.3] }).sph(0.12, pale, 0.13, 0.8, -0.63, { s: [0.9, 1.3, 0.9], r: [-0.6, 0, -0.3] });
  if (kind === 'bear' || kind === 'panda' || kind === 'rabbit') b.sph(kind === 'rabbit' ? 0.12 : 0.085, kind === 'panda' ? dark : kind === 'rabbit' ? pale : fur, 0, 0.5, -0.31);
  if (kind === 'cat') b.tor(0.2, 0.05, fur, 0.18, 0.62, -0.33, { arc: 3.6, r: [0, 0.5, -1.2] });
  if (kind === 'dog') b.sph(0.07, fur, 0, 0.62, -0.37, { s: [0.85, 2.4, 0.85], r: [-0.6, 0, 0] });
  if (kind === 'penguin') b.add(new THREE.ConeGeometry(0.1, 0.22, 14), fur, 0, 0.46, -0.34, { s: [1, 1, 0.5], r: [-2.1, 0, 0] });
  if (kind === 'mouse') b.tor(0.26, 0.024, dark, 0.22, 0.52, -0.34, { arc: 3.3, r: [0, 0.5, -1.5] });
  if (kind === 'dragon') { b.sph(0.15, fur, 0, 0.42, -0.36, { s: [0.9, 0.8, 1.8], r: [0.5, 0, 0] }).sph(0.07, fur, 0, 0.58, -0.6, { s: [0.9, 1.6, 1] }); b.add(new THREE.ConeGeometry(0.09, 0.17, 4), dark, 0, 0.74, -0.62, { s: [1, 1, 0.35] }); }
}

/** A place on the face, and which way it looks: spread into Build's x, y, z, { r }. */
function onFace(x, y, out = 0) {
  const z = 0.376 * Math.sqrt(1 - (x / 0.424) ** 2 - (y / 0.368) ** 2), n = new THREE.Vector3(x / 0.18, y / 0.135, z / 0.141).normalize();
  return { x: x + n.x * out, y: y + n.y * out, z: z + n.z * out, r: [-Math.asin(n.y), Math.atan2(n.x, n.z), 0] };
}
function star(r, depth = 0.02, hole = 0) {
  const pts = (k) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, q = (i % 2 ? 0.5 : 1) * k; return new THREE.Vector2(Math.sin(a) * q, Math.cos(a) * q); });
  const s = new THREE.Shape(pts(r));
  if (hole) s.holes.push(new THREE.Path(pts(hole)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

/** Something on the face, over on the side where a muzzle is not. */
export function faceOn(b, face) {
  if (face === 'freckles') for (const [x, y] of [[0.24, -0.05], [0.29, -0.03], [0.34, -0.06], [0.27, -0.095], [0.325, -0.11]]) both((s) => { const p = onFace(x * s, y, 0.004); b.sph(0.014, 0x6b4430, p.x, p.y, p.z, { seg: 8 }); });
  if (face === 'plaster') { const p = onFace(-0.16, 0.2, 0.012), q = onFace(-0.16, 0.2, 0.02); b.add(new THREE.BoxGeometry(0.16, 0.058, 0.022), 0xf0b48a, p.x, p.y, p.z, { r: [p.r[0], p.r[1], 0.5] }).add(new THREE.BoxGeometry(0.05, 0.048, 0.022), 0xfff3e2, q.x, q.y, q.z, { r: [p.r[0], p.r[1], 0.5] }); }
  if (face === 'cat') both((s) => { for (let i = 0; i < 3; i++) { const p = onFace(s * 0.3, -0.035 - i * 0.045, 0.008); b.add(new THREE.BoxGeometry(0.13, 0.014, 0.014), 0x3d2f3a, p.x, p.y, p.z, { r: [p.r[0], p.r[1], s * (0.22 - i * 0.22)] }); } });
  if (face === 'star') { const p = onFace(0.29, -0.07, 0.004); b.add(star(0.075, 0.014), 0xffc93c, p.x, p.y, p.z, { r: [p.r[0], p.r[1], 0.2] }); }
  if (face === 'rainbow') { const p = onFace(0.28, -0.1, 0.006); [0xe8524f, 0xf6b93b, 0x54b86a, 0x4a8fe0].forEach((c, i) => b.tor(0.086 - i * 0.017, 0.009, c, p.x, p.y, p.z, { arc: Math.PI, r: [p.r[0], p.r[1], 0.1], seg: 18 })); }
}

/** Glasses, on this animal's eyes. */
export function glassesOn(b, kind, at) {
  if (kind === 'none') return;
  const c = { round: 0x3d3a48, square: 0xd8433b, sun: 0x26222e, star: 0xff6fa8, swim: 0x2f9fd0 }[kind], { x: X, y } = at, z = at.z + 0.06;
  for (const s of [-1, 1]) {
    const x = s * X;
    if (kind === 'round') b.tor(0.108, 0.014, c, x, y, z, { seg: 26 });
    if (kind === 'square') for (const [w, h, dx, dy] of [[0.22, 0.026, 0, 0.085], [0.22, 0.026, 0, -0.085], [0.026, 0.19, 0.1, 0], [0.026, 0.19, -0.1, 0]]) b.add(new THREE.BoxGeometry(w, h, 0.026), c, x + dx, y + dy, z);
    if (kind === 'sun') b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.024, 26), c, x, y, z, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] }).add(new THREE.BoxGeometry(0.055, 0.015, 0.004), 0xb9c4dd, x - 0.03, y + 0.05, z + 0.014, { r: [0, 0, 0.6] });
    if (kind === 'star') b.add(star(0.165, 0.024, 0.108), c, x, y, z - 0.01);
    if (kind === 'swim') b.tor(0.11, 0.03, c, x, y, z - 0.014, { s: [1.1, 0.86, 1], seg: 24 });
    if (kind !== 'swim') b.add(new THREE.BoxGeometry(0.02, 0.022, 0.4), c, s * (X + 0.19), y + 0.02, z - 0.19, { r: [0, -s * 0.26, 0] }); // over the ear
  }
  b.add(new THREE.BoxGeometry(Math.max(0.05, 2 * X - 0.21), 0.018, 0.018), c, 0, y + 0.02, z + 0.004);
  if (kind === 'swim') b.tor(0.41, 0.024, c, 0, y, 0, { r: [Math.PI / 2, 0, 0], s: [1.05, 1, 1], seg: 34 }); // the strap
}

// ---------- the clothes (the body stands from 0.42 up) ----------

const BODY = [[0, 0], [0.27, 0.01], [0.3, 0.08], [0.28, 0.3], [0.21, 0.5], [0.13, 0.56], [0, 0.57]];
const radius = (h) => { const i = BODY.findIndex(([, y]) => y >= h), [r1, h1] = BODY[i], [r0, h0] = BODY[i - 1] || BODY[i]; return h1 === h0 ? r1 : r0 + (r1 - r0) * ((h - h0) / (h1 - h0)); };
/** A band of cloth round the body from height h0 to h1; from and wide: only part of the way round (0 is the front). */
function band(b, h0, h1, c, { out = 0.008, from = 0, wide = Math.PI * 2 } = {}) {
  const pts = Array.from({ length: 5 }, (_, i) => { const h = h0 + (h1 - h0) * (i / 4); return new THREE.Vector2(radius(h) + out, h); });
  b.add(new THREE.LatheGeometry(pts, wide > 6 ? 28 : 10, from - (wide > 6 ? 0 : wide / 2), wide), c, 0, 0.42, 0);
}

/** The top, in the profile's colour; what it does to the sleeves comes back: short ones, or striped. */
export function topOn(b, top, c, trousers) {
  const white = 0xfff6e6;
  b.turn(BODY, c, 0, 0.42, 0);
  if (top === 'hoodie') {
    b.tor(0.17, 0.075, shade(c, 0.86), 0, 0.96, -0.05, { r: [Math.PI / 2 - 0.35, 0, 0], s: [1.05, 1, 1] }); // the hood
    b.box(0.3, 0.14, 0.08, shade(c, 0.88), 0, 0.5, 0.24, { round: 0.04 }); // the pocket
    for (const s of [-1, 1]) b.box(0.03, 0.2, 0.03, white, s * 0.07, 0.72, 0.22, { r: [-0.35, 0, 0], round: 0.012 });
    return {};
  }
  b.tor(0.135, 0.032, top === 'football' ? white : shade(c, 0.84), 0, 0.965, 0, { r: [Math.PI / 2, 0, 0] }); // the collar
  if (top === 'stripes') { for (const h of [0.05, 0.17, 0.29, 0.41]) band(b, h, h + 0.055, white); return { stripes: true }; }
  if (top === 'star') { b.add(star(0.115, 0.035), 0xffd23f, 0, 0.69, 0.26, { r: [-0.12, 0, 0] }); return { short: true }; }
  if (top === 'football') {
    for (const s of [-1, 1]) band(b, 0.02, 0.44, white, { from: s * 1.35, wide: 0.26 });
    b.add(new THREE.BoxGeometry(0.13, 0.035, 0.03), white, 0.005, 0.765, 0.272, { r: [-0.2, 0, 0] }).add(new THREE.BoxGeometry(0.035, 0.18, 0.03), white, 0.03, 0.685, 0.282, { r: [-0.12, 0, -0.32] }); // a 7
    return { short: true };
  }
  if (top === 'dungarees') {
    band(b, 0.005, 0.24, trousers, { out: 0.014 });
    band(b, 0.22, 0.4, trousers, { out: 0.016, wide: 1.15 });
    for (const from of [0.42, -0.42, Math.PI - 0.42, Math.PI + 0.42]) band(b, 0.22, 0.54, trousers, { out: 0.015, from, wide: 0.24 });
    for (const s of [-1, 1]) b.sph(0.026, 0xf0b93a, s * 0.105, 0.8, 0.255, { s: [1, 1, 0.5], seg: 12 });
    b.box(0.15, 0.1, 0.03, shade(trousers, 0.86), 0, 0.66, 0.285, { round: 0.012, r: [-0.08, 0, 0] });
    return {};
  }
  if (top === 'dress') {
    b.turn([[0, -0.05], [0.4, -0.05], [0.425, -0.03], [0.36, 0.1], [0.285, 0.26], [0.27, 0.32]], c, 0, 0.42, 0);
    b.turn([[0.424, -0.035], [0.408, 0.005]].map(([r, h]) => [r + 0.006, h]), white, 0, 0.42, 0);
    band(b, 0.25, 0.3, shade(c, 0.8), { out: 0.018 });
    for (const h of [0.35, 0.43]) b.sph(0.02, white, 0, 0.42 + h, radius(h) + 0.006, { seg: 10 });
    return { short: true };
  }
  // the cape: a sheet behind, seen from both sides, and the belt and the star of a superhero
  const red = c === 0xff5d73 || c === 0xff8c42 ? 0x3f6fd6 : 0xd8433b, pts = [[0.27, 0.53], [0.33, 0.4], [0.39, 0.15], [0.47, -0.2]].map(([r, h]) => new THREE.Vector2(r, h));
  for (const [p, k] of [[[...pts].reverse(), 1], [pts.map((q) => new THREE.Vector2(q.x - 0.012, q.y)), 0.8]]) b.add(new THREE.LatheGeometry(p, 16, Math.PI - 1.25, 2.5), shade(red, k), 0, 0.42, 0);
  b.tor(0.2, 0.035, red, 0, 0.94, 0, { r: [Math.PI / 2, 0, 0] });
  b.add(star(0.105, 0.035), 0xffd23f, 0, 0.7, 0.258, { r: [-0.12, 0, 0] });
  band(b, 0.06, 0.12, 0xffd23f, { out: 0.012 });
  return {};
}
