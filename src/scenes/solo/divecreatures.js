import * as THREE from 'three';
import { toon } from '../../core/palette.js';
import { calmOn } from '../../core/assist.js';

// The dive's ambient creatures (the underwater round): round shapes that read from the side view, never flat or
// edge-on, each with its own motion. A sea turtle that paddles back and forth (turning round, not popping), a
// school of little fish that turns as one and swishes its tails, and jellies (a soft bell that pulses, frilly
// ribbons that trail). Fish critters' tails swish too (dive.js, sea.js marks the tail).

const INK = 0x2b2340;

/** A jelly: a bell (pulses) with a frill and trailing ribbons. glow: a night jelly (see-through, brighter). */
export function makeJelly(color, { glow = false } = {}) {
  const g = new THREE.Group();
  const bellMat = glow ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false }) : toon(color, { transparent: true, opacity: 0.78 });
  if (glow) bellMat.userData = {};
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bellMat);
  bell.scale.set(1, 0.85, 1);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow ? bellMat : toon(0xffffff, { transparent: true, opacity: 0.5 }));
  inner.position.y = 0.08;
  inner.scale.set(1, 0.7, 1);
  const frill = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 24), glow ? bellMat : toon(color));
  frill.rotation.x = Math.PI / 2;
  frill.position.y = 0.02;
  const pulse = new THREE.Group();
  pulse.add(bell, inner, frill);
  g.add(pulse);
  if (!glow) {
    // a face: the dive is for children, and a jelly with a smile reads as a friend
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), toon(INK)); e.position.set(s * 0.13, 0.17, 0.37); pulse.add(e); }
  }
  // ribbons: thin wavy strips facing the camera, each a chain of short segments that trail and sway
  const ribbons = [];
  const rMat = glow ? bellMat : toon(color, { transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Group();
    r.position.set((i - 2.5) * 0.12, 0, (i % 2) * 0.12 - 0.06);
    let parent = r;
    const segs = [];
    for (let k = 0; k < 5; k++) {
      const seg = new THREE.Group();
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.012), rMat);
      m.position.y = -0.1;
      seg.add(m);
      seg.position.y = k ? -0.2 : -0.02;
      parent.add(seg);
      segs.push(seg);
      parent = seg;
    }
    r.userData.segs = segs;
    ribbons.push(r);
    g.add(r);
  }
  g.userData = { pulse, ribbons, ph: Math.random() * 6 };
  return g;
}

/** Every frame: the bell pulses (pushes the jelly up a little), the ribbons wave behind. */
export function animateJelly(j, t) {
  const u = j.userData, p = t * 2.2 + u.ph;
  const beat = Math.max(0, Math.sin(p)); // a squeeze, then a slow open
  u.pulse.scale.set(1 + beat * 0.12, 1 - beat * 0.16, 1 + beat * 0.12);
  u.ribbons.forEach((r, i) => r.userData.segs.forEach((s, k) => { s.rotation.z = Math.sin(p - k * 0.7 + i) * (0.12 + k * 0.05); }));
  return beat;
}

/** A sea turtle: a domed shell with plates, a pale belly, a head with a smile, flippers that paddle. Faces +x. */
export function makeTurtle() {
  const g = new THREE.Group();
  const shellMat = toon(0x3f8a5a), plate = toon(0x5aa86a), skin = toon(0x9ad48a), belly = toon(0xf0e0b0);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
  shell.scale.set(1.25, 0.62, 1);
  const under = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 6, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), belly);
  under.scale.set(1.2, 0.22, 0.95);
  g.add(shell, under);
  // plates: a ring of raised patches round a middle one
  const pg = new THREE.SphereGeometry(0.26, 8, 6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2, mid = i === 6;
    const p = new THREE.Mesh(pg, plate);
    const rx = mid ? 0 : Math.cos(a) * 0.62, rz = mid ? 0 : Math.sin(a) * 0.48;
    const y = Math.sqrt(Math.max(0, 1 - (rx / 1.06) ** 2 - (rz / 0.85) ** 2)) * 0.53;
    p.position.set(rx * 1.04, y, rz * 1.02);
    p.scale.set(1.1, 0.3, 1);
    g.add(p);
  }
  const head = new THREE.Group();
  head.position.set(1.12, 0.08, 0);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skin);
  hm.scale.set(1.25, 0.95, 1);
  head.add(hm);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), toon(0xffffff));
    e.position.set(0.18, 0.1, s * 0.2);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), toon(INK));
    p.position.set(0.22, 0.1, s * 0.24);
    head.add(e, p);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 4, 10, Math.PI), toon(INK));
  smile.position.set(0.3, -0.06, 0.14);
  smile.rotation.set(0, 0.9, Math.PI);
  head.add(smile);
  g.add(head);
  // flippers: front ones long (they paddle), back ones short
  const fg = new THREE.SphereGeometry(0.3, 10, 6);
  const flips = [];
  for (const [x, z, sx, sz, front] of [[0.55, 0.78, 1.7, 0.5, 1], [0.55, -0.78, 1.7, 0.5, 1], [-0.75, 0.6, 0.9, 0.4, 0], [-0.75, -0.6, 0.9, 0.4, 0]]) {
    const piv = new THREE.Group();
    piv.position.set(x, -0.04, z * 0.85);
    const f = new THREE.Mesh(fg, skin);
    f.scale.set(sx * 0.5, 0.16, sz);
    f.position.set(-0.15 * sx, 0, Math.sign(z) * 0.22);
    f.rotation.y = Math.sign(z) * (front ? 0.5 : -0.4);
    piv.add(f);
    piv.userData = { front, s: Math.sign(z) };
    g.add(piv);
    flips.push(piv);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), skin);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-1.15, 0, 0);
  g.add(tail);
  g.userData = { flips, head };
  return g;
}

