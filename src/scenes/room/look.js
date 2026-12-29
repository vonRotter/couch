import * as THREE from 'three';

// What there is to choose from at the mirror, and how each thing is built (Build, in the head's or the body's own
// space). A profile keeps numbers into these lists (profile.look), so new things go last.

export const SKIN = [0xffdcc4, 0xf3c19c, 0xdda077, 0xb97a50, 0x8d5636, 0x5f3a26, 0xffe5d2, 0xcb8d62, 0x4c3024];
export const HAIR = [0x2a2026, 0x5a3826, 0x8f5a30, 0xd9a441, 0xf0dc9a, 0xc2522c, 0x4a6fd6, 0xe4e2ea, 0xf08bb4, 0x8a5fc4, 0x3fa58a, 0xe0453f];
export const EYES = [0x2b2340, 0x7a4524, 0x2f78c4, 0x3f9455, 0x7d8a99];
export const FACES = ['none', 'freckles', 'plaster', 'cat', 'star', 'rainbow'];
export const GLASSES = ['none', 'round', 'square', 'sun', 'star', 'swim'];
export const CUTS = ['short', 'bob', 'curls', 'ponytail', 'buns', 'long', 'fringe', 'braids', 'topknot', 'afro', 'locs', 'spiky', 'mohawk', 'buzz', 'none'];
export const TOPS = ['hoodie', 'stripes', 'star', 'football', 'dungarees', 'dress', 'cape'];
export const TROUSERS = [0x4d5f86, 0x343848, 0xb5493a, 0x4f8a5c, 0xd8b98a, 0x7d5aa6, 0xe58fae];
export const SHOES = [0xf2e6d0, 0xe0453f, 0x3f7fd0, 0xf0b93a, 0x3d3a48, 0x54a868];

export const LISTS = { skin: SKIN, eyes: EYES, face: FACES, glasses: GLASSES, cut: CUTS, hair: HAIR, top: TOPS, trousers: TROUSERS, shoes: SHOES };

/** What a profile looks like (nothing chosen yet: a skin, hair, and cut of its own, always the same for that profile). */
export function lookOf(prof) {
  const id = String(prof?.id || prof?.name || 'x');
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const L = prof?.look && typeof prof.look === 'object' ? prof.look : {}, own = { skin: (h >>> 2) % 6, hair: (h >>> 5) % 7, cut: (h >>> 9) % 6 };
  return Object.fromEntries(Object.entries(LISTS).map(([k, list]) => [k, Number.isInteger(L[k]) && L[k] >= 0 && L[k] < list.length ? L[k] : own[k] ?? 0]));
}

export const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const light = (hex) => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.6 + c.b * 0.1; };
const skinOrder = SKIN.map((_, i) => i).sort((a, b) => light(SKIN[b]) - light(SKIN[a]));
/** A smile that shows on this skin. */
export const mouthOn = (skin) => (light(skin) < 0.13 ? 0xb8655c : 0x7a3b34);
/** The next (or the one before) in a list; skin goes from light to dark. */
export function nextOf(key, i, d) {
  const order = key === 'skin' ? skinOrder : null, n = LISTS[key].length;
  const at = ((order ? order.indexOf(i) : i) + d + n) % n;
  return order ? order[at] : at;
}

// ---------- the head (a ball of 0.38 at 0) ----------

const CAP = (b, c, s = 1) => b.add(new THREE.SphereGeometry(0.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), c, 0, 0.06, -0.035, { r: [-0.32, 0, 0], s: [1.04 * s, 1.02 * s, 1.04 * s] });
const FRONT = (b, c) => { for (const s of [-1, 1]) b.sph(0.2, c, s * 0.13, 0.33, 0.21, { s: [1.1, 0.5, 0.6], r: [0.5, 0, -s * 0.35] }); };

