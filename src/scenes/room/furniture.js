import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Build, lit, picture } from './build.js';

// The living room: x from left (-10) to right (10), z from the back wall (-5.5) to the open front (5.5).
export const ROOM = { x: 10, back: -5.5, front: 5.5, h: 5 };

const WALL = 0xe9c9a0, WAIN = 0xf3e4cc, OAK = 0xb07a4a, OAK_D = 0x8a5a36;

/** Floor boards, walls, and a skirting board; one mesh each so the walls can be seen into from the front. */
export function shell() {
  const g = new THREE.Group(), R = ROOM, d = R.front - R.back + 1.4;
  const floor = picture(R.x * 2, d, (x, w, h) => {
    const n = 15, bh = h / n;
    let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      let px = -rnd() * w * 0.2;
      while (px < w) {
        const len = w * (0.14 + rnd() * 0.14), l = 47 + rnd() * 7;
        x.fillStyle = `hsl(${25 + rnd() * 5}, ${40 + rnd() * 6}%, ${l}%)`; x.fillRect(px, i * bh, len, bh);
        x.strokeStyle = 'rgba(80,40,15,0.10)'; x.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { const y = i * bh + bh * (0.2 + rnd() * 0.6); x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + len * 0.3, y + 4, px + len * 0.6, y - 4, px + len, y); x.stroke(); }
        x.fillStyle = 'rgba(60,30,12,0.45)'; x.fillRect(px + len - 1, i * bh, 2, bh); px += len;
      }
      x.fillStyle = 'rgba(60,30,12,0.45)'; x.fillRect(0, (i + 1) * bh - 1, w, 2);
    }
  }, { px: 90 });
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (R.front + R.back) / 2 + 0.7); floor.receiveShadow = true;
  const b = new Build(), W = [-5.05, -0.25, 1.35, 3.85]; // the window's opening: x from, x to, y from, y to
  const wall = (w, h, x, y) => b.box(w, h, 0.2, WALL, x, y, R.back - 0.1, { round: 0 });
  wall(W[0] + R.x, R.h, (W[0] - R.x) / 2, 0); wall(R.x - W[1], R.h, (R.x + W[1]) / 2, 0);
  wall(W[1] - W[0], W[2], (W[0] + W[1]) / 2, 0); wall(W[1] - W[0], R.h - W[3], (W[0] + W[1]) / 2, W[3]);
  for (const s of [-1, 1]) b.box(0.2, R.h, d, WALL, s * (R.x + 0.1), 0, (R.front + R.back) / 2 + 0.7, { round: 0 }).box(0.1, 0.24, d, WAIN, s * (R.x - 0.04), 0, (R.front + R.back) / 2 + 0.7, { round: 0.02 });
  b.box(R.x * 2, 0.24, 0.1, WAIN, 0, 0, R.back + 0.04, { round: 0.02 }).box(R.x * 2, 0.16, 0.12, WAIN, 0, R.h - 0.16, R.back + 0.04, { round: 0.02 });
  // the window's frame, and curtains
  const cx = (W[0] + W[1]) / 2, ww = W[1] - W[0], wh = W[3] - W[2];
  b.box(ww + 0.3, 0.14, 0.34, 0xfffaf0, cx, W[2] - 0.12, R.back + 0.05).box(ww + 0.3, 0.14, 0.2, 0xfffaf0, cx, W[3], R.back);
  for (const x of [W[0] - 0.05, cx - ww / 6, cx + ww / 6, W[1] + 0.05]) b.box(0.13, wh, 0.16, 0xfffaf0, x, W[2], R.back);
  b.box(ww, 0.08, 0.12, 0xfffaf0, cx, W[2] + wh * 0.62, R.back, { round: 0.02 });
  b.cyl(0.035, 0.035, ww + 1.5, OAK_D, cx, W[3] + 0.35 - (ww + 1.5) / 2, R.back + 0.24, { r: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cyl(0.11, 0.14, wh + 0.75, i % 2 ? 0xc4573f : 0xd06a50, cx + s * (ww / 2 + 0.55 - i * 0.17), W[2] - 0.35, R.back + 0.22 + (i % 2) * 0.05, { seg: 12 });
  // the wall we look in through, with the door: only the mirror sees it
  const front = picture(R.x * 2, R.h, (x, w, h) => {
    const m = w / (R.x * 2), box = (c, x0, y0, bw, bh) => { x.fillStyle = c; x.fillRect(x0 * m, h - (y0 + bh) * m, bw * m, bh * m); };
    box('#e9c9a0', 0, 0, R.x * 2, R.h); box('#f3e4cc', 0, 0, R.x * 2, 0.24); box('#f3e4cc', 0, R.h - 0.16, R.x * 2, 0.16);
    box('#fffaf0', 4.4, 0, 2.3, 3.75); box('#5f9aa0', 4.55, 0, 2, 3.6);
    for (const y of [0.35, 1.95]) for (const k of [4.8, 5.65]) box('#4f868c', k, y, 0.65, 1.3);
    box('#e9b44c', 6.28, 1.62, 0.12, 0.12);
  }, { px: 50 });
  Object.assign(front.material, { emissive: new THREE.Color(0xffffff), emissiveMap: front.material.map, emissiveIntensity: 0.3 }); // (the light falls on its other side)
  front.rotation.y = Math.PI; front.position.set(0, R.h / 2, R.front + 1.35);
  g.add(floor, front, b.mesh());
  return { g, window: W };
}

/** What is seen through the window: the sky of the hour, hills, and the light of a lighthouse far away. */
export function view(W, hour, month) {
  // the sun is up long in June and short in December (a northern year; a child's evening should be dark in winter)
  const winter = month > 10 || month < 2, k = THREE.MathUtils.clamp, sun = -Math.cos((month / 12) * Math.PI * 2), up = 6.6 - sun * 2, down = 18.9 + sun * 2.6;
  const day = k((hour - up) / 1.8 + 0.5, 0, 1) * k((down - hour) / 1.8 + 0.5, 0, 1), dusk = Math.max(0, 1 - Math.abs(hour - down) / 1.5, 1 - Math.abs(hour - up) / 1.5);
  const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
  const p = picture(W[1] - W[0] + 1.4, W[3] - W[2] + 1.2, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * 0.8);
    g.addColorStop(0, mix(mix('#141a3e', '#6fb8ea', day), '#4a3f7a', dusk * 0.6)); g.addColorStop(1, mix(mix('#2f3a72', '#d9f0fb', day), '#ffab72', dusk * 0.85));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (day < 0.5) { x.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { x.globalAlpha = (0.5 - day) * 1.6 * (0.4 + ((i * 7) % 6) / 10); x.fillRect((i * 97) % w, (i * 53) % (h * 0.6), 2 + (i % 3 === 0), 2 + (i % 3 === 0)); } x.globalAlpha = 1 - day; x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(w * 0.74, h * 0.27, h * 0.075, 0, 7); x.fill(); x.globalAlpha = 1; }
    const hill = (y, a, f, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 6) x.lineTo(i, h * y + Math.sin(i / f) * a + Math.sin(i / f / 2.3) * a); x.lineTo(w, h); x.fill(); };
    hill(0.7, 9, 60, mix('#232b57', winter ? '#dfe9f2' : '#8fbf9a', day)); hill(0.82, 7, 38, mix('#1a2145', winter ? '#f4f8fb' : '#6fae72', day));
    x.fillStyle = mix('#3a3f66', '#fffaf0', day); x.fillRect(w * 0.3, h * 0.55, 9, h * 0.17); x.fillStyle = day < 0.6 ? '#ffe79a' : '#e8524f'; x.fillRect(w * 0.3 - 1, h * 0.53, 11, 9);
  });
  p.material = new THREE.MeshBasicMaterial({ map: p.material.map });
  p.position.set((W[0] + W[1]) / 2, (W[2] + W[3]) / 2, ROOM.back - 1.1);
  return { mesh: p, day, dusk, winter };
}

