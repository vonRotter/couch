import * as THREE from 'three';
import { Build, lit, glass, picture } from './build.js';

// The toys. Each is one game, imagined: the child sits down with it, the room goes dark, and the toy comes alive.
//
// make(): { g: the model, live(dt, k, t): moves a little by itself; k 0..1 is how far into the imagining we are }
// at: [x, y, z] in the room; turn: which way it faces; stand: where the child sits, looking at the toy; r: how near
// you must be; top: how high its name hangs; block: what you cannot walk through, [half width, half depth] (or none);
// focus: [height, distance] for the camera when it goes in, where the usual is not good

const grp = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

/** The toy lighthouse on the window seat: its lamp turns when it is played with. */
function lighthouse() {
  const b = new Build();
  b.turn([[0.62, 0], [0.6, 0.1], [0.5, 0.24], [0.42, 0.3], [0, 0.3]], 0x8f8aa3, 0, 0, 0, { seg: 9 });
  b.cyl(0.3, 0.34, 0.24, 0xfffaf0, 0, 0.28, 0).cyl(0.27, 0.3, 0.22, 0xe8524f, 0, 0.52, 0).cyl(0.24, 0.27, 0.22, 0xfffaf0, 0, 0.74, 0).cyl(0.21, 0.24, 0.2, 0xe8524f, 0, 0.96, 0);
  b.cyl(0.32, 0.32, 0.06, 0x4a4560, 0, 1.16, 0).tor(0.3, 0.018, 0x4a4560, 0, 1.32, 0, { r: [Math.PI / 2, 0, 0] });
  b.add(new THREE.ConeGeometry(0.27, 0.26, 20), 0xe8524f, 0, 1.63, 0).sph(0.05, 0xffd23f, 0, 1.79, 0);
  b.box(0.16, 0.26, 0.05, 0x6b4630, 0, 0.3, 0.32, { round: 0.02 });
  for (const [x, z] of [[-0.42, 0.34], [0.5, 0.2], [0.36, -0.36]]) b.ico(0.12, 0xa39eb6, x, 0.16, z);
  const lamp = lit(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 18), 0xffdf7a, 0.5, 0, 1.34, 0);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 20, 1, true).rotateZ(Math.PI / 2).translate(1.7, 0, 0), new THREE.MeshBasicMaterial({ color: 0xffe79a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const turn = at(grp(beam), 0, 1.34, 0);
  return { g: grp(b.mesh(), lamp, turn), live(dt, k) { turn.rotation.y += dt * (0.6 + k); beam.material.opacity = 0.3 * k; lamp.material.emissiveIntensity = 0.5 + 2.4 * k; } };
}

/** The Sea Post's boat beside it, which used to be a bath, with the first parcel on board: Pudding Island. */
function ship() {
  const b = new Build(), tub = 0xf4f1ea, dark = 0x7a4826, brass = 0xd9a441;
  b.box(1.0, 0.1, 0.34, dark, 0, 0, 0).box(0.1, 0.17, 0.44, dark, -0.34, 0, 0).box(0.1, 0.17, 0.44, dark, 0.34, 0, 0); // the stand
  const side = [[0.3, 0], [0.42, 0.05], [0.5, 0.17], [0.55, 0.36], [0.6, 0.4], [0.585, 0.43], [0.52, 0.4], [0.47, 0.2], [0.001, 0.12]]; // (a bath, long and narrow)
  b.turn(side, tub, 0, 0.14, 0, { s: [1.35, 1, 0.66] });
  b.turn([[0.512, 0.2], [0.53, 0.2], [0.555, 0.3], [0.53, 0.3]], 0xd86a5c, 0, 0.14, 0, { s: [1.35, 1, 0.66] }); // a red stripe
  b.cyl(0.03, 0.03, 0.16, brass, -0.68, 0.54, 0).cyl(0.022, 0.022, 0.14, brass, -0.62, 0.69, 0, { r: [0, 0, Math.PI / 2] }).sph(0.045, brass, -0.68, 0.7, 0.07).sph(0.045, brass, -0.68, 0.7, -0.07); // the taps
  b.cyl(0.028, 0.034, 1.2, dark, 0.1, 0.28, 0).box(0.045, 0.045, 0.8, dark, 0.1, 1.38, 0).sph(0.045, brass, 0.1, 1.5, 0); // the mast
  b.box(0.3, 0.24, 0.26, 0xc98f55, -0.26, 0.42, 0.02, { r: [0, 0.3, 0], round: 0.015 }).box(0.31, 0.25, 0.05, 0xd8433b, -0.26, 0.415, 0.02, { r: [0, 0.3, 0], round: 0.005 }).box(0.05, 0.25, 0.27, 0xd8433b, -0.26, 0.415, 0.02, { r: [0, 0.3, 0], round: 0.005 }).sph(0.045, 0xd8433b, -0.3, 0.69, 0.03, { s: [1.3, 0.6, 0.8] }).sph(0.045, 0xd8433b, -0.21, 0.69, 0.0, { s: [1.3, 0.6, 0.8] }); // the parcel
  const sheet = picture(0.74, 0.82, (x, w, h) => { // the sail: a sheet with an envelope on it
    x.fillStyle = '#fff6e0'; x.fillRect(0, 0, w, h); x.fillStyle = '#5f8fc4'; x.fillRect(0, h * 0.86, w, h * 0.07); x.fillRect(0, h * 0.07, w, h * 0.07);
    const a = w * 0.22, c = h * 0.34, W = w * 0.56, H = h * 0.32;
    x.fillStyle = '#e9b44c'; x.fillRect(a, c, W, H); x.strokeStyle = '#7a4826'; x.lineWidth = w * 0.025; x.lineJoin = 'round'; x.strokeRect(a, c, W, H); x.beginPath(); x.moveTo(a, c); x.lineTo(a + W / 2, c + H * 0.58); x.lineTo(a + W, c); x.stroke();
  });
  sheet.material.side = THREE.DoubleSide;
  const sail = new THREE.PlaneGeometry(0.74, 0.82, 10, 6), P = sail.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, 0.14 * Math.cos(P.getX(i) * 3.6) * Math.cos(P.getY(i) * 2.9));
  sail.computeVertexNormals(); sheet.geometry = sail; sheet.castShadow = true; sheet.rotation.y = 0.5;
  const boat = grp(b.mesh(), at(sheet, 0.12, 0.96, 0.03));
  return { g: grp(boat), live(dt, k, t) { boat.rotation.z = Math.sin(t * 1.6) * 0.09 * k; boat.position.y = Math.abs(Math.sin(t * 0.8)) * 0.1 * k; sheet.scale.z = 1 + Math.sin(t * 2.3) * 0.3 * k; } };
}

