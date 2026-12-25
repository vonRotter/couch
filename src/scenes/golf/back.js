import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { skyTexture } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';

// Bean Golf's second course: six holes with sand, ice, boost pads, see-through pipes, a carousel, a chocolate volcano,
// and wind. Also the star on every hole in free play, worth one stroke. The hole format is explained in golf.js; on top
// of that a hole here can have:
//   zones  [{ kind: 'sand' | 'ice' | 'boost' | 'wind', x0, x1, z0, z1, dir, phase }]
//   pipes  [{ from, to, dir, color, up }]   a ball rolling onto `from` flies through the tube and rolls out of `to`
//   spin   { x, z, arms, len, speed }        a turning barrier
//   hill   { x, z, r, rim, h, dip }          a round hill with a crater
//   tiles with axis: 'z' rise toward the camera, movers with axis: 'z' slide toward and away from it.

addStrings({
  en: {
    'golf.which': 'Which course?', 'golf.c.short': '3 easy holes', 'golf.c.front': 'Candy Course (6)', 'golf.c.back': 'Adventure Course (6)', 'golf.c.all': 'All 12 holes',
    'golf.name.6': 'Slip and Sand', 'golf.name.7': 'Three Pipes', 'golf.name.8': 'The Carousel', 'golf.name.9': 'Mount Fudge', 'golf.name.10': 'Windy Edge', 'golf.name.11': 'The Grand Finale',
    'golf.star': 'Star! −1 stroke', 'golf.stars': '{n}× star',
    'golf.tip.0': 'The star takes one stroke off your score. It is never on the easiest way.',
    'golf.tip.6': 'Ice: the ball hardly slows down. Sand: it stops fast.', 'golf.tip.7': 'Follow a pipe with your eyes before you putt. One of them goes back to the start.',
    'golf.tip.8': 'Wait for the gap between the arms.', 'golf.tip.9': 'Too soft, and the ball rolls back down. Too hard, and it flies over the crater.',
    'golf.tip.10': 'The fans blow in turns. Wait, or aim into the wind.', 'golf.tip.11': 'The pink arrows give you speed. The pipe in the corner is a shortcut.',
  },
  no: {
    'golf.which': 'Hvilken bane?', 'golf.c.short': '3 lette hull', 'golf.c.front': 'Godtebanen (6)', 'golf.c.back': 'Eventyrbanen (6)', 'golf.c.all': 'Alle 12 hullene',
    'golf.name.6': 'Is og sand', 'golf.name.7': 'Tre rør', 'golf.name.8': 'Karusellen', 'golf.name.9': 'Sjokoladefjellet', 'golf.name.10': 'Vindkanten', 'golf.name.11': 'Den store finalen',
    'golf.star': 'Stjerne! −1 slag', 'golf.stars': '{n}× stjerne',
    'golf.tip.0': 'Stjernen trekker ett slag fra poengene dine. Den ligger aldri på den letteste veien.',
    'golf.tip.6': 'Is: ballen bremser nesten ikke. Sand: den stopper fort.', 'golf.tip.7': 'Følg et rør med øynene før du slår. Ett av dem går tilbake til start.',
    'golf.tip.8': 'Vent på åpningen mellom armene.', 'golf.tip.9': 'For svakt, og ballen ruller ned igjen. For hardt, og den flyr over krateret.',
    'golf.tip.10': 'Viftene blåser etter tur. Vent, eller sikt mot vinden.', 'golf.tip.11': 'De rosa pilene gir deg fart. Røret i hjørnet er en snarvei.',
  },
});

