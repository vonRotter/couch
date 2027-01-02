import * as THREE from 'three';
import { toon, basic, sharedGeo } from '../../core/palette.js';
import { makeCloud, seeded } from '../../core/world.js';
import { Build, toonMesh } from '../room/build.js';

// Where the three wings of Portal Pals are: the workshop's rooms stand on a workbench among tools as big as houses, the
// light lab is dark between prisms and lamps, and the old tower's rooms are the top floor, high over a forest at dusk.

/** sky, floor: two tiles, side: what is under the floor, wall / rim: the walls and the stripe on top of them, ground: far below, sun and hemi: the light. */
export const LOOK = [
  { sky: ['#e9b384', '#ffe9c9'], floor: [0xfff6e3, 0xf3e4c6], side: 0x7d5539, wall: 0xc2704f, rim: 0xe08a62, ground: 0xc99a68, sun: [0xfff1d8, 2.2], hemi: [0xfff4e2, 0xc59a78, 1.35] },
  { sky: ['#0f1636', '#2c3f78'], floor: [0x5d79ad, 0x506a9c], side: 0x26345f, wall: 0x2f4276, rim: 0x5160a6, ground: 0x18214a, sun: [0xdce8ff, 1.9], hemi: [0xaec4ff, 0x3b4a86, 1.35] },
  { sky: ['#3a2f66', '#f0906f'], floor: [0xd9cfd6, 0xc8bcc8], side: 0x565880, wall: 0x6f76a0, rim: 0x8b90bb, ground: 0x2c4a4e, sun: [0xffd0a4, 2.1], hemi: [0xd9c8f0, 0x5b4f7c, 1.3] },
];

const LOW = -7; // how far below the floor the ground is

function workshop(b, w, d, rand) {
  // the bench: long boards with gaps, and dark under the room
  b.box(w * 2 + 0.4, 0.2, d * 2 + 0.4, 0x5c3d2a, 0, LOW + 0.02, 0);
  for (let i = -6; i <= 6; i++) b.box(90, 1, 6.7, [0xd3a470, 0xc99763, 0xdbae7c][(i + 9) % 3], 0, LOW - 1, i * 7 - 4, { round: 0.3 });
  // a pencil, a ruler, a spanner, and a screwdriver lying about
  const pencil = (x, z, turn, color) => {
    const q = new THREE.Group(); q.rotation.y = turn;
    const at = (t) => [x + Math.cos(turn) * t, LOW + 0.9, z - Math.sin(turn) * t], r = [0, turn, Math.PI / 2];
    b.add(new THREE.CylinderGeometry(0.9, 0.9, 13, 6), color, ...at(0), { r });
    b.add(new THREE.CylinderGeometry(0.28, 0.9, 1.8, 6), 0xffe2b8, ...at(-7.4), { r });
    b.add(new THREE.CylinderGeometry(0.02, 0.28, 0.6, 6), 0x3a3350, ...at(-8.6), { r });
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 0.8, 12), 0xd9d9e6, ...at(6.9), { r });
    b.add(new THREE.CylinderGeometry(0.85, 0.85, 1.2, 12), 0xff8fa8, ...at(7.9), { r });
  };
  pencil(-w - 6, 7, 1.25, 0xffc93c); pencil(4, d + 7.5, 0.08, 0x4cc9f0);
  b.box(26, 0.5, 3.4, 0xffe08a, -4, LOW, -d - 7.5, { r: [0, 0.06, 0], round: 0.1 });
  for (let i = 0; i < 25; i++) b.box(0.12, 0.06, i % 5 ? 0.9 : 1.6, 0x8a5a36, -16 + i, LOW + 0.5, -d - 6.3 - (i - 12) * 0.06, { round: 0 });
  // cogs, screws, a pot of paint, and a reel of thread
  const cog = (x, z, r, color, y = LOW) => { b.cyl(r, r, 0.9, color, x, y, z); b.cyl(r * 0.4, r * 0.4, 0.2, 0x6b5a4a, x, y + 0.85, z); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.box(r * 0.34, 0.9, r * 0.34, color, x + Math.cos(a) * r * 1.08, y, z + Math.sin(a) * r * 1.08, { r: [0, -a, 0] }); } };
  cog(w + 6.5, -4, 3, 0x9fb4c8); cog(w + 9, 2.6, 2.1, 0xe0b04a); cog(-w - 7.5, -7, 2.5, 0xc98a6a);
  for (let i = 0; i < 5; i++) { const x = w + 4 + rand() * 7, z = 6.5 + rand() * 4, a = rand() * 3; b.cyl(0.7, 0.7, 0.4, 0xb9c4d6, x, LOW, z, { seg: 6 }); b.add(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 10), 0x9aa6ba, x + Math.cos(a) * 1.3, LOW + 0.35, z - Math.sin(a) * 1.3, { r: [0, a, Math.PI / 2] }); }
  b.cyl(2.6, 2.6, 3.4, 0xf2f2f7, -w - 5.5, LOW, -1); b.cyl(2.2, 2.2, 0.2, 0xff5d73, -w - 5.5, LOW + 3.3, -1); b.tor(2.6, 0.18, 0xd5d8e4, -w - 5.5, LOW + 3.4, -1, { r: [Math.PI / 2, 0, 0] });
  b.cyl(2, 2, 0.5, 0xe8c48e, w + 5, LOW, -d - 5); b.cyl(1.5, 1.5, 2.2, 0x9b5de5, w + 5, LOW + 0.5, -d - 5); b.cyl(2, 2, 0.5, 0xe8c48e, w + 5, LOW + 2.7, -d - 5);
}

