import * as THREE from 'three';
import { toon } from '../../core/palette.js';
import { darken } from '../../core/character.js';

// The diver's swim stroke (the underwater round): the bean (core/character.js) in diving gear, swimming for real.
//   - moving: the body lies along the way it swims (head first), the face turned to the camera so a child always
//     sees it; flippers kick in turn, the arms pull a stroke; a gentle roll with each kick
//   - still: upright, treading water: a slow bob, small paddles of the arms and the flippers
//   - turning round: the body swings over the top (head up, then the other way), never a flat flip
//   - a breath of bubbles from the mouthpiece at the start of each stroke (and slowly while still)
// The gear: a round mask with a strap, a mouthpiece and hose, the air tank on its straps, real flipper blades
// (when bought) and the sea scooter held out in front (when bought).

const CENTER = 0.6; // the bean's middle above its feet (CHAR_HEIGHT / 2)
const Y = new THREE.Vector3(), Z = new THREE.Vector3(), X = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
const TAU = Math.PI * 2;

function flipperGeo() {
  // a blade: narrow at the heel, wide at the tip with a little notch; flat in the x-y plane, pointing down (-y)
  const s = new THREE.Shape();
  s.moveTo(-0.08, 0);
  s.lineTo(0.08, 0);
  s.quadraticCurveTo(0.2, -0.3, 0.19, -0.56);
  s.quadraticCurveTo(0.1, -0.6, 0, -0.52);
  s.quadraticCurveTo(-0.1, -0.6, -0.19, -0.56);
  s.quadraticCurveTo(-0.2, -0.3, -0.08, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -0.0125);
  return g;
}

