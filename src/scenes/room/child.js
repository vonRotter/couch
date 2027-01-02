import * as THREE from 'three';
import { makeHat } from '../../core/character.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { Build } from './build.js';
import { KINDS, COATS, coatOf } from '../../core/animals.js';
import { EYES, FACES, GLASSES, TOPS, TROUSERS, SHOES, lookOf, placesOf, headOn, tailOn, faceOn, glassesOn, topOn } from './look.js';

// Who plays: an animal or a little monster (core/animals.js) in a top of the profile's colour, with the profile's hat, and the rest as
// chosen at the mirror (profile.look, look.js). In the games they imagine, the same animal is small and round.

const HEAD_Y = 1.27;

export class Child {
  constructor(prof) {
    this.group = new THREE.Group();
    this.yaw = this.want = 0;
    this.walk = 0; this.sit = 0; this.sitting = false; this.reach = 0; this.blink = 2;
    this.dress(prof);
  }

  dress(prof) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
    const L = lookOf(prof), kind = prof?.doll ? null : KINDS[L.kind], coat = coatOf({ kind: KINDS[L.kind], coat: COATS[L.coat] }), at = placesOf(kind), color = PLAYER_COLORS[prof?.colorIndex]?.hex ?? PLAYER_COLORS[0].hex;
    const limb = kind === 'panda' ? coat.dark : coat.fur, trousers = TROUSERS[L.trousers] ?? limb, shoes = SHOES[L.shoes], paw = kind === 'fox' || kind === 'penguin' ? coat.dark : limb;
    this.body = new THREE.Group();
    this.group.add(this.body);
    const torso = new Build(), sleeve = topOn(torso, TOPS[L.top], color, TROUSERS[L.trousers] ?? 0x4d5f86);
    tailOn(torso, kind, coat);
    this.body.add(torso.mesh());

    this.head = new THREE.Group();
    this.head.position.y = HEAD_Y;
    const head = new Build();
    headOn(head, kind, coat);
    faceOn(head, FACES[L.face]);
    glassesOn(head, GLASSES[L.glasses], at);
    this.head.add(head.mesh());
    this.eyes = new THREE.Group();
    const eyes = new Build();
    for (const [x, y, z, r] of at.eyes) {
      if (at.big) eyes.sph(r, 0xffffff, x, y, z, { s: [1, 1.02, 0.55], seg: 26 }).sph(r * 0.6, EYES[L.eyes], x * 0.95, y, z + r * 0.33, { s: [1, 1.05, 0.5] }).sph(r * 0.36, 0x1d1826, x * 0.95, y, z + r * 0.52, { s: [1, 1.05, 0.5], seg: 14 }).sph(r * 0.15, 0xffffff, x * 0.95 + r * 0.2, y + r * 0.26, z + r * 0.64, { seg: 10 });
      else {
        eyes.sph(r, EYES[L.eyes], x, y, z, { s: [0.88, 1.2, 0.6] }).sph(0.019, 0xffffff, x + 0.016, y + 0.026, z + 0.032);
        if (L.eyes) eyes.sph(0.032, 0x1d1826, x, y - 0.004, z + 0.018, { s: [0.85, 1.2, 0.6], seg: 12 });
      }
    }
    this.eyes.add(eyes.mesh(false));
    this.eyes.position.set(0, at.y, at.z);
    this.head.add(this.eyes);
    const hat = makeHat(prof?.hat ?? 1);
    this.hatSlot = new THREE.Group();
    this.hatSlot.position.y = 0.36 + at.hat;
    this.hatSlot.scale.setScalar(0.95);
    this.hatSlot.add(hat);
    this.hat = hat;
    this.head.add(this.hatSlot);
    this.body.add(this.head);

    this.arms = []; this.legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.235, 0.87, 0);
      const a = new Build().add(new THREE.CapsuleGeometry(0.085, 0.22, 6, 14), sleeve.short ? limb : color, 0, -0.16, 0).sph(0.09, limb, 0, -0.35, 0.01);
      if (sleeve.short) a.add(new THREE.CapsuleGeometry(0.1, 0.07, 6, 14), color, 0, -0.07, 0);
      if (sleeve.stripes) for (const y of [-0.08, -0.18, -0.28]) a.cyl(0.0885, 0.0885, 0.045, 0xfff6e6, 0, y - 0.022, 0, { seg: 16 });
      arm.add(a.mesh());
      this.arms.push(arm);
      const leg = new THREE.Group(), l = new Build().add(new THREE.CapsuleGeometry(0.11, 0.18, 6, 14), trousers, 0, -0.18, 0);
      leg.position.set(s * 0.14, 0.46, 0);
      if (shoes) l.cyl(0.09, 0.09, 0.1, 0xfff6e6, 0, -0.4, 0);
      l.sph(0.13, shoes ?? paw, 0, -0.395, 0.06, { s: [0.92, 0.58, 1.3] });
      leg.add(l.mesh());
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
      this.arms[i].rotation.set(-sw * side * 0.8 - (0.55 + this.reach * 0.75) * s + Math.sin(performance.now() / 260 + i * 2) * 0.1 * this.reach * s, 0, (i ? 1 : -1) * 0.34);
    }
    this.head.rotation.x = 0.16 * s;
    this.head.position.y = HEAD_Y + Math.sin(performance.now() / 900) * 0.006;
    this.blink -= dt;
    this.eyes.scale.y = this.blink < 0 ? 0.12 : 1;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3.5;
    if (this.hat?.userData.spin) this.hat.userData.spin.rotation.y += dt * (3 + moving * 18);
  }
}