export function furniture() {
  const g = new THREE.Group(), b = new Build(), solid = []; // solid: [x, z, half width, half depth]
  // the window seat, with a cushion and a drawer or two
  b.box(5.3, 0.6, 1.15, 0xf3e4cc, -2.65, 0, -4.85).box(5.4, 0.12, 1.25, 0x7da0a8, -2.65, 0.6, -4.83, { round: 0.06 });
  for (const x of [-4.4, -2.65, -0.9]) b.box(1.6, 0.4, 0.05, 0xe6d2b2, x, 0.1, -4.26, { round: 0.02 }).sph(0.045, OAK_D, x, 0.32, -4.21);
  b.box(0.62, 0.5, 0.2, 0xe9b44c, -2.65, 0.74, -5.1, { r: [-0.25, 0, 0.06], round: 0.09 });
  solid.push([-2.65, -4.85, 2.75, 0.68]);
  // the low shelf, with books
  b.box(4.7, 0.08, 0.95, OAK, 2.75, 0.92, -4.95).box(4.7, 0.08, 0.9, OAK, 2.75, 0.02, -4.95).box(4.6, 0.9, 0.05, OAK_D, 2.75, 0.05, -5.36, { round: 0 });
  for (const x of [0.44, 1.98, 3.52, 5.06]) b.box(0.08, 0.92, 0.9, OAK, x, 0.02, -4.95, { round: 0.02 });
  const books = [0xc4573f, 0x5f8fc4, 0xe9b44c, 0x7dbb77, 0x8a6fb0, 0xf3e4cc, 0x3f6b74];
  for (const [x0, n, lean] of [[0.62, 9, 1], [2.16, 6, 0], [3.72, 8, 1]]) for (let i = 0; i < n; i++) { const h = 0.5 + ((i * 7 + n) % 5) * 0.05; b.box(0.11, h, 0.5, books[(i * 3 + n) % 7], x0 + i * 0.125 + (lean && i === n - 1 ? 0.09 : 0), 0.1, -4.95, { round: 0.02, r: lean && i === n - 1 ? [0, 0, 0.2] : [0, 0, 0] }); }
  b.box(0.46, 0.34, 0.5, 0xd9b98a, 3.2, 0.1, -4.9, { round: 0.04 });
  solid.push([2.75, -4.95, 2.4, 0.55]);
  // the stove, with its pipe, and the wood beside it
  b.box(1.5, 0.08, 1.25, 0x6f6a7a, 6.1 - 0.05, 0, -4.8, { round: 0.02 }).box(0.92, 1.15, 0.72, 0x3a3640, 6.05, 0.2, -4.95, { round: 0.08 }).box(1.04, 0.08, 0.84, 0x2c2932, 6.05, 1.35, -4.95).cyl(0.13, 0.13, 3.7, 0x3a3640, 6.05, 1.4, -5.05);
  for (const x of [5.72, 6.38]) for (const z of [-5.2, -4.7]) b.box(0.08, 0.16, 0.08, 0x2c2932, x, 0.07, z, { round: 0 });
  solid.push([6.05, -4.9, 0.72, 0.62]);
  // the couch along the left wall, a blanket over it, and two cushions
  b.box(1.5, 0.42, 4.2, 0x3f7f86, -8.75, 0.1, 1.35, { round: 0.12 }).box(0.5, 1.35, 4.2, 0x3f7f86, -9.45, 0.1, 1.35, { round: 0.18 });
  for (const z of [-0.85, 3.55]) b.box(1.55, 0.86, 0.44, 0x37737a, -8.75, 0.1, z, { round: 0.16 });
  for (const z of [0.32, 2.38]) b.box(1.3, 0.34, 1.98, 0x4a8f96, -8.62, 0.5, z, { round: 0.14 });
  b.box(0.5, 0.5, 0.2, 0xe9b44c, -8.98, 0.84, 3.05, { r: [0, 1.2, 0.25], round: 0.09 }).box(0.5, 0.5, 0.2, 0xd86a5c, -8.98, 0.84, -0.32, { r: [0, 1.9, -0.2], round: 0.09 });
  solid.push([-8.8, 1.35, 0.85, 2.42]);
  // a floor lamp, a plant, and a side table with a cup of cocoa
  b.cyl(0.26, 0.3, 0.06, OAK_D, -9.2, 0, -1.55).cyl(0.03, 0.03, 2.35, OAK_D, -9.2, 0, -1.55);
  solid.push([-9.2, -1.55, 0.25, 0.25]);
  b.cyl(0.34, 0.26, 0.5, 0xd98a5c, 9.2, 0, -2.35).sph(0.3, 0x5a3b2c, 9.2, 0.45, -2.35, { s: [1, 0.3, 1] });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 0.25 + (i % 3) * 0.13; b.cyl(0.012, 0.02, h, 0x4f8a55, 9.2 + Math.cos(a) * 0.14, 0.5, -2.35 + Math.sin(a) * 0.14, { r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], seg: 6 }).sph(0.21, i % 2 ? 0x5fa863 : 0x4f9a5a, 9.2 + Math.cos(a) * (0.14 + h * 0.36), 0.5 + h * 0.95, -2.35 + Math.sin(a) * (0.14 + h * 0.36), { s: [1, 0.35, 0.62], r: [0, -a, -0.3], seg: 12 }); }
  solid.push([9.2, -2.35, 0.35, 0.35]);
  // rugs: a big warm round one, and a night-blue one for the space things
  const rug = (r, x, z, draw) => { const p = picture(r * 2, r * 2, draw, { px: 90, clear: true }); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.015, z); p.receiveShadow = true; g.add(p); };
  rug(3.35, -2.5, 1.5, (x, w) => { [['#b5493a', 1], ['#f0dcb8', 0.93], ['#cf6a4c', 0.86], ['#e9b45c', 0.62], ['#cf6a4c', 0.55], ['#f0dcb8', 0.28], ['#b5493a', 0.22]].forEach(([c, k]) => { x.fillStyle = c; x.beginPath(); x.arc(w / 2, w / 2, (w / 2) * k, 0, 7); x.fill(); }); for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; x.fillStyle = '#f0dcb8'; x.beginPath(); x.arc(w / 2 + Math.cos(a) * w * 0.37, w / 2 + Math.sin(a) * w * 0.37, w * 0.014, 0, 7); x.fill(); } });
  rug(2.55, 4.35, 1.85, (x, w) => { x.fillStyle = '#f0dcb8'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, 7); x.fill(); x.fillStyle = '#34406f'; x.beginPath(); x.arc(w / 2, w / 2, w * 0.475, 0, 7); x.fill(); x.strokeStyle = '#5a6aa8'; x.lineWidth = w * 0.006; for (const k of [0.17, 0.3, 0.42]) { x.beginPath(); x.arc(w / 2, w / 2, w * k, 0, 7); x.stroke(); } x.fillStyle = '#ffe79a'; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 46) * w * 0.45; x.beginPath(); x.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, i % 5 ? w * 0.004 : w * 0.009, 0, 7); x.fill(); } });
  return { g, b, solid };
}

