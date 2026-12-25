import * as THREE from 'three';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo, faceted } from '../../core/palette.js';
import { skyTexture, seeded } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';

// The three courses of Space Race: rings on a closed curve, and what is round it. The first is the story's course.
// The Black Hole pulls (and slings whoever dares to pass close), with streams that carry you; the Old Station is a
// wreck with tunnels, turning bars, and rings that move.

export const GATES = 14;
export const N = 1200; // course samples
export const GATE_R = 7;
const UP = new THREE.Vector3(0, 1, 0);

export const COURSES = [
  {
    sky: ['#1d1450', '#5b3d9e'], rocks: [90, 26],
    points: [[0, 0, -150], [90, 18, -120], [150, -10, -40], [140, 25, 50], [80, 5, 120], [10, -20, 150], [-60, 10, 110], [-80, 35, 40], [-150, 15, 10], [-160, -15, -70], [-100, -25, -130], [-40, 5, -170]],
    streams: [[0.1, 0.17, 5], [0.55, 0.62, -5]],
    planets: [{ pos: [-320, 60, -420], r: 90, color: 0xff9fd0, ring: 0xffe47a }, { pos: [420, -40, 120], r: 70, color: 0x8fd8ff }, { pos: [60, 260, 380], r: 55, color: 0xffc93c, ring: 0xff7eb6 }, { pos: [-380, -160, 300], r: 40, color: 0x9ff0c8 }],
  },
  {
    sky: ['#0b0a24', '#7a2f5e'], rocks: [60, 16],
    points: [[0, 20, -170], [80, 10, -150], [120, 0, -80], [60, 0, -44], [-20, 0, -48], [-52, 0, 0], [-20, 0, 50], [40, 4, 56], [100, 20, 60], [130, 45, 130], [40, 60, 170], [-60, 40, 150], [-140, 10, 100], [-160, -20, 10], [-130, -10, -90], [-70, 10, -160]],
    hole: { pos: [0, 0, 0], r: 13, reach: 78, pull: 15 }, streams: [[0.47, 0.55, 5], [0.72, 0.8, -5], [0.9, 0.96, 5]],
    planets: [{ pos: [420, 120, -300], r: 80, color: 0x7a5fd0, ring: 0xffb38a }, { pos: [-420, -60, 200], r: 60, color: 0xd9576a }],
  },
  {
    sky: ['#0d2233', '#2f7a86'], rocks: [70, 12],
    points: [[0, 0, -160], [70, 0, -165], [130, 10, -120], [135, 20, -40], [90, 25, 20], [100, 10, 90], [60, -20, 140], [-10, -30, 130], [-50, -10, 70], [-30, 15, 10], [-80, 30, -30], [-150, 20, 0], [-180, 0, -70], [-140, -15, -140], [-70, -8, -160]],
    tunnels: [[0.115, 0.255], [0.46, 0.6], [0.8, 0.9]], bars: [[0.15, 0.9], [0.185, -1.1], [0.22, 1.2], [0.5, -0.9], [0.555, 1.1], [0.85, -1.2]], moving: [5, 6, 9, 10], streams: [[0.31, 0.38, 5], [0.65, 0.71, -5]],
    planets: [{ pos: [380, 100, 300], r: 100, color: 0x58c4a8, ring: 0xfff3c4 }, { pos: [-400, -120, -260], r: 65, color: 0xf2a65a }],
  },
];
export const TUBE_R = 13;

let dotTex = null;
/** Soft round sprite so point clouds draw as dots instead of squares. */
export function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  dotTex.userData.shared = true;
  return dotTex;
}
const dots = (list, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ map: dotTexture(), transparent: true, depthWrite: false, ...o })); };

