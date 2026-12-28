import * as THREE from 'three';
import { makeHat } from '../../core/character.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { Build } from './build.js';

// The child who plays: hoodie in the profile's colour, the profile's hat, and a face and hair chosen at the mirror
// (profile.look). In the games they imagine, they are the bean.

export const SKIN = [0xffdcc4, 0xf3c19c, 0xdda077, 0xb97a50, 0x8d5636, 0x5f3a26];
export const HAIR = [0x2a2026, 0x5a3826, 0x8f5a30, 0xd9a441, 0xf0dc9a, 0xc2522c, 0x4a6fd6];
export const CUTS = ['short', 'bob', 'curls', 'ponytail', 'buns', 'long'];

/** What a profile looks like (nothing chosen yet: something of its own, always the same for that profile). */
export function lookOf(prof) {
  const id = String(prof?.id || prof?.name || 'x');
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const L = prof?.look && typeof prof.look === 'object' ? prof.look : {};
  const pick = (v, list, k) => (Number.isInteger(v) && v >= 0 && v < list.length ? v : (h >>> k) % list.length);
  return { skin: pick(L.skin, SKIN, 2), hair: pick(L.hair, HAIR, 5), cut: pick(L.cut, CUTS, 9) };
}

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

function hairOn(b, cut, c) {
  // a cap of hair with the face left free, then what makes the cut
  b.add(new THREE.SphereGeometry(0.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), c, 0, 0.06, -0.035, { r: [-0.32, 0, 0], s: [1.04, 1.02, 1.04] });
  b.sph(0.2, c, -0.13, 0.33, 0.21, { s: [1.1, 0.5, 0.6], r: [0.5, 0, 0.35] });
  b.sph(0.2, c, 0.13, 0.33, 0.21, { s: [1.1, 0.5, 0.6], r: [0.5, 0, -0.35] });
  if (cut === 'short') b.sph(0.1, c, 0.02, 0.46, -0.05, { s: [1, 0.7, 1.4] });
  if (cut === 'bob' || cut === 'long') {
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
}

export class Child {
  constructor(prof) {
    this.group = new THREE.Group();
    this.yaw = this.want = 0;
    this.walk = 0; this.sit = 0; this.sitting = false; this.reach = 0; this.blink = 2;
    this.dress(prof);
  }

  dress(prof) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
    const L = lookOf(prof), skin = SKIN[L.skin], hood = PLAYER_COLORS[prof?.colorIndex]?.hex ?? PLAYER_COLORS[0].hex, trousers = 0x4d5f86;
    this.body = new THREE.Group();
    this.group.add(this.body);
    const torso = new Build();
    torso.turn([[0, 0], [0.27, 0.01], [0.3, 0.08], [0.28, 0.3], [0.21, 0.5], [0.13, 0.56], [0, 0.57]], hood, 0, 0.42, 0);
    torso.tor(0.17, 0.075, shade(hood, 0.86), 0, 0.96, -0.05, { r: [Math.PI / 2 - 0.35, 0, 0], s: [1.05, 1, 1] }); // the hood
    torso.box(0.3, 0.14, 0.08, shade(hood, 0.88), 0, 0.5, 0.24, { round: 0.04 }); // the pocket
    torso.box(0.03, 0.2, 0.03, 0xfff6e6, -0.07, 0.72, 0.22, { r: [-0.35, 0, 0], round: 0.012 }).box(0.03, 0.2, 0.03, 0xfff6e6, 0.07, 0.72, 0.22, { r: [-0.35, 0, 0], round: 0.012 });
    this.body.add(torso.mesh());

    this.head = new THREE.Group();
    this.head.position.y = 1.32;
    const head = new Build();
    head.sph(0.38, skin, 0, 0, 0, { s: [1, 0.95, 0.95], seg: 28 });
    for (const s of [-1, 1]) {
      head.sph(0.08, skin, s * 0.37, -0.04, 0, { s: [0.6, 1, 0.8] });
      head.sph(0.07, new THREE.Color(skin).lerp(new THREE.Color(0xff6f6f), 0.38).getHex(), s * 0.21, -0.12, 0.29, { s: [1.1, 0.65, 0.35] });
    }
    head.sph(0.045, shade(skin, 0.93), 0, -0.05, 0.37, { s: [1, 0.8, 0.8] });
    head.tor(0.075, 0.016, 0x7a3b34, 0, -0.12, 0.335, { arc: Math.PI, r: [0.15, 0, Math.PI] }); // a smile
    hairOn(head, CUTS[L.cut], HAIR[L.hair]);
    this.head.add(head.mesh());
    this.eyes = new THREE.Group();
    const eyes = new Build();
    for (const s of [-1, 1]) eyes.sph(0.052, 0x2b2340, s * 0.14, 0, 0, { s: [0.85, 1.25, 0.6] }).sph(0.018, 0xffffff, s * 0.14 + 0.015, 0.022, 0.03);
    this.eyes.add(eyes.mesh(false));
    this.eyes.position.set(0, 0.02, 0.345);
    this.head.add(this.eyes);
    const hat = makeHat(prof?.hat ?? 1);
    this.hatSlot = new THREE.Group();
    this.hatSlot.position.y = 0.37;
    this.hatSlot.scale.setScalar(0.95);
    this.hatSlot.add(hat);
    this.hat = hat;
    this.head.add(this.hatSlot);
    this.body.add(this.head);

    this.arms = []; this.legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.22, 0.86, 0);
      arm.add(new Build().add(new THREE.CapsuleGeometry(0.08, 0.26, 6, 14), hood, 0, -0.17, 0).sph(0.075, skin, 0, -0.38, 0.01).mesh());
      this.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(s * 0.13, 0.46, 0);
      leg.add(new Build().add(new THREE.CapsuleGeometry(0.105, 0.2, 6, 14), trousers, 0, -0.16, 0).cyl(0.09, 0.09, 0.1, 0xfff6e6, 0, -0.4, 0).sph(0.12, 0xf2e6d0, 0, -0.4, 0.06, { s: [0.85, 0.55, 1.35] }).mesh());
      this.legs.push(leg);
      this.body.add(arm, leg);
    }
  }

  face(dx, dz) { if (Math.hypot(dx, dz) > 0.01) this.want = Math.atan2(dx, dz); }

  update(dt, moving = 0) {
    let d = this.want - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 11);
    this.group.rotation.y = this.yaw;
    this.walk += dt * 9.5 * moving;
    this.sit += ((this.sitting ? 1 : 0) - this.sit) * Math.min(1, dt * 7);
    const s = this.sit, sw = Math.sin(this.walk) * 0.75 * moving;
    this.body.position.y = Math.abs(Math.cos(this.walk)) * 0.05 * moving - 0.34 * s;
    this.body.rotation.z = Math.sin(this.walk) * 0.03 * moving;
    this.body.rotation.x = 0.1 * s;
    for (const [i, side] of [[0, 1], [1, -1]]) {
      this.legs[i].rotation.set(sw * side - 1.45 * s, 0, 0);
      this.legs[i].rotation.y = (i ? 0.45 : -0.45) * s;
      this.arms[i].rotation.set(-sw * side * 0.8 - (0.55 + this.reach * 0.75) * s + Math.sin(performance.now() / 260 + i * 2) * 0.1 * this.reach * s, 0, (i ? 1 : -1) * 0.22);
    }
    this.head.rotation.x = 0.16 * s;
    this.head.position.y = 1.32 + Math.sin(performance.now() / 900) * 0.006;
    this.blink -= dt;
    this.eyes.scale.y = this.blink < 0 ? 0.12 : 1;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3.5;
    if (this.hat?.userData.spin) this.hat.userData.spin.rotation.y += dt * (3 + moving * 18);
  }
}