/** The mirror: an oval in a wooden frame. simple: a silvery one that shows nothing. */
export function mirror(simple = false) {
  const b = new Build();
  b.box(1.0, 0.1, 0.6, OAK_D, 0, 0, 0).add(new THREE.TorusGeometry(0.5, 0.06, 12, 36), OAK, 0, 1.12, 0, { s: [1, 1.75, 1], r: [-0.08, 0, 0] });
  for (const s of [-1, 1]) b.box(0.08, 1.25, 0.08, OAK_D, s * 0.6, 0, -0.02);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.49, 36), new THREE.MeshStandardMaterial({ color: 0xcfe2ee, emissive: 0x6f8fa8, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.4 }));
  face.scale.y = 1.75; face.rotation.x = -0.08; face.position.set(0, 1.12, 0.02);
  const g = new THREE.Group();
  g.add(b.mesh(), face);
  if (!simple) { // a real one: it shows the room, and follows along (live) while somebody is close to it
    face.position.z = 0.005;
    const r = new Reflector(new THREE.CircleGeometry(0.49, 40), { textureWidth: 512, textureHeight: 896, color: 0x8a8f94 }), draw = r.onBeforeRender;
    r.scale.y = 1.75; r.rotation.x = -0.08; r.position.set(0, 1.12, 0.02);
    let drawn = false;
    r.onBeforeRender = (...a) => { if (g.userData.live || !drawn) { drawn = true; draw.apply(r, a); } };
    g.userData.glass = r;
    g.add(r);
  }
  return g;
}