export function hairOn(b, cut, c) {
  if (cut === 'none') return;
  if (cut === 'buzz') { CAP(b, c, 0.965); return; }
  CAP(b, c, cut === 'mohawk' ? 0.955 : 1); // the face is left free; then what makes the cut
  if (cut === 'mohawk') { for (let i = 0; i < 9; i++) { const a = -0.62 + i * 0.32; b.sph(0.1, c, 0, 0.05 + Math.cos(a) * 0.46, -0.03 - Math.sin(a) * 0.44, { s: [0.62, 1.55, 1], r: [-a, 0, 0], seg: 12 }); } return; }
  if (cut === 'spiky') {
    for (let j = 0; j < 4; j++) for (let i = 0; i < (j ? 3 + j * 3 : 1); i++) {
      const up = j * 0.42, a = (i / (3 + j * 3)) * Math.PI * 2 + j, n = new THREE.Vector3(Math.sin(up) * Math.sin(a), Math.cos(up), Math.sin(up) * Math.cos(a) - 0.12).normalize();
      if (n.z > 0.72 && n.y < 0.6) continue; // (the face)
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      b.add(new THREE.ConeGeometry(0.115, 0.24, 9), c, n.x * 0.46, 0.05 + n.y * 0.46, -0.035 + n.z * 0.46, { r: [e.x, e.y, e.z] });
    }
    return;
  }
  if (cut === 'afro') {
    b.sph(0.46, c, 0, 0.2, -0.15, { s: [1.12, 1, 0.95] });
    for (let i = 0; i < 34; i++) {
      const y = 1 - (i / 33) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 0.45 && y < 0.5) continue; // (the face)
      b.sph(0.14, c, x * 0.45, 0.2 + y * 0.42, z * 0.4 - 0.13, { seg: 10 });
    }
    return;
  }
  if (cut === 'fringe') for (let i = -3; i <= 3; i++) b.sph(0.085, c, i * 0.085, 0.2 - Math.abs(i) * 0.012, 0.31 - i * i * 0.013, { s: [0.75, 1.35, 0.55], r: [-0.3, i * 0.2, 0], seg: 12 });
  else FRONT(b, c);
  if (cut === 'short') b.sph(0.1, c, 0.02, 0.46, -0.05, { s: [1, 0.7, 1.4] });
  if (cut === 'bob' || cut === 'long' || cut === 'fringe') {
    const y = cut === 'long' ? -0.24 : -0.1, h = cut === 'long' ? 1.35 : 0.95;
    b.sph(0.36, c, 0, y, -0.14, { s: [1.08, h, 0.78] });
    for (const s of [-1, 1]) b.sph(0.13, c, s * 0.35, y + 0.02, 0.05, { s: [0.7, h * 1.7, 1] });
  }
  if (cut === 'curls') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, up = i % 2 ? 0.34 : 0.17, r = i % 2 ? 0.25 : 0.38;
      if (Math.sin(a) > 0.55 && !(i % 2)) continue; // (the face)
      b.sph(0.15, c, Math.cos(a) * r, up, Math.sin(a) * r - 0.04, { seg: 12 });
    }
    b.sph(0.2, c, 0, 0.42, 0);
  }
  if (cut === 'ponytail') {
    b.sph(0.13, c, 0, 0.2, -0.42);
    b.sph(0.15, c, 0, -0.02, -0.5, { s: [0.9, 1.9, 0.9], r: [0.25, 0, 0] });
    b.tor(0.075, 0.03, 0xff8c42, 0, 0.17, -0.38);
  }
  if (cut === 'buns') for (const s of [-1, 1]) b.sph(0.17, c, s * 0.29, 0.38, -0.08);
  if (cut === 'topknot') b.sph(0.18, c, 0, 0.55, -0.1).tor(0.12, 0.035, 0x3fa58a, 0, 0.44, -0.08, { r: [Math.PI / 2, 0, 0] });
  if (cut === 'braids') for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) b.sph(0.088 - i * 0.004, c, s * (0.375 + i * 0.006), -0.1 - i * 0.092, 0.05 + i * 0.012 + (i % 2) * 0.02, { s: [1, 0.8, 1], seg: 12 });
    b.tor(0.05, 0.024, 0xe8524f, s * 0.41, -0.62, 0.12, { r: [Math.PI / 2, 0, 0], seg: 14 }).sph(0.055, c, s * 0.41, -0.68, 0.125, { s: [1, 1.2, 1], seg: 10 });
  }
  if (cut === 'locs') for (let i = 0; i < 15; i++) {
    const a = Math.PI * (0.02 + (i / 14) * 0.96), n = i % 2 ? 0.34 : 0.42; // round the back, from ear to ear
    b.add(new THREE.CapsuleGeometry(0.05, n, 4, 9), c, Math.cos(a) * 0.4, -0.06 - (n - 0.34) / 2, -Math.sin(a) * 0.36 - 0.01, { r: [-Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12] });
    if (i % 4 === 1) b.cyl(0.056, 0.056, 0.05, 0xe9b44c, Math.cos(a) * 0.415, -0.2, -Math.sin(a) * 0.375 - 0.01, { seg: 10 });
  }
}

/** How much higher a hat sits on this hair. */
export const hatLift = (cut) => ({ afro: 0.29, topknot: 0.06, mohawk: 0.05, spiky: 0.05, curls: 0.05, buzz: -0.03, none: -0.06 })[cut] ?? 0;