/** A snow globe with a dark spire in it: Soulspire. */
function snowglobe() {
  const b = new Build();
  b.turn([[0, 0], [0.5, 0], [0.5, 0.08], [0.42, 0.14], [0.42, 0.24], [0.36, 0.28], [0, 0.28]], 0x5a3b52);
  b.turn([[0.4, 0], [0.3, 0.07], [0.12, 0.1], [0, 0.1]], 0x6d7a8c, 0, 0.28, 0);
  b.cyl(0.1, 0.16, 0.36, 0x4b4568, 0, 0.34, 0, { seg: 8 }).cyl(0.07, 0.1, 0.22, 0x59527c, 0, 0.68, 0, { seg: 8 }).cyl(0.0, 0.12, 0.24, 0x33304c, 0, 0.88, 0, { seg: 8 });
  for (const [x, z, h] of [[-0.24, 0.06, 0.16], [0.22, 0.12, 0.13], [0.16, -0.2, 0.18], [-0.12, -0.24, 0.13]]) b.cyl(0, 0.06, h, 0x3f5f58, x, 0.34, z, { seg: 7 });
  const win = lit(new THREE.SphereGeometry(0.035, 10, 8), 0xffa24a, 1.6, 0, 0.72, 0.085), fire = lit(new THREE.SphereGeometry(0.04, 10, 8), 0xffa24a, 1.6, 0.05, 0.4, 0.26);
  const n = 70, pos = new Float32Array(n * 3), v = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 0.38; pos.set([Math.cos(a) * r, 0.36 + Math.random() * 0.7, Math.sin(a) * r], i * 3); v.push(0.05 + Math.random() * 0.06); }
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.028 }));
  const ball = glass(new THREE.SphereGeometry(0.5, 28, 20), 0xcfe4ff, 0.2, 0, 0.7, 0);
  return { g: grp(b.mesh(), win, fire, snow, ball), live(dt, k, t) {
    for (let i = 0; i < n; i++) { let y = pos[i * 3 + 1] - v[i] * dt * (0.25 + 2 * k); const r2 = pos[i * 3] ** 2 + pos[i * 3 + 2] ** 2; if (y < 0.36) y = 0.68 + Math.sqrt(Math.max(0, 0.2 - r2)); pos[i * 3 + 1] = y; }
    snow.geometry.attributes.position.needsUpdate = true;
    fire.material.emissiveIntensity = win.material.emissiveIntensity = 1.5 + Math.sin(t * 9) * 0.25 + 1.5 * k;
  } };
}

/** A globe on its foot: Beanopocene. */
function globe() {
  const b = new Build();
  b.turn([[0, 0], [0.34, 0], [0.32, 0.06], [0.08, 0.1], [0.05, 0.2], [0, 0.2]], 0x8a5a32);
  b.tor(0.5, 0.025, 0xd9a441, 0, 0.72, 0, { r: [0, 0, -Math.PI / 2 - 0.4], arc: Math.PI });
  const w = new Build().sph(0.43, 0x5fb4dc, 0, 0, 0, { seg: 32 }), land = [0x8ccf6a, 0xe6cf8a, 0x6fbf73, 0xf2f2ea];
  const spots = [[0.5, 0.3, 0.2], [0.7, 0.9, 0.22], [0.1, 1.9, 0.24], [-0.4, 2.3, 0.18], [0.35, 3.3, 0.23], [-0.3, 3.9, 0.17], [0.2, 4.9, 0.2], [-0.5, 5.5, 0.16], [-0.1, 0.6, 0.15], [0.65, 4.2, 0.17]];
  spots.forEach(([lat, lon, r], i) => w.sph(r, land[i % 3], Math.cos(lat) * Math.cos(lon) * 0.335, Math.sin(lat) * 0.335, Math.cos(lat) * Math.sin(lon) * 0.335, { seg: 12, s: [0.95, 0.95, 0.95] }));
  w.sph(0.16, land[3], 0, 0.3, 0, { s: [1, 0.92, 1] }).sph(0.16, land[3], 0, -0.3, 0, { s: [1, 0.92, 1] });
  for (const [lat, lon] of [[0.45, 0.4], [0.25, 1.9], [0.3, 3.3]]) for (const d of [-0.1, 0.06, 0.2]) w.cyl(0, 0.045, 0.07, 0xe8524f, Math.cos(lat + d / 2) * Math.cos(lon + d) * 0.5, Math.sin(lat + d / 2) * 0.5 - 0.03, Math.cos(lat + d / 2) * Math.sin(lon + d) * 0.5, { seg: 5 });
  const ball = w.mesh(), tilt = at(grp(ball), 0, 0.72, 0);
  tilt.rotation.z = -0.4;
  return { g: grp(b.mesh(), tilt), live(dt, k) { ball.rotation.y += dt * (0.12 + 1.6 * k); } };
}

/** A box of stones and crystals: Crystal Caves. */
function crystals() {
  const b = new Build();
  b.box(1.1, 0.12, 0.78, 0x9a6440, 0, 0, 0).box(1.1, 0.3, 0.07, 0xb87a48, 0, 0, 0.37).box(0.07, 0.3, 0.78, 0xb87a48, -0.53, 0, 0).box(0.07, 0.3, 0.78, 0xb87a48, 0.53, 0, 0);
  b.box(1.1, 0.72, 0.07, 0xb87a48, 0, 0.26, -0.42, { r: [-0.35, 0, 0] });
  b.box(0.05, 0.16, 0.66, 0x9a6440, -0.16, 0.12, 0).box(0.05, 0.16, 0.66, 0x9a6440, 0.2, 0.12, 0);
  const col = [0x7fd8e8, 0xc58bf0, 0xf58ab8, 0x8ee0a0, 0xffcf5a], gems = [];
  for (const [i, x, z, h] of [[0, -0.34, 0.05, 0.52], [1, 0.02, -0.06, 0.62], [2, 0.36, 0.06, 0.46]]) {
    b.ico(0.15, 0x8f8aa3, x, 0.18, z, { s: [1.05, 0.7, 1.05] });
    const geo = new Build();
    for (const [dx, dz, rz, rx, s] of [[0, 0, 0, 0, 1], [0.08, 0.03, -0.45, 0.1, 0.68], [-0.08, 0.02, 0.5, 0, 0.6], [0.01, 0.08, 0, 0.5, 0.55]]) geo.add(new THREE.CylinderGeometry(0.0, 0.055 * s + 0.018, h * s, 6), 0xffffff, dx, h * s * 0.4, dz, { r: [rx, 0, rz] });
    const m = geo.mesh();
    m.material = new THREE.MeshStandardMaterial({ color: col[i], emissive: col[i], emissiveIntensity: 0.25, roughness: 0.2, flatShading: true });
    m.position.set(x, 0.2, z);
    gems.push(m);
  }
  for (const [x, z, c] of [[-0.4, 0.24, 3], [-0.24, -0.2, 4], [0.06, 0.24, 0], [0.42, -0.2, 1], [0.3, 0.26, 3]]) b.ico(0.06, col[c], x, 0.17, z);
  return { g: grp(b.mesh(), ...gems), live(dt, k, t) { gems.forEach((m, i) => { m.material.emissiveIntensity = 0.25 + 0.08 * Math.sin(t * 1.3 + i * 2) + 1.3 * k; }); } };
}