/** Biscuit, asleep in a ring on the couch. */
export function cat() {
  const b = new Build(), c = 0xe39a4f, w = 0xfff3e0, d = 0xc47a35;
  b.sph(0.36, c, 0, 0.17, 0, { s: [1.1, 0.62, 0.95] }).sph(0.19, c, 0.27, 0.2, 0.2, { s: [1, 0.86, 1] }).sph(0.085, w, 0.34, 0.14, 0.33, { s: [1.2, 0.8, 0.8] }).sph(0.022, 0xe88a8a, 0.36, 0.18, 0.4);
  for (const s of [-1, 1]) b.cyl(0, 0.07, 0.12, d, 0.27 + s * 0.1 * 0.85, 0.33, 0.2 - s * 0.05, { seg: 4 });
  b.tor(0.3, 0.075, d, 0, 0.1, 0.06, { r: [Math.PI / 2, 0, 0.2], arc: 2.6, seg: 20 }).sph(0.075, w, 0.28, 0.1, 0.2);
  for (const x of [-0.18, -0.04, 0.1]) b.tor(0.26, 0.022, d, x, 0.12, -0.02, { r: [0, Math.PI / 2, 0], s: [1.15, 0.9, 1], arc: Math.PI, seg: 14 });
  const g = new THREE.Group();
  g.add(b.mesh());
  return g;
}