/** A place on the face, and which way it looks: spread into Build's x, y, z, { r }. */
function onFace(x, y, out = 0) {
  const z = 0.361 * Math.sqrt(1 - (x / 0.38) ** 2 - (y / 0.361) ** 2), n = new THREE.Vector3(x / 0.144, y / 0.13, z / 0.13).normalize();
  return { x: x + n.x * out, y: y + n.y * out, z: z + n.z * out, r: [-Math.asin(n.y), Math.atan2(n.x, n.z), 0] };
}
function star(r, depth = 0.02, hole = 0) {
  const pts = (k) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, q = (i % 2 ? 0.5 : 1) * k; return new THREE.Vector2(Math.sin(a) * q, Math.cos(a) * q); });
  const s = new THREE.Shape(pts(r));
  if (hole) s.holes.push(new THREE.Path(pts(hole)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

export function faceOn(b, face) {
  if (face === 'freckles') for (const [x, y] of [[0.13, -0.075], [0.18, -0.055], [0.23, -0.08], [0.16, -0.115]]) for (const s of [-1, 1]) { const p = onFace(x * s, y, 0.004); b.sph(0.0125, 0xa85f3c, p.x, p.y, p.z, { seg: 8 }); }
  if (face === 'plaster') { const p = onFace(-0.2, -0.105, 0.012); b.add(new THREE.BoxGeometry(0.15, 0.055, 0.02), 0xf0b48a, p.x, p.y, p.z, { r: [p.r[0], p.r[1], 0.5] }); const q = onFace(-0.2, -0.105, 0.02); b.add(new THREE.BoxGeometry(0.05, 0.045, 0.02), 0xfff3e2, q.x, q.y, q.z, { r: [p.r[0], p.r[1], 0.5] }); }
  if (face === 'cat') {
    b.sph(0.034, 0x3d2f3a, 0, -0.035, 0.405, { s: [1.25, 0.8, 0.6], seg: 12 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = onFace(s * 0.235, -0.065 - i * 0.045, 0.008); b.add(new THREE.BoxGeometry(0.13, 0.013, 0.012), 0x3d2f3a, p.x, p.y, p.z, { r: [p.r[0], p.r[1], s * (0.22 - i * 0.22)] }); }
  }
  if (face === 'star') { const p = onFace(0.215, -0.1, 0.002); b.add(star(0.07, 0.012), 0xffc93c, p.x, p.y, p.z, { r: [p.r[0], p.r[1], 0.2] }); }
  if (face === 'rainbow') { const p = onFace(0.215, -0.13, 0.004); [0xe8524f, 0xf6b93b, 0x54b86a, 0x4a8fe0].forEach((c, i) => b.tor(0.086 - i * 0.017, 0.009, c, p.x, p.y, p.z, { arc: Math.PI, r: [p.r[0], p.r[1], 0.1], seg: 18 })); }
}

export function glassesOn(b, kind) {
  if (kind === 'none') return;
  const c = { round: 0x3d3a48, square: 0xd8433b, sun: 0x26222e, star: 0xff6fa8, swim: 0x2f9fd0 }[kind], y = 0.02, z = 0.392;
  for (const s of [-1, 1]) {
    const x = s * 0.143;
    if (kind === 'round') b.tor(0.094, 0.013, c, x, y, z, { seg: 26 });
    if (kind === 'square') for (const [w, h, dx, dy] of [[0.2, 0.024, 0, 0.076], [0.2, 0.024, 0, -0.076], [0.024, 0.17, 0.09, 0], [0.024, 0.17, -0.09, 0]]) b.add(new THREE.BoxGeometry(w, h, 0.024), c, x + dx, y + dy, z);
    if (kind === 'sun') b.add(new THREE.CylinderGeometry(0.105, 0.105, 0.022, 26), c, x, y, z, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] }).add(new THREE.BoxGeometry(0.05, 0.014, 0.004), 0xb9c4dd, x - 0.03, y + 0.045, z + 0.013, { r: [0, 0, 0.6] });
    if (kind === 'star') b.add(star(0.15, 0.022, 0.098), c, x, y, z - 0.01);
    if (kind === 'swim') b.tor(0.1, 0.028, c, x, y, z - 0.012, { s: [1.1, 0.86, 1], seg: 24 });
    if (kind !== 'swim') b.add(new THREE.BoxGeometry(0.02, 0.022, 0.38), c, s * 0.314, y + 0.02, 0.215, { r: [0, -s * 0.3, 0] }); // over the ear
  }
  b.add(new THREE.BoxGeometry(0.08, 0.016, 0.018), c, 0, y + 0.02, z + 0.004);
  if (kind === 'swim') b.tor(0.392, 0.024, c, 0, y, 0, { r: [Math.PI / 2, 0, 0], s: [1.04, 1, 1], seg: 34 }); // the strap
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