/** The pillow fort in the corner: Pillow Keep. */
function fort() {
  const b = new Build(), red = 0xd86a5c, blue = 0x5f8fc4, cream = 0xf4e3c4;
  const cushion = (w, h, d, c, x, y, z, r) => b.box(w, h, d, c, x, y, z, { r, round: 0.13 });
  cushion(0.42, 1.25, 1.5, blue, -1.45, 0, -0.1, [0, 0, -0.06]);
  cushion(0.42, 1.25, 1.5, blue, 1.45, 0, -0.1, [0, 0, 0.06]);
  cushion(1.3, 1.2, 0.4, red, -0.68, 0, -0.95, [0.05, 0, 0]); cushion(1.3, 1.2, 0.4, red, 0.68, 0, -0.95, [0.05, 0, 0]);
  cushion(0.82, 0.36, 0.6, cream, -1.0, 0, 0.86, [0, 0.35, 0]); cushion(0.7, 0.32, 0.56, 0xe9b44c, 1.05, 0, 0.92, [0, -0.3, 0]); cushion(0.66, 0.3, 0.5, red, 1.0, 0.31, 0.88, [0, 0.2, 0.05]);
  // the blanket roof, sagging between the cushions, with a checked pattern
  const n = 18, m = 12, blanket = new THREE.PlaneGeometry(3.7, 2.35, n, m).toNonIndexed();
  const p = blanket.attributes.position, col = new Float32Array(p.count * 3), A = new THREE.Color(0xf4e3c4), B = new THREE.Color(0xe08a5c), C = new THREE.Color(0xc4573f);
  for (let i = 0; i < p.count; i += 6) { // (two triangles are one square of the pattern)
    let cx = 0, cy = 0;
    for (let j = 0; j < 6; j++) { cx += p.getX(i + j) / 6; cy += p.getY(i + j) / 6; }
    const c = (Math.floor((cx + 5) / 0.41) % 2) + (Math.floor((cy + 5) / 0.39) % 2) === 0 ? A : (Math.floor((cx + 5) / 0.41) % 2) && (Math.floor((cy + 5) / 0.39) % 2) ? C : B;
    for (let j = 0; j < 6; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), e = Math.max(0, Math.abs(x) - 1.6), f = Math.max(0, z - 0.72), bk = Math.max(0, -z - 0.85);
    const y = 1.36 + 0.34 * Math.exp(-(x * x) * 1.6 - (z + 0.1) ** 2 * 0.7) + 0.05 * Math.cos(x * 5) * (z > 0 ? 1 : 0.4) - e * 3 - f * 0.55 - bk * 2.2;
    p.setXYZ(i, x, Math.max(0.25, y), z - 0.1);
  }
  blanket.setAttribute('color', new THREE.BufferAttribute(col, 3));
  blanket.computeVertexNormals();
  const roof = new THREE.Mesh(blanket, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  roof.castShadow = roof.receiveShadow = true;
  b.box(2.4, 0.08, 1.7, 0x8a6fb0, 0, 0, 0, { round: 0.04 });
  b.cyl(0.03, 0.03, 0.9, 0x9a6440, 0, 1.62, -0.1).cyl(0.11, 0.12, 0.05, 0x4a4560, -0.35, 0.12, 0.1).cyl(0.03, 0.11, 0.08, 0x4a4560, -0.35, 0.32, 0.1);
  const flag = new Build().box(0.5, 0.3, 0.03, 0xe9b44c, 0.26, 0, 0, { round: 0.012 }).mesh(), light = lit(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 12), 0xffb24a, 1.2, -0.35, 0.245, 0.1);
  const lamp = new THREE.PointLight(0xffb45a, 3, 4, 1.6);
  lamp.position.set(-0.3, 0.7, 0.2);
  return { g: grp(b.mesh(), roof, at(flag, 0, 2.18, -0.1), light, lamp), live(dt, k, t) { flag.rotation.y = Math.sin(t * 1.7) * (0.1 + 0.3 * k); lamp.intensity = 3 + 7 * k + Math.sin(t * 7) * 0.2; light.material.emissiveIntensity = 1.2 + 2 * k; } };
}

/** A castle of blocks and two knights: Knights & Builders. */
function castle() {
  const b = new Build(), c = [0xe9b44c, 0xd86a5c, 0x5f8fc4, 0x7dbb77, 0xf4e3c4];
  const blk = (x, y, z, i, w = 0.36, h = 0.3, d = 0.36, r = 0) => b.box(w, h, d, c[i % 5], x, y, z, { r: [0, r, 0], round: 0.035 });
  for (const [k, x] of [-0.72, 0.72].entries()) {
    for (let i = 0; i < 3; i++) blk(x, i * 0.3, -0.1, i + k * 2, 0.42, 0.3, 0.42, (i - 1) * 0.06);
    b.cyl(0.0, 0.32, 0.36, c[1 + k], x, 0.9, -0.1, { seg: 4, r: [0, Math.PI / 4, 0] });
  }
  for (const [x, i] of [[-0.36, 4], [0.36, 0]]) { blk(x, 0, -0.1, i, 0.3, 0.3, 0.3); }
  blk(0, 0.3, -0.1, 3, 1.02, 0.18, 0.3);
  for (const x of [-0.36, 0, 0.36]) blk(x, 0.48, -0.1, 2, 0.18, 0.16, 0.26);
  blk(-1.15, 0, 0.42, 1, 0.3, 0.3, 0.3, 0.5); blk(1.12, 0, 0.5, 2, 0.34, 0.26, 0.3, -0.4);
  const knight = (tunic, x, r) => at(new Build().cyl(0.1, 0.13, 0.26, tunic).sph(0.1, 0xffdcc4, 0, 0.34, 0).add(new THREE.SphereGeometry(0.115, 16, 10, 0, 6.3, 0, 1.6), 0xb8bccb, 0, 0.35, 0).box(0.03, 0.34, 0.03, 0xd9dce6, 0.15, 0.16, 0.05, { r: [0.4, 0, 0], round: 0.01 }).cyl(0.09, 0.09, 0.03, 0xf4e3c4, -0.14, 0.12, 0.05, { r: [Math.PI / 2, 0, 0] }).mesh(), x, 0, r);
  const A = knight(0x5f8fc4, -0.3, 0.55), B = knight(0xd86a5c, 0.35, 0.6);
  A.rotation.y = 1.2; B.rotation.y = -1.2;
  return { g: grp(b.mesh(), A, B), live(dt, k, t) { A.position.y = Math.abs(Math.sin(t * 6)) * 0.12 * k; B.position.y = Math.abs(Math.sin(t * 6 + 1.4)) * 0.12 * k; A.position.x = -0.3 + Math.sin(t * 3) * 0.08 * k; B.position.x = 0.35 - Math.sin(t * 3) * 0.08 * k; } };
}

