import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { t } from '../../core/i18n.js';
import { makeGameIcon } from '../hub-icons.js';
import { mesh, box, cyl, sph, roofGeo, WOOD, WOOD_DARK } from './models.js';

// The Guest House by the square: the guest games (games of their own, on their own pages) each have a door here, and
// through every door you see a bit of the world behind it. The nine small games stay in the Game Hall. Where it stands
// and which door is where: map.js (GUESTHOUSE, GUEST_DOORS). Its front is open like the Game Hall's, and the roof hides
// while you are inside (island.js).

const LOOK = { // each door: the frame, the mat, and the painter of what is behind it
  tachyon: 0x3b4fbf, starlite: 0xe0459a, foothold: 0xc8743a, starhop: 0x5b4fd8, soulspire: 0x4a4458, beanopocene: 0x3f8a3a, tenning: 0xb8332a,
};
const W2 = 192, H2 = 336; // a painting (px)

const grad = (c, y0, y1, ...stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const poly = (c, col, ...p) => { c.fillStyle = col; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const stars = (c, n, y1 = H2, seed = 7) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) disc(c, r() * W2, r() * y1, 0.6 + r() * 1.7, `rgba(255,255,255,${0.4 + r() * 0.6})`); };
const hills = (c, y, amp, col, k = 1, o = 0) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H2); for (let x = 0; x <= W2; x += 4) c.lineTo(x, y + Math.sin(x * 0.022 * k + o) * amp + Math.sin(x * 0.05 * k + o * 2) * amp * 0.35); c.lineTo(W2, H2); c.fill(); };
const spruce = (c, x, y, h, col) => { for (let i = 0; i < 3; i++) poly(c, col, [x - h * (0.2 + i * 0.07), y - h * (0.62 - i * 0.27)], [x + h * (0.2 + i * 0.07), y - h * (0.62 - i * 0.27)], [x, y - h * (1.1 - i * 0.27)]); };

