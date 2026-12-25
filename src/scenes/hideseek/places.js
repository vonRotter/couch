import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, faceted } from '../../core/palette.js';
import { makeTree, makeFlower, makeRock, seeded } from '../../core/world.js';
import { geo, sphere, cylinder, part } from './props.js';

// The three places of Hide & Seek: the garden, the toy room (a train runs around it), and the museum at night (dark,
// but for the seeker's lantern). A place has boxes and round things that are solid, the five props to hide as, and
// where the seeker counts. All are the same size, so the camera stays put.

export const HW = 12.5, HD = 8; // half width / depth inside the fence or walls
export const SEATS_Z = -HD - 1.25; // found players cheer from behind the back fence

// Solid things in the garden (axis-aligned boxes and circles).
const SHED = { x: -9.3, z: -5.7, hw: 2.2, hd: 1.6 };
const GARDEN_BOXES = [
  SHED,
  { x: 2.6, z: -5.3, hw: 3, hd: 0.5, kind: 'hedge' },
  { x: -4.4, z: 2.6, hw: 0.5, hd: 2.3, kind: 'hedge' },
  { x: 5.6, z: -0.6, hw: 0.5, hd: 1.7, kind: 'hedge' },
  { x: -8.9, z: 4, hw: 1.9, hd: 1.0, kind: 'bed' },
  { x: 1.6, z: 5.9, hw: 2.4, hd: 0.75, kind: 'bed' },
];
const POND = { x: 8.6, z: 4.4, r: 2.3 };

function lawnTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  // Mowed stripes.
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i % 2 ? '#79d45a' : '#86de66';
    g.fillRect(i * 51.2, 0, 51.2, 512);
  }
  const rand = seeded(4);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 160; i++) g.fillRect(rand() * 512, rand() * 512, 3, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGarden(s, place) {
  const rand = seeded(17);

  const outer = new THREE.Mesh(new THREE.CircleGeometry(90, 40), toon(COLORS.grassDark));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.02;
  outer.receiveShadow = true;
  s.add(outer);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 0.6, HD * 2 + 0.6), new THREE.MeshToonMaterial({ map: lawnTexture(), gradientMap: toon(0xffffff).gradientMap }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  s.add(lawn);

  // Stepping stones from the gate to the shed.
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const x = THREE.MathUtils.lerp(0, -8.4, k) + Math.sin(k * 5) * 1.2;
    const z = THREE.MathUtils.lerp(HD - 0.4, -3.9, k);
    const st = new THREE.Mesh(cylinder('stone', 0.42, 0.45, 0.06, 12), toon(0xe6dfd0));
    st.position.set(x, 0.03, z);
    st.scale.set(1, 1, 0.8);
    st.receiveShadow = true;
    s.add(st);
  }

  buildFence(s);
  buildShed(s);

  // Hedges and raised flower beds.
  for (const b of GARDEN_BOXES) {
    if (b.kind === 'hedge') {
      const h = new THREE.Mesh(new RoundedBoxGeometry(b.hw * 2, 1.0, b.hd * 2, 3, 0.3), toon(0x3fae5a));
      h.position.set(b.x, 0.5, b.z);
      h.castShadow = h.receiveShadow = true;
      s.add(h);
      const n = Math.round(Math.max(b.hw, b.hd) * 2);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n - 0.5;
        const bump = new THREE.Mesh(geo('hedgeBump', () => faceted(new THREE.IcosahedronGeometry(0.4, 1))), toon(0x4cc46a));
        bump.position.set(b.x + (b.hw > b.hd ? k * b.hw * 2 : 0), 0.95, b.z + (b.hw > b.hd ? 0 : k * b.hd * 2));
        bump.castShadow = true;
        s.add(bump);
      }
    } else if (b.kind === 'bed') {
      const frame = new THREE.Mesh(new RoundedBoxGeometry(b.hw * 2, 0.34, b.hd * 2, 2, 0.08), toon(0xb87a48));
      frame.position.set(b.x, 0.17, b.z);
      frame.castShadow = frame.receiveShadow = true;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(b.hw * 2 - 0.25, 0.05, b.hd * 2 - 0.25), toon(0x7a5236));
      soil.position.set(b.x, 0.34, b.z);
      s.add(frame, soil);
      const cols = Math.round(b.hw * 2.2), rows = Math.max(1, Math.round(b.hd * 2));
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const f = makeFlower(rand);
          f.position.set(b.x - b.hw + 0.4 + (i / Math.max(1, cols - 1)) * (b.hw * 2 - 0.8), 0.34, b.z - b.hd + 0.4 + (rows > 1 ? (j / (rows - 1)) * (b.hd * 2 - 0.8) : b.hd - 0.4));
          f.scale.setScalar(1.3);
          s.add(f);
        }
      }
    }
  }

  // The pond with a rocky rim, lily pads and a rubber duck.
  const water = new THREE.Mesh(cylinder('pond', POND.r, POND.r, 0.06, 32), toon(COLORS.water));
  water.position.set(POND.x, 0.03, POND.z);
  water.receiveShadow = true;
  const deep = new THREE.Mesh(cylinder('pondDeep', POND.r * 0.55, POND.r * 0.55, 0.07, 28), toon(COLORS.waterDeep));
  deep.position.set(POND.x + 0.2, 0.035, POND.z - 0.1);
  s.add(water, deep);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = makeRock(rand, 0.38);
    r.position.set(POND.x + Math.cos(a) * (POND.r + 0.1), 0.08, POND.z + Math.sin(a) * (POND.r + 0.1));
    s.add(r);
  }
  for (const [x, z] of [[-0.9, 0.6], [0.8, -0.9], [-0.3, -1.2]]) {
    const pad = new THREE.Mesh(cylinder('lily', 0.32, 0.32, 0.03, 14), toon(0x58b947));
    pad.position.set(POND.x + x, 0.08, POND.z + z);
    s.add(pad);
  }
  place.duck = new THREE.Group();
  part(place.duck, sphere(0.26), COLORS.candyYellow, 0, 0.18, 0).scale.set(1.2, 0.8, 1);
  part(place.duck, sphere(0.16), COLORS.candyYellow, 0.18, 0.4, 0);
  part(place.duck, sphere(0.07), 0xff8c42, 0.34, 0.38, 0).scale.set(1.4, 0.6, 1);
  part(place.duck, sphere(0.03, 8, 6), COLORS.ink, 0.27, 0.45, 0.09);
  part(place.duck, sphere(0.03, 8, 6), COLORS.ink, 0.27, 0.45, -0.09);
  place.duck.position.set(POND.x, 0.05, POND.z);
  s.add(place.duck);

  // Trees and bushes outside the fence.
  for (let i = 0; i < 16; i++) {
    const x = -HW - 2 + (i / 15) * (HW * 2 + 4) + (rand() - 0.5) * 1.2;
    const tr = makeTree(rand, 1.1 + rand() * 0.5);
    tr.position.set(x, 0, -HD - 3.4 - rand() * 2.5);
    s.add(tr);
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tr = makeTree(rand, 1 + rand() * 0.4);
      tr.position.set(sx * (HW + 2.6 + rand() * 1.5), 0, -HD + 1 + i * 4.5);
      s.add(tr);
    }
  }
}

