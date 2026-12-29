import * as THREE from 'three';
import { makeHat } from '../../core/character.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { Build } from './build.js';
import { SKIN, HAIR, EYES, FACES, GLASSES, CUTS, TOPS, TROUSERS, SHOES, lookOf, mouthOn, shade, hairOn, hatLift, faceOn, glassesOn, topOn } from './look.js';

// The child who plays: a top in the profile's colour, the profile's hat, and the rest as chosen at the mirror
// (profile.look, look.js). In the games they imagine, they are the bean.

export class Child {
  constructor(prof) {
    this.group = new THREE.Group();
    this.yaw = this.want = 0;
    this.walk = 0; this.sit = 0; this.sitting = false; this.reach = 0; this.blink = 2;
    this.dress(prof);
  }

  dress(prof) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
    const L = lookOf(prof), skin = SKIN[L.skin], color = PLAYER_COLORS[prof?.colorIndex]?.hex ?? PLAYER_COLORS[0].hex, trousers = TROUSERS[L.trousers], shoes = SHOES[L.shoes];
    this.body = new THREE.Group();
    this.group.add(this.body);
    const torso = new Build(), sleeve = topOn(torso, TOPS[L.top], color, trousers);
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
    head.tor(0.075, 0.016, mouthOn(skin), 0, -0.12, 0.335, { arc: Math.PI, r: [0.15, 0, Math.PI] }); // a smile
    hairOn(head, CUTS[L.cut], HAIR[L.hair]);
    faceOn(head, FACES[L.face]);
    glassesOn(head, GLASSES[L.glasses]);
    this.head.add(head.mesh());
    this.eyes = new THREE.Group();
    const eyes = new Build();
    for (const s of [-1, 1]) {
      eyes.sph(0.052, EYES[L.eyes], s * 0.14, 0, 0, { s: [0.85, 1.25, 0.6] }).sph(0.018, 0xffffff, s * 0.14 + 0.015, 0.024, 0.032);
      if (L.eyes) eyes.sph(0.03, 0x1d1826, s * 0.14, -0.004, 0.018, { s: [0.85, 1.2, 0.6], seg: 12 });
    }
    this.eyes.add(eyes.mesh(false));
    this.eyes.position.set(0, 0.02, 0.345);
    this.head.add(this.eyes);
    const hat = makeHat(prof?.hat ?? 1);
    this.hatSlot = new THREE.Group();
    this.hatSlot.position.y = 0.37 + hatLift(CUTS[L.cut]);
    this.hatSlot.scale.setScalar(0.95);
    this.hatSlot.add(hat);
    this.hat = hat;
    this.head.add(this.hatSlot);
    this.body.add(this.head);

    this.arms = []; this.legs = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.22, 0.86, 0);
      const a = new Build().add(new THREE.CapsuleGeometry(0.08, 0.26, 6, 14), sleeve.short ? skin : color, 0, -0.17, 0).sph(0.075, skin, 0, -0.38, 0.01);
      if (sleeve.short) a.add(new THREE.CapsuleGeometry(0.095, 0.08, 6, 14), color, 0, -0.07, 0);
      if (sleeve.stripes) for (const y of [-0.08, -0.18, -0.28]) a.cyl(0.0835, 0.0835, 0.045, 0xfff6e6, 0, y - 0.022, 0, { seg: 16 });
      arm.add(a.mesh());
      this.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(s * 0.13, 0.46, 0);
      leg.add(new Build().add(new THREE.CapsuleGeometry(0.105, 0.2, 6, 14), trousers, 0, -0.16, 0).cyl(0.09, 0.09, 0.1, 0xfff6e6, 0, -0.4, 0).sph(0.12, shoes, 0, -0.4, 0.06, { s: [0.85, 0.55, 1.35] }).mesh());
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