/** Tin robots on a squared play mat: Bean Brigade. */
function robots() {
  const mat = picture(2.3, 1.9, (x, w, h) => {
    x.fillStyle = '#7fb27a'; x.fillRect(0, 0, w, h);
    const s = w / 6;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { if ((i + j) % 2) { x.fillStyle = '#8fc089'; x.fillRect(i * s, j * s, s, s); } }
    x.fillStyle = '#c9c2b4'; x.fillRect(s * 2, 0, s, h); x.strokeStyle = '#fff6e0'; x.setLineDash([s * 0.2, s * 0.18]); x.lineWidth = s * 0.06; x.beginPath(); x.moveTo(s * 2.5, 0); x.lineTo(s * 2.5, h); x.stroke();
    x.fillStyle = '#6cb2d6'; x.beginPath(); x.ellipse(s * 4.9, s * 3.9, s * 0.95, s * 0.7, 0, 0, 7); x.fill();
  });
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.012; mat.receiveShadow = true;
  const b = new Build();
  for (const [x, z, c] of [[-0.95, -0.7, 0xe9b44c], [-0.95, 0.1, 0xd86a5c], [0.4, -0.75, 0x5f8fc4]]) b.box(0.28, 0.24, 0.28, 0xf4e3c4, x, 0, z, { round: 0.03 }).cyl(0, 0.24, 0.18, c, x, 0.24, z, { seg: 4, r: [0, Math.PI / 4, 0] });
  const robot = (c, d) => {
    const body = new Build().box(0.34, 0.3, 0.26, c, 0, 0.24, 0).box(0.24, 0.17, 0.2, 0xd5d9e2, 0, 0.56, 0).cyl(0.02, 0.02, 0.1, 0x8d93a5, 0, 0.72, 0).sph(0.035, 0xff5d73, 0, 0.84, 0)
      .box(0.1, 0.26, 0.12, 0x8d93a5, -0.1, 0, 0).box(0.1, 0.26, 0.12, 0x8d93a5, 0.1, 0, 0).box(0.09, 0.26, 0.1, d, -0.24, 0.26, 0.04).box(0.09, 0.09, 0.34, d, 0.25, 0.4, 0.12).cyl(0.06, 0.06, 0.02, 0xfff6e0, 0, 0.36, 0.13, { r: [Math.PI / 2, 0, 0] });
    const eye = lit(new THREE.BoxGeometry(0.16, 0.05, 0.02), 0x9ff0ff, 0.8, 0, 0.65, 0.105);
    return Object.assign(grp(body.mesh(), eye), { eye });
  };
  const R = [at(robot(0x5f8fc4, 0x436c9a), -0.45, 0, 0.35), at(robot(0xe9b44c, 0xc08a2c), 0.15, 0, 0.55), at(robot(0x7dbb77, 0x568f52), -0.2, 0, -0.25)];
  const bug = new Build().sph(0.17, 0x8d5bb0, 0, 0.16, 0, { s: [1, 0.75, 1.2] }).sph(0.1, 0x6f4391, 0, 0.17, 0.2).sph(0.03, 0xffffff, -0.05, 0.23, 0.27).sph(0.03, 0xffffff, 0.05, 0.23, 0.27).mesh();
  at(bug, 0.85, 0, 0.15); bug.rotation.y = -1.4;
  R[0].rotation.y = 1.3; R[1].rotation.y = 1.7; R[2].rotation.y = 1.1;
  return { g: grp(mat, b.mesh(), ...R, bug), live(dt, k, t) { R.forEach((r, i) => { r.rotation.z = Math.sin(t * 5 + i * 2) * 0.09 * k; r.position.y = Math.max(0, Math.sin(t * 5 + i * 2)) * 0.06 * k; r.eye.material.emissiveIntensity = 0.8 + 2 * k; }); bug.position.x = 0.85 + Math.sin(t * 7) * 0.04 * k; bug.position.y = Math.abs(Math.sin(t * 4)) * 0.1 * k; } };
}

