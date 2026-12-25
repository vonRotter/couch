import * as THREE from 'three';
import { toon, basic, sharedGeo } from '../../core/palette.js';
import { mesh } from './props.js';

// Seven levels, seven lands: the colours of the sky, the light, the ground, the hills and the trees, what drifts
// through the air, and (at night and in the finale) lanterns and the big castle behind it all.

const MORNING = {
  sky: ['#7fcfff', '#fff3d9'], sun: [0xfff2dd, 1.9], hemi: [0xffffff, 0x9ad48a, 1.5],
  grass: 0x7ad65a, dirt: 0xd99a62, back: 0x9c6a43, hills: [0x8fdc6a, 0x6fcb57], leaves: [0x58b947, 0x4cc46a, 0x7ad65a],
  mount: [0xa9b8e8, 0x9aaee0], cap: 0xffffff, cloud: 1, drift: null,
};
const look = (o) => ({ ...MORNING, ...o });

export const LOOKS = {
  bridges: MORNING,
  // golden autumn, leaves in the wind
  ladders: look({
    sky: ['#8fc4f0', '#ffe2b0'], sun: [0xffdfae, 2.1], hemi: [0xfff3e0, 0xd8a860, 1.35],
    grass: 0xc9c04f, dirt: 0xb9774a, back: 0x7f4f35, hills: [0xe0b050, 0xd08a45], leaves: [0xf08a3c, 0xe5553a, 0xf5b83d, 0xd9703a],
    mount: [0xb59ac0, 0xa88bb8], drift: { colors: [0xf08a3c, 0xe5553a, 0xf5b83d], n: 60, fall: 0.9, wind: 1.6, size: 0.16 },
  }),
  // late afternoon in the pines
  gates: look({
    sky: ['#ff9f7a', '#ffe9b8'], sun: [0xffc48a, 2.1], hemi: [0xffe8dc, 0x7f9a70, 1.25],
    grass: 0x6bbf62, dirt: 0xc08558, back: 0x7f5540, hills: [0x5fae74, 0x4c9a6c], leaves: [0x2f8f5c, 0x3aa06a, 0x277a55], pines: true,
    mount: [0xc98fb0, 0xb87fae], cap: 0xffe0c8, drift: { colors: [0xfff0b8], n: 26, fall: -0.12, wind: 0.25, size: 0.09, glow: true },
  }),
  // up where it snows
  catapults: look({
    sky: ['#9ab8e8', '#eef4ff'], sun: [0xf2f6ff, 1.7], hemi: [0xffffff, 0xbfd0ee, 1.55],
    grass: 0xf7fbff, dirt: 0xa08fa8, back: 0x71648a, hills: [0xe6eefc, 0xd3e0f6], leaves: [0x3f8a78, 0x4a9a86, 0xdfeefa], pines: true, snowy: true,
    mount: [0x8fa3d6, 0x7f94cc], drift: { colors: [0xffffff], n: 110, fall: 1.1, wind: 0.8, size: 0.12 },
  }),
  // a misty morning by the marsh
  builders: look({
    sky: ['#7fc9c4', '#f0ffe4'], sun: [0xf4ffe0, 1.6], hemi: [0xf0fff8, 0x7fb59a, 1.6],
    grass: 0x54bf8c, dirt: 0x9a7a62, back: 0x66503f, hills: [0x7fd0b0, 0x62bb9c], leaves: [0x3fae8c, 0x5fc49a, 0x89d28a],
    mount: [0x9ccfd0, 0x8ac2c8], cloud: 1.6, drift: { colors: [0xffffff, 0xeaffd8], n: 34, fall: -0.2, wind: 0.5, size: 0.1 },
  }),
  // the siege is at night: stars, a moon, torches along the road
  siege: look({
    sky: ['#101a48', '#4a4f9c'], sun: [0xbcc8ff, 1.25], hemi: [0xa8b4f0, 0x3a4a6a, 1.0],
    grass: 0x3f9a78, dirt: 0x8a6a78, back: 0x4c3a56, hills: [0x2f5f78, 0x28506c], leaves: [0x2c6e68, 0x347d70, 0x255c5c],
    mount: [0x4a569c, 0x3f4a8e], cap: 0xb9c4f4, cloud: 0, night: true, torches: true,
    drift: { colors: [0xfff27a], n: 34, fall: -0.1, wind: 0.3, size: 0.1, glow: true },
  }),
  // Castle Grumblegrump at dusk, the castle itself on the hill behind
  finale: look({
    sky: ['#4a2a78', '#ff9a8a'], sun: [0xffb59a, 1.7], hemi: [0xe6c8ff, 0x7a5a8a, 1.2],
    grass: 0x8a7fd0, dirt: 0xa8748a, back: 0x6a4668, hills: [0x7a5fb0, 0x664e9c], leaves: [0x6a4a9c, 0x8a5ab8, 0xb0609a],
    mount: [0x6a4c98, 0x5c4290], cap: 0xffc0b8, cloud: 0.6, torches: true, castle: true,
    drift: { colors: [0xffb06a, 0xff8a5a], n: 40, fall: -0.7, wind: 0.6, size: 0.09, glow: true },
  }),
};

