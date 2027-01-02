import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeCloud, makeTree, makeRock, makeBush, makeMushroom, seeded, skyTexture } from '../../core/world.js';
import { makeStripe } from '../learn/more.js';

// Bonk Brawl's stages. Each builds a group and returns { group, solids, spots, sky, sun, update(dt, scene) }.
// Moving platforms carry fighters through the solid's dx / dy (core/physics2d.js).

export const STAGES = ['meadow', 'rocks', 'ship'];

const box = (w, h, d, r = 0.15) => new RoundedBoxGeometry(w, h, d, 3, r);

function kit(group, solids) {
  const mesh = (geo, color, x, y, z = 0) => {
    const m = new THREE.Mesh(geo, toon(color));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  /** A thin platform you can jump up through. */
  const plat = (x0, x1, top, color, icing = COLORS.icing) => {
    const solid = { x: x0, y: top - 0.4, w: x1 - x0, h: 0.4, oneWay: true };
    solids.push(solid);
    const g = new THREE.Group();
    const m = new THREE.Mesh(box(x1 - x0, 0.45, 2.6), toon(color));
    m.position.y = -0.2;
    m.castShadow = m.receiveShadow = true;
    const ic = new THREE.Mesh(box(x1 - x0 + 0.06, 0.14, 2.66, 0.06), toon(icing));
    ic.position.y = 0.02;
    g.add(m, ic);
    g.position.set((x0 + x1) / 2, top, 0);
    group.add(g);
    return { solid, g };
  };
  /** A floating island with a flat top at `top`. */
  const isle = (x0, x1, top, ground, dirt, dark) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    solids.push({ x: x0, y: top - 2, w, h: 2 });
    mesh(box(w, 2, 5, 0.4), dirt, cx, top - 1);
    mesh(box(w + 0.3, 0.45, 5.3, 0.2), ground, cx, top - 0.15);
    const n = Math.max(3, Math.round(w / 2.8));
    for (let i = 0; i < n; i++) {
      const r = 1.2 + Math.sin(i * 2.1) * 0.5;
      const c = mesh(sharedGeo('underCone', () => new THREE.ConeGeometry(1, 1, 7)), i % 2 ? dark : dirt, 0, 0);
      c.scale.set(r, 2.5 + Math.cos(i * 1.7) * 1.2, r);
      c.rotation.x = Math.PI;
      c.position.set(x0 + w * (i + 0.5) / n, top - 2 - c.scale.y / 2, Math.sin(i) * 0.8);
    }
  };
  return { mesh, plat, isle };
}

function farIsles(group, rand, grass, dirt, leaves) {
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(sharedGeo('farIsle', () => new THREE.CylinderGeometry(3, 2.6, 1, 10)), toon(grass));
    const under = new THREE.Mesh(sharedGeo('farIsleUnder', () => new THREE.ConeGeometry(2.6, 4, 10)), toon(dirt));
    under.rotation.x = Math.PI;
    under.position.y = -2.5;
    const tree = makeTree(rand, 0.8, leaves);
    tree.position.y = 0.5;
    g.add(top, under, tree);
    g.position.set(-45 + i * 13 + rand() * 4, -6 + rand() * 18, -30 - rand() * 15);
    g.scale.setScalar(0.8 + rand() * 0.8);
    group.add(g);
  }
}

function clouds(group, rand, n = 10) {
  for (let i = 0; i < n; i++) {
    const c = makeCloud(rand, 1.5 + rand() * 1.5);
    c.position.set(-50 + i * (110 / n), -10 + rand() * 30, -20 - rand() * 20);
    group.add(c);
  }
}