export const BACK = [
  { // 7: ice in the middle, sand in front of the cup, a channel along the near wall
    par: 3, felt: 0x6fd6c0, cake: 0xbfe3ff, stripe: [0x4cc9f0, COLORS.icing], tilt: 54,
    tiles: [{ x0: -9, x1: 9, z0: -4, z1: 5 }],
    walls: [[-9, -4, 9, -4, 9, 5, -9, 5, -9, -4], [-5.4, -4, -5.4, 0.6]],
    zones: [{ kind: 'ice', x0: -3.6, x1: 3, z0: -3.85, z1: 4.85 }, { kind: 'sand', x0: 4, x1: 6, z0: -3.85, z1: 2.2 }],
    bumpers: [[-0.6, 1.0, 0.45], [1.4, -2.0, 0.4]],
    tee: [-7.4, 3], cup: [7.4, -2.2], path: [[-3, 3], [7.6, 3.4]], star: [-7.3, -2.8],
    decor: [['cane', -6, -6], ['lolly', 1, -6], ['tree', 11, -2], ['cupcake', 6, 7], ['gum', -4, 7]],
  },
  { // 8: three pipes to the other island; the middle one goes back to the start
    par: 3, felt: 0x7ad65a, cake: 0xffd98a, stripe: [0xff8c42, COLORS.icing], tilt: 50,
    tiles: [{ x0: -9.5, x1: -2, z0: -3, z1: 3 }, { x0: 2, x1: 10, z0: -3.5, z1: 3.5 }],
    walls: [[-9.5, -3, -2, -3, -2, 3, -9.5, 3, -9.5, -3], [2, -3.5, 10, -3.5, 10, 3.5, 2, 3.5, 2, -3.5], [2, -0.6, 7.6, -0.6]],
    pipes: [
      { from: [-2.9, -2.1], to: [2.9, -2.1], dir: [1, 0], color: 0xff5d73, up: 2.2 },
      { from: [-2.9, 0], to: [-8.7, -2.2], dir: [1, 0], color: 0xffc93c, up: 2.6 },
      { from: [-2.9, 2.1], to: [2.9, 1.6], dir: [1, 0], color: 0x3a86ff, up: 2.2 },
    ],
    movers: [{ x: -4.6, z: 1.7, hx: 0.35, hz: 0.6, amp: 0.75, axis: 'z', speed: 1.5, phase: 0, color: 0x9ff0c8 }],
    bumpers: [[5.4, 1.0, 0.35]],
    tee: [-7.8, 0.6], cup: [8.2, 2.1], path: [[-2.9, 2.1], [2.9, 1.6]], star: [9.2, -2.7],
    decor: [['tree', -6, -5.2], ['gum', 0, 4.8], ['lolly', 5, -5.5], ['cupcake', 12, 0], ['cane', -11.3, 1]],
  },
  { // 9: a turning barrier in a narrow waist
    par: 3, felt: 0x5fd69a, cake: 0xffb3c7, stripe: [0x9b5de5, COLORS.icing], tilt: 56,
    tiles: [{ x0: -4.5, x1: 4.5, z0: -7, z1: 7 }],
    walls: [[-4.5, -7, 4.5, -7, 4.5, 7, -4.5, 7, -4.5, -7], [-4.5, 0, -2.9, 0], [2.9, 0, 4.5, 0], [-0.6, -4.2, -4.5, -4.2]],
    spin: { x: 0, z: 0, arms: 3, len: 2.55, speed: 0.75 },
    tee: [0, 5.4], cup: [-3, -5.7], path: [[1.8, 0.2], [0.6, -5.6]], star: [-3.7, -1.0],
    decor: [['cupcake', -7, 4], ['cane', 7, 4], ['tree', -7, -3], ['gum', 7, -2], ['lolly', 7, -6]],
  },
  { // 10: the cup is in the crater of a chocolate volcano
    par: 3, felt: 0x6fd86a, cake: 0xc98a5a, stripe: [0xff5d73, COLORS.icing], tilt: 46, top: 2.4,
    tiles: [{ x0: -10, x1: -1.5, z0: -1.8, z1: 1.8 }, { x0: -1.5, x1: 8.5, z0: -4.6, z1: 4.6 }],
    walls: [[-1.5, -1.8, -10, -1.8, -10, 1.8, -1.5, 1.8, -1.5, 4.6, 8.5, 4.6, 8.5, -4.6, -1.5, -4.6, -1.5, -1.8]],
    hill: { x: 3.5, z: 0, r: 3.8, rim: 1.25, h: 1.15, dip: 0.45 },
    tee: [-8.3, 0], cup: [3.5, 0], path: [], star: [7.6, -3.7],
    decor: [['cupcake', -6, -4], ['lolly', -6, 4], ['tree', 10.6, 2], ['cane', 10.4, -3], ['gum', -9, -4.2]],
  },
  { // 11: a strip with an open edge, and two fans that blow in turns
    par: 3, felt: 0x7ad65a, cake: 0x8fd8ff, stripe: [0x3ddc97, COLORS.icing], tilt: 50,
    tiles: [{ x0: -9.5, x1: 9.5, z0: -2.4, z1: 2.4 }],
    walls: [[-6, 2.4, -9.5, 2.4, -9.5, -2.4, 9.5, -2.4, 9.5, 2.4, 6.4, 2.4]],
    zones: [{ kind: 'wind', x0: -5, x1: -2, z0: -2.4, z1: 2.4, dir: [0, 1], phase: 0 }, { kind: 'wind', x0: 1.2, x1: 4.2, z0: -2.4, z1: 2.4, dir: [0, 1], phase: 1.6 }],
    bumpers: [[5.6, -1.3, 0.4]],
    tee: [-7.8, 0], cup: [8, 0.6], path: [], star: [-0.4, 1.8],
    decor: [['tree', -8, -5], ['gum', 0, -5.2], ['lolly', 8, -5], ['cane', -8, 4.6], ['cupcake', 9, 4.8]],
  },
  { // 12: boost, ramp, flight, then a carousel, a slider, and a pipe for a shortcut
    par: 4, felt: 0x5fd69a, cake: 0xc9a8ff, stripe: [COLORS.gold, 0xff5d73], tilt: 50, top: 2.2,
    tiles: [{ x0: -11, x1: -4, z0: 0.6, z1: 5.4 }, { x0: -4, x1: -1.6, z0: 1.8, z1: 4.2, h0: 0, h1: 1.2 }, { x0: 0.6, x1: 11, z0: -5.4, z1: 5.4, h0: 0.9, h1: 0.9 }],
    walls: [
      [-4, 1.8, -4, 0.6, -11, 0.6, -11, 5.4, -4, 5.4, -4, 4.2],
      { p: [-4, 1.8, -1.6, 1.8], h0: 0, h1: 1.2 }, { p: [-4, 4.2, -1.6, 4.2], h0: 0, h1: 1.2 },
      { p: [0.6, 5.4, 11, 5.4, 11, -5.4, 0.6, -5.4, 0.6, 0.6], h: 0.9 }, { p: [0.6, 0.6, 0.6, 5.4], h: 0.9, low: true },
      { p: [0.6, -0.9, 7.6, -0.9], h: 0.9 },
    ],
    zones: [{ kind: 'boost', x0: -6.6, x1: -4.6, z0: 1.9, z1: 4.1, dir: [1, 0] }, { kind: 'ice', x0: 7.8, x1: 10.8, z0: -5.2, z1: -0.9 }],
    spin: { x: 6.2, z: 2.2, arms: 2, len: 2.3, speed: 0.8, y: 0.9 },
    movers: [{ x: 5.2, z: -3.2, hx: 0.4, hz: 0.75, amp: 1.2, axis: 'z', speed: 1.3, phase: 1, color: 0xff9fd0, y: 0.9 }],
    pipes: [{ from: [10.2, 4.6], to: [3.9, -4.4], dir: [-1, 0.12], color: 0x9b5de5, up: 2.4 }],
    tee: [-9.4, 3], cup: [2, -3.6], path: [[-1.6, 3], [3.2, 3.4], [9.2, 0.4], [9.2, -3.3]], star: [1.5, -0.1],
    decor: [['tree', -8, -1.6], ['lolly', -4, -2], ['cupcake', -3, 7], ['cane', 12.9, 0], ['gum', -9, 7.6]],
  },
];
/** Where the star lies on the six holes of the first course. */
export const FRONT_STARS = [[8.2, -1.4], [0.75, -5.2], [-3.7, -7.2], [3.4, -2.3], [3.7, 1.6], [9.3, 2.5]];
export const COURSES = { short: [0, 3], front: [0, 6], back: [6, 6], all: [0, 12] };