export class Swimmer {
  /** ch: the Character; gear: { tank, flippers, scooter } (the save's sea gear). */
  constructor(ch, gear, scene) {
    this.ch = ch;
    this.t = Math.random() * 10;
    this.phase = 0; // the kick's phase (radians)
    this.arm = 0; // the arm stroke's phase (radians)
    this.a = Math.PI / 2; // the body's angle in the picture (0 right, PI/2 up, PI left)
    this.roll = 0;
    this.amp = 0; // how hard it swims now (0 still .. 1 full speed)
    this.breath = 0.6;
    const P = ch.pivot, col = ch.color;
    // the mask: a round lens with a dark frame and a strap round the head
    const lens = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.26, 4, 12).rotateZ(Math.PI / 2), toon(0xbff6ff, { transparent: true, opacity: 0.45 }));
    lens.scale.set(1, 1, 0.42);
    lens.position.set(0, 0.84, 0.405);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 20), toon(0x2b2340));
    frame.scale.set(1.08, 0.62, 1);
    frame.position.set(0, 0.84, 0.39);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.03, 6, 24), toon(0x2b2340));
    strap.rotation.x = Math.PI / 2 - 0.12;
    strap.position.set(0, 0.86, -0.02);
    // the mouthpiece and its hose over the shoulder to the tank
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10).rotateX(Math.PI / 2), toon(0x5a5670));
    mouth.position.set(0, 0.6, 0.44);
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 5, 14, Math.PI * 0.9), toon(0x2b2340));
    hose.rotation.set(0, Math.PI / 2, 0.15);
    hose.position.set(0.3, 0.66, 0.02);
    P.add(lens, frame, strap, mouth, hose);
    this.mouth = mouth;
    // the air tank on its straps
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.5, 4, 12), toon(gear.tank ? 0xff8c42 : 0xffc93c));
    tank.position.set(0, 0.66, -0.47);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), toon(0xbdb8cf));
    valve.position.set(0, 1.04, -0.47);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0x2b2340));
    knob.position.set(0, 1.1, -0.47);
    P.add(tank, valve, knob);
    for (const y of [0.42, 0.86]) {
      const s = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.028, 5, 24), toon(0x2b2340));
      s.rotation.x = Math.PI / 2;
      s.position.y = y;
      s.scale.set(1, 1.05, 1);
      P.add(s);
    }
    // arms: a short round arm with a mitten, on a shoulder pivot (they hang at the sides when still)
    const armMat = toon(col), handMat = toon(darken(col, 0.82));
    this.arms = [-1, 1].map((s) => {
      const sh = new THREE.Group();
      sh.position.set(s * 0.4, 0.66, 0.03);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8), armMat);
      arm.position.y = -0.15;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), handMat);
      hand.position.y = -0.31;
      hand.scale.set(1, 0.85, 0.7);
      sh.add(arm, hand);
      sh.userData.s = s;
      P.add(sh);
      return sh;
    });
    // legs: the bean's own feet on hip pivots, with flipper blades when bought
    this.legs = ch.feet.map((foot, i) => {
      const s = i ? 1 : -1;
      const hip = new THREE.Group();
      hip.position.set(s * 0.16, 0.16, 0);
      ch.group.add(hip);
      hip.add(foot);
      foot.position.set(0, -0.1, 0.02);
      foot.rotation.set(Math.PI / 2, 0, 0);
      foot.userData.swim = true;
      if (gear.flippers) {
        const fl = new THREE.Mesh(flipperGeo(), toon(0x3ddc97));
        fl.position.set(0, -0.12, 0.02);
        fl.castShadow = true;
        hip.add(fl);
        hip.userData.flipper = fl;
      }
      hip.userData.s = s;
      return hip;
    });
    if (gear.scooter) {
      // the sea scooter, held out in front (toward where the bean swims)
      const sc = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), toon(0xffc93c));
      body.scale.set(1.6, 0.8, 0.8);
      const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12).rotateZ(Math.PI / 2), toon(0x9a94b2));
      prop.position.x = 0.55;
      sc.add(body, prop);
      sc.rotation.z = -Math.PI / 2;
      sc.position.set(0, 1.62, 0.12);
      P.add(sc);
      this.scooter = sc;
    }
    void scene;
  }

  /** Where the breath comes out (world space). */
  mouthWorld(out = new THREE.Vector3()) { return this.mouth.getWorldPosition(out); }

  /**
   * Every frame. x, y: the middle of the bean; vx, vy: its speed; speed: its top speed; dir: -1 / 1 (facing);
   * returns true on the frame a breath of bubbles should come out.
   */
  update(dt, { x, y, vx, vy, speed, dir }) {
    const ch = this.ch;
    this.t += dt;
    const sp = Math.hypot(vx, vy);
    const want = THREE.MathUtils.clamp((sp - 0.4) / (speed * 0.7), 0, 1);
    this.amp += (want - this.amp) * Math.min(1, dt * 4);
    const amp = this.amp;
    // the body's angle: along the way it swims when moving, upright when still (a little lean the way it faces)
    let target;
    if (sp > 0.9) {
      target = Math.atan2(vy, vx);
      if (target < -Math.PI / 2 || (target === -Math.PI / 2 && dir < 0)) target += TAU; // (left-down goes over the left)
    } else target = Math.PI / 2 - dir * 0.18;
    // turning round passes over the top (the angle runs -PI/2 .. 3PI/2, so 0 to PI goes through PI/2)
    this.a += (target - this.a) * Math.min(1, dt * (sp > 0.9 ? 5 : 3));
    // the stroke: the kick runs faster the faster it swims; the arms pull once every two kicks
    const rate = 2.4 + 7 * amp;
    this.phase += dt * rate;
    const armBefore = this.arm;
    this.arm += dt * rate * 0.5;
    const newStroke = Math.floor(armBefore / TAU) !== Math.floor(this.arm / TAU);
    // orientation: local +y (head) along the body's angle, local +z (face) to the camera, tipped a little down
    Y.set(Math.cos(this.a), Math.sin(this.a), 0);
    Z.set(0, -1, 0).addScaledVector(Y, Y.y).normalize(); // "down", across the body
    Z.multiplyScalar(0.42).add(new THREE.Vector3(0, 0, 0.9)).normalize();
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    X.crossVectors(Y, Z);
    M.makeBasis(X, Y, Z);
    Q.setFromRotationMatrix(M);
    // a gentle roll with each kick while swimming
    this.roll = Math.sin(this.phase) * 0.1 * amp;
    Q.multiply(new THREE.Quaternion().setFromAxisAngle(Y.set(0, 1, 0), this.roll));
    ch.update(dt, { moving: 0, grounded: true, vy: 0 }); // (blinks, the squash spring)
    ch.group.quaternion.copy(Q);
    // the bob when still, a smaller one when swimming
    const bob = Math.sin(this.t * 1.7) * (0.07 * (1 - amp) + 0.02);
    const off = new THREE.Vector3(0, CENTER, 0).applyQuaternion(Q);
    ch.group.position.set(x - off.x, y + bob - off.y, -off.z);
    // flippers kick in turn (big when swimming, small paddles when still)
    const kick = 0.12 + 0.42 * amp;
    for (const L of this.legs) {
      const s = L.userData.s;
      L.rotation.set(0, 0, s * 0.06 + Math.sin(this.phase + (s > 0 ? 0 : Math.PI)) * kick);
      const fl = L.userData.flipper;
      if (fl) fl.rotation.z = Math.sin(this.phase + (s > 0 ? 0 : Math.PI) - 0.9) * 0.3 * (0.4 + amp); // the blade bends behind
      ch.feet[s > 0 ? 1 : 0].position.set(0, -0.1, 0.02); // (Character.update moved them)
    }
    // the arms: a stroke when swimming (reach forward, pull out and back, tuck), a slow paddle when still;
    // holding the scooter they reach forward
    const c = (this.arm % TAU) / TAU; // 0..1 through one stroke
    const pull = c < 0.45 ? c / 0.45 : 1 - (c - 0.45) / 0.55; // fast pull, slow recovery
    for (const A of this.arms) {
      const s = A.userData.s;
      let th;
      if (this.scooter) th = 2.85;
      else th = THREE.MathUtils.lerp(0.75 + Math.sin(this.t * 2.2 + (s > 0 ? 0 : 1)) * 0.3, 2.7 - pull * 2.35, amp);
      A.rotation.set(0, 0, s * th);
    }
    // a breath: at the start of each stroke when swimming, every 1.5 s when still
    this.breath -= dt;
    if (amp > 0.35 ? newStroke : this.breath <= 0) { this.breath = 1.5; return true; }
    return false;
  }
}