const lookOf = (id) => LOOKS[id] || MORNING;
export { lookOf };

/** A pine for the evening and the snow levels. */
export function makePine(rand, scale, color, snowy) {
  const g = new THREE.Group();
  g.add(mesh(sharedGeo('kcPineTrunk', () => new THREE.CylinderGeometry(0.16, 0.24, 1.1, 7)), toon(0x7d5640), 0, 0.55, 0));
  for (let k = 0; k < 3; k++) {
    const c = mesh(sharedGeo('kcPine', () => new THREE.ConeGeometry(1, 1.4, 8)), toon(color, { flat: true }), 0, 1.35 + k * 0.78, 0);
    c.scale.setScalar(1.12 - k * 0.26);
    g.add(c);
    if (snowy) { const s = mesh(sharedGeo('kcPineSnow', () => new THREE.ConeGeometry(0.62, 0.62, 8)), toon(0xffffff), 0, 1.76 + k * 0.72, 0); s.scale.setScalar(1.08 - k * 0.25); g.add(s); }
  }
  g.scale.setScalar(scale);
  g.rotation.y = rand() * 6;
  return g;
}

/** Light, sky things and torches for a level. Returns { update(dt, camX, halfW) }. */
export function dressLevel(scene, lk, W, lights, topOf) {
  lights.sun.color.set(lk.sun[0]);
  lights.sun.intensity = lk.sun[1];
  lights.hemi.color.set(lk.hemi[0]);
  lights.hemi.groundColor.set(lk.hemi[1]);
  lights.hemi.intensity = lk.hemi[2];
  const s = scene.scene, flames = [];
  let sky = null;
  if (lk.night) {
    sky = new THREE.Group();
    sky.add(mesh(sharedGeo('kcMoon', () => new THREE.CircleGeometry(3.2, 32)), basic(0xfff6d8), 15, 27, -86));
    sky.add(mesh(sharedGeo('kcMoonBite', () => new THREE.CircleGeometry(2.8, 32)), basic(0x1c2658), 16.6, 28, -85.5));
    const rand = (() => { let q = 7; return () => { q = (q * 16807) % 2147483647; return q / 2147483647; }; })();
    const stars = new THREE.InstancedMesh(sharedGeo('kcStar', () => new THREE.CircleGeometry(0.16, 6)), basic(0xffffff), 90);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 90; k++) stars.setMatrixAt(k, m.makeScale(0.5 + rand(), 0.5 + rand(), 1).setPosition(-60 + rand() * 120, 12 + rand() * 30, -88));
    sky.add(stars);
    s.add(sky);
  }
  if (lk.castle) {
    const g = new THREE.Group(), stone = toon(0x3c2a63), roof = toon(0x6a2f74), lit = basic(0xffd68a);
    const tower = (x, w, h) => {
      g.add(mesh(new THREE.BoxGeometry(w, h, 3), stone, x, h / 2, 0));
      for (let k = -1; k <= 1; k++) g.add(mesh(new THREE.BoxGeometry(w * 0.24, 1, 3), stone, x + k * w * 0.38, h + 0.4, 0));
      const r = mesh(new THREE.ConeGeometry(w * 0.72, w * 1.3, 4), roof, x, h + w * 0.7 + 0.4, 0);
      r.rotation.y = Math.PI / 4;
      g.add(r);
      for (let y = 3; y < h - 1; y += 3.2) if ((x * 7 + y) % 3 > 0.8) g.add(mesh(new THREE.PlaneGeometry(0.7, 1.1), lit, x + ((y * 3) % 2 - 1) * w * 0.2, y, 1.55));
    };
    for (const [x, w, h] of [[-13, 5, 13], [-6.5, 4.4, 18], [0, 6.4, 25], [6.8, 4.6, 16], [13.5, 5, 20]]) tower(x, w, h);
    g.add(mesh(new THREE.BoxGeometry(30, 9, 2.4), stone, 0, 4.5, 0));
    g.position.set(W * 0.62, 9, -50);
    s.add(g);
    scene.farCastle = g;
  }
  if (lk.torches) {
    for (let c = 9; c < W - 4; c += 13) {
      const r = topOf(c);
      if (r < 5) continue;
      const t = new THREE.Group();
      t.position.set(c + 0.5, r + 1, -1.05);
      t.add(mesh(sharedGeo('kcTorch', () => new THREE.CylinderGeometry(0.07, 0.1, 1.9, 7)), toon(0x7d5640), 0, 0.95, 0));
      const f = mesh(sharedGeo('kcFlame', () => new THREE.ConeGeometry(0.2, 0.62, 8)), basic(0xffb347), 0, 2.15, 0);
      const inner = mesh(sharedGeo('kcFlame2', () => new THREE.ConeGeometry(0.11, 0.36, 8)), basic(0xfff0b0), 0, 2.06, 0.1);
      t.add(f, inner);
      s.add(t);
      flames.push({ f, x: c + 0.5, y: r + 3.1 });
    }
  }
  // two warm lights that go with the torches nearest the middle of the screen
  const lamps = flames.length ? [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa550, 30, 13, 1.3); s.add(l); return l; }) : [];
  let drift = null;
  if (lk.drift) {
    const D = lk.drift;
    const mat = D.glow ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : new THREE.MeshToonMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(D.glow ? sharedGeo('kcMote', () => new THREE.SphereGeometry(1, 6, 5)) : sharedGeo('kcLeaf', () => new THREE.CircleGeometry(1, 5)), mat, D.n);
    im.frustumCulled = false;
    const col = new THREE.Color(), parts = [];
    for (let k = 0; k < D.n; k++) { parts.push({ x: Math.random() * 44, y: 5 + Math.random() * 19, z: -3 + Math.random() * 6, a: Math.random() * 6, v: 0.6 + Math.random() * 0.8 }); im.setColorAt(k, col.set(D.colors[k % D.colors.length])); }
    s.add(im);
    drift = { im, parts, D };
  }
  const o = new THREE.Object3D();
  return {
    update(dt, camX, time) {
      if (sky) sky.position.x = camX;
      if (scene.farCastle) scene.farCastle.position.x = W * 0.62 + (camX - W * 0.62) * 0.55;
      flames.forEach((q, k) => { q.f.scale.set(1, 1 + Math.sin(time * 11 + k) * 0.18, 1); q.f.rotation.z = Math.sin(time * 7 + k * 2) * 0.1; });
      if (lamps.length) {
        const near = flames.slice().sort((a, b) => Math.abs(a.x - camX) - Math.abs(b.x - camX));
        lamps.forEach((l, k) => { const q = near[k]; if (q) l.position.set(q.x, q.y, 1.4); l.intensity = 13 + Math.sin(time * 9 + k * 2) * 2; });
      }
      if (drift) {
        const { im, parts, D } = drift;
        parts.forEach((q, k) => {
          q.y -= D.fall * q.v * dt; q.x += D.wind * q.v * dt * -1 + Math.sin(time * 1.3 + q.a) * dt * 0.5;
          if (q.y < 4) q.y = 24; else if (q.y > 24) q.y = 4;
          const x = ((((q.x - camX) % 44) + 44) % 44) - 22 + camX; // (they go round the screen)
          o.position.set(x, q.y, q.z);
          o.rotation.set(time * q.v * 2 + q.a, time * q.v, q.a);
          o.scale.setScalar(D.size * (D.glow ? 0.7 + Math.sin(time * 3 + q.a * 5) * 0.3 : 1));
          o.updateMatrix();
          im.setMatrixAt(k, o.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