export const WIND = { on: 1.6, period: 3.2, push: 10 };
const windOn = (z, time) => (((time + z.phase) % WIND.period) + WIND.period) % WIND.period < WIND.on;
const M = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, toon(color)); m.position.set(x, y, z); return m; };

export const Back = {
  courseVote() {
    return { question: () => t('golf.which'), def: 'front', options: ['short', 'front', 'back', 'all'].map((v) => ({ value: v, label: () => t(`golf.c.${v}`) })) };
  },

  // ---------- the hill, zones, pipes, and the carousel, as physics ----------

  hillAt(H, x, z) {
    const m = H.hill;
    if (!m) return 0;
    const d = Math.hypot(x - m.x, z - m.z);
    if (d >= m.r) return 0;
    return d > m.rim ? m.h * 0.5 * (1 + Math.cos((Math.PI * (d - m.rim)) / (m.r - m.rim))) : m.h - m.dip * 0.5 * (1 + Math.cos((Math.PI * d) / m.rim));
  },

  /** How steep the ground is, along x and along z. */
  gradAt(x, z) {
    const H = this.hole;
    let gx = 0, gz = 0;
    for (const tl of H.tiles) if (x >= tl.x0 && x <= tl.x1 && z >= tl.z0 && z <= tl.z1) { if (tl.axis === 'z') gz = (tl.h1 - tl.h0) / (tl.z1 - tl.z0); else gx = (tl.h1 - tl.h0) / (tl.x1 - tl.x0); break; }
    if (H.hill) { const e = 0.02; gx += (this.hillAt(H, x + e, z) - this.hillAt(H, x - e, z)) / (2 * e); gz += (this.hillAt(H, x, z + e) - this.hillAt(H, x, z - e)) / (2 * e); }
    return [gx, gz];
  },

  zoneAt(x, z) { return this.hole.zones?.find((o) => x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) || null; },

  /** How much the ground brakes here; boost pads and fans push. */
  zoneStep(b, dt, time, fx) {
    const o = this.zoneAt(b.x, b.z);
    if (!o) { b.boost = false; return 1; }
    if (o.kind === 'ice') return 0.14;
    if (o.kind === 'sand') return 4.5;
    if (o.kind === 'boost') {
      const v = b.vx * o.dir[0] + b.vz * o.dir[1], k = Math.max(0, Math.min(60 * dt, 11 - v));
      b.vx += o.dir[0] * k; b.vz += o.dir[1] * k;
      if (!b.boost) { b.boost = true; fx?.('boost', b, 1); }
      return 0.3;
    }
    if (windOn(o, time) && Math.hypot(b.vx, b.vz) > 0.3) { b.vx += o.dir[0] * WIND.push * dt; b.vz += o.dir[1] * WIND.push * dt; }
    return 1;
  },

  /** The ball rolls into a pipe, or is already inside one. True while it is inside. */
  pipeStep(b, dt, fx) {
    const H = this.hole;
    if (!b.pipe) {
      if (b.pipeCd > 0) { b.pipeCd -= dt; return false; }
      const i = b.grounded ? H.pipes.findIndex((p) => Math.hypot(b.x - p.from[0], b.z - p.from[1]) < 0.44) : -1;
      if (i < 0 || Math.hypot(b.vx, b.vz) < 0.2) return false;
      b.pipe = { i, t: 0, v: Math.max(2.6, Math.min(7, Math.hypot(b.vx, b.vz))) };
      fx?.('pipe', b, 1);
    }
    const p = H.pipes[b.pipe.i], q = (b.pipe.t += dt / p.time);
    if (q >= 1) {
      const n = Math.hypot(...p.dir), v = b.pipe.v;
      Object.assign(b, { x: p.to[0], z: p.to[1], vx: (p.dir[0] / n) * v, vz: (p.dir[1] / n) * v, vy: 0, grounded: true, pipe: null, pipeCd: 0.6 });
      b.y = this.groundAt(b.x, b.z);
      return true;
    }
    const at = p.curve.getPoint(q);
    b.x = at.x; b.y = at.y - 0.2; b.z = at.z;
    return true;
  },

  spinHit(b, time, fx) {
    const s = this.hole.spin, y = s.y || 0;
    if (b.y > y + 0.75) return;
    const R = 0.2, hub = Math.hypot(b.x - s.x, b.z - s.z);
    const push = (nx, nz, over, wx, wz) => {
      b.x += nx * over; b.z += nz * over;
      const vn = (b.vx - wx) * nx + (b.vz - wz) * nz;
      if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vz -= 1.6 * vn * nz; fx?.('wall', b, -vn); }
    };
    if (hub < 0.5 + R) { push((b.x - s.x) / (hub || 1), (b.z - s.z) / (hub || 1), 0.5 + R - hub, 0, 0); return; }
    for (let i = 0; i < s.arms; i++) {
      const a = time * s.speed + (i * Math.PI * 2) / s.arms, ux = Math.cos(a), uz = -Math.sin(a);
      const k = Math.max(0, Math.min(s.len, (b.x - s.x) * ux + (b.z - s.z) * uz)), cx = s.x + ux * k, cz = s.z + uz * k, d = Math.hypot(b.x - cx, b.z - cz);
      if (d >= R + 0.16 || d < 1e-6) continue;
      push((b.x - cx) / d, (b.z - cz) / d, R + 0.16 - d, uz * k * s.speed, -ux * k * s.speed); // the arm's own speed where it touches
    }
  },

  // ---------- how they look ----------

  buildExtras(H, group) {
    H.live = [];
    for (const o of H.zones || []) this.buildZone(H, group, o);
    for (const p of H.pipes || []) this.buildPipe(H, group, p);
    if (H.spin) this.buildSpin(H, group);
    if (H.hill) this.buildHill(H, group);
    if (H.star && this.starsOn) {
      const s = new THREE.Group(), y = this.groundAtHole(H, ...H.star);
      const geo = sharedGeo('golfStar', () => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.17 : 0.38, a = (i / 10) * Math.PI * 2 + Math.PI / 2; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).translate(0, 0, -0.06); });
      const m = M(geo, COLORS.gold, 0, 0.55, 0);
      m.castShadow = true;
      const ring = new THREE.Mesh(sharedGeo('golfStarRing', () => new THREE.RingGeometry(0.42, 0.52, 26).rotateX(-Math.PI / 2)), basic(COLORS.gold));
      ring.position.y = 0.03;
      s.add(m, ring);
      s.position.set(H.star[0], y, H.star[1]);
      group.add(s);
      markA11y(s, 'item');
      H.starMesh = s;
      H.live.push((time) => { m.rotation.y = time * 1.8; m.position.y = 0.55 + Math.sin(time * 2.4) * 0.07; });
    }
  },

  buildZone(H, group, o) {
    const w = o.x1 - o.x0, d = o.z1 - o.z0, cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2, y = this.groundAtHole(H, cx, cz);
    const flat = (color, ww, dd, x, z, h = 0.02) => { const m = M(sharedGeo('golfZone', () => new THREE.BoxGeometry(1, 0.012, 1)), color, x, y + h, z); m.scale.set(ww, 1, dd); m.receiveShadow = true; group.add(m); return m; };
    if (o.kind === 'ice') {
      flat(0xc9f1ff, w, d, cx, cz);
      for (let i = 0; i < Math.round(w * d * 0.22); i++) { const m = flat(0xffffff, 0.09, 0.7 + ((i * 37) % 10) / 14, o.x0 + 0.4 + ((i * 0.618) % 1) * (w - 0.8), o.z0 + 0.6 + ((i * 0.381) % 1) * (d - 1.2), 0.028); m.rotation.y = 0.75; }
    } else if (o.kind === 'sand') {
      flat(0xf4d58a, w, d, cx, cz);
      for (let i = 0; i < Math.round(w * d * 1.6); i++) { const m = M(sharedGeo('golfGrain', () => new THREE.SphereGeometry(0.09, 7, 5)), i % 3 ? 0xe3bd6b : 0xffe9b5, o.x0 + 0.15 + ((i * 0.618) % 1) * (w - 0.3), y + 0.03, o.z0 + 0.15 + ((i * 0.381 + i * i * 0.013) % 1) * (d - 0.3)); m.scale.y = 0.5; group.add(m); }
    } else if (o.kind === 'boost') {
      flat(0x5a3f8c, w, d, cx, cz);
      const arrows = [0, 1, 2].map(() => { const m = new THREE.Mesh(sharedGeo('golfArrow', () => { const s = new THREE.Shape(); s.moveTo(-0.35, 0.8); s.lineTo(0.05, 0.8); s.lineTo(0.45, 0); s.lineTo(0.05, -0.8); s.lineTo(-0.35, -0.8); s.lineTo(0.05, 0); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }), basic(0xff6fae)); m.rotation.y = -Math.atan2(o.dir[1], o.dir[0]); group.add(m); return m; });
      H.live.push((time) => arrows.forEach((m, i) => { const k = ((time * 0.9 + i / 3) % 1) - 0.5; m.position.set(cx + o.dir[0] * k * (w - 0.9), y + 0.035, cz + o.dir[1] * k * (d - 0.9)); m.scale.setScalar(0.75 + (0.5 - Math.abs(k)) * 0.5); }));
    } else {
      // a fan behind the back wall, and streaks on the ground that only show while it blows
      const fan = new THREE.Group(), blades = new THREE.Group(), z = o.z0 - 0.75;
      const ring = M(sharedGeo('golfFanRing', () => new THREE.TorusGeometry(1.05, 0.14, 10, 30)), 0x4cc9f0, 0, 1.15, 0);
      for (let i = 0; i < 5; i++) { const b = M(sharedGeo('golfFanBlade', () => new THREE.BoxGeometry(0.36, 0.85, 0.05).translate(0, 0.5, 0)), i % 2 ? COLORS.icing : 0xffc93c, 0, 0, 0); b.rotation.z = (i * Math.PI * 2) / 5; blades.add(b); }
      blades.position.y = 1.15;
      fan.add(ring, blades, M(sharedGeo('golfFanHub', () => new THREE.SphereGeometry(0.2, 14, 10)), 0xff5d73, 0, 1.15, 0.05), M(sharedGeo('golfFanFoot', () => new THREE.CylinderGeometry(0.5, 0.7, 0.4, 16)), 0x3a86ff, 0, -0.05, 0));
      fan.traverse((m) => { m.castShadow = true; });
      fan.position.set(cx, y, z);
      group.add(fan);
      flat(0x9fe3f2, w, d, cx, cz, 0.015);
      const lines = Array.from({ length: 9 }, (_, i) => { const m = flat(0xffffff, 0.09, 0.8, o.x0 + 0.3 + (i / 8) * (w - 0.6), cz, 0.3); return m; });
      let spin = 0;
      H.live.push((time, dt) => {
        const on = windOn(o, time);
        spin += ((on ? 16 : 1.2) - spin) * Math.min(1, dt * 5);
        blades.rotation.z += spin * dt;
        lines.forEach((m, i) => { m.visible = on; m.position.z = o.z0 + 0.4 + ((time * 1.7 + i * 0.37) % 1) * (d - 0.8); });
      });
    }
  },

  buildPipe(H, group, p) {
    const y0 = this.groundAtHole(H, ...p.from), y1 = this.groundAtHole(H, ...p.to), n = Math.hypot(...p.dir);
    const a = new THREE.Vector3(p.from[0], y0 + 0.2, p.from[1]), b = new THREE.Vector3(p.to[0] - (p.dir[0] / n) * 0.35, y1 + 0.25, p.to[1] - (p.dir[1] / n) * 0.35), top = Math.max(y0, y1) + p.up;
    p.curve = new THREE.CatmullRomCurve3([a, new THREE.Vector3(a.x, a.y + 0.9, a.z), a.clone().lerp(b, 0.25).setY(top), a.clone().lerp(b, 0.75).setY(top), new THREE.Vector3(b.x - (p.dir[0] / n) * 0.25, b.y + 0.9, b.z), b]);
    p.time = Math.max(0.7, p.curve.getLength() / 11);
    const glass = new THREE.MeshToonMaterial({ color: p.color, gradientMap: toon(0xffffff).gradientMap, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(p.curve, 50, 0.3, 12), glass));
    for (let i = 0; i <= 6; i++) { const c = M(sharedGeo('golfPipeRing', () => new THREE.TorusGeometry(0.32, 0.05, 8, 20)), p.color, 0, 0, 0); c.position.copy(p.curve.getPoint(i / 6)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.curve.getTangent(i / 6)); c.castShadow = true; group.add(c); }
    const hole = new THREE.Mesh(sharedGeo('golfPipeIn', () => new THREE.CircleGeometry(0.42, 26).rotateX(-Math.PI / 2)), basic(COLORS.ink)), rim = new THREE.Mesh(sharedGeo('golfPipeRim', () => new THREE.RingGeometry(0.42, 0.62, 28).rotateX(-Math.PI / 2)), basic(p.color));
    hole.position.set(p.from[0], y0 + 0.02, p.from[1]);
    rim.position.set(p.from[0], y0 + 0.021, p.from[1]);
    const out = rim.clone();
    out.position.set(p.to[0], y1 + 0.02, p.to[1]);
    out.scale.setScalar(0.7);
    group.add(hole, rim, out);
  },

  buildSpin(H, group) {
    const s = H.spin, g = new THREE.Group();
    g.position.set(s.x, s.y || 0, s.z);
    const hub = M(sharedGeo('golfSpinHub', () => new THREE.CylinderGeometry(0.5, 0.56, 0.75, 22)), 0xff6fae, 0, 0.37, 0), cap = M(sharedGeo('golfSpinCap', () => new THREE.ConeGeometry(0.72, 0.7, 22)), COLORS.gold, 0, 1.08, 0);
    g.add(hub, cap, M(sharedGeo('golfSpinBall', () => new THREE.SphereGeometry(0.14, 12, 8)), 0xff5d73, 0, 1.5, 0));
    for (let i = 0; i < s.arms; i++) {
      const arm = new THREE.Group();
      for (let k = 0; k < 6; k++) { const m = M(sharedGeo('golfSpinArm', () => new THREE.CylinderGeometry(0.16, 0.16, 1, 12).rotateZ(Math.PI / 2)), k % 2 ? COLORS.icing : 0x9b5de5, 0.4 + ((k + 0.5) / 6) * (s.len - 0.4), 0.28, 0); m.scale.x = (s.len - 0.4) / 6; arm.add(m); }
      arm.add(M(sharedGeo('golfSpinTip', () => new THREE.SphereGeometry(0.2, 14, 10)), COLORS.gold, s.len, 0.28, 0));
      arm.rotation.y = (i * Math.PI * 2) / s.arms;
      g.add(arm);
    }
    g.traverse((m) => { m.castShadow = true; });
    markA11y(g, 'enemy');
    group.add(g);
    H.live.push((time) => { g.rotation.y = time * s.speed; });
  },

  buildHill(H, group) {
    const m = H.hill, n = 9;
    // rings in two browns, so the height is easy to read
    for (let i = 0; i < n; i++) {
      const a = (i / n) * m.r, b = ((i + 1) / n) * m.r, pts = Array.from({ length: 6 }, (_, k) => { const d = a + ((b - a) * k) / 5; return new THREE.Vector2(Math.max(0.0001, d), this.hillAt(H, m.x + d, m.z) + 0.012); }).reverse();
      const mesh = M(new THREE.LatheGeometry(pts, 48), i < 2 ? 0xffb347 : i % 2 ? 0x9a6440 : 0x85522f, m.x, 0, m.z);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, d = m.rim + 0.25 + (i % 3) * 0.2, drip = M(sharedGeo('golfDrip', () => new THREE.SphereGeometry(0.2, 12, 8)), 0xffb347, m.x + Math.cos(a) * d, this.hillAt(H, m.x + d, m.z) - 0.05, m.z + Math.sin(a) * d); drip.scale.set(1, 0.5, 1); group.add(drip); }
    H.live.push((time, dt) => { if (this.hole === H && Math.random() < dt * 5) this.puffs.burst(this.worldPos(m.x, m.h + 0.4, m.z), Math.random() < 0.5 ? 0xffe0b0 : 0xffffff, { count: 1, size: 0.3, life: 1.6, up: 1.6, gravity: -0.6 }); });
  },

  // ---------- the star, the sky, and the end ----------

  takeStar(e) {
    const H = this.hole, b = e.ball;
    if (!H.starMesh || e.star || (b.state !== 'roll' && b.state !== 'ready') || Math.hypot(b.x - H.star[0], b.z - H.star[1]) > 0.58 || Math.abs(b.y - H.starMesh.position.y) > 0.6) return;
    e.star = true;
    e.starsGot = (e.starsGot || 0) + 1;
    this.game.audio.play('star');
    const at = this.worldPos(b.x, b.y + 0.7, b.z);
    this.confetti.burst(at, COLORS.gold, { count: 22, speed: 4, size: 0.14 });
    this.showPop(e, t('golf.star'), at);
    H.starMesh.visible = this.ents.some((o) => !o.star); // everybody can take it once
  },

  dressHole(H) {
    const evening = H.no >= 6;
    if (this.evening !== evening) { this.evening = evening; this.scene.background?.dispose?.(); this.scene.background = evening ? skyTexture('#8f7be8', '#ffd3b0') : skyTexture('#8fd8ff', '#ffe3f1'); }
    if (H.starMesh) H.starMesh.visible = true;
    for (const e of this.ents) e.star = false;
    if (this.starsOn && t(`golf.tip.${H.no}`) !== `golf.tip.${H.no}`) this.later(2.4, () => { if (this.hole === H && this.state === 'play') this.game.ui.toast(t(`golf.tip.${H.no}`), 5200); });
  },

  roundStars() {
    if (!this.starsOn) return 2;
    const best = Math.min(...this.ents.map((e) => this.total(e))), par = this.course.reduce((s, h) => s + h.par, 0);
    return ({ 3: 2, 6: 3, 12: 4 }[this.holeCount] || 2) + (this.holeCount > 3 && best <= par ? 1 : 0);
  },
};