/** Wind-up grumbles marching over books and a ruler, to a little door: Grumble Guides. */
function marchers() {
  const b = new Build(), ruler = new Build();
  const book = (x, y, c, w, r) => b.box(w, 0.14, 0.52, c, x, y, 0, { r: [0, r, 0], round: 0.02 }).box(w - 0.05, 0.1, 0.5, 0xfff6e0, x + 0.035, y + 0.02, 0.015, { r: [0, r, 0], round: 0.01 });
  book(-0.6, 0, 0x5f8fc4, 0.72, 0.05); book(-0.62, 0.14, 0xd86a5c, 0.68, -0.07); book(-0.6, 0.28, 0x7dbb77, 0.64, 0.03);
  book(0.6, 0, 0xe9b44c, 0.74, -0.04); book(0.62, 0.14, 0x8a6fb0, 0.68, 0.06);
  const T = Math.atan2(-0.14, 0.66); // (the ruler lies on the edges of both piles)
  ruler.box(0.98, 0.02, 0.2, 0xf4d98a, 0, 0, 0, { round: 0.005 });
  for (let i = 0; i < 12; i++) ruler.box(0.008, 0.004, i % 4 ? 0.05 : 0.09, 0x6b4a2c, -0.44 + i * 0.08, 0.02, 0.07 - (i % 4 ? 0 : 0.02), { round: 0 });
  const R = at(ruler.mesh(), 0, 0.365, 0); R.rotation.z = T;
  // the door home
  b.box(0.06, 0.36, 0.3, 0x9a6440, 0.86, 0.28, -0.0, { round: 0.02 }).cyl(0.15, 0.15, 0.06, 0x9a6440, 0.86, 0.64, 0, { r: [0, 0, Math.PI / 2], seg: 20 });
  const light = lit(new THREE.BoxGeometry(0.02, 0.28, 0.2), 0xffc66a, 0.9, 0.825, 0.43, 0);
  const grumble = (c) => {
    const g = new Build().sph(0.095, c, 0, 0.12, 0, { s: [1, 1.08, 0.95] }).sph(0.032, 0xffffff, 0.07, 0.155, 0.036).sph(0.032, 0xffffff, 0.07, 0.155, -0.036).sph(0.016, 0x2b2340, 0.098, 0.155, 0.034).sph(0.016, 0x2b2340, 0.098, 0.155, -0.034)
      .sph(0.035, 0x4a3a78, 0.015, 0.02, 0.05, { s: [1.3, 0.7, 0.8] }).sph(0.035, 0x4a3a78, 0.015, 0.02, -0.05, { s: [1.3, 0.7, 0.8] }).cyl(0.009, 0.009, 0.08, 0xd9a441, -0.12, 0.13, 0, { r: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) g.add(new THREE.ConeGeometry(0.022, 0.06, 8), 0xfff0d8, 0, 0.225, s * 0.045, { r: [s * 0.4, 0, 0] });
    const key = at(new Build().tor(0.03, 0.01, 0xd9a441, 0, 0.032, 0).tor(0.03, 0.01, 0xd9a441, 0, -0.032, 0).mesh(), -0.165, 0.13, 0); // (it turns while they march)
    key.rotation.y = Math.PI / 2;
    return Object.assign(grp(g.mesh(), key), { key });
  };
  const G = [0x7b6cf6, 0x9b72dc, 0x6a8cf0, 0x8f5fd0].map(grumble), X0 = -0.86, X1 = 0.82;
  const high = (x) => (x < -0.36 ? 0.42 : x > 0.36 ? 0.28 : THREE.MathUtils.lerp(0.445, 0.305, (x + 0.36) / 0.72));
  let way = 0;
  const walk = (k, t) => G.forEach((g, i) => {
    const u = (way + 0.1 + i * 0.25) % 1, x = X0 + (X1 - X0) * u;
    g.position.set(x, high(x) + Math.abs(Math.sin(t * 9 + i)) * 0.025 * k, 0);
    g.rotation.z = Math.sin(t * 9 + i) * 0.14 * k; g.key.rotation.x = t * 5 * k;
    g.scale.setScalar(Math.max(0.01, Math.min(1, u * 12, (1 - u) * 12))); // (in at the door, and out at the far end)
  });
  walk(0, 0);
  return { g: grp(b.mesh(), R, light, ...G), live(dt, k, t) { way += dt * 0.13 * k; walk(k, t); light.material.emissiveIntensity = 0.9 + 1.5 * k; } };
}

/** An island of clay on a tray, with a farm and a boat: the island. */
function island() {
  const b = new Build();
  b.turn([[0, 0], [1.02, 0], [1.08, 0.1], [1.0, 0.1], [0.98, 0.05], [0, 0.05]], 0xb87a48, 0, 0, 0, { seg: 40 });
  b.cyl(0.98, 0.98, 0.03, 0x6cb8dc, 0, 0.05, 0, { seg: 40 });
  b.turn([[0, 0], [0.76, 0], [0.7, 0.07], [0, 0.09]], 0xf0dca4, 0, 0.06, 0).turn([[0, 0], [0.6, 0], [0.56, 0.08], [0.3, 0.13], [0, 0.14]], 0x8ccf6a, -0.02, 0.12, -0.03);
  b.box(0.26, 0.16, 0.22, 0xfff3dc, -0.16, 0.24, -0.16, { round: 0.02 }).cyl(0, 0.24, 0.17, 0xe8524f, -0.16, 0.4, -0.16, { seg: 4, r: [0, Math.PI / 4, 0] }).box(0.07, 0.1, 0.02, 0x7a4826, -0.16, 0.24, -0.045, { round: 0.005 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { if (!j) b.box(0.42, 0.03, 0.075, 0x8a5a32, 0.24, 0.23, 0.02 + i * 0.11, { round: 0.012 }); b.sph(0.03, [0xff8c42, 0xe8524f, 0xffd23f][i], 0.09 + j * 0.1, 0.28, 0.02 + i * 0.11, { seg: 8 }); }
  for (const [x, z, s] of [[-0.44, 0.02, 1], [-0.36, 0.24, 0.8], [0.2, -0.36, 1.1], [0.42, -0.2, 0.85], [-0.08, 0.36, 0.75]]) b.cyl(0.025, 0.03, 0.14 * s, 0x8a5a32, x, 0.2, z).sph(0.12 * s, 0x58a85a, x, 0.2 + 0.23 * s, z, { seg: 12 });
  b.box(0.12, 0.03, 0.34, 0x9a6440, 0.12, 0.13, 0.74, { round: 0.01 });
  const boat = new Build().sph(0.11, 0xd86a5c, 0, 0, 0, { s: [1.5, 0.55, 0.75], seg: 12 }).cyl(0.01, 0.01, 0.22, 0x7a4826, 0, 0.02, 0).add(new THREE.ConeGeometry(0.1, 0.2, 3), 0xfff3dc, 0.02, 0.15, 0, { s: [1, 1, 0.2] }).mesh(), way = grp(at(boat, 0.86, 0.11, 0));
  boat.rotation.y = Math.PI / 2;
  return { g: grp(b.mesh(), way), live(dt, k, t) { way.rotation.y -= dt * (0.05 + 0.6 * k); boat.rotation.x = Math.sin(t * 2) * 0.08; } };
}

/** A rocket ready for take-off: Starhop. */
function rocket() {
  const b = new Build();
  b.turn([[0.0, 0.0], [0.2, 0.0], [0.29, 0.25], [0.31, 0.55], [0.245, 0.93], [0, 0.93]], 0xf4f1ea, 0, 0.26, 0).turn([[0.25, 0], [0.19, 0.16], [0.09, 0.31], [0, 0.38]], 0xe8524f, 0, 1.17, 0);
  b.tor(0.3, 0.03, 0xe8524f, 0, 0.62, 0, { r: [Math.PI / 2, 0, 0] }).tor(0.13, 0.032, 0xd9a441, 0, 0.9, 0.275, { r: [-0.18, 0, 0] });
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; b.box(0.36, 0.42, 0.06, 0xe8524f, Math.cos(a) * 0.33, 0.06, Math.sin(a) * 0.33, { r: [0, -a, 0.35], round: 0.03 }); }
  b.cyl(0.13, 0.19, 0.12, 0x5b5670, 0, 0.16, 0);
  const win = lit(new THREE.SphereGeometry(0.115, 18, 12), 0x8fd8ff, 0.6, 0, 0.9, 0.255), flame = lit(new THREE.ConeGeometry(0.14, 0.5, 14).rotateX(Math.PI), 0xffa23a, 2.6, 0, -0.08, 0);
  win.scale.z = 0.5;
  const g = grp(b.mesh(), win, flame), out = grp(g);
  return { g: out, live(dt, k, t) { g.position.y = Math.max(0, k - 0.35) ** 2 * 1.6; flame.visible = k > 0.25; flame.scale.set(1, 0.7 + Math.sin(t * 30) * 0.2 + k * 0.5, 1); g.rotation.z = Math.sin(t * 22) * 0.012 * k; win.material.emissiveIntensity = 0.6 + k; } };
}

/** A moon of grey clay with a dome and little turrets: Foothold. */
function moonbase() {
  const b = new Build();
  b.turn([[0, 0], [0.98, 0], [0.92, 0.1], [0.5, 0.16], [0, 0.17]], 0xa9a6b4, 0, 0, 0, { seg: 22 });
  for (const [x, z, r] of [[-0.55, 0.42, 0.17], [0.3, 0.6, 0.12], [0.62, -0.32, 0.15], [-0.35, -0.6, 0.12]]) b.tor(r, 0.035, 0x96929f, x, 0.13, z, { r: [Math.PI / 2, 0, 0] });
  b.cyl(0.38, 0.4, 0.08, 0xf0ece2, 0, 0.15, 0).cyl(0.07, 0.09, 0.2, 0xe9b44c, -0.08, 0.22, 0.02).cyl(0.06, 0.06, 0.13, 0xf4f1ea, 0.12, 0.22, 0.1).sph(0.07, 0x6fbf73, 0.12, 0.27, -0.13, { seg: 10 }).cyl(0.06, 0.06, 0.4, 0xd5d9e2, 0.52, 0.17, 0.08, { r: [0, 0, 0] }).sph(0.06, 0xe8524f, 0.52, 0.6, 0.08);
  const T = [[-0.62, -0.12], [0.02, 0.66], [0.3, -0.58]].map(([x, z]) => at(new Build().cyl(0.09, 0.12, 0.14, 0x5f8fc4).box(0.16, 0.12, 0.18, 0xd5d9e2, 0, 0.14, 0, { round: 0.03 }).cyl(0.025, 0.025, 0.24, 0x5b5670, 0, 0.08, 0.14, { r: [Math.PI / 2, 0, 0] }).mesh(), x, 0.13, z));
  const dome = glass(new THREE.SphereGeometry(0.36, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0xaeeaff, 0.34, 0, 0.23, 0), lampM = lit(new THREE.SphereGeometry(0.04, 10, 8), 0xffd98a, 1.4, 0, 0.42, 0);
  return { g: grp(b.mesh(), ...T, lampM, dome), live(dt, k, t) { T.forEach((x, i) => { x.rotation.y = i * 2 + Math.sin(t * (0.5 + 2 * k) + i * 2) * 1.1; }); lampM.material.emissiveIntensity = 1.4 + 2 * k; } };
}

/** Three little spaceships on a stand: Tachyon. */
function ships() {
  const b = new Build();
  b.cyl(0.5, 0.54, 0.1, 0x3a3560, 0, 0, 0);
  const one = (c, d, s) => new Build().box(0.2 * s, 0.14 * s, 0.66 * s, 0xe8e6f2, 0, -0.07 * s, 0, { round: 0.06 }).box(0.86 * s, 0.04 * s, 0.26 * s, c, 0, -0.02, -0.12 * s, { round: 0.02 }).box(0.05 * s, 0.14 * s, 0.3 * s, d, -0.42 * s, -0.07 * s, -0.12 * s, { round: 0.02 }).box(0.05 * s, 0.14 * s, 0.3 * s, d, 0.42 * s, -0.07 * s, -0.12 * s, { round: 0.02 }).sph(0.08 * s, 0x6cc6ee, 0, 0.07 * s, 0.1 * s, { s: [1, 0.8, 1.6] }).mesh();
  const S = [[0, 1.0, 0.12, one(0x5b7be0, 0x3d56b0, 1)], [-0.42, 0.66, -0.2, one(0xe9b44c, 0xc08a2c, 0.68)], [0.42, 0.62, -0.14, one(0x55c0a4, 0x2f8f76, 0.68)]];
  for (const [x, y, z] of S) b.cyl(0.014, 0.014, y - 0.1, 0xb8bccb, x * 0.72, 0.08, z * 0.8, { seg: 8, r: [z * 0.2, 0, -x * 0.28] });
  const M = S.map(([x, y, z, m]) => { m.rotation.set(-0.12, 0.35, 0); return at(m, x, y, z); });
  return { g: grp(b.mesh(), ...M), live(dt, k, t) { M.forEach((m, i) => { m.rotation.z = Math.sin(t * 1.8 + i * 1.3) * (0.05 + 0.35 * k); m.position.y = S[i][1] + Math.sin(t * 2.2 + i) * (0.01 + 0.06 * k); }); } };
}

/** A picture on the floor that has lost its colours, and what it takes to paint them back: Starlite. */
function paints() {
  const W = 2.0, H = 1.25, b = new Build(), pots = [[-0.62, -0.86, 0xff3da5], [0.02, -0.9, 0x2fa8f0], [0.64, -0.84, 0xffc21f]];
  b.box(W + 0.1, 0.018, H + 0.1, 0xfffaf0, 0, 0, 0, { round: 0 });
  for (const [x, z, c] of pots) {
    b.cyl(0.2, 0.18, 0.3, 0xd9dce6, x, 0, z).tor(0.2, 0.018, 0xb4b9c9, x, 0.3, z, { r: [Math.PI / 2, 0, 0] }).cyl(0.186, 0.186, 0.02, c, x, 0.288, z).cyl(0.203, 0.197, 0.13, c, x, 0.09, z);
    b.sph(0.045, c, x + 0.12, 0.27, z + 0.165, { s: [1, 1.7, 0.5] }).sph(0.035, c, x + 0.05, 0.26, z + 0.195, { s: [1, 2.2, 0.5] }); // (it ran over)
  }
  for (const [x, z, r, c] of [[-1.16, 0.3, 0.1, 0x2fa8f0], [-1.24, 0.12, 0.05, 0x2fa8f0], [1.18, -0.3, 0.12, 0xff3da5], [1.3, -0.12, 0.05, 0xff3da5], [0.4, 0.74, 0.07, 0xffc21f]]) b.sph(r, c, x, 0.004, z, { s: [1, 0.12, 0.85] });
  // the same picture twice: grey, and as it should be; the colours are let through where it is painted
  const scene = (x, w, h, C) => {
    const hill = (y, a, f, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 6) x.lineTo(i, h * y + Math.sin(i / f) * a); x.lineTo(w, h); x.fill(); };
    x.fillStyle = C[0]; x.fillRect(0, 0, w, h);
    x.fillStyle = C[1]; x.beginPath(); x.arc(w * 0.8, h * 0.22, h * 0.12, 0, 7); x.fill();
    for (let i = 0; i < 4; i++) { x.strokeStyle = C[2 + i]; x.lineWidth = h * 0.035; x.beginPath(); x.arc(w * 0.42, h * 0.72, h * (0.56 - i * 0.034), Math.PI, 0); x.stroke(); }
    hill(0.62, h * 0.04, w * 0.09, C[6]); hill(0.78, h * 0.035, w * 0.13, C[7]);
    x.fillStyle = C[8]; x.fillRect(w * 0.13, h * 0.52, w * 0.13, h * 0.2); x.fillStyle = C[2]; x.beginPath(); x.moveTo(w * 0.1, h * 0.53); x.lineTo(w * 0.195, h * 0.36); x.lineTo(w * 0.29, h * 0.53); x.fill();
    x.fillStyle = C[9]; x.fillRect(w * 0.175, h * 0.6, w * 0.04, h * 0.12);
    for (let i = 0; i < 9; i++) { x.fillStyle = C[1 + (i % 5)]; x.beginPath(); x.arc(w * (0.36 + i * 0.066), h * (0.86 + (i % 3) * 0.035), h * 0.028, 0, 7); x.fill(); }
  };
  const page = (C) => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; scene(c.getContext('2d'), 512, 320, C); return c; };
  const grey = page(['#d9d8de', '#eceaee', '#a9a7b1', '#b9b7c0', '#c6c4cc', '#d0ced6', '#bab8c2', '#a5a3ae', '#e4e2e8', '#8e8c98']), full = page(['#9fdcf7', '#ffd23f', '#ff4f7b', '#ff9f3a', '#ffe066', '#7ad36a', '#8fd672', '#4fb85c', '#fff3df', '#8a5fc4']);
  const blots = [[0.2, 0.55, 0.17, 0], [0.33, 0.3, 0.1, 0.05], [0.8, 0.24, 0.12, 0.25], [0.55, 0.85, 0.12, 0.4], [0.62, 0.45, 0.14, 0.5], [0.1, 0.1, 0.1, 0.6], [0.93, 0.7, 0.1, 0.65], [0.45, 0.6, 0.12, 0.72]];
  let last = -1;
  const pic = picture(W, H, () => {}, { px: 256 }), cv = pic.material.map.image, x = cv.getContext('2d');
  const draw = (k) => {
    if (Math.abs(k - last) < 0.01) return;
    last = k;
    x.drawImage(grey, 0, 0, cv.width, cv.height);
    x.save(); x.beginPath();
    for (const [u, v, r, from] of blots) {
      const q = r + Math.max(0, k - from) * 0.75;
      if (from > k && from > 0.1) continue;
      for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, R = q * cv.width * (0.86 + 0.16 * Math.sin(a * 7 + u * 20) + 0.08 * Math.sin(a * 11 + v * 9)); x[i ? 'lineTo' : 'moveTo'](u * cv.width + Math.cos(a) * R, v * cv.height + Math.sin(a) * R); }
      x.closePath();
    }
    x.clip(); x.drawImage(full, 0, 0, cv.width, cv.height); x.restore();
    pic.material.map.needsUpdate = true;
  };
  draw(0);
  pic.rotation.x = -Math.PI / 2; pic.position.y = 0.022; pic.receiveShadow = true;
  // the brush (its tip at 0), at rest on the picture, and painting by itself when we play
  const brush = new Build().cyl(0.03, 0.045, 0.85, 0xc98a4f, 0, 0.3, 0).sph(0.045, 0xc98a4f, 0, 1.15, 0).cyl(0.062, 0.07, 0.14, 0xb8bccb, 0, 0.18, 0).turn([[0, 0], [0.035, 0.03], [0.075, 0.1], [0.068, 0.2]], 0xff3da5, 0, 0, 0).mesh();
  const all = at(grp(b.mesh(), pic, at(brush, -0.1, 0.09, 0.2)), 0, 0, 0.2); // (the pots stand behind it)
  return { g: grp(all), live(dt, k, t) {
    draw(k);
    brush.position.set(-0.1 + Math.sin(t * 3.1) * 0.62 * k, 0.09 - 0.05 * k, 0.2 + Math.sin(t * 5.3) * 0.36 * k);
    brush.rotation.set(0.35 * k, 0, -1.5 + 0.95 * k + Math.sin(t * 3.1) * 0.15 * k);
  } };
}

