import { Build } from '../room/build.js';
import { toonMesh } from './streets.js';

// What is in the van. size: small (one carries it at a run), middling (one carries it slowly), or long (one at each end).
// A long thing's model lies along x and is len long.

const W = 0xfff6e6, O = 0xb9814f, D = 0x8a5a36, K = 0x3d3a48, R = 0xe8524f, Y = 0xffc93c, G = 0x54b86a, B = 0x4a8fe0, P = 0x9b6fc4, PI = 0xf08bb4, T = 0x49b6a8, GOLD = 0xffc21f;

const sofa = (c, c2) => (b) => { b.box(2.9, 0.42, 1.0, c, 0, 0.14, 0.02, { round: 0.14 }).box(2.9, 0.62, 0.34, c, 0, 0.42, -0.38, { round: 0.16 }); for (const s of [-1, 1]) b.box(0.36, 0.66, 1.06, c, s * 1.28, 0.14, 0, { round: 0.16 }).box(1.06, 0.2, 0.68, c2, s * 0.55, 0.52, 0.12, { round: 0.1 }); };

export const THINGS = {
  // small: 1
  lamp: { size: 'small', r: 0.4, h: 1.3, make: (b) => b.cyl(0.24, 0.28, 0.08, K).cyl(0.035, 0.035, 0.8, K, 0, 0.06).cyl(0.18, 0.36, 0.42, Y, 0, 0.82) },
  chair: { size: 'small', r: 0.42, h: 1, make: (b) => { b.box(0.62, 0.1, 0.6, R, 0, 0.42, 0, { round: 0.05 }).box(0.62, 0.55, 0.1, R, 0, 0.48, -0.27, { round: 0.05 }); for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) b.cyl(0.045, 0.035, 0.44, D, x, 0, z); } },
  plant: { size: 'small', r: 0.4, h: 1.2, make: (b) => { b.cyl(0.3, 0.22, 0.42, 0xd8764f).cyl(0.33, 0.33, 0.09, 0xe98b62, 0, 0.38); for (let i = 0; i < 7; i++) b.sph(0.2, i % 2 ? G : 0x6fce7e, Math.cos(i * 0.9) * 0.2, 0.72 + (i % 3) * 0.14, Math.sin(i * 0.9) * 0.2, { s: [1, 1.5, 0.6], r: [0, -i * 0.9, 0.3] }); } },
  teddy: { size: 'small', r: 0.42, h: 1.1, make: (b) => { b.sph(0.36, 0xc98b5a, 0, 0.36, 0).sph(0.28, 0xd89b68, 0, 0.82, 0.02).sph(0.12, W, 0, 0.76, 0.24); for (const s of [-1, 1]) b.sph(0.1, 0xc98b5a, s * 0.22, 1.04, 0).sph(0.14, 0xd89b68, s * 0.24, 0.1, 0.26).sph(0.12, 0xd89b68, s * 0.36, 0.48, 0.1).sph(0.035, K, s * 0.1, 0.87, 0.27); b.sph(0.045, K, 0, 0.8, 0.35); } },
  clock: { size: 'small', r: 0.38, h: 1, make: (b) => b.box(0.56, 0.86, 0.3, D, 0, 0, 0, { round: 0.08 }).cyl(0.22, 0.22, 0.04, W, 0, 0.56, 0.16, { r: [Math.PI / 2, 0, 0] }).box(0.03, 0.17, 0.03, K, 0, 0.57, 0.19).box(0.12, 0.03, 0.03, K, 0.05, 0.56, 0.19).sph(0.06, GOLD, 0, 0.2, 0.17) },
  cactus: { size: 'small', r: 0.38, h: 1.2, make: (b) => b.cyl(0.26, 0.2, 0.34, B).sph(0.2, G, 0, 0.72, 0, { s: [1, 2.1, 1] }).sph(0.1, G, 0.26, 0.72, 0, { s: [1, 1.8, 1] }).sph(0.1, G, -0.25, 0.88, 0, { s: [1, 1.6, 1] }).sph(0.09, PI, 0, 1.16, 0) },
  // middling: 2
  armchair: { size: 'middling', r: 0.62, h: 1.05, make: (b) => { b.box(1.1, 0.42, 1.0, T, 0, 0.12, 0, { round: 0.14 }).box(1.1, 0.66, 0.32, T, 0, 0.38, -0.36, { round: 0.15 }).box(0.62, 0.18, 0.66, W, 0, 0.5, 0.1, { round: 0.09 }); for (const s of [-1, 1]) b.box(0.28, 0.62, 1.0, T, s * 0.44, 0.12, 0.02, { round: 0.13 }); } },
  tv: { size: 'middling', r: 0.6, h: 1.25, make: (b) => b.box(1.12, 0.84, 0.72, O, 0, 0.2, 0, { round: 0.12 }).box(0.74, 0.6, 0.06, 0x9fe0f0, -0.12, 0.32, 0.35, { round: 0.1 }).sph(0.06, R, 0.42, 0.78, 0.36).sph(0.06, Y, 0.42, 0.58, 0.36).cyl(0.015, 0.015, 0.5, K, 0.16, 1.0, 0, { r: [0, 0, -0.5] }).cyl(0.015, 0.015, 0.5, K, -0.16, 1.0, 0, { r: [0, 0, 0.5] }).box(0.1, 0.2, 0.1, D, -0.4, 0, 0).box(0.1, 0.2, 0.1, D, 0.4, 0, 0) },
  drawers: { size: 'middling', r: 0.62, h: 1.15, make: (b) => { b.box(1.14, 1.02, 0.78, P, 0, 0.1, 0, { round: 0.06 }).box(1.22, 0.1, 0.86, W, 0, 1.08, 0, { round: 0.04 }); for (let i = 0; i < 3; i++) b.box(0.98, 0.26, 0.06, 0xb48ad8, 0, 0.18 + i * 0.3, 0.38, { round: 0.03 }).sph(0.05, GOLD, 0, 0.31 + i * 0.3, 0.43); } },
  washer: { size: 'middling', r: 0.6, h: 1.1, make: (b) => b.box(1.04, 1.06, 0.9, W, 0, 0.02, 0, { round: 0.1 }).tor(0.3, 0.06, 0x9aa3ad, 0, 0.5, 0.46).cyl(0.28, 0.28, 0.05, 0x7fc4e8, 0, 0.475, 0.45, { r: [Math.PI / 2, 0, 0] }).box(0.9, 0.16, 0.04, 0xcfd6de, 0, 0.86, 0.45, { round: 0.02 }).sph(0.05, R, 0.34, 0.94, 0.48).box(0.84, 0.03, 0.7, 0xcfd6de, 0, 1.07, 0, { round: 0.01 }).box(0.5, 0.1, 0.34, PI, 0.05, 1.09, 0.05, { round: 0.05 }) },
  // long: 4
  sofa: { size: 'long', len: 2.9, r: 0.56, h: 1.05, make: sofa(R, 0xff8a7a) },
  bed: { size: 'long', len: 3.0, r: 0.66, h: 1.0, make: (b) => b.box(2.9, 0.3, 1.24, O, 0, 0.12, 0, { round: 0.06 }).box(2.7, 0.22, 1.16, W, 0, 0.38, 0, { round: 0.1 }).box(1.7, 0.16, 1.24, B, 0.5, 0.5, 0, { round: 0.08 }).box(0.6, 0.2, 0.84, W, -0.95, 0.56, 0, { round: 0.1 }).box(0.16, 1.0, 1.34, D, -1.42, 0, 0, { round: 0.06 }).box(0.14, 0.62, 1.34, D, 1.43, 0, 0, { round: 0.06 }) },
  piano: { size: 'long', len: 2.5, r: 0.56, h: 1.4, make: (b) => { b.box(2.46, 1.3, 0.62, K, 0, 0.04, -0.2, { round: 0.06 }).box(2.46, 0.14, 0.5, K, 0, 0.58, 0.26, { round: 0.04 }).box(2.2, 0.05, 0.34, W, 0, 0.71, 0.3, { round: 0.01 }); for (let i = 0; i < 12; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(0.07, 0.05, 0.2, K, -0.98 + i * 0.178, 0.75, 0.24, { round: 0.01 }); for (const s of [-1, 1]) b.box(0.14, 0.58, 0.14, K, s * 1.1, 0, 0.42, { round: 0.03 }); } },
  table: { size: 'long', len: 3.0, r: 0.58, h: 0.95, make: (b) => { b.box(3.0, 0.14, 1.14, 0xe0a860, 0, 0.72, 0, { round: 0.06 }).box(1.9, 0.03, 1.16, W, 0, 0.845, 0, { round: 0.01 }).turn([[0.1, 0], [0.16, 0.1], [0.1, 0.3], [0, 0.3]], PI, 0, 0.86, 0); for (const x of [-1.3, 1.3]) for (const z of [-0.42, 0.42]) b.cyl(0.08, 0.06, 0.74, D, x, 0, z); } },
  // the golden one: 6
  bath: { size: 'long', len: 2.7, r: 0.58, h: 0.95, gold: true, make: (b) => { b.box(2.6, 0.62, 1.1, GOLD, 0, 0.2, 0, { round: 0.3 }).tor(0.5, 0.07, 0xffe08a, 0, 0.82, 0, { r: [Math.PI / 2, 0, 0], s: [2.6, 1.06, 1] }).box(2.2, 0.1, 0.8, 0xdff4ff, 0, 0.74, 0, { round: 0.05 }); for (const s of [-1, 1]) for (const z of [-0.34, 0.34]) b.sph(0.14, 0xe0a010, s * 0.9, 0.12, z); for (let i = 0; i < 9; i++) b.sph(0.15 + (i % 3) * 0.04, W, -0.8 + i * 0.2, 0.88, Math.sin(i * 2.1) * 0.24); b.cyl(0.05, 0.05, 0.36, 0xe0a010, 1.16, 0.8, 0).sph(0.08, 0xe0a010, 1.08, 1.16, 0); } },
};
export const WORTH = { small: 1, middling: 2, long: 4 }, GOLD_WORTH = 6;
export const worth = (kind) => (THINGS[kind].gold ? GOLD_WORTH : WORTH[THINGS[kind].size]);
export const OF = (size) => Object.keys(THINGS).filter((k) => THINGS[k].size === size && !THINGS[k].gold);

export function makeThing(kind) { const b = new Build(); THINGS[kind].make(b); return toonMesh(b); }