const VIEW = {
  tachyon(c) { // deep space, a ringed planet, two ships and their light
    c.fillStyle = grad(c, 0, H2, '#0b1030', '#1c2466', '#3a2a78'); c.fillRect(0, 0, W2, H2); stars(c, 90);
    disc(c, 140, 96, 40, '#5f78e8'); disc(c, 130, 88, 32, '#8aa0ff'); c.strokeStyle = '#ffd27a'; c.lineWidth = 6; c.beginPath(); c.ellipse(140, 96, 66, 14, -0.35, 0, 7); c.stroke();
    for (const [x, y, s, col] of [[72, 236, 1, '#dfe6ff'], [128, 186, 0.6, '#ff8a7a']]) { c.fillStyle = grad(c, y, y + 90 * s, 'rgba(120,220,255,.9)', 'rgba(120,220,255,0)'); c.fillRect(x - 5 * s, y, 10 * s, 90 * s); poly(c, col, [x, y - 34 * s], [x + 30 * s, y + 14 * s], [x + 8 * s, y + 6 * s], [x - 8 * s, y + 6 * s], [x - 30 * s, y + 14 * s]); }
  },
  starlite(c) { // paint fields: two colours meeting, little machines
    c.fillStyle = '#fff2e2'; c.fillRect(0, 0, W2, H2);
    const blob = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, q = r * (1 + 0.16 * Math.sin(a * 5 + x)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
    blob(46, 262, 96, '#ff6fb5'); blob(120, 316, 74, '#ff6fb5'); blob(150, 78, 92, '#35c3e8'); blob(60, 40, 58, '#35c3e8');
    for (const [x, y, col] of [[62, 236, '#b8256f'], [104, 280, '#b8256f'], [36, 292, '#b8256f'], [138, 92, '#15799a'], [92, 58, '#15799a']]) { disc(c, x, y, 15, '#fff'); disc(c, x, y, 11, col); disc(c, x + 4, y - 4, 3, '#fff'); }
    poly(c, '#ffc93c', [96, 142], [103, 160], [122, 161], [107, 173], [112, 191], [96, 180], [80, 191], [85, 173], [70, 161], [89, 160]);
  },
  foothold(c) { // a dusty red planet, the colony's dome in the evening
    c.fillStyle = grad(c, 0, H2, '#5a2c4a', '#d8683c', '#ffc27a'); c.fillRect(0, 0, W2, H2); stars(c, 24, 90);
    disc(c, 146, 128, 22, '#ffe6b0'); hills(c, 208, 16, '#a8502f', 1.2, 1); hills(c, 236, 9, '#7a3626', 1, 3);
    c.fillStyle = 'rgba(190,235,255,.85)'; c.beginPath(); c.arc(78, 242, 44, Math.PI, 0); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(78, 242, 44, Math.PI, 0); c.moveTo(78, 198); c.lineTo(78, 242); c.moveTo(48, 212); c.lineTo(108, 212); c.stroke();
    c.fillStyle = '#e8dcd0'; c.fillRect(30, 240, 98, 12); c.fillRect(140, 204, 5, 46); disc(c, 142, 202, 7, '#ff6a4a');
    for (const x of [58, 88]) { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x - 8, 268, 16, 28, 8); c.fill(); disc(c, x, 277, 5, '#2b3a55'); }
  },
  starhop(c) { // small round planets to walk around, a rocket between them
    c.fillStyle = grad(c, 0, H2, '#141a4a', '#3b2f8a', '#7a4fc0'); c.fillRect(0, 0, W2, H2); stars(c, 70);
    const world = (x, y, r, a, b) => { disc(c, x, y, r, a); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); disc(c, x - r * 0.4, y - r * 0.5, r * 0.62, b); disc(c, x + r * 0.7, y + r * 0.5, r * 0.5, b); c.restore(); };
    world(96, 332, 104, '#58b860', '#83d86a'); world(148, 122, 27, '#ff9a4a', '#ffc27a'); world(38, 84, 18, '#6fd0e8', '#b8f0ff');
    for (const [x, y, s] of [[52, 240, 1], [84, 230, 1.3], [134, 238, 0.9]]) { c.fillStyle = '#7a5636'; c.fillRect(x - 2 * s, y - 14 * s, 4 * s, 18 * s); disc(c, x, y - 20 * s, 12 * s, '#ff8fc4'); }
    c.save(); c.translate(98, 158); c.rotate(0.6); poly(c, '#ffb84a', [-7, 24], [7, 24], [0, 48]); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 0, 12, 27, 0, 0, 7); c.fill(); disc(c, 0, -6, 6, '#4cc9f0'); poly(c, '#ff5d73', [-12, 8], [-23, 26], [-8, 20]); poly(c, '#ff5d73', [12, 8], [23, 26], [8, 20]); c.restore();
  },
  soulspire(c) { // dusk, the spire with its lit windows, a wizard on the way there
    c.fillStyle = grad(c, 0, H2, '#2a2150', '#6a3a6a', '#e0806a'); c.fillRect(0, 0, W2, H2); stars(c, 36, 130);
    hills(c, 206, 18, '#5a3f68', 1.5, 2); poly(c, '#2f2748', [82, 250], [88, 96], [98, 40], [108, 96], [116, 250]); poly(c, '#3b315a', [66, 250], [72, 170], [82, 150], [90, 170], [92, 250]); poly(c, '#3b315a', [112, 250], [116, 150], [124, 128], [132, 150], [138, 250]);
    for (const [x, y] of [[98, 112], [98, 150], [80, 188], [124, 172], [101, 196]]) { c.fillStyle = '#ffc060'; c.fillRect(x - 3, y, 6, 12); }
    hills(c, 252, 8, '#3a2f3a', 1, 0); poly(c, '#6a4f3c', [70, H2], [122, H2], [103, 250], [97, 250]);
    poly(c, '#b8332a', [64, 318], [92, 318], [86, 286], [70, 286]); disc(c, 78, 282, 10, '#8a5ad0'); poly(c, '#d23c30', [60, 278], [96, 278], [76, 238]); c.strokeStyle = '#c69a5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(100, 322); c.lineTo(103, 262); c.stroke(); disc(c, 103, 258, 6, '#ffd27a');
  },
  beanopocene(c) { // a green valley: terraces, a village, a windmill
    c.fillStyle = grad(c, 0, H2, '#69c4f0', '#bfeaf4', '#fff4cf'); c.fillRect(0, 0, W2, H2); disc(c, 42, 56, 20, '#fff2a8'); for (const [x, y] of [[126, 60], [148, 66], [138, 52]]) disc(c, x, y, 15, '#fff');
    hills(c, 156, 20, '#8fd0b0', 1, 1); hills(c, 194, 16, '#76c063', 1.2, 4); hills(c, 236, 14, '#5aa84a', 1, 0.6); hills(c, 292, 10, '#8fd16a', 1.4, 2);
    for (const [x, y, col] of [[44, 232, '#ff8c42'], [68, 240, '#ffd23f'], [30, 252, '#ff5d73']]) { c.fillStyle = '#fff6e0'; c.fillRect(x - 9, y - 12, 18, 16); poly(c, col, [x - 13, y - 11], [x + 13, y - 11], [x, y - 25]); }
    poly(c, '#fff', [130, 238], [148, 238], [144, 186], [134, 186]); c.strokeStyle = '#b8762f'; c.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = 0.5 + i * Math.PI / 2; c.beginPath(); c.moveTo(139, 186); c.lineTo(139 + Math.cos(a) * 32, 186 + Math.sin(a) * 32); c.stroke(); }
    c.fillStyle = '#4a9fd8'; c.beginPath(); c.ellipse(96, 306, 52, 11, 0, 0, 7); c.fill();
  },
  tenning(c) { // a road between spruces down to a fjord, a small red car
    c.fillStyle = grad(c, 0, 150, '#f6e6c4', '#f3c98a'); c.fillRect(0, 0, W2, H2); disc(c, 58, 70, 22, '#e8583a');
    poly(c, '#8a93a8', [0, 150], [40, 92], [70, 124], [112, 66], [160, 128], [W2, 100], [W2, 170], [0, 170]); poly(c, '#fffaf0', [112, 66], [97, 86], [108, 91], [116, 84], [128, 87]); poly(c, '#fffaf0', [40, 92], [30, 106], [42, 107], [52, 104]);
    c.fillStyle = '#2f7f9a'; c.fillRect(0, 148, W2, 44); c.fillStyle = 'rgba(255,255,255,.5)'; for (const [x, y] of [[24, 162], [120, 172], [70, 180]]) c.fillRect(x, y, 26, 3);
    hills(c, 196, 7, '#6f9a45', 1, 2); poly(c, '#d8b070', [36, H2], [150, H2], [128, 256], [138, 222], [116, 197], [104, 197], [118, 224], [92, 258]);
    for (const [x, y, h] of [[24, 250, 58], [54, 226, 38], [164, 262, 66], [156, 218, 34], [18, 318, 78], [178, 330, 80]]) spruce(c, x, y, h, h > 50 ? '#2c5a3c' : '#3f7a4a');
    c.save(); c.translate(98, 288); c.rotate(-0.12); c.fillStyle = '#c8352a'; c.beginPath(); c.roundRect(-21, -12, 42, 24, 7); c.fill(); c.fillStyle = '#ffe9c4'; c.beginPath(); c.roundRect(-12, -24, 24, 16, 5); c.fill(); c.fillStyle = '#2b3a4a'; c.fillRect(-9, -21, 18, 9); disc(c, -13, 12, 6, '#2b2340'); disc(c, 13, 12, 6, '#2b2340'); disc(c, -15, -2, 3, '#ffe27a'); disc(c, 15, -2, 3, '#ffe27a'); c.restore();
  },
};

