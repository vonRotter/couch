import * as THREE from 'three';
import { Build, picture } from '../room/build.js';
import { makeGameIcon } from '../game-icons.js';
import { ROUNDS } from '../party.js';
import { FinaleRound, roundTitle } from '../party/finale.js';
import { t } from '../../core/i18n.js';

// The game boxes on the table: a lid in a colour of its own with the name on the front, and a little model of what is in it
// standing on top. The big games have a bigger box.

const R = 0xe8524f, Y = 0xf0b93a, B = 0x4a8fe0, G = 0x54b86a, W = 0xfff6e6, K = 0x3d3a48, O = 0xb07a4a, P = 0x8a6fb0, PI = 0xf08bb4, flat = [Math.PI / 2, 0, 0];

// what stands on each small box: everything within half a metre of the middle, standing on 0
const MODELS = {
  count: (b) => { for (const [x, y, c] of [[-0.17, 0, R], [0.17, 0, B], [0, 0.29, Y]]) b.box(0.28, 0.28, 0.28, c, x, y, 0, { round: 0.04 }).sph(0.035, W, x, y + 0.14, 0.14); },
  statue: (b) => b.box(0.34, 0.1, 0.3, 0xb9b4c4, 0, 0, 0).cyl(0.07, 0.12, 0.3, 0xd6d2de, 0, 0.1, 0).sph(0.11, 0xd6d2de, 0, 0.5, 0).cyl(0.03, 0.03, 0.28, 0xd6d2de, 0.13, 0.28, 0, { r: [0, 0, -0.9] }).cyl(0.03, 0.03, 0.28, 0xd6d2de, -0.13, 0.28, 0, { r: [0, 0, 0.9] }),
  cushions: (b) => { [R, Y, B].forEach((c, i) => b.box(0.5 - i * 0.05, 0.16, 0.42, c, 0, i * 0.15, 0, { round: 0.08, r: [0, i * 0.4, 0] })); },
  fruit: (b) => b.sph(0.17, R, -0.1, 0.17, 0).sph(0.14, O, 0.17, 0.14, 0.05).cyl(0.014, 0.014, 0.12, 0x6a4a2a, -0.1, 0.32, 0).sph(0.06, G, -0.03, 0.4, 0, { s: [1.4, 0.5, 0.8] }).sph(0.13, Y, 0.03, 0.13, 0.19),
  dance: (b) => b.sph(0.09, K, -0.14, 0.09, 0, { s: [1.3, 1, 0.8] }).sph(0.09, K, 0.14, 0.13, 0, { s: [1.3, 1, 0.8] }).box(0.035, 0.42, 0.035, K, -0.05, 0.08, 0, { round: 0 }).box(0.035, 0.42, 0.035, K, 0.23, 0.12, 0, { round: 0 }).box(0.32, 0.08, 0.04, K, 0.09, 0.48, 0, { r: [0, 0, 0.14], round: 0 }),
  tug: (b) => { for (let i = 0; i < 9; i++) b.sph(0.055, i % 2 ? 0xe2c48f : 0xcfa866, -0.28 + i * 0.07, 0.2 + Math.sin(i * 0.8) * 0.02, 0, { s: [1, 0.8, 0.8] }); b.box(0.14, 0.2, 0.02, R, 0, 0, 0.02, { round: 0 }); },
  tower: (b) => { [[0.42, B], [0.34, Y], [0.26, R], [0.18, G]].forEach(([w, c], i) => b.box(w, 0.14, w, c, Math.sin(i * 2) * 0.03, i * 0.135, 0, { round: 0.03 })); },
  potato: (b) => b.sph(0.22, 0xc99a5f, 0, 0.2, 0, { s: [1.25, 0.9, 0.95], r: [0, 0, 0.25] }).sph(0.03, O, 0.1, 0.26, 0.18).sph(0.03, O, -0.12, 0.16, 0.19).cyl(0.02, 0.012, 0.12, R, -0.09, 0.42, 0).cyl(0.02, 0.012, 0.12, R, 0.07, 0.46, 0),
  lilypad: (b) => b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24, 1, false, 0.4, 5.6), G, 0, 0.03, 0).sph(0.12, 0x7fd06f, -0.03, 0.15, 0, { s: [1.1, 0.9, 1] }).sph(0.05, W, -0.09, 0.26, 0.06).sph(0.05, W, 0.03, 0.26, 0.06).sph(0.024, K, -0.09, 0.27, 0.1).sph(0.024, K, 0.03, 0.27, 0.1),
  boats: (b) => b.turn([[0, 0], [0.16, 0.02], [0.24, 0.14], [0.2, 0.14], [0, 0.1]], O, 0, 0, 0, { s: [1.3, 1, 0.8] }).cyl(0.016, 0.016, 0.46, K, 0, 0.08, 0).add(new THREE.ConeGeometry(0.2, 0.34, 3), W, 0.02, 0.34, 0, { s: [1, 1, 0.1] }),
  keepy: (b) => b.sph(0.24, W, 0, 0.24, 0).tor(0.235, 0.03, R, 0, 0.24, 0).tor(0.235, 0.03, B, 0, 0.24, 0, { r: [0, Math.PI / 2, 0] }).tor(0.235, 0.03, Y, 0, 0.24, 0, { r: flat }),
  dig: (b) => b.cyl(0.25, 0.3, 0.1, 0xe2c48f, 0, 0, 0).cyl(0.02, 0.02, 0.42, O, 0.02, 0.12, 0, { r: [0, 0, -0.2] }).box(0.16, 0.2, 0.03, 0x8d93a3, -0.06, 0.04, 0, { r: [0, 0, -0.2] }).box(0.16, 0.04, 0.04, R, 0.08, 0.54, 0, { r: [0, 0, -0.2] }),
  drums: (b) => b.cyl(0.22, 0.22, 0.24, R, 0, 0, 0).cyl(0.23, 0.23, 0.03, W, 0, 0.23, 0).tor(0.225, 0.02, Y, 0, 0.03, 0, { r: flat }).tor(0.225, 0.02, Y, 0, 0.22, 0, { r: flat }).cyl(0.014, 0.014, 0.36, O, -0.04, 0.27, 0.06, { r: [0.3, 0, 1.2] }).cyl(0.014, 0.014, 0.36, O, 0.04, 0.29, -0.06, { r: [-0.3, 0, -1.2] }),
  balloon: (b) => b.sph(0.19, B, 0, 0.42, 0, { s: [1, 1.18, 1] }).cyl(0.01, 0.035, 0.05, B, 0, 0.16, 0).cyl(0.006, 0.006, 0.18, K, 0, 0, 0),
  mirror: (b) => b.tor(0.17, 0.035, Y, 0, 0.34, 0, { s: [0.85, 1.15, 1] }).add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), 0xcfe6f2, 0, 0.34, 0, { r: flat, s: [0.85, 1, 1.15] }).cyl(0.03, 0.04, 0.16, Y, 0, 0, 0),
  spot: (b) => b.tor(0.15, 0.03, K, -0.04, 0.36, 0).add(new THREE.CylinderGeometry(0.14, 0.14, 0.015, 24), 0xcfe6f2, -0.04, 0.36, 0, { r: flat }).cyl(0.03, 0.035, 0.24, R, 0.13, 0.02, 0, { r: [0, 0, 0.55] }),
  paintnum: (b) => { b.cyl(0.02, 0.03, 0.42, O, 0.14, 0.05, 0, { r: [0, 0, -0.35] }).sph(0.06, R, 0.22, 0.5, 0, { s: [0.8, 1.5, 0.8], r: [0, 0, -0.35] }); [R, Y, B].forEach((c, i) => b.cyl(0.08, 0.08, 0.1, W, -0.26 + i * 0.16, 0, 0.1).cyl(0.07, 0.07, 0.02, c, -0.26 + i * 0.16, 0.1, 0.1)); },
  follow: (b) => { [[Y, 0.17], [PI, 0.14], [B, 0.11]].forEach(([c, r], i) => b.sph(r, c, 0.2 - i * 0.25, r * 1.1, 0, { s: [1, 1.15, 1] }).sph(r * 0.14, K, 0.25 - i * 0.25, r * 1.4, r * 0.93).sph(r * 0.14, K, 0.15 - i * 0.25, r * 1.4, r * 0.95)); },
  quiz: (b) => b.tor(0.13, 0.045, P, 0, 0.42, 0, { arc: 4, r: [0, 0, -0.9] }).box(0.085, 0.14, 0.085, P, 0, 0.14, 0, { round: 0.03 }).sph(0.055, P, 0, 0.05, 0),
  trails: (b) => { for (let i = 0; i < 12; i++) b.sph(0.065, i === 11 ? R : G, -0.3 + i * 0.055, 0.08, Math.sin(i * 0.85) * 0.16, { seg: 12 }); b.sph(0.02, W, 0.34, 0.14, -0.02).sph(0.02, W, 0.34, 0.14, 0.05); },
  finale: (b) => b.cyl(0.27, 0.27, 0.18, 0xf2b3cd, 0, 0, 0).cyl(0.19, 0.19, 0.14, W, 0, 0.18, 0).cyl(0.02, 0.02, 0.18, B, 0, 0.32, 0).sph(0.03, Y, 0, 0.54, 0, { s: [1, 1.7, 1] }),
};