/** A sheep that grazes, and hops when somebody is hit hard. */
function sheep(x, z, side) {
  const g = new THREE.Group(), wool = toon(0xfffaf0), dark = toon(0x4a3b52);
  const ball = (m, r, px, py, pz) => { const o = new THREE.Mesh(sharedGeo('brWool', () => new THREE.SphereGeometry(1, 12, 9)), m); o.scale.setScalar(r); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  for (const [a, b, c, r] of [[0, 0.72, 0, 0.5], [-0.38, 0.7, 0.08, 0.36], [0.36, 0.74, 0.05, 0.36], [0, 1.02, 0, 0.36]]) ball(wool, r, a, b, c);
  for (const a of [-0.3, 0.3]) for (const c of [-0.2, 0.2]) ball(dark, 0.1, a, 0.12, c).scale.y = 0.28;
  const head = new THREE.Group();
  const face = ball(dark, 0.25, 0, 0, 0), tuft = ball(wool, 0.19, -0.06, 0.2, 0);
  face.scale.set(0.3, 0.24, 0.22);
  head.add(face, tuft);
  for (const c of [-0.12, 0.12]) { const eye = ball(toon(COLORS.white), 0.06, 0.16, 0.06, c); head.add(eye); }
  head.position.set(0.72, 0.9, 0.08);
  g.add(head);
  g.position.set(x, 1, z);
  g.scale.set(side, 1, 1);
  return { g, head, y: 0, v: 0, t: Math.abs(x) };
}

const MILL = { y: 6.7, r: 3.7, w: 3.1, turn: 0.33 }; // the hub, how long the sails are, how wide the boards are, and how fast it goes round

/** A windmill whose sails carry boards round and round, always level. In the last seconds it turns faster. */
function meadow() {
  const group = new THREE.Group(), solids = [], k = kit(group, solids), rand = seeded(77);
  k.isle(-10, 10, 1, COLORS.grass, COLORS.dirt, COLORS.dirtDark);
  // the hill behind, and the mill on it
  k.mesh(sharedGeo('brKnoll', () => new THREE.CylinderGeometry(4.6, 3.4, 2.2, 20)), COLORS.grass, 0, -0.06, -5.2);
  k.mesh(sharedGeo('brKnollUnder', () => new THREE.ConeGeometry(3.6, 4, 9).rotateX(Math.PI)), COLORS.dirt, 0, -3.1, -5.2);
  k.mesh(sharedGeo('brMill', () => new THREE.CylinderGeometry(1.15, 1.9, 6, 10)), 0xfff3dc, 0, 4, -5);
  k.mesh(sharedGeo('brMillFoot', () => new THREE.CylinderGeometry(1.95, 2.05, 0.8, 10)), 0xd98f6a, 0, 1.4, -5);
  k.mesh(sharedGeo('brMillCap', () => new THREE.ConeGeometry(1.55, 1.9, 10)), 0xe8604c, 0, 7.9, -5);
  k.mesh(box(0.95, 1.5, 0.2, 0.08), 0x8a5232, 0, 1.9, -3.2);
  for (const y of [3.6, 5]) k.mesh(box(0.6, 0.65, 0.16, 0.08), 0xffd873, 0, y, -3.5 - (y - 3.6) * 0.14);
  const axle = k.mesh(sharedGeo('brAxle', () => new THREE.CylinderGeometry(0.16, 0.16, 2.6, 10).rotateX(Math.PI / 2)), 0x8a5232, 0, MILL.y, -2.8);
  axle.castShadow = false;
  const wheel = new THREE.Group();
  wheel.position.set(0, MILL.y, -1.6);
  group.add(wheel);
  const hub = new THREE.Mesh(sharedGeo('brHub', () => new THREE.SphereGeometry(0.42, 16, 12)), toon(COLORS.gold));
  wheel.add(hub);
  const boards = [COLORS.candyBlue, COLORS.candyPink, COLORS.candyYellow, 0x8fdc9a].map((color, i) => {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const beam = new THREE.Mesh(sharedGeo('brBeam', () => new THREE.BoxGeometry(0.16, MILL.r, 0.14).translate(0, MILL.r / 2, 0)), toon(0x8a5232));
    const cloth = new THREE.Mesh(sharedGeo('brCloth', () => new RoundedBoxGeometry(0.95, MILL.r - 1.1, 0.06, 2, 0.03).translate(0.55, MILL.r / 2 + 0.2, -0.06)), toon(color));
    beam.castShadow = cloth.castShadow = true;
    arm.add(beam, cloth);
    for (let n = 0; n < 4; n++) { const bar = new THREE.Mesh(sharedGeo('brLath', () => new THREE.BoxGeometry(1.05, 0.08, 0.1)), toon(0xa8744c)); bar.position.set(0.52, 0.95 + n * 0.78, 0); arm.add(bar); }
    wheel.add(arm);
    return { ...k.plat(-MILL.w / 2, MILL.w / 2, MILL.y, color), at: (i * Math.PI) / 2 };
  });
  for (const [x, z, s] of [[-8.6, -2.2, 0.95], [-5.6, -2.5, 0.7], [8.4, -2.3, 0.9]]) {
    const tr = makeTree(rand, s);
    tr.position.set(x, 1, z);
    group.add(tr);
  }
  const rock = makeRock(rand, 0.6);
  rock.position.set(9, 1.1, 1.6);
  const bush = makeBush(rand, 0.7);
  bush.position.set(-9, 1, 1.8);
  group.add(rock, bush);
  for (let i = 0; i < 16; i++) { // flowers along the front edge and by the fence
    const x = -8 + i * 1.07 + rand() * 0.5, z = i % 3 ? 2.2 : -2.1;
    k.mesh(sharedGeo('brStalk', () => new THREE.CylinderGeometry(0.03, 0.03, 0.36, 5)), 0x3f9a4f, x, 1.22, z);
    k.mesh(sharedGeo('brPetals', () => new THREE.SphereGeometry(0.13, 10, 8)), [0xff7eb6, 0xffd23f, 0xffffff, 0xb48cff][i % 4], x, 1.42, z);
  }
  for (let i = 0; i < 6; i++) k.mesh(box(0.13, 0.8, 0.13, 0.03), 0xfff3dc, 3.4 + i * 0.85, 1.4, -2.45);
  for (const y of [1.35, 1.62]) k.mesh(box(4.5, 0.1, 0.07, 0.02), 0xfff3dc, 5.5, y, -2.4);
  const flock = [sheep(-3.6, -2.1, 1), sheep(4.6, -1.9, -1)];
  for (const s of flock) group.add(s.g);
  farIsles(group, rand, COLORS.grass, COLORS.dirt);
  clouds(group, rand);
  let time = 0, at = Math.PI / 4;
  const turn = (dt) => {
    wheel.rotation.z = at;
    for (const b of boards) {
      const x = -Math.sin(at + b.at) * MILL.r - MILL.w / 2, y = MILL.y + Math.cos(at + b.at) * MILL.r - 0.4;
      b.solid.dx = dt > 0 ? x - b.solid.x : 0;
      b.solid.dy = dt > 0 ? y - b.solid.y : 0;
      b.solid.x = x; b.solid.y = y;
      b.g.position.set(x + MILL.w / 2, y + 0.4, 0);
    }
  };
  turn(0);
  return {
    group, solids, spots: [-6, 6, -2.5, 2.5, -4, 4], sky: ['#63b4ff', '#fff0d8'], sun: [0xfff3da, 2.3],
    update(dt, scene) {
      time += dt;
      at += dt * MILL.turn * (scene.wild > 1 ? 1.9 : 1);
      turn(dt);
      for (const s of flock) {
        s.head.position.y = 0.72 + Math.sin(time * 0.9 + s.t) * 0.22;
        if (scene.shake > 0.2 && s.y <= 0) s.v = 4.5;
        s.v -= 16 * dt;
        s.y = Math.max(0, s.y + s.v * dt);
        s.g.position.y = 1 + s.y;
      }
    },
  };
}

/** Two rocks with a hole between them, and a lift that goes up and down in the hole. */
function rocks() {
  const group = new THREE.Group(), solids = [], k = kit(group, solids), rand = seeded(31);
  for (const s of [-1, 1]) {
    k.isle(s < 0 ? -12 : 3, s < 0 ? -3 : 12, 1, 0xf2a65a, 0xc8553d, 0x9c3d2e);
    k.plat(s < 0 ? -10.5 : 6.5, s < 0 ? -6.5 : 10.5, 4.7, 0xe07a5f, 0xffe3c2);
    // an arch of stacked stones at the back, cacti and mushrooms
    for (let i = 0; i < 4; i++) k.mesh(box(1.7 - i * 0.18, 1.1, 1.5, 0.35), i % 2 ? 0xc8553d : 0xd96c4a, s * (10.4 - i * i * 0.12), 1.5 + i * 1.02, -2.2).rotation.y = i * 0.5;
    const stem = k.mesh(sharedGeo('brCactus', () => new THREE.CapsuleGeometry(0.32, 1.3, 6, 12)), 0x5a9367, s * 5.2, 1.9, -2);
    for (const a of [-1, 1]) {
      const arm = new THREE.Mesh(sharedGeo('brArm', () => new THREE.CapsuleGeometry(0.17, 0.5, 5, 10)), toon(0x5a9367));
      arm.position.set(a * 0.5, 0.15 + a * 0.15, 0);
      arm.rotation.z = -a * 0.5;
      stem.add(arm);
    }
    const fl = new THREE.Mesh(sharedGeo('brBloom', () => new THREE.SphereGeometry(0.17, 8, 6)), toon(0xff7eb6));
    fl.position.y = 1.0;
    stem.add(fl);
    const m = makeMushroom(0xffd166);
    m.position.set(s * 8, 1, 1.8);
    m.scale.setScalar(0.6);
    group.add(m);
  }
  const lift = k.plat(-2, 2, 1, 0x4cc9f0, 0xe8fbff);
  for (const x of [-1.8, 1.8]) {
    const rope = k.mesh(sharedGeo('brRope', () => new THREE.CylinderGeometry(0.05, 0.05, 40, 6)), 0x7a4a34, x, 12, -1.1);
    rope.castShadow = false;
  }
  farIsles(group, rand, 0xf2a65a, 0xb34f3a, [0xd9a441, 0xe58f3a, 0xc9b04a]);
  clouds(group, rand, 7);
  let time = 0;
  return {
    group, solids, spots: [-7, 7, -5, 5, -9, 9], sky: ['#ff8f78', '#ffe3a6'], sun: [0xffd9a8, 2.3],
    update(dt) {
      time += dt;
      const y = 3.2 - Math.cos(time * 0.8) * 3.4; // from below the edge to above the platforms
      lift.solid.dy = dt > 0 ? y - 0.4 - lift.solid.y : 0;
      lift.solid.y = y - 0.4;
      lift.g.position.y = y;
    },
  };
}

/** A toy ship in the clouds. Another ship fires across the deck now and then: a red stripe shows the height first. */
function ship() {
  const group = new THREE.Group(), solids = [], k = kit(group, solids), rand = seeded(9);
  const WOOD = 0xb9784a, DARK = 0x8a5232;
  solids.push({ x: -11, y: -0.6, w: 22, h: 1.6 });
  const shape = new THREE.Shape();
  shape.moveTo(-11, 0); shape.lineTo(11, 0); shape.quadraticCurveTo(10.8, -3.2, 7, -4.4); shape.lineTo(-7.5, -4.4); shape.quadraticCurveTo(-10.6, -3.4, -11, 0);
  const hull = k.mesh(new THREE.ExtrudeGeometry(shape, { depth: 4.4, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.2, bevelSegments: 2 }), WOOD, 0, 0.78, -2.2);
  hull.receiveShadow = true;
  k.mesh(box(22.4, 0.3, 5, 0.1), 0xe0ab72, 0, 0.86);
  for (const y of [-0.5, -1.7]) k.mesh(box(20.6 + y, 0.24, 5, 0.1), y < -1 ? 0xff5d73 : 0xfff3dc, 0, y);
  for (let i = -3; i <= 3; i++) {
    const port = k.mesh(sharedGeo('brPort', () => new THREE.TorusGeometry(0.36, 0.1, 8, 20)), COLORS.gold, i * 2.6, -2.6, 2.42);
    const glass = new THREE.Mesh(sharedGeo('brGlass', () => new THREE.CircleGeometry(0.34, 20)), toon(0x8fe0ff));
    port.add(glass);
  }
  for (let i = 0; i < 12; i++) k.mesh(sharedGeo('brRail', () => new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6)), DARK, -10.6 + i * 1.93, 1.4, -2.3);
  k.mesh(box(21.6, 0.14, 0.2, 0.05), DARK, 0, 1.86, -2.3);
  for (const [x, h, w] of [[-5.5, 9, 4.6], [5.5, 9, 4.6]]) {
    k.mesh(sharedGeo('brMast', () => new THREE.CylinderGeometry(0.17, 0.24, 1, 10)), DARK, x, 1 + h / 2, -1.5).scale.y = h;
    const sail = k.mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.7, 16, 1, true, -0.62, 1.24), x < 0 ? 0xfff3dc : 0xffd6e4, x, 7.6, -4.6);
    sail.material = sail.material.clone();
    sail.material.side = THREE.DoubleSide;
    k.plat(x - w / 2, x + w / 2, 4.6, x < 0 ? 0x4cc9f0 : 0xff9f1c);
    const flag = k.mesh(box(1.3, 0.7, 0.06, 0.03), x < 0 ? 0xff5d73 : 0x4c8bd6, x + 0.75, 10.2, -1.5);
    flag.userData.flag = x;
  }
  k.plat(-1.8, 1.8, 7.8, 0x9b5de5);
  const wheel = k.mesh(sharedGeo('brWheel', () => new THREE.TorusGeometry(0.6, 0.09, 8, 24)), DARK, 9.4, 2.1, -1.7);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(sharedGeo('brSpoke', () => new THREE.BoxGeometry(1.5, 0.09, 0.09)), toon(DARK)); sp.rotation.z = (i * Math.PI) / 4; wheel.add(sp); }
  for (const [x, z] of [[-9.6, -1.5], [-8.7, -1.7]]) k.mesh(sharedGeo('brBarrel', () => new THREE.CylinderGeometry(0.42, 0.42, 1, 14)), DARK, x, 1.5, z);
  // the rival ship, far behind
  const rival = new THREE.Group();
  const rh = new THREE.Mesh(hull.geometry, toon(0x6a4c93));
  const rs = new THREE.Mesh(box(6, 5, 0.3, 0.1), toon(0x3a3350));
  rs.position.set(0, 6, 1.5);
  const skull = new THREE.Mesh(sharedGeo('brSkull', () => new THREE.CircleGeometry(1.3, 24)), toon(COLORS.white));
  skull.position.set(0, 6, 1.7);
  rival.add(rh, rs, skull);
  for (const x of [-0.45, 0.45]) { const eye = new THREE.Mesh(sharedGeo('brEye', () => new THREE.CircleGeometry(0.26, 14)), toon(COLORS.ink)); eye.position.set(x, 6.1, 1.75); rival.add(eye); }
  rival.scale.setScalar(0.8);
  rival.position.set(-20, 5, -26);
  group.add(rival);
  // a sea of clouds
  for (let i = 0; i < 26; i++) { const c = makeCloud(rand, 2 + rand() * 1.6); c.position.set(-46 + (i % 13) * 7.4 + rand() * 3, -7.5 - rand() * 3, i < 13 ? -6 - rand() * 5 : -16 - rand() * 14); group.add(c); }
  clouds(group, rand, 6);
  let time = 0, wait = 7;
  const balls = [];
  return {
    group, solids, spots: [-6, 6, -2.5, 2.5, -8, 8], sky: ['#5aa9e6', '#dff3ff'], sun: [0xffffff, 2.2],
    balls,
    clear() { for (const b of balls) { b.stripe.removeFromParent(); b.stripe.geometry.dispose(); b.stripe.material.dispose(); b.mesh.removeFromParent(); } balls.length = 0; },
    update(dt, scene, playing) {
      time += dt;
      rival.position.x = -20 + Math.sin(time * 0.12) * 18;
      rival.position.y = 5 + Math.sin(time * 0.7) * 0.5;
      group.traverse((o) => { if (o.userData.flag !== undefined) o.rotation.y = Math.sin(time * 4 + o.userData.flag) * 0.3; });
      if (!playing) return;
      wait -= dt;
      if (wait <= 0) {
        wait = 6 + Math.random() * 3;
        const y = [1.7, 1.7, 5.3, 8.5][Math.floor(Math.random() * 4)], dir = Math.random() < 0.5 ? 1 : -1;
        const stripe = makeStripe(44, 0.95);
        stripe.rotation.x = 0;
        stripe.position.set(0, y, 0.9);
        const mesh = new THREE.Mesh(sharedGeo('brBall', () => new THREE.SphereGeometry(0.5, 16, 12)), toon(0x3a3350));
        mesh.castShadow = true;
        mesh.position.set(-dir * 26, y, 0);
        group.add(stripe, mesh);
        balls.push({ stripe, mesh, dir, y, warn: 1.4, hit: new Set() });
        scene.game.audio.play('beep');
      }
      for (const b of [...balls]) {
        if (b.warn > 0) {
          b.warn -= dt;
          b.stripe.material.opacity = 0.18 + Math.abs(Math.sin(b.warn * 7)) * 0.25;
          if (b.warn <= 0) { scene.game.audio.play('thud'); b.stripe.material.opacity = 0.12; }
          continue;
        }
        b.mesh.position.x += b.dir * 24 * dt;
        for (const e of scene.ents) {
          if (e.state !== 'play' || e.safe > 0 || e.invuln > 0 || b.hit.has(e)) continue;
          if (Math.hypot(e.body.x - b.mesh.position.x, e.body.y + 0.6 - b.y) > 1.05) continue;
          b.hit.add(e);
          scene.hit(e, null, 12, b.dir * 0.8, 0.7, 8, 0.1);
        }
        if (Math.abs(b.mesh.position.x) > 28) { b.stripe.removeFromParent(); b.stripe.geometry.dispose(); b.stripe.material.dispose(); b.mesh.removeFromParent(); balls.splice(balls.indexOf(b), 1); }
      }
    },
  };
}

export function buildStage(id) {
  const st = { meadow, rocks, ship }[id]();
  st.id = id;
  st.background = skyTexture(...st.sky);
  return st;
}