/** What is behind a door (a canvas, so it can be shown elsewhere too). */
export function paintView(key) {
  const cv = document.createElement('canvas'); cv.width = W2; cv.height = H2;
  VIEW[key]?.(cv.getContext('2d'));
  return cv;
}
export const hasView = (key) => !!VIEW[key];

const DW = 1.2, DR = DW / 2, DH = 1.62; // the opening: its width, the arch's radius, the height the arch starts at
const arch = (s, r, y0 = 0) => { s.moveTo(-r, y0); s.lineTo(-r, DH); s.absarc(0, DH, r, Math.PI, 0, true); s.lineTo(r, y0); s.closePath(); return s; };
const viewGeo = () => sharedGeo('gh-view', () => {
  const g = new THREE.ShapeGeometry(arch(new THREE.Shape(), DR), 18), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / DW + 0.5, p.getY(i) / (DH + DR));
  return g;
});
const frameGeo = () => sharedGeo('gh-frame', () => {
  const s = arch(new THREE.Shape(), DR + 0.14); s.holes.push(arch(new THREE.Path(), DR));
  return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 16 });
});

/** One door: the painted view in its arch, two leaves standing open, the game's figure on a shelf over it, its mat.
 * live: what stays a thing of its own (the view, the turning figure); the rest is merged with the island's props. */