/** Small wooden cars on a board, a gift from a friend's house: Tenning. */
function woodcars() {
  const b = new Build();
  b.box(1.5, 0.08, 1.0, 0xe0b880, 0, 0, 0).box(1.1, 0.02, 0.09, 0xc99a5e, 0, 0.075, 0, { round: 0 }).box(0.09, 0.02, 0.8, 0xc99a5e, 0.1, 0.075, 0, { round: 0 });
  const car = (c, x, z, r) => { const m = new Build().box(0.38, 0.12, 0.2, c, 0, 0.05, 0, { round: 0.05 }).box(0.19, 0.1, 0.17, 0xf0d9ae, -0.02, 0.16, 0, { round: 0.04 }); for (const [i, j] of [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]]) m.cyl(0.055, 0.055, 0.05, 0x7a4826, i, 0.03, j, { r: [Math.PI / 2, 0, 0], seg: 14 }); const o = at(m.mesh(), x, 0.08, z); o.rotation.y = r; return o; };
  const C = [car(0xb8332a, -0.4, 0, 0), car(0x4f7a5a, 0.1, 0.3, 1.57), car(0xd9a441, 0.52, -0.02, 0.2)];
  return { g: grp(b.mesh(), ...C), live(dt, k, t) { C[0].position.x = -0.4 + Math.sin(t * 2) * 0.16 * k; C[1].position.z = 0.26 + Math.sin(t * 2.4) * 0.1 * k; } };
}