function buildFence(s) {
  const spots = [];
  const step = 0.62;
  for (let x = -HW; x <= HW + 0.01; x += step) {
    spots.push([x, -HD - 0.35]);
    if (Math.abs(x) > 1.3) spots.push([x, HD + 0.35]); // gate gap in the front
  }
  for (let z = -HD + step; z < HD; z += step) { spots.push([-HW - 0.35, z]); spots.push([HW + 0.35, z]); }
  const picket = new THREE.InstancedMesh(geo('picket', () => new THREE.BoxGeometry(0.16, 0.8, 0.08)), toon(COLORS.white), spots.length);
  const tip = new THREE.InstancedMesh(geo('picketTip', () => new THREE.ConeGeometry(0.115, 0.18, 4)), toon(COLORS.white), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  spots.forEach(([x, z], i) => {
    const side = Math.abs(z) < HD; // side fences face along x
    q.setFromEuler(new THREE.Euler(0, side ? Math.PI / 2 : 0, 0));
    m.compose(new THREE.Vector3(x, 0.4, z), q, one);
    picket.setMatrixAt(i, m);
    q.setFromEuler(new THREE.Euler(0, Math.PI / 4 + (side ? Math.PI / 2 : 0), 0));
    m.compose(new THREE.Vector3(x, 0.89, z), q, new THREE.Vector3(1, 1, 0.5));
    tip.setMatrixAt(i, m);
  });
  picket.castShadow = tip.castShadow = true;
  s.add(picket, tip);
  const rail = (x, z, w, d) => {
    for (const y of [0.25, 0.6]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), toon(0xf3ede0));
      r.position.set(x, y, z);
      s.add(r);
    }
  };
  rail(0, -HD - 0.4, HW * 2 + 0.8, 0.05);
  rail(-(HW + 1.3) / 2, HD + 0.4, HW - 1.3, 0.05);
  rail((HW + 1.3) / 2, HD + 0.4, HW - 1.3, 0.05);
  rail(-HW - 0.4, 0, 0.05, HD * 2 + 0.8);
  rail(HW + 0.4, 0, 0.05, HD * 2 + 0.8);
  // Gate posts.
  for (const sx of [-1, 1]) part(s, cylinder('gatePost', 0.14, 0.14, 1.2, 10), 0xffffff, sx * 1.4, 0.6, HD + 0.35);
}

function buildShed(s) {
  const g = new THREE.Group();
  const w = SHED.hw * 2, d = SHED.hd * 2;
  const walls = new THREE.Mesh(new RoundedBoxGeometry(w, 2.1, d, 2, 0.08), toon(0xc98b5a));
  walls.position.y = 1.05;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  // Roof: two slanted panels.
  for (const sz of [-1, 1]) {
    const panel = new THREE.Mesh(new RoundedBoxGeometry(w + 0.5, 0.14, d / 2 + 0.55, 2, 0.05), toon(0xff5d73));
    panel.position.set(0, 2.55, sz * (d / 4 + 0.05));
    panel.rotation.x = sz * 0.55;
    panel.castShadow = true;
    g.add(panel);
  }
  // Triangular gable that fills the space under the roof.
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, 0.95); tri.closePath();
  const gGeo = new THREE.ExtrudeGeometry(tri, { depth: w - 0.1, bevelEnabled: false });
  gGeo.translate(0, 0, -(w - 0.1) / 2);
  const gable = new THREE.Mesh(gGeo, toon(0xd9a06a));
  gable.rotation.y = Math.PI / 2;
  gable.position.y = 2.08;
  g.add(gable);
  const door = new THREE.Mesh(new RoundedBoxGeometry(0.95, 1.6, 0.1, 2, 0.04), toon(0x8a5a36));
  door.position.set(0.7, 0.8, d / 2 + 0.03);
  const knob = new THREE.Mesh(sphere(0.06), toon(COLORS.gold));
  knob.position.set(0.35, 0.8, d / 2 + 0.1);
  const win = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.7, 0.08, 2, 0.04), toon(0xbfe9ff));
  win.position.set(-0.9, 1.25, d / 2 + 0.03);
  const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.1), toon(COLORS.white));
  frameV.position.set(-0.9, 1.25, d / 2 + 0.06);
  const frameH = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.1), toon(COLORS.white));
  frameH.position.set(-0.9, 1.25, d / 2 + 0.06);
  const box = new THREE.Mesh(new RoundedBoxGeometry(1, 0.25, 0.35, 2, 0.06), toon(0xb87a48));
  box.position.set(-0.9, 0.82, d / 2 + 0.2);
  g.add(door, knob, win, frameV, frameH, box);
  for (let i = 0; i < 3; i++) {
    const f = makeFlower(seeded(40 + i));
    f.position.set(-1.2 + i * 0.3, 0.92, d / 2 + 0.2);
    g.add(f);
  }
  g.position.set(SHED.x, 0, SHED.z);
  s.add(g);
}