function makeWorldDoor(key) {
  const g = new THREE.Group(), live = new THREE.Group(), col = LOOK[key] ?? 0x8a5a32, map = new THREE.CanvasTexture(paintView(key));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const view = new THREE.Mesh(viewGeo(), new THREE.MeshBasicMaterial({ map, color: 0xe6e6e6 })); view.position.set(0, 0.06, 0.12); live.add(view);
  g.add(mesh(frameGeo(), col, 0, 0.06, 0));
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group(); leaf.position.set(s * (DR + 0.06), 0.06, 0.24); leaf.rotation.y = -s * 1.02;
    leaf.add(mesh(box(0.34, DH + 0.1, 0.06), col, s * 0.17, (DH + 0.1) / 2, 0), mesh(box(0.2, 0.5, 0.08), WOOD_DARK, s * 0.17, 1.2, 0, false), mesh(box(0.2, 0.5, 0.08), WOOD_DARK, s * 0.17, 0.5, 0, false), mesh(sph(0.04, 8, 6), COLORS.gold, s * 0.28, 0.86, 0.06, false));
    g.add(leaf);
  }
  g.add(mesh(box(1.1, 0.03, 0.62), col, 0, 0.075, 0.95, false), mesh(box(0.9, 0.032, 0.44), 0xfff0d0, 0, 0.077, 0.95, false));
  g.add(mesh(box(0.9, 0.07, 0.42), WOOD_DARK, 0, 2.42, 0.22));
  const icon = makeGameIcon(key); icon.scale.setScalar(0.31); icon.position.set(0, 2.81, 0.26); live.add(icon);
  return { g, live, icon };
}

/**
 * The house: { props (merged with the island's), live }. G: map.js GUESTHOUSE ({ w, d }); doors: GUEST_DOORS (house-local
 * x, z). live.userData: cabinets (like the Game
 * Hall's: { key, x, z, icon, kind }), roof (hidden while you are inside), sign(): writes the name again (the language).
 */
