import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { t } from '../../core/i18n.js';
import { mesh, box, cyl, sph, cone, WOOD, WOOD_DARK } from './models.js';
import { Fuse } from './models12.js';

// The fairground's attractions (where: map.js FAIR; what they do: fair.js). One for each guest game, and every one of
// them built from the same few things, the ones the Laser Ducks tent by them is made of: red and white cloth, painted
// wood, teal trim, gold balls, and a name board. What tells them apart is what they do, not another style: that is what
// keeps the island one place. A new one uses the kit below and nothing from its game's own world as it looks there.
// Each model is { props, live, obs, plats, sign, ... }: props stand still and are merged with the island's; live moves
// or lights up; obs and plats: in the way, and to stand on (local x, z). All face south (+z), where you come from.

export const CLOTH = [0xff5d73, 0xfff6ea];
const TEAL = 0x00a3b8, GOLD = COLORS.gold, PLANK = 0xd29a60;
const own = (c) => new THREE.MeshBasicMaterial({ color: c }); // (its colour changes: not shared)
const turn = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
const grow = (m, x, y, z) => { m.scale.set(x, y, z); return m; };
const torus = (r, w, a = Math.PI * 2, n = 28) => sharedGeo(`fr-tor${r}|${w}|${a}`, () => new THREE.TorusGeometry(r, w, 8, n, a));

// ---------- the kit ----------