/** The aquarium: go close enough, and you are in it. */
function aquarium() {
  const b = new Build(), W = 2.7, H = 1.25, D = 0.95;
  b.box(W + 0.2, 0.85, D + 0.15, 0x9a6440, 0, 0, 0, { round: 0.05 }).box(W / 2 - 0.1, 0.66, 0.04, 0xb87a48, -W / 4, 0.1, D / 2 + 0.07).box(W / 2 - 0.1, 0.66, 0.04, 0xb87a48, W / 4, 0.1, D / 2 + 0.07).sph(0.04, 0xf4e3c4, -0.12, 0.46, D / 2 + 0.11).sph(0.04, 0xf4e3c4, 0.12, 0.46, D / 2 + 0.11);
  b.box(W, 0.07, D, 0x3f3c55, 0, 0.85, 0).box(W, 0.12, D, 0x3f3c55, 0, 0.85 + H, 0);
  b.box(W - 0.1, 0.14, D - 0.1, 0xf0dca4, 0, 0.9, 0).ico(0.24, 0x8f8aa3, -0.7, 1.08, -0.1).ico(0.17, 0xa39eb6, -0.44, 1.04, 0.1).tor(0.2, 0.08, 0xb87a48, 0.55, 1.05, -0.08, { arc: Math.PI, seg: 14 });
  for (const [x, z, c] of [[0.95, 0, 0xf58ab8], [1.1, -0.15, 0xffb35a]]) for (let i = 0; i < 4; i++) b.cyl(0.03, 0.045, 0.22, c, x + Math.cos(i * 1.6) * 0.07, 1.0, z + Math.sin(i * 1.6) * 0.07, { r: [Math.sin(i * 1.6) * 0.5, 0, -Math.cos(i * 1.6) * 0.5], seg: 8 });
  const weeds = [-1.1, -0.95, 0.2, 0.32].map((x, i) => at(new Build().cyl(0.0, 0.045, 0.55 + (i % 2) * 0.2, i % 2 ? 0x4fa36a : 0x6fc07a, 0, 0, 0, { seg: 6 }).mesh(), x, 1.0, (i % 2) * 0.2 - 0.15));
  const water = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, H - 0.12, D - 0.06), new THREE.MeshStandardMaterial({ color: 0x3fa6d4, emissive: 0x1f86bd, emissiveIntensity: 0.4, transparent: true, opacity: 0.34, depthWrite: false }));
  water.position.set(0, 0.92 + H / 2, 0); water.renderOrder = 1;
  const back = lit(new THREE.PlaneGeometry(W - 0.08, H - 0.1), 0x3f9fcf, 0.5, 0, 0.92 + H / 2, -D / 2 + 0.05);
  const F = [[0xff8c42, 0.45, 0.9, 0.1], [0xffd23f, 0.32, 0.55, 0.2], [0xf58ab8, 0.38, 0.3, -0.1], [0xff8c42, 0.28, 0.72, -0.2], [0x7d8cf0, 0.5, 0.45, 0.0]].map(([c, v, y, z], i) => {
    const m = new Build().sph(0.09, c, 0, 0, 0, { s: [1.5, 1, 0.55], seg: 14 }).add(new THREE.ConeGeometry(0.08, 0.13, 4), c, -0.17, 0, 0, { r: [0, 0, -Math.PI / 2], s: [1, 1, 0.35] }).sph(0.018, 0x2b2340, 0.08, 0.02, 0.045, { seg: 8 }).sph(0.018, 0x2b2340, 0.08, 0.02, -0.045, { seg: 8 }).mesh(false);
    return { m, v, y: 1.05 + y, z, x: Math.sin(i * 2.1), d: i % 2 ? 1 : -1 };
  });
  const lamp = new THREE.PointLight(0x7fdcff, 6, 6, 1.7);
  lamp.position.set(0, 1.7, 0.9);
  return { g: grp(b.mesh(), back, ...weeds, ...F.map((f) => f.m), water, lamp), live(dt, k, t) {
    for (const f of F) { f.x += f.d * f.v * dt * (0.7 + k); if (Math.abs(f.x) > 1.12) { f.x = Math.sign(f.x) * 1.12; f.d *= -1; } f.m.position.set(f.x, f.y + Math.sin(t * 0.9 + f.v * 20) * 0.05, f.z); const want = f.d > 0 ? 0 : Math.PI; f.m.rotation.y += (want - f.m.rotation.y) * Math.min(1, dt * 5); }
    weeds.forEach((w, i) => { w.rotation.z = Math.sin(t * 1.1 + i) * 0.13; });
    lamp.intensity = 6 + Math.sin(t * 1.7) * 0.5 + 2 * k; water.material.emissiveIntensity = 0.4 + 0.3 * k;
  } };
}

/** The old television with its game box: the nine arcade classics. */
function television() {
  const b = new Build();
  b.box(2.1, 0.6, 0.85, 0x9a6440, 0, 0, 0, { round: 0.05 }).box(1.9, 0.22, 0.03, 0x7a4e30, 0, 0.3, 0.42, { round: 0.01 });
  b.box(1.5, 1.15, 0.85, 0x6a4a3a, 0, 0.62, -0.02, { round: 0.14 }).box(1.1, 0.88, 0.06, 0x2b2733, -0.14, 0.75, 0.4, { round: 0.12 });
  b.cyl(0.07, 0.07, 0.06, 0xe9dcc4, 0.58, 1.3, 0.4, { r: [Math.PI / 2, 0, 0] }).cyl(0.07, 0.07, 0.06, 0xe9dcc4, 0.58, 1.08, 0.4, { r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) b.box(0.16, 0.025, 0.03, 0x40332c, 0.58, 0.8 + i * 0.06, 0.41, { round: 0 });
  for (const s of [-1, 1]) b.cyl(0.012, 0.012, 0.62, 0xb8bccb, s * 0.17, 1.72, -0.1, { r: [0, 0, -s * 0.5], seg: 8 }).sph(0.03, 0xe8524f, s * 0.32, 2.3, -0.1);
  b.box(0.52, 0.1, 0.34, 0xe9e4da, 0.62, 0.33, 0.52, { round: 0.03 }).box(0.3, 0.03, 0.05, 0xe8524f, 0.62, 0.43, 0.56, { round: 0.01 });
  const c = document.createElement('canvas'); c.width = 96; c.height = 72;
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.76), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(-0.14, 1.19, 0.436);
  const glow = new THREE.PointLight(0x9fb6ff, 2.2, 5, 1.7); glow.position.set(-0.1, 1.2, 1.1);
  let bx = 20, by = 30, vx = 34, vy = 26, tick = 0;
  return { g: grp(b.mesh(), screen, glow), live(dt, k, t) { // a paddle game playing with itself
    bx += vx * dt * (1 + k); by += vy * dt * (1 + k);
    if (by < 4 || by > 66) { vy = -vy; by = Math.min(66, Math.max(4, by)); }
    if (bx < 9 || bx > 85) { vx = -vx; bx = Math.min(85, Math.max(9, bx)); }
    if ((tick += dt) < 0.05) return; tick = 0;
    x.fillStyle = '#1d2a4d'; x.fillRect(0, 0, 96, 72); x.fillStyle = '#4a5f9a'; for (let i = 0; i < 9; i++) x.fillRect(47, i * 8 + 2, 2, 4);
    x.fillStyle = '#ffc93c'; x.fillRect(5, Math.max(2, Math.min(56, by - 8)), 3, 14); x.fillStyle = '#ff7d8f'; x.fillRect(88, Math.max(2, Math.min(56, by - 6 + Math.sin(t * 2) * 5)), 3, 14); x.fillStyle = '#fff'; x.fillRect(bx - 2, by - 2, 4, 4);
    tex.needsUpdate = true; glow.intensity = 2.2 + Math.sin(t * 13) * 0.15 + 4 * k;
  } };
}