export function animateTurtle(T, t) {
  for (const f of T.userData.flips) {
    const k = f.userData.front ? 1 : 0.5;
    f.rotation.x = f.userData.s * Math.sin(t * 2.2) * 0.6 * k; // up and down, both sides together (a turtle's stroke)
    f.rotation.y = Math.cos(t * 2.2) * 0.3 * k;
  }
  T.userData.head.rotation.z = Math.sin(t * 1.1) * 0.08;
}

/** A little fish of the school: a round body, a tail that swishes (faces +x). */
function schoolFish(mat, tailMat) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat);
  b.scale.set(1.5, 0.85, 0.7);
  const tail = new THREE.Group();
  tail.position.x = -0.18;
  const tm = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), tailMat);
  tm.rotation.z = Math.PI / 2;
  tm.position.x = -0.06;
  tm.scale.set(1, 1, 0.35);
  tail.add(tm);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), toon(INK));
  eye.position.set(0.12, 0.03, 0.08);
  const eye2 = eye.clone();
  eye2.position.z = -0.08;
  g.add(b, tail, eye, eye2);
  g.userData.tail = tail;
  return g;
}

/** A school of little yellow fish; animateSchool moves it along a slow loop and turns it smoothly. */
export function makeSchool(rand, n = 18) {
  const g = new THREE.Group();
  const mat = toon(0xffd23f), tailMat = toon(0xff9f1c);
  const fish = [];
  for (let i = 0; i < n; i++) {
    const f = schoolFish(mat, tailMat);
    const o = new THREE.Vector3((rand() - 0.5) * 3, (rand() - 0.5) * 1.4, (rand() - 0.5) * 1.6);
    f.position.copy(o);
    g.add(f);
    fish.push({ f, o, ph: rand() * 6 });
  }
  g.userData = { fish, yaw: 0, prev: null };
  return g;
}

export function animateSchool(S, t, dt, center) {
  const u = S.userData;
  const x = center.x + Math.sin(t * 0.2) * 14, y = center.y + Math.sin(t * 0.5) * 1.5;
  const vx = Math.cos(t * 0.2) * 14 * 0.2;
  S.position.set(x, y, center.z);
  // turn smoothly to face the way it swims, turned a little toward the camera (never edge-on)
  const want = vx >= 0 ? -0.35 : Math.PI + 0.35;
  let d = want - u.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  u.yaw += d * Math.min(1, dt * 2.5);
  for (const F of u.fish) {
    F.f.rotation.y = u.yaw + Math.sin(t * 1.3 + F.ph) * 0.12;
    F.f.position.y = F.o.y + Math.sin(t * 2 + F.ph) * 0.08;
    F.f.userData.tail.rotation.y = Math.sin(t * 12 + F.ph) * 0.5;
  }
}

/** Swish a fish critter's tail (sea.js makeFish marks it) and keep it turned a little toward the camera. */
export function swishFish(model, t, ph, moving) {
  const tail = model.userData.tailMesh;
  if (tail) tail.rotation.y = Math.sin(t * (moving ? 11 : 5) + ph) * (moving ? 0.5 : 0.25);
}

/** Reduce flashing: nothing here flashes, but the night jellies' glow beats more gently. */
export const gentle = () => calmOn();