/** The fire behind the stove's glass door. */
function flames() {
  const p = picture(0.62, 0.52, (x, w, h) => {
    x.fillStyle = '#3a1208'; x.fillRect(0, 0, w, h);
    const tongue = (c, n, hh, ww) => { x.fillStyle = c; for (let i = 0; i < n; i++) { const cx = w * (i + 0.5) / n, k = hh * (0.75 + ((i * 7) % 4) * 0.1); x.beginPath(); x.moveTo(cx - w * ww, h * 0.86); x.quadraticCurveTo(cx - w * ww * 0.7, h * (0.86 - k * 0.5), cx + w * 0.02, h * (0.86 - k)); x.quadraticCurveTo(cx + w * ww * 0.9, h * (0.86 - k * 0.45), cx + w * ww, h * 0.86); x.fill(); } };
    tongue('#e2501a', 4, 0.78, 0.15); tongue('#ff9a2e', 4, 0.52, 0.11); tongue('#ffe08a', 4, 0.28, 0.07);
    x.fillStyle = '#5a3320'; x.fillRect(w * 0.1, h * 0.82, w * 0.8, h * 0.1);
  }, { px: 300 });
  p.material = new THREE.MeshStandardMaterial({ map: p.material.map, emissive: 0xffffff, emissiveMap: p.material.map, emissiveIntensity: 1.1 });
  p.position.set(6.05, 0.72, -4.58);
  return p;
}

/** Lamp shades, the fire in the stove, and a string of small lights over the window. */
export function lamps() {
  const g = new THREE.Group();
  const shade = lit(new THREE.CylinderGeometry(0.3, 0.46, 0.5, 26, 1, true), 0xffd9a0, 0.9, -9.2, 2.5, -1.55);
  shade.material.side = THREE.DoubleSide;
  const fire = flames();
  const bulbs = [];
  const line = [];
  for (let i = 0; i <= 14; i++) { const k = i / 14, x = -5.4 + k * 5.5, y = 4.12 - Math.abs(Math.sin(k * Math.PI * 3)) * 0.26; line.push(new THREE.Vector3(x, y, ROOM.back + 0.46)); if (i % 2) bulbs.push(lit(new THREE.SphereGeometry(0.06, 12, 8), [0xffc66a, 0xff9f7a, 0xffe79a][i % 3], 1.6, x, y - 0.06, ROOM.back + 0.46)); }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 60, 0.012, 5), new THREE.MeshStandardMaterial({ color: 0x4a3f3a }));
  g.add(shade, fire, wire, ...bulbs);
  return { g, shade, fire, bulbs };
}

/** The light of the room: from the window by day, from the lamp and the fire in the evening. */
export function daylight(s, day, simple) {
  const hemi = new THREE.HemisphereLight(new THREE.Color(0xffc48a).lerp(new THREE.Color(0xfff0dc), day), 0x6a4030, 0.72 + 0.58 * day);
  // one light throws the shadows: from up in the front left, like a ceiling lamp off to the side
  const sun = new THREE.DirectionalLight(new THREE.Color(0xffb874).lerp(new THREE.Color(0xffe9cc), day), 0.95 + 1.05 * day);
  sun.position.set(-7, 13, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 34 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  const dim = 1 - 0.55 * day;
  const lampL = new THREE.PointLight(0xffb060, 26 * dim, 9, 1.6); lampL.position.set(-8.7, 2.5, -1.3);
  const fireL = new THREE.PointLight(0xff7a30, 14 * dim, 6, 1.6); fireL.position.set(6.05, 0.9, -3.8);
  s.add(hemi, sun, lampL, ...(simple ? [] : [fireL]));
  return { hemi, sun, lampL, fireL };
}