const box = (s, w, h, d, color, x, y, z, r = 0.08) => { const m = part(s, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), color, x, y, z); m.receiveShadow = true; return m; };
const floor = (s, w, d, color, x, z, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), toon(color)); m.position.set(x, y, z); m.receiveShadow = true; s.add(m); return m; };
const round = (s, r, color, x, z, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), toon(color)); m.position.set(x, y, z); m.receiveShadow = true; s.add(m); return m; };

// ---------- the toy room ----------

/** The train's track: an oval. */
export const TRACK = { x: 1.4, z: 0.5, rx: 7.2, rz: 4.3, speed: 4.6, cars: 4 };
const TOY_BOXES = [
  { x: -9.6, z: -5.7, hw: 2.4, hd: 1.7, kind: 'bed' }, { x: 11.2, z: -1.6, hw: 0.9, hd: 2.6, kind: 'shelf' }, { x: -9.7, z: 4.9, hw: 1.6, hd: 1.3, kind: 'castle' },
  { x: 10.3, z: 6.4, hw: 1.7, hd: 0.9, kind: 'chest' }, { x: 3.6, z: -6.8, hw: 2.5, hd: 0.7, kind: 'desk' }, { x: 3.4, z: 0.4, hw: 1.5, hd: 1.0, kind: 'house' },
];

/** Where on the track something is, and how far from it: { a: angle, off: signed distance }. */
export function onTrack(x, z) {
  const dx = x - TRACK.x, dz = z - TRACK.z, a = Math.atan2(dz / TRACK.rz, dx / TRACK.rx), tx = Math.cos(a) * TRACK.rx, tz = Math.sin(a) * TRACK.rz, d = Math.hypot(dx - tx, dz - tz);
  return { a, off: Math.hypot(dx / TRACK.rx, dz / TRACK.rz) < 1 ? -d : d, x: TRACK.x + tx, z: TRACK.z + tz };
}
/** The train's cars at a time: [{ x, z, yaw }]. */
export function trainAt(time) {
  return Array.from({ length: TRACK.cars }, (_, i) => {
    const a = (time * TRACK.speed) / 5.9 - i * 0.2, dx = -Math.sin(a) * TRACK.rx, dz = Math.cos(a) * TRACK.rz;
    return { x: TRACK.x + Math.cos(a) * TRACK.rx, z: TRACK.z + Math.sin(a) * TRACK.rz, yaw: Math.atan2(dx, dz) };
  });
}