/** A pointed cloth roof in red and white, a gold ball on top. */
function roof(g, r, h, y, x = 0, z = 0, n = 12) {
  for (let i = 0; i < n; i++) {
    g.add(mesh(sharedGeo(`fr-roof${r}|${h}|${n}|${i}`, () => new THREE.ConeGeometry(r, h, 2, 1, true, (i / n) * Math.PI * 2, (Math.PI * 2) / n + 0.01)), CLOTH[i % 2], x, y + h / 2, z));
    const a = ((i + 0.5) / n) * Math.PI * 2, w = 2 * r * Math.sin(Math.PI / n);
    g.add(turn(mesh(box(w, 0.2, 0.04), CLOTH[(i + 1) % 2], x + Math.sin(a) * r * 0.97, y - 0.08, z + Math.cos(a) * r * 0.97), 0, a, 0)); // (the edge that hangs down)
  }
  g.add(mesh(sph(0.13, 12, 8), GOLD, x, y + h + 0.06, z));
  bulbs(g, n, (k, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, y - 0.2, z + Math.cos(a) * r]; });
}
/** A round wooden floor with a cloth skirt. */
function deck(g, r, h, n = 20) {
  g.add(mesh(cyl(r, r, 0.08, 28), PLANK, 0, h, 0), mesh(cyl(r - 0.06, r - 0.06, h, 20), WOOD_DARK, 0, h / 2, 0, false));
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.add(turn(mesh(box((2 * Math.PI * r) / n + 0.02, h - 0.02, 0.05), CLOTH[i % 2], Math.sin(a) * r, h / 2, Math.cos(a) * r), 0, a, 0)); }
}
/** A striped post with a gold ball. */
function post(g, x, z, h, r = 0.07) {
  const n = Math.max(3, Math.round(h / 0.32));
  for (let i = 0; i < n; i++) g.add(mesh(cyl(r, r, h / n, 8), CLOTH[i % 2], x, (i + 0.5) * (h / n), z));
  g.add(mesh(sph(r * 1.7, 10, 8), GOLD, x, h + r, z));
}
/** The name board: leaning back a little, so it reads from above. write(): again (the language, the font). */
export function board(g, live, name, w, x, y, z, legs = true, h = 0.62) {
  const B = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round((512 * (h - 0.1)) / (w - 0.1));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), new THREE.MeshBasicMaterial({ map: tex, color: 0xf4f0ea })); face.position.z = 0.045;
  B.add(mesh(box(w, h, 0.08), TEAL, 0, 0, 0)); for (const s of [-1, 1]) B.add(mesh(sph(0.075, 8, 6), GOLD, s * w * 0.5, h / 2, 0));
  one(B); B.add(face); B.position.set(x, y, z); B.rotation.x = -0.6; live.add(B);
  if (legs) for (const s of [-1, 1]) g.add(mesh(cyl(0.05, 0.06, y, 8), WOOD_DARK, x + s * w * 0.34, y / 2, z - 0.08));
  return () => {
    const text = t(name), k = text + !!document.fonts?.check('700 66px Fredoka'); if (cv.dataset.k === k) return; cv.dataset.k = k;
    const c = cv.getContext('2d'), H = cv.height; c.fillStyle = '#fff3d6'; c.fillRect(0, 0, 512, H); c.fillStyle = '#5a3a22'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${Math.round(H * 0.66)}px Fredoka, system-ui, sans-serif`; c.fillText(text, 256, H * 0.54, 480); tex.needsUpdate = true;
  };
}
/** A stall: a counter in front, a painted wall behind it, a strip of awning over the wall. Returns where the wall is. */
function stall(g, w = 2.9) {
  const B = -0.95, F = 0.85, n = 10;
  g.add(mesh(box(w, 0.06, F - B + 0.2), PLANK, 0, 0.04, (F + B) / 2, false), mesh(box(w, 2.7, 0.12), 0xfff6ea, 0, 1.35, B - 0.06));
  for (const s of [-1, 1]) g.add(mesh(box(0.1, 1.0, F - B), TEAL, s * (w / 2 - 0.05), 0.5, (F + B) / 2), mesh(box(0.14, 2.8, 0.16), WOOD_DARK, s * (w / 2 - 0.04), 1.4, B));
  for (let i = 0; i < n; i++) { // the cloth on the counter's front, and the awning
    const x = (i + 0.5) * (w / n) - w / 2; g.add(mesh(box(w / n, 0.78, 0.06), CLOTH[i % 2], x, 0.41, F + 0.02));
    g.add(turn(mesh(box(w / n, 0.05, 0.92), CLOTH[i % 2], x, 2.72, B + 0.32), 0.42, 0, 0), mesh(box(w / n, 0.2, 0.04), CLOTH[(i + 1) % 2], x, 2.44, B + 0.74));
  }
  g.add(mesh(box(w + 0.1, 0.09, 0.42), WOOD, 0, 0.84, F - 0.08));
  bulbs(g, 8, (k) => [(k - 0.5) * (w - 0.2), 2.33, B + 0.77]);
  return { B, F, obs: [{ x: 0, z: -0.04, hw: w / 2, hd: 1.0 }] };
}
/** Small lamps in a row: they burn after dark (the map's lamp material). */
let LAMP = null;
function bulbs(g, n, at) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sph(0.055, 8, 6), LAMP); m.position.set(...at(i / (n - 1), i)); g.add(m); } }
/** A moving part as one mesh (its colours in the corners): everything in g but what glows or changes. Returns g. */
function one(g) {
  const F = new Fuse(), gone = []; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  g.traverse((o) => { const lamp = o.material === LAMP; if (!o.isMesh || (o.material.isMeshBasicMaterial && !lamp)) return; o.matrixWorld.clone().premultiply(inv).decompose(p, q, s); F.add(o.geometry, lamp ? 0xffe9b8 : o.material.color, p.toArray(), { q: q.clone(), s: s.toArray(), glow: lamp }); gone.push(o); });
  for (const o of gone) o.removeFromParent();
  for (const m of [F.mesh(), F.glowMesh()]) if (m) g.add(m);
  return g;
}
const out = (g, live, more) => ({ props: g, live, ...more });

// ---------- Soulspire: the haunted tower. Its windows light one by one; the lamp on top burns for the last fight won ----------

function soulspire() {
  const g = new THREE.Group(), live = new THREE.Group(), W1 = 0x6a5a8c, W2 = 0x5b4c7c; // (painted planks)
  g.add(mesh(cyl(1.6, 1.6, 0.14, 24), PLANK, 0, 0.07, 0));
  let y = 0.14;
  for (const [r, h] of [[1.25, 2.2], [0.92, 1.7]]) {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(turn(mesh(box(2 * r * Math.tan(Math.PI / 8) + 0.02, h, 0.12), i % 2 ? W1 : W2, Math.sin(a) * r, y + h / 2, Math.cos(a) * r), 0, a, 0)); }
    y += h; g.add(mesh(cyl(r + 0.16, r + 0.1, 0.14, 8), WOOD_DARK, 0, y, 0).rotateY(Math.PI / 8));
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(mesh(cyl(0.05, 0.05, 0.7, 6), WOOD_DARK, Math.cos(a) * 0.6, y + 0.35, Math.sin(a) * 0.6)); }
  roof(g, 1.05, 1.25, y + 0.72, 0, 0, 10);
  // the way in: a dark doorway with a curtain drawn to each side
  g.add(mesh(box(1.0, 1.5, 0.08), 0x15111f, 0, 0.9, 1.29, false), mesh(box(1.24, 0.14, 0.2), WOOD_DARK, 0, 1.72, 1.32));
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.add(turn(mesh(cyl(0.09, 0.13, 1.45, 8), CLOTH[i], s * (0.52 - i * 0.14), 0.88, 1.36), 0, 0, s * 0.06));
  const lit = [], win = (a, h, r, s = 1) => { const m = new THREE.Mesh(box(0.3 * s, 0.46 * s, 0.06), own(0x1d1830)); m.position.set(Math.sin(a) * r, h, Math.cos(a) * r); m.rotation.y = a; live.add(m); lit.push(m.material); };
  const q = Math.PI / 4; win(-q, 1.35, 1.33); win(q, 1.35, 1.33); win(0, 3.2, 1.0, 1.1); win(-q, 3.3, 1.0, 0.9); win(q, 3.3, 1.0, 0.9); win(0, 2.08, 1.33, 0.7);
  const lamp = new THREE.Mesh(sph(0.24, 14, 10), own(0x4a4a66)); lamp.position.set(0, y + 0.36, 0);
  const rays = new THREE.Group(), ray = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [0, Math.PI]) { const m = new THREE.Mesh(sharedGeo('fr-ray', () => new THREE.ConeGeometry(0.7, 3.4, 14, 1, true).rotateZ(Math.PI / 2).translate(1.8, 0, 0)), ray); m.rotation.y = s; rays.add(m); }
  rays.position.copy(lamp.position); rays.visible = false; live.add(lamp, rays);
  // two paper ghosts on a string, that come out from behind the tower
  const ghosts = [-1, 1].map((s) => { const b = new THREE.Group(); b.add(mesh(sph(0.2, 12, 10), 0xffffff, 0, 0.16, 0), mesh(cyl(0.2, 0.25, 0.34, 12), 0xffffff, 0, 0, 0)); for (const e of [-1, 1]) b.add(mesh(sph(0.035, 6, 5), COLORS.ink, e * 0.07, 0.19, 0.18, false)); b.userData.s = s; live.add(one(b)); return b; });
  const sign = board(g, live, 'game.soulspire', 1.8, 0, 2.5, 1.42, false);
  return out(g, live, { sign, lit, lamp, rays, ghosts, obs: [{ x: 0, z: 0, r: 1.4 }] });
}

// ---------- Foothold: tin bugs on two rails, to knock down ----------

function foothold() {
  const g = new THREE.Group(), live = new THREE.Group(), S = stall(g), w = 2.9;
  // the painted wall: red hills under an evening sky, and a little dome
  g.add(mesh(box(w - 0.3, 1.9, 0.02), 0xf0a468, 0, 1.1, S.B + 0.01, false));
  for (const [x, r, c, k] of [[-0.8, 0.75, 0xd8683c, 0.02], [0.5, 0.95, 0xc8553a, 0.03], [1.0, 0.5, 0xa8502f, 0.04]]) g.add(turn(mesh(sharedGeo(`fr-hill${r}`, () => new THREE.CylinderGeometry(r, r, 0.02, 24, 1, false, -Math.PI / 2, Math.PI)), c, x * 0.75, 0.3, S.B + k, false), Math.PI / 2, 0, 0).rotateY(Math.PI));
  // two rails of bugs, that go under when they are hit
  const bugs = [];
  for (let row = 0; row < 2; row++) {
    const y = 0.62 + row * 0.55, z = S.B + 0.72 - row * 0.38; g.add(mesh(box(w - 0.3, y - 0.1, 0.1), row ? TEAL : WOOD, 0, (y - 0.1) / 2 + 0.05, z));
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Group(), c = row ? 0x8ac926 : 0x9b5de5; b.add(grow(mesh(sph(0.17, 12, 8), c, 0, 0.17, 0), 1.15, 0.9, 0.5));
      for (const s of [-1, 1]) { b.add(mesh(sph(0.045, 8, 6), 0xffffff, s * 0.07, 0.23, 0.08, false), mesh(sph(0.022, 6, 5), COLORS.ink, s * 0.07, 0.23, 0.12, false)); for (let k = 0; k < 2; k++) b.add(turn(mesh(cyl(0.02, 0.02, 0.2, 5), COLORS.ink, s * (0.19 + k * 0.02), 0.1 + k * 0.08, 0, false), 0, 0, s * (0.7 + k * 0.5))); }
      b.userData = { row, i, y, down: 0 }; b.position.set(0, y - 0.05, z); live.add(one(b)); bugs.push(b);
    }
  }
  // the toy blaster on the counter turns after them
  const gun = new THREE.Group(); gun.add(turn(mesh(cyl(0.06, 0.08, 0.6, 10), TEAL, 0, 0.12, -0.16), Math.PI / 2, 0, 0), mesh(sph(0.13, 10, 8), 0xffc93c, 0, 0.12, 0.12), mesh(cyl(0.1, 0.14, 0.1, 10), WOOD_DARK, 0, 0.02, 0)); one(gun); gun.position.set(0.55, 0.9, S.F - 0.1); live.add(gun);
  const shot = new THREE.Mesh(sph(0.06, 8, 6), own(0xfff0a0)); shot.visible = false; live.add(shot);
  return out(g, live, { sign: board(g, live, 'game.foothold', 2.1, 0, 3.12, S.B + 0.1, false), bugs, gun, shot, w, obs: S.obs });
}

// ---------- Tachyon: two little ships on arms, that lift and fly round ----------

function tachyon() {
  const g = new THREE.Group(), live = new THREE.Group(), BLUE = 0x3b4fbf, WHITE = 0xfff6ea;
  deck(g, 1.05, 0.34); post(g, 0, 0, 2.5, 0.13);
  const spin = new THREE.Group(); spin.position.y = 1.7; live.add(spin);
  const top = new THREE.Group(); roof(top, 0.85, 0.6, 0.62); spin.add(one(top));
  const ships = [], fire = [], arms = [];
  for (const s of [0, 1]) {
    const arm = new THREE.Group(), q = new THREE.Group(); arm.rotation.y = s * Math.PI; const bar = new THREE.Group(); bar.add(turn(mesh(cyl(0.045, 0.045, 1.35, 8), GOLD, 0.7, 0, 0), 0, 0, Math.PI / 2)); arm.add(bar);
    q.add(turn(mesh(cone(0.2, 0.55, 12), CLOTH[0], 0, 0, 0.62), Math.PI / 2, 0, 0), turn(mesh(cyl(0.2, 0.24, 0.75, 12), s ? BLUE : TEAL, 0, 0, 0), Math.PI / 2, 0, 0), mesh(sph(0.15, 10, 8), 0x9ff0ff, 0, 0.17, 0.08));
    q.add(mesh(box(1.0, 0.05, 0.3), WHITE, 0, 0, -0.1), mesh(box(0.06, 0.34, 0.26), CLOTH[0], 0, 0.22, -0.3)); for (const e of [-1, 1]) q.add(mesh(sph(0.055, 8, 6), GOLD, e * 0.52, 0, -0.1));
    const f = new THREE.Mesh(sharedGeo('fr-fire', () => new THREE.ConeGeometry(0.12, 0.5, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.25)), own(0xffc060)); f.position.z = -0.38; q.add(f); fire.push(f);
    one(q); q.position.x = 1.42; bar.add(q); spin.add(arm); ships.push(q); arms.push(bar);
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; post(g, Math.sin(a) * 1.95, Math.cos(a) * 1.95, 0.62, 0.05); } // (the low fence round it, open in front)
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI * 2; if (i !== 0) g.add(turn(mesh(box(1.95, 0.05, 0.05), WOOD, Math.sin(a) * 1.69, 0.5, Math.cos(a) * 1.69, false), 0, a, 0)); }
  return out(g, live, { sign: board(g, live, 'game.tachyon', 1.7, -1.0, 1.05, 2.0), spin, ships, fire, arms, obs: [{ x: 0, z: 0, r: 1.85 }, { x: -1.0, z: 1.95, hw: 0.75, hd: 0.12 }] });
}

// ---------- Starhop: the moon bounce. On the cushion you weigh next to nothing ----------

export const MOON = { r: 1.75, top: 0.3 };
function starhop() {
  const g = new THREE.Group(), live = new THREE.Group(), mat = new THREE.Group(), n = 14;
  for (let i = 0; i < n; i++) mat.add(mesh(sharedGeo(`fr-mat${i}`, () => new THREE.CylinderGeometry(MOON.r, MOON.r + 0.06, MOON.top, 3, 1, false, (i / n) * Math.PI * 2, (Math.PI * 2) / n + 0.005)), CLOTH[i % 2], 0, MOON.top / 2, 0));
  mat.add(turn(mesh(torus(MOON.r, 0.15), TEAL, 0, 0.17, 0), Math.PI / 2, 0, 0)); live.add(one(mat));
  // the moon over it, a big balloon on a string, and a small one going round
  const P = new THREE.Group(), body = new THREE.Group(); body.add(mesh(sph(0.72, 24, 16), 0xffe9a8)); for (const [a, h, r] of [[0.3, 0.2, 0.2], [1.3, -0.25, 0.15], [2.6, 0.3, 0.22], [3.9, 0, 0.17], [5.1, 0.35, 0.13]]) body.add(mesh(sph(r, 10, 8), 0xf0cf7a, Math.sin(a) * 0.62 * Math.cos(h), Math.sin(h) * 0.62, Math.cos(a) * 0.62 * Math.cos(h), false));
  one(body); const orbit = new THREE.Group(); orbit.add(mesh(sph(0.17, 10, 8), TEAL, 1.15, 0, 0)); orbit.rotation.x = 0.3; P.add(body, orbit); P.position.set(1.5, 3.1, -1.75); live.add(P);
  g.add(mesh(cyl(0.02, 0.02, 2.4, 5), 0xffffff, 1.5, 1.2, -1.75, false), mesh(box(0.3, 0.3, 0.3), TEAL, 1.5, 0.15, -1.75));
  return out(g, live, { sign: board(g, live, 'game.starhop', 1.7, -1.3, 1.05, -2.15), mat, P, body, orbit, obs: [{ x: 1.5, z: -1.75, r: 0.22 }, { x: -1.3, z: -2.2, hw: 0.7, hd: 0.12 }], plats: [{ x: 0, z: 0, r: MOON.r, top: MOON.top, block: false, moon: true }] });
}

// ---------- Starlite: throw paint at the wall ----------

export const PAINTS = [0xff6fb5, 0x35c3e8, 0xffd23f];
function starlite() {
  const g = new THREE.Group(), live = new THREE.Group(), S = stall(g);
  g.add(mesh(box(2.4, 1.75, 0.03), 0xffffff, 0, 1.0, S.B + 0.02, false)); for (const s of [-1, 1]) g.add(mesh(box(0.08, 1.85, 0.06), WOOD, s * 1.22, 1.0, S.B + 0.03, false)); g.add(mesh(box(2.5, 0.08, 0.06), WOOD, 0, 0.12, S.B + 0.03, false));
  // three pots on the counter, a ladle in each
  PAINTS.forEach((c, i) => { const x = (i - 1) * 0.72; g.add(mesh(cyl(0.2, 0.16, 0.3, 14), 0xfff6ea, x, 1.03, S.F - 0.1), mesh(cyl(0.18, 0.18, 0.03, 14), c, x, 1.18, S.F - 0.1, false), turn(mesh(cyl(0.02, 0.02, 0.45, 5), WOOD_DARK, x + 0.1, 1.3, S.F - 0.14, false), 0.3, 0, -0.5)); });
  const splat = sharedGeo('fr-splat', () => { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, q = 1 + 0.22 * Math.sin(a * 5 + 1) + 0.12 * Math.sin(a * 8); if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(q, 0); } return new THREE.ShapeGeometry(s); });
  const spots = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(splat, toon(PAINTS[i % 3])); m.position.set([-0.8, 0.1, 0.75, -0.3, 0.9, -0.9, 0.45, -0.55, 0.2, -0.1, 0.6, -0.75][i], [0.75, 1.35, 0.6, 0.5, 1.4, 1.35, 1.0, 1.1, 0.55, 0.95, 1.55, 1.6][i], S.B + 0.045 + i * 0.002); m.rotation.z = i * 1.3; m.userData = { size: 0.17 + ((i * 0.27) % 1) * 0.13, k: i < 8 ? 1 : 0 }; live.add(m); spots.push(m); }
  const balls = PAINTS.map((c, i) => { const m = mesh(sph(0.09, 10, 8), c, 0, 0, 0); m.visible = false; m.userData = { i, t: -1 }; live.add(m); return m; });
  return out(g, live, { sign: board(g, live, 'game.starlite', 2.1, 0, 3.12, S.B + 0.1, false), spots, balls, F: S.F, obs: S.obs });
}

// ---------- Beanopocene: a whole country on a table, and a glass to look at it with ----------

export const MINI = { k: 0.62, y: 0.5 }; // (how small, and the table's height)
function beanopocene() {
  const T = new THREE.Group(), g = new THREE.Group(), live = new THREE.Group(), small = new THREE.Group(), GRASS = [0x5aa84a, 0x76c063, 0x8fd16a];
  deck(T, 1.55, MINI.y); for (const o of [g, small]) { o.scale.setScalar(MINI.k); o.position.y = MINI.y + 0.04; } T.add(g); live.add(small);
  for (const [i, [r, h]] of [[2.15, 0.34], [1.6, 0.68], [0.98, 1.02]].entries()) g.add(mesh(cyl(r - 0.07, r, h, 22), GRASS[i], i * 0.12, h / 2, -i * 0.16));
  for (const [x, z, y, r, c, w] of [[-1.35, 1.12, 0.35, 0.3, 0xf0d060, 0.7], [1.5, 1.05, 0.35, 0.5, 0xf0d060, 0.6]]) for (let i = 0; i < 4; i++) g.add(turn(mesh(box(w, 0.05, 0.08), i % 2 ? c : 0xa8764a, x + Math.sin(r) * i * 0.11, y, z + Math.cos(r) * i * 0.11 - 0.15, false), 0, r, 0));
  g.add(grow(mesh(cyl(0.34, 0.34, 0.03, 18), 0x4a9fd8, 0.95, 0.695, 0.62, false), 1.2, 1, 0.75));
  const lights = own(0x6a5a48); // (their windows, one material: lit after dark)
  const house = (x, y, z, c, s = 1) => { const w = new THREE.Mesh(box(0.07, 0.08, 0.02), lights); w.position.set(x, y + 0.09 * s, z + 0.09 * s); small.add(w); g.add(mesh(box(0.2 * s, 0.17 * s, 0.17 * s), 0xfff6e0, x, y + 0.085 * s, z), turn(mesh(cone(0.18 * s, 0.17 * s, 4), c, x, y + 0.25 * s, z), 0, Math.PI / 4, 0)); };
  for (const [x, y, z, c, s] of [[-0.75, 0.68, 0.75, 0xff8c42, 1.2], [-1.0, 0.68, 0.45, 0xff8c42, 1.1], [-0.5, 0.68, 1.02, 0xff8c42, 1.0], [0.35, 1.02, 0.15, 0xd8443a, 1.4], [0.0, 1.02, 0.28, 0xd8443a, 1.2], [0.62, 1.02, -0.1, 0xd8443a, 1.1], [1.75, 0.34, 0.3, 0x4c8bd6, 1.2], [1.6, 0.34, 0.62, 0x4c8bd6, 1.0]]) house(x, y, z, c, s);
  for (const [x, y, z] of [[-1.75, 0.34, 0.1], [-1.6, 0.34, -0.4], [-1.85, 0.34, -0.2], [-0.6, 0.68, -1.0], [-1.1, 0.68, -0.5], [1.4, 0.68, -0.5], [1.2, 0.68, -0.85], [-0.45, 1.02, -0.45], [0.8, 0.34, 1.75]]) g.add(mesh(cone(0.16, 0.4, 7), 0x2f7a42, x, y + 0.2, z));
  g.add(mesh(cyl(0.06, 0.1, 0.42, 8), 0xffffff, -0.2, 1.22, 0.1), mesh(cone(0.09, 0.12, 8), 0xb8762f, -0.2, 1.48, 0.1));
  const mill = new THREE.Group(); for (let i = 0; i < 4; i++) { const b = mesh(box(0.06, 0.34, 0.015), 0xffffff, 0, 0.18, 0, false), h = new THREE.Group(); h.add(b); h.rotation.z = (i / 4) * Math.PI * 2; mill.add(h); } one(mill); mill.position.set(-0.2, 1.4, 0.21); small.add(mill);
  const folk = []; for (let i = 0; i < 9; i++) { const c = [0xff8c42, 0xd8443a, 0x4c8bd6][i % 3], b = new THREE.Group(); b.add(mesh(sharedGeo('fr-bean', () => new THREE.CapsuleGeometry(0.085, 0.1, 4, 10).translate(0, 0.135, 0)), c), mesh(sph(0.02, 6, 5), 0xffffff, -0.032, 0.19, 0.078, false), mesh(sph(0.02, 6, 5), 0xffffff, 0.032, 0.19, 0.078, false));
    const L = [[1.87, 0.34, 0, 0], [1.3, 0.68, 0.12, -0.16], [0.72, 1.02, 0.24, -0.32]][i % 3]; b.userData = { r: L[0], y: L[1], cx: L[2], cz: L[3], a: i * 0.9, v: (i % 2 ? -1 : 1) * (0.16 + (i % 4) * 0.03) }; small.add(one(b)); folk.push(b); }
  T.add(mesh(cyl(0.16, 0.22, 0.1, 12), WOOD_DARK, 0.9, 0.05, 1.75), mesh(cyl(0.04, 0.05, 0.85, 8), WOOD, 0.9, 0.45, 1.75));
  const glass = new THREE.Group(); glass.add(mesh(torus(0.34, 0.045), GOLD)); const pane = new THREE.Mesh(sharedGeo('fr-pane', () => new THREE.CircleGeometry(0.33, 24)), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); glass.add(pane); glass.position.set(0.9, 1.2, 1.75); live.add(glass);
  return out(T, live, { sign: board(T, live, 'game.beanopocene', 2.0, -0.75, 1.02, 1.85), mill, folk, glass, lights, obs: [{ x: 0, z: 0, r: 1.58 }, { x: 0.9, z: 1.75, r: 0.22 }, { x: -0.75, z: 1.8, hw: 0.85, hd: 0.12 }] });
}

// ---------- Tenning: small wooden cars round a track ----------

export const TRACK = { a: 1.75, b: 1.05 }; // the middle of the road (an ellipse)
function tenning() {
  const g = new THREE.Group(), live = new THREE.Group(), n = 36;
  const oval = (key, a, b, h) => sharedGeo(`fr-oval${key}`, () => new THREE.CylinderGeometry(1, 1, h, 40).scale(a, 1, b));
  g.add(mesh(oval('o', 2.4, 1.7, 0.2), PLANK, 0, 0.1, 0), mesh(oval('r', 2.25, 1.55, 0.03), 0xb98f6a, 0, 0.215, 0, false), mesh(oval('i', 1.2, 0.52, 0.12), 0x7cbf5a, 0, 0.22, 0, false));
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.add(turn(mesh(box(0.37, 0.2, 0.09), CLOTH[i % 2], Math.sin(a) * 2.34, 0.26, Math.cos(a) * 1.64), 0, Math.atan2(Math.sin(a) / 2.34, Math.cos(a) / 1.64), 0)); }
  // painted wooden trees and a mountain in the middle, and the chequered line
  for (const [x, z, h] of [[-0.6, 0.05, 1.0], [-0.95, -0.1, 0.75]]) for (let i = 0; i < 3; i++) g.add(mesh(cone(0.27 - i * 0.06, h * 0.42, 9), i % 2 ? 0x2c7a4a : 0x35905a, x, 0.38 + i * h * 0.24, z));
  g.add(mesh(cone(0.5, 1.1, 5), 0x8a93a8, 0.45, 0.8, -0.05), mesh(cone(0.2, 0.42, 5), 0xffffff, 0.45, 1.17, -0.05));
  for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) g.add(mesh(box(0.13, 0.02, 0.17), (i + k) % 2 ? 0xffffff : COLORS.ink, -0.06 + k * 0.13, 0.24, 0.68 + i * 0.17, false));
  const cars = [0xc8352a, TEAL].map((c, i) => {
    const q = new THREE.Group(); q.add(mesh(sharedGeo('fr-car', () => new THREE.CapsuleGeometry(0.17, 0.42, 5, 12).rotateX(Math.PI / 2).scale(1.1, 0.85, 1)), c, 0, 0.2, 0), mesh(sph(0.16, 12, 8), 0xffe9c4, 0, 0.35, -0.04));
    for (const x of [-1, 1]) for (const z of [-1, 1]) q.add(turn(mesh(cyl(0.1, 0.1, 0.08, 10), COLORS.ink, x * 0.18, 0.1, z * 0.22), 0, 0, Math.PI / 2));
    const eyes = own(0xb8b09a); for (const s of [-1, 1]) { const m = new THREE.Mesh(sph(0.045, 8, 6), eyes); m.position.set(s * 0.09, 0.23, 0.36); q.add(m); }
    q.userData = { a: 0.35 - i * 1.0, v: 0, eyes }; live.add(one(q)); return q;
  });
  return out(g, live, { sign: board(g, live, 'game.tenning', 1.8, 0, 1.05, -1.95), cars, obs: [{ ax: -0.95, az: 0, bx: 0.95, bz: 0, r: 1.62 }, { x: 0, z: -1.95, hw: 0.7, hd: 0.12 }] });
}

const MAKE = { soulspire, foothold, tachyon, starhop, starlite, beanopocene, tenning };
export function makeAttraction(key, lamp) { LAMP = lamp; return MAKE[key](); }

/** The fairground's own name board, over the row, on two striped posts. { props, live, sign } */
export function makeFairSign(lamp) {
  LAMP = lamp;
  const g = new THREE.Group(), live = new THREE.Group();
  for (const s of [-1, 1]) post(g, s * 2.35, -0.1, 4.1, 0.12);
  bulbs(g, 14, (k) => [(k - 0.5) * 4.4, 3.82, -0.24]); bulbs(g, 14, (k) => [(k - 0.5) * 4.4, 2.92, 0.32]);
  return { props: g, live, sign: board(g, live, 'isl.fair', 4.6, 0, 3.35, 0, false, 0.95) };
}
/** A tall striped post for the strings of flags. */
export function makeFairPost(h) { const g = new THREE.Group(); post(g, 0, 0, h, 0.08); return g; }