/** Two controllers on the couch: play together. */
function pads() {
  const pad = (c, x, z, r) => { const m = new Build().box(0.34, 0.1, 0.2, c, 0, 0, 0, { round: 0.05 }).sph(0.1, c, -0.18, 0.03, 0.08, { s: [0.9, 0.6, 1.3] }).sph(0.1, c, 0.18, 0.03, 0.08, { s: [0.9, 0.6, 1.3] }).cyl(0.035, 0.035, 0.05, 0x2b2340, -0.1, 0.09, 0).sph(0.022, 0xe8524f, 0.12, 0.11, 0.02, { seg: 8 }).sph(0.022, 0x7dbb77, 0.08, 0.11, 0.05, { seg: 8 }).mesh(); m.rotation.y = r; return at(m, x, 0, z); };
  const A = pad(0x5f8fc4, 0, -0.22, 0.3), B = pad(0xe9b44c, 0.05, 0.28, -0.35);
  return { g: grp(A, B), live(dt, k, t) { A.position.y = Math.abs(Math.sin(t * 6)) * 0.1 * k; B.position.y = Math.abs(Math.cos(t * 6)) * 0.1 * k; } };
}

// name: the text key of the game's name; line: what the child thinks ('room.say.<id>')
export const TOYS = [
  { id: 'fort', make: fort, name: 'game.keepsolo', at: [-7.9, 0, -3.5], turn: 0.32, stand: [-7.0, -1.75], r: 1.7, top: 2.7, block: [1.75, 1.2], go: { guest: 'pillowkeep' } },
  { id: 'lighthouse', make: lighthouse, name: 'game.lighthouse', at: [-4.0, 0.72, -4.75], stand: [-4.0, -3.35], r: 1.35, top: 1.95, go: { guest: 'lighthousecaves' } },
  { id: 'ship', make: ship, name: 'game.adventure', at: [-1.3, 0.72, -4.75], stand: [-1.3, -3.35], r: 1.35, top: 1.95, go: { guest: 'puddingisland' } },
  { id: 'snowglobe', make: snowglobe, name: 'game.soulspire', at: [1.2, 1.0, -4.9], stand: [1.2, -3.6], r: 0.85, top: 1.35, go: { guest: 'soulspire' } },
  { id: 'globe', make: globe, name: 'game.beanopocene', at: [2.75, 1.0, -4.9], stand: [2.75, -3.6], r: 0.85, top: 1.35, go: { guest: 'beanopocene' } },
  { id: 'crystals', make: crystals, name: 'game.cave', at: [4.3, 1.0, -4.9], stand: [4.3, -3.6], r: 0.85, top: 1.2, go: { guest: 'crystalcaves' } },
  { id: 'aquarium', make: aquarium, name: 'room.dive', at: [8.1, 0, -4.35], turn: -0.18, stand: [7.8, -2.75], r: 1.5, top: 2.45, focus: [1.35, 4.4], block: [1.5, 0.65], go: { guest: 'aquarium' } },
  { id: 'tv', make: television, name: 'room.arcade', at: [8.75, 0, 0.1], turn: -1.05, stand: [7.0, 1.0], r: 1.4, top: 2.45, block: [0.75, 1.05], go: { arcade: true } },
  { id: 'castle', make: castle, name: 'game.castle', at: [-4.5, 0.03, -0.35], turn: 0.1, stand: [-4.4, 0.95], r: 1.05, top: 1.35, block: [1.15, 0.5], go: { guest: 'knightsandbuilders' } },
  { id: 'robots', make: robots, name: 'game.breach', at: [-3.6, 0.03, 3.2], turn: 0, stand: [-3.5, 4.75], r: 1.25, top: 1.1, block: [1.1, 0.85], go: { guest: 'beanbrigade' } },
  { id: 'marchers', make: marchers, name: 'game.guides', at: [-1.0, 0.03, 3.75], turn: -0.08, stand: [-1.0, 4.8], r: 1.0, top: 0.95, block: [0.95, 0.35], go: { guest: 'grumbleguides' } },
  { id: 'island', make: island, name: 'room.island', at: [-0.4, 0.03, 0.75], turn: 0.3, stand: [-0.4, 2.25], r: 1.25, top: 1.05, block: [1.02, 1.02], go: { guest: 'island' } },
  { id: 'rocket', make: rocket, name: 'game.starhop', at: [3.1, 0.03, 0.3], turn: 0.3, stand: [3.2, 1.35], r: 1.0, top: 1.95, block: [0.45, 0.45], go: { guest: 'starhop' } },
  { id: 'ships', make: ships, name: 'game.tachyon', at: [5.4, 0.03, -0.1], turn: 0, stand: [5.3, 1.05], r: 1.0, top: 1.45, block: [0.5, 0.5], go: { guest: 'tachyon' } },
  { id: 'moonbase', make: moonbase, name: 'game.foothold', at: [5.0, 0.03, 2.7], turn: 0, stand: [5.0, 4.1], r: 1.15, top: 1.0, block: [0.98, 0.95], go: { guest: 'foothold' } },
  { id: 'paints', make: paints, name: 'game.starlite', at: [1.75, 0.03, 3.35], turn: 0, stand: [1.75, 4.75], r: 1.15, top: 0.95, block: [1.05, 0.9], go: { guest: 'starlite' } },
  { id: 'cars', make: woodcars, name: 'game.tenning', at: [8.0, 0.03, 3.6], turn: -0.25, stand: [6.6, 3.85], r: 0.9, top: 0.9, block: [0.78, 0.55], go: { guest: 'tenning' } },
  { id: 'pads', make: pads, name: 'room.together', at: [-8.75, 0.86, 0.5], turn: Math.PI / 2, stand: [-7.45, 0.5], r: 1.0, top: 0.8, go: { together: true } },
];

/** What is on the television: two games of Couch's own, and nine classics played in the island's Game Hall. */
export const TV_GAMES = ['platformer', 'duckhunt'];
export const OLD_GAMES = ['snake', 'blocks', 'maze', 'crates', 'simon', 'lights', 'bonk', 'pong', 'rocks'];