function buildToys(s, place) {
  floor(s, 80, 60, 0x8f6fb8, 0, 0, -0.03);
  for (let i = 0; i < 16; i++) floor(s, HW * 2 + 0.7, 1.0, i % 2 ? 0xe9b883 : 0xdfa970, 0, -HD + 0.15 + i * 1.03);
  round(s, 3.3, 0x7ad0e8, 1.4, 0.5, 0.012).scale.set(1.45, 1, 0.82);
  round(s, 2.8, 0xfff3dc, 1.4, 0.5, 0.018).scale.set(1.45, 1, 0.82);
  // walls: the back one is low, so the found ones can cheer from the window seat
  box(s, HW * 2 + 1.4, 0.7, 0.35, 0xffffff, 0, 0.35, -HD - 0.45);
  for (const sx of [-1, 1]) { box(s, 0.35, 1.5, HD * 2 + 1, 0xffd6e7, sx * (HW + 0.5), 0.75, 0); box(s, 0.45, 0.2, HD * 2 + 1.1, 0xffffff, sx * (HW + 0.5), 1.5, 0); }
  box(s, HW * 2 + 1.4, 0.4, 0.35, 0xffffff, 0, 0.2, HD + 0.45);
  floor(s, HW * 2 + 1.4, 2.4, 0xff9fc6, 0, SEATS_Z - 0.4, 0.0);
  const wall = box(s, HW * 2 + 1.6, 4.4, 0.4, 0xffc9de, 0, 2.2, SEATS_Z - 1.7);
  wall.castShadow = false;
  for (let i = 0; i < 24; i++) part(s, sphere(0.13), [0xffffff, 0xff8fb8, 0xffe08a][i % 3], -HW + 0.6 + i * 1.05, 2.1 + (i % 4) * 0.55, SEATS_Z - 1.48).scale.z = 0.3;
  for (const x of [-5.5, 6.5]) { box(s, 3.6, 2.1, 0.14, 0xffffff, x, 2.6, SEATS_Z - 1.5); box(s, 3.2, 1.75, 0.16, 0x9fe0ff, x, 2.6, SEATS_Z - 1.47); box(s, 0.12, 1.8, 0.2, 0xffffff, x, 2.6, SEATS_Z - 1.45); }
  // bed
  const b = TOY_BOXES[0];
  box(s, b.hw * 2, 0.55, b.hd * 2, 0xffffff, b.x, 0.28, b.z, 0.12); box(s, b.hw * 2 - 0.1, 0.4, b.hd * 2 - 0.1, 0x7b6cf6, b.x + 0.35, 0.68, b.z, 0.18); box(s, 1.1, 0.35, 2.1, 0xffffff, b.x - 1.6, 0.86, b.z, 0.16); box(s, 0.2, 1.5, b.hd * 2, 0xffd23f, b.x - b.hw, 0.75, b.z);
  for (let i = 0; i < 5; i++) part(s, sphere(0.17), 0xffd23f, b.x - 0.3 + i * 0.6, 0.89, b.z - 0.7 + (i % 2) * 1.4).scale.y = 0.15;
  // bookcase
  const c = TOY_BOXES[1];
  box(s, c.hw * 2, 1.5, c.hd * 2, 0xc98b5a, c.x, 0.75, c.z);
  for (let i = 0; i < 13; i++) box(s, 1.1, 0.42 + (i % 3) * 0.08, 0.28, [0xff5d73, 0x4cc9f0, 0xffc93c, 0x3ddc97, 0x9b5de5][i % 5], c.x - 0.1, 1.72 + (i % 3) * 0.04, c.z - 2.25 + i * 0.37, 0.04);
  // block castle
  const k = TOY_BOXES[2];
  for (const [x, z, col] of [[-1, -0.7, 0xff5d73], [1, -0.7, 0x4cc9f0], [-1, 0.7, 0xffc93c], [1, 0.7, 0x3ddc97]]) { box(s, 1.1, 1.1, 1.1, col, k.x + x, 0.55, k.z + z); const r = part(s, geo('toyCone', () => new THREE.ConeGeometry(0.62, 0.8, 4)), col === 0xffc93c ? 0xff5d73 : 0xffc93c, k.x + x, 1.5, k.z + z); r.rotation.y = Math.PI / 4; }
  box(s, 1.1, 0.8, 2.2, 0x9b5de5, k.x, 0.4, k.z);
  // toy chest
  const h = TOY_BOXES[3];
  box(s, h.hw * 2, 0.8, h.hd * 2, 0x3a86ff, h.x, 0.4, h.z); box(s, h.hw * 2 + 0.15, 0.2, h.hd * 2 + 0.15, 0x2f6fd8, h.x, 0.85, h.z);
  const star = part(s, sphere(0.3), 0xffd23f, h.x, 0.45, h.z + h.hd); star.scale.z = 0.2;
  // desk with crayons
  const d = TOY_BOXES[4];
  box(s, d.hw * 2, 0.9, d.hd * 2, 0xffffff, d.x, 0.45, d.z); box(s, d.hw * 2 + 0.2, 0.16, d.hd * 2 + 0.2, 0xffb347, d.x, 0.95, d.z);
  box(s, 1.4, 0.03, 0.9, 0xffffff, d.x - 0.9, 1.05, d.z).rotation.y = 0.2;
  for (let i = 0; i < 5; i++) { const m = part(s, cylinder('crayon', 0.07, 0.07, 0.7, 10), [0xff5d73, 0x3ddc97, 0x3a86ff, 0xffc93c, 0x9b5de5][i], d.x + 0.5 + i * 0.35, 1.1, d.z + (i % 2) * 0.25 - 0.1); m.rotation.set(Math.PI / 2, 0, 0.3 * (i - 2)); }
  // dollhouse in the middle of the track
  const o = TOY_BOXES[5];
  box(s, o.hw * 2, 1.15, o.hd * 2, 0xfff3dc, o.x, 0.58, o.z);
  for (const sz of [-1, 1]) { const r = box(s, o.hw * 2 + 0.3, 0.12, 1.45, 0xff6fae, o.x, 1.52, o.z + sz * 0.53); r.rotation.x = sz * 0.68; }
  for (const x of [-0.95, 0.95]) box(s, 0.5, 0.5, 0.08, 0x9fe0ff, o.x + x, 0.65, o.z + o.hd + 0.01);
  box(s, 0.5, 0.8, 0.08, 0x9b5de5, o.x, 0.42, o.z + o.hd + 0.02);
  // the track and the train
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2, m = part(s, geo('sleeper', () => new THREE.BoxGeometry(1.0, 0.05, 0.2)), 0xa0704a, TRACK.x + Math.cos(a) * TRACK.rx, 0.03, TRACK.z + Math.sin(a) * TRACK.rz); m.rotation.y = -Math.atan2(Math.sin(a) * TRACK.rx, Math.cos(a) * TRACK.rz); m.castShadow = false; }
  for (const e of [-0.28, 0.28]) { const pts = Array.from({ length: 80 }, (_, i) => { const a = (i / 80) * Math.PI * 2, nx = Math.cos(a) * TRACK.rz, nz = Math.sin(a) * TRACK.rx, n = Math.hypot(nx, nz); return new THREE.Vector3(TRACK.x + Math.cos(a) * TRACK.rx + (nx / n) * e, 0.09, TRACK.z + Math.sin(a) * TRACK.rz + (nz / n) * e); }); part(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.035, 5, true), 0xb8c0d0); }
  place.train = Array.from({ length: TRACK.cars }, (_, i) => {
    const g = new THREE.Group(), col = [0xff5d73, 0x4cc9f0, 0xffc93c, 0x3ddc97][i];
    box(g, 0.62, 0.3, 1.05, col, 0, 0.36, 0);
    if (i === 0) { const boiler = part(g, cylinder('boiler', 0.24, 0.24, 0.7, 18), 0xe0465c, 0, 0.62, 0.18); boiler.rotation.x = Math.PI / 2; box(g, 0.6, 0.55, 0.36, 0x3a86ff, 0, 0.76, -0.33); box(g, 0.72, 0.1, 0.5, 0xffd23f, 0, 1.06, -0.33); part(g, cylinder('funnel', 0.12, 0.07, 0.3, 14), COLORS.ink, 0, 0.98, 0.36); } else for (let q = 0; q < 3; q++) part(g, sphere(0.17), [0xffffff, 0xff9fd0, 0x9ff0c8][(q + i) % 3], 0, 0.6, -0.3 + q * 0.3);
    for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) { const w = part(g, cylinder('wheel', 0.15, 0.15, 0.08, 14), COLORS.ink, x, 0.17, z); w.rotation.z = Math.PI / 2; }
    s.add(g);
    return g;
  });
}