export function makeGuestHouse(M, G, doors) {
  const g = new THREE.Group(), live = new THREE.Group(), { w: W, d: D } = G, F = D / 2, B = -D / 2, wall = 0xf4dfb8, H = 3.3;
  g.add(mesh(box(W + 0.5, 0.12, D + 0.7), 0x9a94b2, 0, 0, 0.1, false));
  for (let i = 0, n = 8; i < n; i++) g.add(mesh(box(W, 0.02, D / n - 0.03), i % 2 ? WOOD : 0xd29a60, 0, 0.065, B + (i + 0.5) * (D / n), false));
  g.add(mesh(box(W, H, 0.3), wall, 0, H / 2, B - 0.15));
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.3, H, D + 0.3), wall, s * (W / 2 + 0.05), H / 2, -0.15));
    g.add(mesh(box(0.06, 0.95, D), 0x5f8f86, s * (W / 2 - 0.12), 0.5, 0, false), mesh(box(0.1, 0.1, D), WOOD_DARK, s * (W / 2 - 0.12), 1.0, 0, false));
    for (const z of [B + 0.1, F]) g.add(mesh(box(0.34, H, 0.34), WOOD_DARK, s * (W / 2 + 0.05), H / 2, z));
  }
  g.add(mesh(box(W, 0.95, 0.06), 0x5f8f86, 0, 0.5, B + 0.02, false), mesh(box(W, 0.1, 0.1), WOOD_DARK, 0, 1.0, B + 0.03, false), mesh(box(W + 0.3, 0.22, 0.34), WOOD_DARK, 0, H - 0.05, B - 0.12));
  const cabinets = [];
  for (const q of doors) {
    const door = makeWorldDoor(q.key); g.add(door.g); live.add(door.live);
    for (const o of [door.g, door.live]) { o.position.set(q.x, 0, q.z); o.rotation.y = q.rot || 0; }
    cabinets.push({ key: q.key, x: q.x, z: q.z, icon: door.icon, kind: 'guest' });
  }
  // a lamp on the wall between the doors
  doors.slice(1).forEach((q, i) => { const x = (q.x + doors[i].x) / 2; g.add(mesh(box(0.1, 0.22, 0.12), COLORS.ink, x, 2.42, B + 0.06, false), mesh(sph(0.11, 10, 8), M.lamp, x, 2.62, B + 0.16, false)); });
  // left: a bench with travellers' bags under a row of pegs with the hats the guests left behind
  const L = -W / 2 + 0.2, bag = (x, z, w, h, d, c) => { g.add(mesh(box(w, h, d), c, x, h / 2 + 0.07, z), mesh(box(w + 0.02, 0.05, d + 0.02), WOOD_DARK, x, h * 0.68 + 0.07, z, false), mesh(box(0.05, 0.07, 0.2), COLORS.ink, x, h + 0.1, z, false)); };
  bag(L + 0.42, 0.7, 0.42, 0.62, 0.78, 0xc8553a); bag(L + 0.4, 1.55, 0.36, 0.46, 0.6, 0x3f7fb8); bag(L + 0.42, 0.66, 0.34, 1.0, 0.5, 0xe0b04a);
  g.add(mesh(box(0.08, 0.14, 2.6), WOOD_DARK, L + 0.02, 2.0, 0.9, false));
  for (let i = 0; i < 4; i++) g.add(mesh(cyl(0.025, 0.025, 0.2, 6), COLORS.gold, L + 0.12, 2.0, -0.1 + i * 0.66, false).rotateZ(Math.PI / 2));
  const cone = (r, h, s) => sharedGeo(`gh-cone${r}|${h}|${s}`, () => new THREE.ConeGeometry(r, h, s));
  g.add(mesh(cyl(0.3, 0.3, 0.04, 14), 0xb8332a, L + 0.26, 1.86, -0.1, false), mesh(cone(0.19, 0.42, 12), 0xb8332a, L + 0.26, 2.06, -0.1, false)); // a wizard's
  g.add(mesh(sph(0.24, 14, 10), 0xffffff, L + 0.28, 1.88, 0.56, false), mesh(sph(0.19, 12, 8), 0x2b3a55, L + 0.38, 1.88, 0.56, false)); // a space helmet
  g.add(mesh(cyl(0.23, 0.26, 0.1, 16), 0xe0459a, L + 0.26, 1.9, 1.22, false), mesh(sph(0.05, 8, 6), 0xe0459a, L + 0.26, 1.98, 1.22, false)); // a painter's beret
  g.add(mesh(cyl(0.34, 0.34, 0.03, 16), 0xe8c86a, L + 0.26, 1.84, 1.88, false), mesh(sph(0.19, 12, 8), 0xe8c86a, L + 0.26, 1.88, 1.88, false)); // a straw hat
  // right: the desk with its bell, the guest book, and the keys
  const R = W / 2 - 0.2;
  g.add(mesh(box(0.7, 0.95, 2.0), WOOD, R - 0.5, 0.54, 1.0), mesh(box(0.86, 0.09, 2.16), WOOD_DARK, R - 0.5, 1.05, 1.0));
  g.add(mesh(cyl(0.13, 0.15, 0.05, 14), COLORS.ink, R - 0.62, 1.12, 1.7, false), mesh(sharedGeo('gh-bell', () => new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), COLORS.gold, R - 0.62, 1.14, 1.7, false), mesh(sph(0.025, 6, 5), COLORS.gold, R - 0.62, 1.275, 1.7, false));
  for (const s of [-1, 1]) g.add(mesh(box(0.42, 0.03, 0.28), 0xfffaf0, R - 0.56, 1.115, 0.85 + s * 0.145, false).rotateX(s * 0.1)); g.add(mesh(box(0.46, 0.02, 0.62), 0xb8332a, R - 0.56, 1.1, 0.85, false));
  g.add(mesh(box(0.06, 0.9, 1.5), WOOD_DARK, R + 0.02, 2.0, 1.0, false));
  for (let i = 0; i < 8; i++) { const z = 0.42 + (i % 4) * 0.38, y = 2.22 - Math.floor(i / 4) * 0.42; g.add(mesh(sph(0.03, 6, 5), COLORS.gold, R - 0.05, y + 0.08, z, false), mesh(box(0.02, 0.18, 0.05), [0xffc93c, 0xc9c3d6][i % 2], R - 0.06, y - 0.05, z, false)); }
  // the roof, its gable windows and the sign over the open front
  const roof = [mesh(box(W + 0.9, 0.2, D + 0.7), WOOD_DARK, 0, H + 0.1, 0.25), mesh(roofGeo(W + 1.1, D + 0.9, 1.6), 0x2f8f83, 0, H + 0.17, 0.25)];
  roof.push(mesh(box(0.7, 1.5, 0.7), 0xc9785a, W / 2 - 2.0, H + 1.5, -0.7), mesh(box(0.86, 0.16, 0.86), 0x8a4a3a, W / 2 - 2.0, H + 2.3, -0.7));
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  roof.push(mesh(box(5.6, 1.02, 0.16), WOOD_DARK, 0, H + 0.62, F + 0.62));
  const face = new THREE.Mesh(sharedGeo('gh-sign', () => new THREE.PlaneGeometry(5.34, 0.89)), new THREE.MeshBasicMaterial({ map: tex })); face.position.set(0, H + 0.62, F + 0.71); roof.push(face);
  for (const r of roof) live.add(r);
  // stepping stones from the road
  [[0, 0.75], [0.28, 1.6], [-0.12, 2.45], [0.2, 3.2]].forEach(([x, z], i) => g.add(mesh(cyl(0.44, 0.48, 0.08, 9), i % 2 ? 0xd8d0c0 : 0xc9c3d6, x, 0.03, F + z, false).rotateY(i)));
  for (const x of [-W / 2 + 1.2, W / 2 - 1.2]) { g.add(mesh(cyl(0.34, 0.26, 0.5, 12), 0xc9785a, x, 0.3, F + 0.75), mesh(sph(0.36, 10, 8), 0x5fae4a, x, 0.72, F + 0.75)); for (let i = 0; i < 5; i++) g.add(mesh(sph(0.075, 7, 5), [0xff7eb6, 0xffd23f, 0xffffff][i % 3], x + Math.sin(i * 1.26) * 0.26, 0.9 + (i % 2) * 0.1, F + 0.75 + Math.cos(i * 1.26) * 0.26, false)); }
  live.userData.sign = () => {
    const text = t('isl.guesthouse'), k = text + !!document.fonts?.check('700 66px Fredoka'); if (cv.dataset.k === k) return; cv.dataset.k = k; // (again once the font is here)
    const c = cv.getContext('2d'); c.fillStyle = '#fff3d6'; c.fillRect(0, 0, 768, 128);
    Object.values(LOOK).forEach((col, i) => { const x = i < 4 ? 26 + i * 40 : 742 - (i - 4) * 40, s = `#${col.toString(16).padStart(6, '0')}`; c.fillStyle = s; c.beginPath(); c.moveTo(x - 13, 100); c.lineTo(x - 13, 52); c.arc(x, 52, 13, Math.PI, 0); c.lineTo(x + 13, 100); c.fill(); });
    c.fillStyle = '#5a3a22'; c.font = '700 66px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 404, 68, 400); tex.needsUpdate = true;
  };
  live.userData.roof = roof; live.userData.cabinets = cabinets;
  return { props: g, live };
}