function lab(b, w, d, rand, glow) {
  // tiles of dark glass, prisms, and lamps in many colours with their cables
  for (let i = -7; i <= 7; i++) for (let j = -4; j <= 4; j++) if ((i + j) % 2) b.box(6.9, 0.3, 6.9, 0x1e2957, i * 7, LOW - 0.3, j * 7, { round: 0.1 });
  const spots = [[-w - 4.5, -5], [-w - 7, 2.5], [-w - 4, 8.5], [w + 4.5, -6], [w + 7, 1], [w + 4, 8], [-9, -d - 6.5], [3, -d - 7.5], [13, -d - 6], [-5, d + 6.5], [8, d + 7]];
  const hues = [0xff6b9a, 0xffd23f, 0x5ee6c8, 0x7aa8ff, 0xc48bff];
  spots.forEach(([x, z], i) => {
    const c = hues[i % 5];
    if (i % 2) { // a crystal
      for (let n = 0; n < 4; n++) { const a = n * 1.7 + i, h = 3.4 + rand() * 3 - n * 0.5; b.add(new THREE.CylinderGeometry(0, 0.95 - n * 0.12, h, 5), new THREE.Color(c).lerp(new THREE.Color(0xffffff), n * 0.14).getHex(), x + Math.cos(a) * n * 0.6, LOW + h * 0.46, z + Math.sin(a) * n * 0.6, { r: [Math.sin(a) * 0.3 * (n > 0), 0, -Math.cos(a) * 0.3 * (n > 0)] }); }
    } else { // a bulb
      b.cyl(1, 1.2, 1.2, 0x8f9bc4, x, LOW, z); b.cyl(0.9, 0.9, 0.5, 0x6c78a4, x, LOW + 1.2, z);
      glow.push([x, LOW + 3.3, z, 1.75, c]);
    }
  });
}

function tower(b, w, d, rand, glow) {
  // the tower itself, going down into the trees
  b.box(w * 2 + 1.4, 1, d * 2 + 1.4, 0x858ab4, 0, -3.4, 0, { round: 0.2 });
  for (let i = 0; i < 4; i++) b.box(w * 2 - 0.4, 4.9, d * 2 - 0.4, i % 2 ? 0x5f648c : 0x686d96, 0, -8.3 - i * 5, 0, { round: 0.25 });
  for (let i = 0; i < 40; i++) b.box(1.5 + rand(), 0.75, 0.25, rand() < 0.5 ? 0x7a7fa8 : 0x565a80, (rand() - 0.5) * (w * 2 - 4), -5 - rand() * 12, d - 0.2, { round: 0.1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // the corner turrets, with a fire in each
    const x = sx * (w + 1.1), z = sz * (d + 0.9);
    b.cyl(1.5, 1.2, 9, 0x6f76a0, x, -9, z); b.cyl(1.75, 1.6, 0.9, 0x858ab4, x, -0.5, z);
    for (let i = 0; i < 6; i++) b.box(0.55, 0.6, 0.55, 0x8b90bb, x + Math.cos(i * 1.047) * 1.4, 0.4, z + Math.sin(i * 1.047) * 1.4, { r: [0, -i * 1.047, 0], round: 0.05 });
    b.cyl(0.7, 0.45, 0.6, 0x4a3b52, x, 0.4, z);
    glow.push([x, 1.45, z, 0.5, 0xffa63d, true]);
  }
  for (let i = 0; i < 130; i++) { // tree tops, all round and far below
    const a = rand() * Math.PI * 2, r = 1.25 + rand() * 1.6, x = Math.cos(a) * (w + 5) * r, z = Math.sin(a) * (d + 6) * r - 2, h = 5 + rand() * 4;
    b.add(new THREE.ConeGeometry(2 + rand(), h, 7), [0x2f5d57, 0x3a6f5c, 0x28504f, 0x4d7a58][(rand() * 4) | 0], x, -17 + h / 2 + rand() * 2, z);
  }
}

/** All that is round a room of w × d (half sizes) in wing i: { group, update(time), dispose() }. */
export function surroundings(i, w, d) {
  const group = new THREE.Group(), b = new Build(), glow = [], rand = seeded(41 + i);
  [workshop, lab, tower][i](b, w, d, rand, glow);
  const m = toonMesh(b);
  group.add(m);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 32), toon(LOOK[i].ground));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = i === 2 ? -17 : LOW - 1.1;
  group.add(ground);
  const lights = glow.map(([x, y, z, r, color, fire]) => {
    const o = new THREE.Mesh(fire ? sharedGeo('pwFlame', () => new THREE.ConeGeometry(1, 2.6, 8)) : sharedGeo('pwBulb', () => new THREE.SphereGeometry(1, 18, 14)), basic(color));
    o.position.set(x, y, z);
    o.scale.setScalar(r);
    group.add(o);
    const halo = new THREE.Mesh(sharedGeo('pwHalo', () => new THREE.SphereGeometry(1, 16, 12)), basic(color, { transparent: true, opacity: 0.16, depthWrite: false }));
    halo.scale.setScalar(fire ? 2.2 : 1.35);
    o.add(halo);
    return { o, r, fire, at: x + z };
  });
  if (i === 2) for (let k = 0; k < 7; k++) { const c = makeCloud(rand, 1.6 + rand()); c.position.set((k - 3) * 11 + rand() * 4, -12 - rand() * 2, k % 2 ? d + 8 + rand() * 4 : -d - 9 - rand() * 6); group.add(c); }
  return {
    group,
    update(time) { for (const l of lights) { if (l.fire) l.o.scale.set(l.r, l.r * (1 + Math.sin(time * 11 + l.at) * 0.16), l.r); else l.o.scale.setScalar(l.r * (1 + Math.sin(time * 1.6 + l.at) * 0.05)); } },
    dispose() { group.removeFromParent(); m.geometry.dispose(); ground.geometry.dispose(); },
  };
}