// ---------- the museum at night ----------

const MUSEUM_BOXES = [
  { x: 5.4, z: -2.6, hw: 2.9, hd: 1.2, kind: 'dino' }, { x: -4.6, z: -2.4, hw: 1.5, hd: 0.7, kind: 'case' }, { x: -5.6, z: 4.4, hw: 1.5, hd: 0.7, kind: 'case' }, { x: 9.9, z: 4.8, hw: 1.3, hd: 1.3, kind: 'case' }, { x: 2.6, z: 5.2, hw: 1.5, hd: 0.7, kind: 'case' },
];
const MUSEUM_ROUNDS = [{ x: -8.4, z: 1.2, r: 0.75 }, { x: -1.2, z: -5.6, r: 0.75 }, { x: 10.6, z: -5.6, r: 0.75 }, { x: 6.6, z: 2.6, r: 0.75 }];

function buildMuseum(s, place) {
  floor(s, 80, 60, 0x2a2748, 0, 0, -0.03);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 8; j++) floor(s, 2.0, 2.06, (i + j) % 2 ? 0xd9d4ea : 0xb9b2d6, -12 + i * 2, -7.2 + j * 2.06);
  floor(s, 20, 2.2, 0xb8405a, 0, 0.6, 0.012); floor(s, 19.6, 1.9, 0xd25570, 0, 0.6, 0.018);
  const wall = box(s, HW * 2 + 1.6, 5, 0.4, 0x5a6f9e, 0, 2.5, SEATS_Z - 1.7);
  wall.castShadow = false;
  floor(s, HW * 2 + 1.4, 2.4, 0x7a5aa0, 0, SEATS_Z - 0.4);
  for (const sx of [-1, 1]) { box(s, 0.35, 1.5, HD * 2 + 1, 0x5a6f9e, sx * (HW + 0.5), 0.75, 0); box(s, 0.45, 0.2, HD * 2 + 1.1, COLORS.gold, sx * (HW + 0.5), 1.5, 0); }
  box(s, HW * 2 + 1.4, 0.35, 0.35, 0x5a6f9e, 0, 0.18, HD + 0.45);
  // velvet ropes along the back: the found ones cheer behind them
  for (let i = 0; i <= 14; i++) { const x = -HW + (i * HW * 2) / 14; part(s, cylinder('ropePost', 0.07, 0.12, 0.85, 10), COLORS.gold, x, 0.42, -HD - 0.4); if (i < 14) part(s, geo('rope', () => new THREE.TorusGeometry(0.86, 0.05, 8, 16, Math.PI * 0.72).rotateZ(Math.PI * 1.14)), 0xe0465c, x + HW / 14, 1.33, -HD - 0.4); }
  // paintings: simple shapes in gold frames
  const pics = [[0x9fe0ff, 0xffd23f], [0xffb3c7, 0x9b5de5], [0xbdf0c8, 0xff5d73], [0xffe3a0, 0x3a86ff], [0xc9b8ff, 0x3ddc97]];
  pics.forEach(([bg, fg], i) => { const x = -9.6 + i * 4.8; box(s, 2.6, 2.0, 0.12, COLORS.gold, x, 2.9, SEATS_Z - 1.46); box(s, 2.25, 1.65, 0.14, bg, x, 2.9, SEATS_Z - 1.44); part(s, sphere(0.45, 20, 14), fg, x - 0.3 + (i % 3) * 0.3, 2.85 + (i % 2) * 0.2, SEATS_Z - 1.36).scale.z = 0.1; });
  // pillars
  for (const r of MUSEUM_ROUNDS) { part(s, cylinder('pillarFoot', 0.75, 0.75, 0.25, 22), 0x8b86b0, r.x, 0.12, r.z); part(s, cylinder('pillar', 0.52, 0.58, 1.3, 20), 0xeceaf6, r.x, 0.85, r.z); part(s, cylinder('pillarTop', 0.72, 0.6, 0.22, 22), 0x8b86b0, r.x, 1.58, r.z); part(s, sphere(0.34, 18, 12), COLORS.gold, r.x, 1.95, r.z); }
  // glass cases with a gem in each
  const glass = new THREE.MeshToonMaterial({ color: 0xbfe9ff, gradientMap: toon(0xffffff).gradientMap, transparent: true, opacity: 0.3, depthWrite: false });
  MUSEUM_BOXES.forEach((b, i) => {
    if (b.kind === 'dino') return;
    box(s, b.hw * 2, 0.7, b.hd * 2, 0x7a4a34, b.x, 0.35, b.z);
    const g = new THREE.Mesh(new THREE.BoxGeometry(b.hw * 2 - 0.2, 0.8, b.hd * 2 - 0.2), glass);
    g.position.set(b.x, 1.1, b.z);
    s.add(g);
    for (let q = 0; q < 3; q++) { const gem = part(s, geo('gem', () => faceted(new THREE.OctahedronGeometry(0.2, 0))), [0xff5d73, 0x3ddc97, 0x4cc9f0, 0xffc93c][(q + i) % 4], b.x + (q - 1) * b.hw * 0.6, 0.98, b.z); gem.scale.y = 1.3; }
  });
  // the dinosaur skeleton on its platform
  const d = MUSEUM_BOXES[0], bone = 0xfff3dc;
  box(s, d.hw * 2, 0.35, d.hd * 2, 0x6b5a8c, d.x, 0.17, d.z);
  const spine = new THREE.CatmullRomCurve3([[-2.6, 1.0, 0.2], [-1.5, 1.25, 0], [-0.2, 1.6, 0], [0.9, 1.6, 0], [1.6, 2.1, 0], [2.0, 2.6, 0]].map(([x, y, z]) => new THREE.Vector3(d.x + x, y, d.z + z)));
  part(s, new THREE.TubeGeometry(spine, 30, 0.1, 8), bone);
  for (let i = 0; i < 6; i++) { const p = spine.getPoint(0.34 + i * 0.07), r = part(s, geo('rib', () => new THREE.TorusGeometry(0.42, 0.05, 6, 16, Math.PI * 1.5).rotateZ(-Math.PI * 0.25 + Math.PI / 2 + Math.PI / 4).rotateY(Math.PI / 2)), bone, p.x, p.y - 0.4, p.z); r.scale.setScalar(1 - Math.abs(i - 2.5) * 0.1); }
  for (const [x, z] of [[-0.5, 0.45], [-0.5, -0.45], [0.8, 0.4], [0.8, -0.4]]) { const l = part(s, cylinder('dinoLeg', 0.1, 0.08, 1.2, 8), bone, d.x + x, 0.9, d.z + z); l.rotation.z = x > 0 ? -0.15 : 0.2; }
  part(s, sphere(0.36), bone, d.x + 2.3, 2.75, d.z).scale.set(1.5, 0.85, 0.9);
  for (const sz of [-1, 1]) part(s, sphere(0.09), COLORS.ink, d.x + 2.3, 2.86, d.z + sz * 0.28);
  // moonlight from the high windows, and stars that glow in the dark on the ceiling lamps' cords
  const moon = new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.16, depthWrite: false });
  for (const x of [-7.4, 0.6, 8.4]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.4).rotateX(-Math.PI / 2), moon); m.geometry.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0.35, 0)); m.position.set(x, 0.03, -4.2); s.add(m); }
}

export const PLACES = [
  { key: 'garden', props: ['gnome', 'pumpkin', 'bush', 'pot', 'can'], boxes: GARDEN_BOXES, rounds: [POND], start: { x: -9.3, z: -3.35 }, sky: ['#9fe0ff', '#fff4dc'], build: buildGarden },
  { key: 'toys', props: ['teddy', 'blocks', 'ball', 'robot', 'drum'], boxes: TOY_BOXES, rounds: [], start: { x: -9.6, z: -3.1 }, sky: ['#ffd6e7', '#fff4dc'], build: buildToys, train: true },
  { key: 'museum', props: ['vase', 'bust', 'helmet', 'globe', 'chest'], boxes: MUSEUM_BOXES, rounds: MUSEUM_ROUNDS, start: { x: -10.6, z: -6.6 }, sky: ['#1b1a3a', '#3b3566'], build: buildMuseum, dark: true },
];