/** The name of what a card stands for. */
export const cardName = (c) => (c.round ? roundTitle(c.round === 'finale' ? FinaleRound : ROUNDS.find((q) => q.key === c.round)) : t(`game.${c.key}`));

const LIDS = [0xd8604f, 0x3f7f86, 0xe0a23c, 0x7d5aa6, 0x4f8a5c, 0x4d6fa8, 0xc4577f];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function makeBox(card) {
  const g = new THREE.Group(), b = new Build(), big = !!card.big, w = big ? 1.06 : 0.92, h = big ? 0.5 : 0.36, d = 0.62, lid = new THREE.Color(LIDS[hash(card.round || card.key) % LIDS.length]);
  b.box(w, h * 0.7, d, 0xf3e4cc, 0, 0, 0, { round: 0.03 }).box(w + 0.05, h * 0.72, d + 0.05, lid.getHex(), 0, h * 0.3, 0, { round: 0.035 });
  g.add(b.mesh());
  const face = picture(w, h * 0.66, (x, W0, H) => {
    x.fillStyle = `#${lid.getHexString()}`; x.fillRect(0, 0, W0, H);
    x.fillStyle = '#fff6e6'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const words = cardName(card).split(' '), lines = [''];
    let size = H * 0.5;
    const fits = () => { x.font = `700 ${size}px Fredoka, sans-serif`; return lines.every((l) => x.measureText(l).width < W0 * 0.9); };
    lines[0] = words.join(' ');
    if (!fits() && words.length > 1) { const half = Math.ceil(words.length / 2); lines.splice(0, 1, words.slice(0, half).join(' '), words.slice(half).join(' ')); size = H * 0.38; }
    while (!fits() && size > 10) size -= 2;
    lines.forEach((l, i) => x.fillText(l, W0 / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.08));
  }, { px: 300 });
  face.position.set(0, h * 0.66, d / 2 + 0.03);
  g.add(face);
  const top = new THREE.Group();
  if (card.round) { const m = new Build(); MODELS[card.round](m); top.add(m.mesh()); top.scale.setScalar(1.15); } else {
    const icon = makeGameIcon(card.key);
    const box = new THREE.Box3().setFromObject(icon), s = 0.85 / Math.max(...box.getSize(new THREE.Vector3()).toArray()), c = box.getCenter(new THREE.Vector3());
    icon.scale.multiplyScalar(s); icon.position.set(-c.x * s, -box.min.y * s, -c.z * s);
    top.add(icon);
  }
  top.position.y = h * 1.02;
  g.add(top);
  g.userData = { top, h };
  return g;
}

/** A crown of folded gold paper, for a head of 0.38. */
export function paperCrown() {
  const g = new THREE.Group(), n = 7, r = 0.33, pts = [];
  const pos = [], nor = [];
  for (let i = 0; i < n * 2; i++) pts.push([(i / (n * 2)) * Math.PI * 2, i % 2 ? 0.17 : 0.34]);
  for (let i = 0; i < pts.length; i++) {
    const [a, ya] = pts[i], [b, yb] = pts[(i + 1) % pts.length], A = [Math.sin(a) * r, 0, Math.cos(a) * r], C = [Math.sin(b) * r, 0, Math.cos(b) * r], k = 1.1;
    const At = [A[0] * k, ya, A[2] * k], Ct = [C[0] * k, yb, C[2] * k], m = (a + b) / 2;
    for (const v of [A, C, Ct, A, Ct, At]) { pos.push(...v); nor.push(Math.sin(m), 0.1, Math.cos(m)); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const paper = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide }));
  paper.castShadow = true;
  const gems = new Build();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; gems.sph(0.035, [R, B, G][i % 3], Math.sin(a) * r * 1.05, 0.13, Math.cos(a) * r * 1.05, { seg: 10 }); }
  g.add(paper, gems.mesh(false));
  return g;
}