export const Courses = {
  loadTrack(no) {
    this.world?.traverse((o) => { if ((o.isMesh || o.isPoints) && !o.geometry.userData.shared) o.geometry.dispose(); });
    this.world?.removeFromParent();
    this.trackNo = no;
    const C = this.course = COURSES[no], w = this.world = new THREE.Group();
    this.scene.add(w);
    this.scene.background?.dispose?.();
    this.scene.background = skyTexture(...C.sky);
    const curve = new THREE.CatmullRomCurve3(C.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
    this.pts = curve.getSpacedPoints(N).slice(0, N);
    this.step = this.pts[0].distanceTo(this.pts[1]);
    this.tan = this.pts.map((p, i) => this.pts[(i + 1) % N].clone().sub(p).normalize());
    this.sideV = this.tan.map((q) => new THREE.Vector3().crossVectors(q, UP).normalize());
    this.upV = this.tan.map((q, i) => new THREE.Vector3().crossVectors(this.sideV[i], q).normalize());
    this.buildCourse();
    this.buildSpace(C);
    this.extra = !this.campaign; // the story's flight is the plain first course
    this.streams = []; this.bars = []; this.hole = null; this.tunnels = [];
    if (this.extra) { (C.streams || []).forEach((q) => this.buildStream(q)); if (C.hole) this.buildHole(C.hole); (C.tunnels || []).forEach((q) => this.buildTunnel(q)); (C.bars || []).forEach((q) => this.buildBar(q)); }
  },

  /** A point beside the course: sample i, `right` to the right of it, and `up` above it. */
  beside(i, right, up, out = new THREE.Vector3()) { return out.copy(this.pts[i]).addScaledVector(this.sideV[i], right).addScaledVector(this.upV[i], up); },

  buildCourse() {
    // A dotted trail of little lights along the course so it is easy to follow.
    const list = [];
    for (let i = 0; i < N; i += 6) list.push(this.pts[i].x, this.pts[i].y, this.pts[i].z);
    this.world.add(dots(list, { color: 0xfff3b0, size: 0.9, opacity: 0.8 }));
    this.gates = [];
    const ringGeo = new THREE.TorusGeometry(GATE_R, 0.8, 12, 44);
    for (let i = 0; i < GATES; i++) {
      const idx = Math.round((i / GATES) * N) % N, tan = this.tan[idx], color = i === 0 ? COLORS.white : PLAYER_COLORS[i % 6].hex;
      const ring = new THREE.Mesh(ringGeo, toon(color, { emissive: 0x222222 }));
      ring.position.copy(this.pts[idx]);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      this.world.add(ring);
      for (let k = 0; k < 8; k++) { // bulbs round the ring
        const a = (k / 8) * Math.PI * 2, bulb = new THREE.Mesh(sharedGeo('gateBulb', () => new THREE.SphereGeometry(0.45, 10, 8)), basic(0xfff3b0));
        bulb.position.set(Math.cos(a) * GATE_R, Math.sin(a) * GATE_R, 0);
        ring.add(bulb);
      }
      if (!this.campaign) ring.add(new THREE.Mesh(sharedGeo('gateEye', () => new THREE.TorusGeometry(2.3, 0.14, 8, 32)), basic(COLORS.gold))); // the bullseye
      if (i === 0) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 32;
        const g2 = c.getContext('2d');
        for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g2.fillStyle = (x + y) % 2 ? '#2b2340' : '#ffffff'; g2.fillRect(x * 16, y * 16, 16, 16); }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(GATE_R * 2, 1.6), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
        banner.position.y = GATE_R + 1.6;
        ring.add(banner);
      }
      this.gates.push({ i, idx, pos: this.pts[idx].clone(), tan, ring, moving: !this.campaign && !!this.course.moving?.includes(i) });
    }
  },

  buildSpace(C) {
    const rand = seeded(17 + this.trackNo * 5), w = this.world, star = [];
    for (let i = 0; i < 1800; i++) { const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(700 + rand() * 200); star.push(v.x, v.y, v.z); }
    w.add(dots(star, { color: 0xffffff, size: 3, sizeAttenuation: false, opacity: 1 }));
    for (const pl of C.planets) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(pl.r, 40, 28), toon(pl.color));
      m.position.set(...pl.pos);
      w.add(m);
      if (!pl.ring) continue;
      const r = new THREE.Mesh(new THREE.RingGeometry(pl.r * 1.3, pl.r * 1.8, 64), new THREE.MeshToonMaterial({ color: pl.ring, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
      r.position.copy(m.position);
      r.rotation.set(1.2, 0.3, 0);
      w.add(r);
    }
    // Asteroids: big ones line the course, small ones drift in the lane (dodge them, or shoot them).
    this.rocks = [];
    const mats = [[0xbdb8cf, 0x9a94b2, 0xd8c3a5], [0x8a5a78, 0x5f4468, 0xc98a7a], [0x7fa3ac, 0x5d7f8c, 0xb9c4b0]][this.trackNo].map((c) => toon(c, { flat: true }));
    const geo = sharedGeo('asteroid', () => faceted(new THREE.IcosahedronGeometry(1, 1)));
    const place = (idx, offset, r) => {
      const a = rand() * Math.PI * 2, pos = this.beside(idx, Math.cos(a) * offset, Math.sin(a) * offset), kind = Math.floor(rand() * 3), sq = [0.7 + rand() * 0.4, 0.8 + rand() * 0.3], rot = [rand() * 6, rand() * 6, rand() * 6], spin = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.6);
      if (this.gates.some((gt) => gt.pos.distanceTo(pos) < GATE_R + r + 4)) return;
      if ((C.tunnels || []).some(([f0, f1]) => idx / N > f0 - 0.03 && idx / N < f1 + 0.03) || (C.hole && pos.length() < 60)) return;
      const m = new THREE.Mesh(geo, mats[kind]);
      m.position.copy(pos);
      m.scale.set(r, r * sq[0], r * sq[1]);
      m.rotation.set(...rot);
      w.add(m);
      this.rocks.push({ m, pos, r: r * 0.85, spin, small: r < 3, dead: 0 });
    };
    for (let i = 0; i < C.rocks[0]; i++) place(Math.floor(rand() * N), 16 + rand() * 22, 3 + rand() * 5);
    for (let i = 0; i < C.rocks[1]; i++) place(Math.floor(rand() * N), 2 + rand() * 6, 1.2 + rand() * 1.3);
  },

  /** A stream of light beside the course that carries you faster and fills the tank. */
  buildStream([f0, f1, off]) {
    const a = Math.floor(f0 * N), b = Math.floor(f1 * N), n = 130, list = [], seeds = [];
    for (let i = 0; i < n; i++) { const t = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 3.4; seeds.push({ u: Math.random(), x: Math.cos(t) * r, y: Math.sin(t) * r }); list.push(0, 0, 0); }
    const pts = dots(list, { color: 0x7df9ff, size: 1.5, opacity: 0.95 });
    pts.frustumCulled = false;
    this.world.add(pts);
    const ring = (i, s) => { const m = new THREE.Mesh(new THREE.TorusGeometry(4.2 * s, 0.22, 8, 36), basic(0x7df9ff, { transparent: true, opacity: 0.6 })); m.position.copy(this.beside(i, off, 0)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.tan[i]); this.world.add(m); };
    ring(a, 1.15); ring(b, 1); for (let i = a + 14; i < b - 6; i += 14) ring(i, 0.92);
    this.streams.push({ a, b, off, pts, seeds });
  },

  buildHole(h) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(h.r * 0.82, 40, 28), new THREE.MeshBasicMaterial({ color: 0x05030f })));
    const colors = [0xfff1c2, 0xffb35c, 0xff7a59, 0xd8466e, 0x7a3fa0];
    const disks = colors.map((c, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(h.r * (0.95 + i * 0.36), h.r * (1.24 + i * 0.36), 72, 1, i, 6.283 * (0.93 - i * 0.05)), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 - i * 0.13, depthWrite: false })); m.rotation.x = Math.PI / 2; const q = new THREE.Group(); q.add(m); g.add(q); return q; });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(h.r * 0.95, 0.55, 10, 64), new THREE.MeshBasicMaterial({ color: 0xffe9b8 }));
    g.add(halo);
    g.position.set(...h.pos);
    g.rotation.z = 0.16;
    this.world.add(g);
    this.hole = { ...h, pos: new THREE.Vector3(...h.pos), g, disks, halo };
  },

  buildTunnel([f0, f1]) {
    const a = Math.floor(f0 * N), b = Math.floor(f1 * N), seg = 20, pos = [], col = [], c = new THREE.Color();
    const P = (i, k) => { const t = (k / seg) * Math.PI * 2; return this.beside(i, Math.cos(t) * TUBE_R, Math.sin(t) * TUBE_R); };
    for (let i = a, row = 0; i < b; i += 6, row++) for (let k = 0; k < seg; k++) {
      if (row % 4 === 2 && k % 5 === 1) continue; // windows
      const j = Math.min(b, i + 6), p0 = P(i, k), p1 = P(i, k + 1), q0 = P(j, k), q1 = P(j, k + 1);
      for (const v of [p0, q0, p1, p1, q0, q1]) pos.push(v.x, v.y, v.z);
      c.set(row % 4 === 0 ? 0xffc93c : (k + row) % 2 ? 0x5d7f8c : 0x6d93a0);
      for (let n = 0; n < 6; n++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.world.add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide, emissive: 0x1b3038 })));
    for (const i of [a, b]) { const m = new THREE.Mesh(new THREE.TorusGeometry(TUBE_R + 0.6, 1.3, 12, 40), toon(0xff7a59)); m.position.copy(this.pts[i]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.tan[i]); this.world.add(m); }
    this.tunnels.push({ a, b });
  },

  buildBar([f, speed]) {
    const i = Math.floor(f * N), g = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, TUBE_R * 2 - 0.6, 12), toon(0xff5d73)), hub = new THREE.Mesh(new THREE.SphereGeometry(1.7, 18, 12), toon(COLORS.white));
    for (let k = -4; k <= 4; k += 2) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.83, 1.2, 12), toon(COLORS.white)); s.position.y = k * 2.6; m.add(s); }
    g.add(m, hub);
    g.position.copy(this.pts[i]);
    g.matrixAutoUpdate = true;
    markA11y(g, 'enemy');
    this.world.add(g);
    this.bars.push({ i, speed, g, pos: this.pts[i], phase: f * 40 });
  },

  /** Direction of a bar (a unit vector across the tunnel) at a time. */
  barDir(b, time, out = new THREE.Vector3()) { const a = b.phase + time * b.speed; return out.set(0, 0, 0).addScaledVector(this.sideV[b.i], Math.cos(a)).addScaledVector(this.upV[b.i], Math.sin(a)); },

  updateCourse(dt) {
    const v = this._cv ??= new THREE.Vector3();
    for (const g of this.gates) if (g.moving) { const a = this.time * 0.9 + g.i; g.pos.copy(this.beside(g.idx, Math.cos(a) * 9, Math.sin(a * 0.7) * 6, v)); g.ring.position.copy(g.pos); }
    for (const s of this.streams) {
      const at = s.pts.geometry.attributes.position;
      s.seeds.forEach((q, n) => { q.u = (q.u + dt * 1.1) % 1; this.beside(Math.floor(s.a + q.u * (s.b - s.a)) % N, s.off + q.x, q.y, v); at.setXYZ(n, v.x, v.y, v.z); });
      at.needsUpdate = true;
    }
    if (this.hole) { this.hole.disks.forEach((d, i) => { d.rotation.y += dt * (2.2 - i * 0.35); }); if (this.ships?.[0]) this.hole.halo.lookAt(this.ships[0].cam.position); }
    for (const b of this.bars) { this.barDir(b, this.time, v); b.g.quaternion.setFromUnitVectors(UP, v); }
    for (const r of this.rocks) {
      r.m.rotation.x += r.spin.x * dt; r.m.rotation.y += r.spin.y * dt;
      if (r.dead > 0 && (r.dead -= dt) <= 0) r.m.visible = true;
    }
  },
};
