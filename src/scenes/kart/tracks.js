import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo, faceted } from '../../core/palette.js';
import { skyTexture, makeCloud, makeTree, makeBush, makeRock, makeFlower, seeded } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';

// The three tracks of Kart Party. A track is a closed curve with heights, cut into N samples; ramps, gaps, boost pads,
// item boxes, and what crosses the road are placed by how far round the lap they are (0-1) and how far to the side.
// `groundAt` is the only thing the karts know about it, so the road you see is the road you drive on.

export const HW = 6.5; // half the width of the road
export const WALL = HW + 3; // the railing (on the sky road there is none in places)
export const N = 900; // samples round the lap
const SCALE = 1.4;

export const TRACKS = [
  {
    key: 'meadow', sky: ['#5fc4ff', '#e2f7ff'], fog: 0xd6f2ff, land: 0x8fe070, verge: 0x7fd163, road: [0x7d7896, 0x77728f], curb: [0xff5d73, 0xffffff], rail: [0xffffff, 0xff8fb8],
    points: [[0, -40, 0], [35, -38, 0], [55, -20, 2], [50, 5, 8], [30, 15, 9], [25, 35, 5], [45, 50, 1], [20, 62, 0], [-15, 55, 0], [-30, 35, 3], [-50, 30, 7], [-55, 5, 8], [-40, -15, 4], [-25, -35, 0]],
    ramps: [{ f: 0.555, off: 0, w: 7 }], gaps: [], pads: [[0.07, -3], [0.29, 3], [0.43, -2.5], [0.84, 3]], boxes: [0.16, 0.38, 0.62, 0.9],
    cross: [{ kind: 'sheep', f: 0.52, period: 11 }, { kind: 'sheep', f: 0.535, period: 13 }, { kind: 'sheep', f: 0.76, period: 9 }],
  },
  {
    key: 'canyon', sky: ['#ff9d6b', '#ffe6b8'], fog: 0xffdcae, land: 0xe9a868, verge: 0xdc9556, road: [0xb0705a, 0xa86850], curb: [0xffffff, 0x3fa7a0], rail: [0xa5633c, 0xc27a4a],
    points: [[0, -45, 0], [30, -48, 0], [52, -35, 2], [58, -10, 7], [40, 5, 10], [48, 28, 11], [30, 48, 10], [5, 40, 6], [-5, 18, 3], [-28, 12, 1], [-35, 35, 0], [-55, 42, 0], [-66, 20, 4], [-58, -8, 8], [-38, -20, 5], [-30, -42, 0]],
    ramps: [{ f: 0.085, off: 0, w: 13, h: 2.4, len: 11 }, { f: 0.6, off: 3, w: 6 }], gaps: [[0.1042, 0.1235]], pads: [[0.06, 0], [0.265, -3], [0.47, 3], [0.8, -3]], boxes: [0.17, 0.35, 0.56, 0.72, 0.92],
    cross: [{ kind: 'boulder', f: 0.31, period: 6 }, { kind: 'boulder', f: 0.44, period: 5 }, { kind: 'boulder', f: 0.755, period: 5.5 }],
  },
  {
    key: 'stars', sky: ['#120f3a', '#5a3b94'], fog: 0x3a2a72, land: null, verge: null, road: [0x4b3f9e, 0x5a4bb8], curb: null, rail: [0x7df9ff, 0xff9ff3], night: true,
    points: [[0, -47, 0], [35, -44, 0], [55, -20, 4], [45, 8, 9], [15, 15, 11], [-15, 20, 11], [-45, 30, 7], [-55, 52, 3], [-25, 62, 0], [0, 45, 0], [5, 15, 0], [-5, -10, 0], [-30, -18, 2], [-52, -28, 4], [-45, -50, 2], [-20, -55, 0]],
    ramps: [{ f: 0.275, off: 0, w: 13, h: 2.4, len: 11 }, { f: 0.62, off: -3, w: 6 }], gaps: [[0.2928, 0.3105]], pads: [[0.05, 3], [0.25, 0], [0.4, -3], [0.655, 3], [0.9, 0]], boxes: [0.14, 0.34, 0.52, 0.7, 0.86],
    cross: [{ kind: 'comet', f: 0.37, period: 5 }, { kind: 'comet', f: 0.6, period: 4.4 }, { kind: 'comet', f: 0.955, period: 4.8 }],
    open: [[0.02, 0.1], [0.32, 0.44], [0.58, 0.68], [0.88, 0.97]], // no railing here
  },
];

const inside = (f, [a, b]) => f >= a && f <= b;
const mod = (i) => ((i % N) + N) % N;
const box = (w, h, d, color, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color, o)); m.position.set(x, y, z); m.castShadow = true; return m; };

export const Tracks = {
  loadTrack(no) {
    this.world?.traverse((o) => { if (o.isMesh && !o.geometry.userData.shared) o.geometry.dispose(); });
    this.world?.removeFromParent();
    this.trackNo = no;
    this.spinners = [];
    const T = this.track = TRACKS[no];
    const w = this.world = new THREE.Group();
    this.scene.add(w);
    this.scene.background?.dispose?.();
    this.scene.background = skyTexture(...T.sky);
    this.scene.fog = new THREE.Fog(T.fog, T.night ? 120 : 90, T.night ? 320 : 230);
    this.lights.hemi.intensity = T.night ? 1.75 : 1.5;
    this.lights.sun.intensity = T.night ? 1.3 : 1.9;

    const curve = new THREE.CatmullRomCurve3(T.points.map(([x, z, h]) => new THREE.Vector3(x * SCALE, h, z * SCALE)), true, 'centripetal');
    this.pts = curve.getSpacedPoints(N).slice(0, N);
    this.step = this.pts[0].distanceTo(this.pts[1]);
    this.tan = this.pts.map((p, i) => this.pts[mod(i + 1)].clone().sub(p).setY(0).normalize());
    this.side = this.tan.map((q) => new THREE.Vector3(-q.z, 0, q.x));
    this.curv = this.pts.map((_, i) => { const a = this.tan[i], b = this.tan[mod(i + 12)]; return a.x * b.z - a.z * b.x; }); // + bends right
    this.ramps = T.ramps.map((r) => ({ off: r.off, w: r.w, h: r.h || 1.9, len: (r.len || 9) / this.step, i: r.f * N }));
    this.buildRoad(T);
    if (T.land) this.buildLand(T); else this.buildSky(T);
    this.buildCrossers(T);
  },

  /** Height of the road under a point next to sample i; far below where there is no road. */
  groundAt(i, x, z) {
    const p = this.pts[i], q = this.tan[i], s = this.side[i], dx = x - p.x, dz = z - p.z;
    const along = dx * q.x + dz * q.z, off = dx * s.x + dz * s.z, j = mod(i + (along >= 0 ? 1 : -1));
    let y = p.y + (this.pts[j].y - p.y) * Math.min(1, Math.abs(along) / this.step);
    const at = i + along / this.step;
    if (this.track.gaps.some(([a, b]) => at > a * N && at < b * N)) return y - 60;
    if (Math.abs(off) > HW + 1.7 && !this.railAt(i)) return y - 60;
    for (const r of this.ramps) { const u = (at - r.i) / r.len; if (u > 0 && u < 1 && Math.abs(off - r.off) < r.w / 2 + 0.3) y += u * r.h; }
    return y;
  },

  railAt(i) { return !this.track.open?.some((o) => inside(i / N, o)) && !this.track.gaps.some((g) => inside(i / N, g)); },

  at(f, off = 0, up = 0) { const i = mod(Math.floor(N * f)); return this.pts[i].clone().addScaledVector(this.side[i], off).add(new THREE.Vector3(0, up, 0)); },

  // ---------- the road ----------

  buildRoad(T) {
    const w = this.world, c = new THREE.Color(), gap = (i) => T.gaps.some((g) => inside(i / N, g));
    // a band along the track between two (sideways, up) points; samples where skip(i) is true are left out
    const band = (o0, y0, o1, y1, colorAt, skip = gap, glow = false) => {
      const pos = [], col = [];
      for (let i = 0; i < N; i++) {
        if (skip(i)) continue;
        const j = mod(i + 1), P = (k, o, y) => { const v = this.pts[k].clone().addScaledVector(this.side[k], o); v.y += y; return v; };
        const a0 = P(i, o0, y0), a1 = P(i, o1, y1), b0 = P(j, o0, y0), b1 = P(j, o1, y1);
        for (const v of [a0, b0, a1, a1, b0, b1]) pos.push(v.x, v.y, v.z);
        c.set(colorAt(i));
        for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, glow ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide }));
      m.receiveShadow = !glow;
      w.add(m);
    };
    band(-HW, 0.03, HW, 0.03, (i) => T.road[Math.floor(i / 30) % 2]);
    const rainbow = (i) => new THREE.Color().setHSL((i / 90) % 1, 0.85, 0.68);
    const curb = T.curb ? (i) => T.curb[Math.floor(i / 4) % 2] : rainbow;
    for (const s of [-1, 1]) {
      band(s * HW, 0.05, s * (HW + 1.3), 0.05, curb, gap, !T.curb);
      if (T.verge) { band(s * (HW + 1.3), 0.04, s * (WALL + 1.4), 0.02, () => T.verge); band(s * (WALL + 1.4), 0.02, s * (WALL + 2.4), -3, () => T.verge); } else band(s * (HW + 1.3), 0.05, s * (HW + 0.6), -1.2, () => 0x2c2368);
      const noRail = (i) => !this.railAt(i);
      band(s * (WALL + 0.75), 0.55, s * (WALL + 0.75), 1.05, (i) => T.rail[Math.floor(i / 9) % 2], noRail, T.night);
      for (let i = 4; i < N; i += 9) if (this.railAt(i)) { const p = this.pts[i].clone().addScaledVector(this.side[i], s * (WALL + 0.8)), m = new THREE.Mesh(sharedGeo('kRailPost', () => new THREE.BoxGeometry(0.22, 1.2, 0.22)), toon(T.rail[0])); m.position.set(p.x, p.y + 0.6, p.z); w.add(m); }
      if (!T.verge) { const m = (i) => noRail(i); band(s * (HW + 1.3), 0.05, s * (WALL + 0.9), 0.05, () => 0x3a3088, m); }
    }
    if (T.night) band(-HW + 0.5, -1.2, HW - 0.5, -1.2, () => 0x2c2368);

    // Center dashes.
    for (let i = 0; i < N; i += 14) {
      if (gap(i) || this.ramps.some((r) => i > r.i - 3 && i < r.i + r.len + 3)) continue;
      const d = new THREE.Mesh(sharedGeo('kDash', () => new THREE.PlaneGeometry(0.35, 2.2).rotateX(-Math.PI / 2)), basic(0xfff3c4));
      d.position.copy(this.pts[i]).y += 0.075;
      d.lookAt(this.pts[mod(i + 2)].clone().setY(this.pts[mod(i + 2)].y + 0.075));
      w.add(d);
    }
    this.buildStart(T);

    // Ramps, with arrows.
    for (const r of this.ramps) {
      const i = Math.floor(r.i), len = r.len * this.step, g = new THREE.Group();
      const geo = new THREE.BufferGeometry(), a = r.w / 2, V = [[-a, 0, 0], [a, 0, 0], [-a, r.h, len], [a, r.h, len], [-a, -0.2, len], [a, -0.2, len]];
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 0, 4, 2, 1, 3, 5].flatMap((k) => V[k]), 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, toon(0xffc93c, { side: THREE.DoubleSide }));
      m.castShadow = true;
      g.add(m);
      for (let k = 1; k < 4; k++) for (const s of [-1, 1]) { const b = box(r.w * 0.22, 0.05, 0.5, COLORS.ink, s * r.w * 0.09, (r.h * k) / 4 + 0.05, (len * k) / 4); b.rotation.set(-Math.atan2(r.h, len), s * 0.6, 0, 'XYZ'); b.castShadow = false; g.add(b); }
      const p = this.pts[i].clone().addScaledVector(this.side[i], r.off), q = this.pts[mod(i + Math.ceil(r.len))];
      g.position.copy(p);
      g.rotation.order = 'YXZ';
      g.rotation.y = Math.atan2(this.tan[i].x, this.tan[i].z);
      g.rotation.x = -Math.atan2(q.y - this.pts[i].y, len);
      w.add(g);
    }

    // Boost pads.
    this.pads = T.pads.map(([f, off]) => {
      const i = Math.floor(f * N), p = this.at(f, off, 0.09), g = new THREE.Group();
      const plate = new THREE.Mesh(sharedGeo('kPad', () => new RoundedBoxGeometry(3.4, 0.06, 4.4, 2, 0.03)), toon(0x2b2640));
      g.add(plate);
      const chev = [-1, 0, 1].map((k) => { const c0 = new THREE.Mesh(sharedGeo('kChev', () => { const s = new THREE.Shape(); s.moveTo(-1.2, -0.5); s.lineTo(0, 0.4); s.lineTo(1.2, -0.5); s.lineTo(1.2, 0); s.lineTo(0, 0.9); s.lineTo(-1.2, 0); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); }), new THREE.MeshBasicMaterial({ color: 0x3dffb0, side: THREE.DoubleSide })); c0.position.set(0, 0.05, k * 1.25 - 0.2); g.add(c0); return c0; });
      g.position.copy(p);
      g.lookAt(this.at((i + 3) / N, off, 0.09));
      w.add(g);
      return { x: p.x, z: p.z, y: p.y, chev };
    });

    // Item box rows.
    this.boxes = [];
    for (const f of T.boxes) for (const off of [-4.2, -1.4, 1.4, 4.2]) {
      const p = this.at(f, off, 1.2);
      const mat = new THREE.MeshToonMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, gradientMap: toon(0xffffff).gradientMap, emissive: 0x222222 });
      const m = new THREE.Mesh(sharedGeo('itemBox', () => new RoundedBoxGeometry(1.4, 1.4, 1.4, 2, 0.25)), mat);
      m.add(new THREE.Mesh(sharedGeo('itemQ', () => new THREE.OctahedronGeometry(0.35)), toon(COLORS.white)));
      m.position.copy(p);
      m.castShadow = true;
      markA11y(m, 'item');
      w.add(m);
      this.boxes.push({ mesh: m, mat, x: p.x, z: p.z, y: p.y, f, off, t: 0, phase: Math.random() * 6 });
    }
  },

  buildStart() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 16;
    const g = c.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#2b2340' : '#ffffff'; g.fillRect(i * 8, j * 8, 8, 8); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    const yaw = Math.atan2(this.tan[0].x, this.tan[0].z), start = new THREE.Group();
    start.position.copy(this.pts[0]);
    start.rotation.y = yaw;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex }));
    line.position.y = 0.08;
    start.add(line);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(sharedGeo('kPost', () => new THREE.CylinderGeometry(0.35, 0.35, 7, 10)), toon(COLORS.white)); post.position.set(s * (HW + 1.8), 3.5, 0); post.castShadow = true; start.add(post); }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 4, 1.4, 0.3), new THREE.MeshToonMaterial({ map: tex }));
    banner.position.y = 6.6;
    start.add(banner);
    PLAYER_COLORS.slice(0, 6).forEach((pc, i) => { const b = new THREE.Mesh(sharedGeo('kBalloon', () => new THREE.SphereGeometry(0.55, 14, 10)), toon(pc.hex)); b.position.set((i - 2.5) * 2.4, 7.9 + (i % 2) * 0.4, 0); b.scale.y = 1.2; start.add(b); });
    this.world.add(start);
  },

  // ---------- the country round it ----------

  /** Distance to the road, and its height there. */
  nearRoad(x, z) {
    let d = Infinity, y = 0, sum = 0, ws = 0;
    for (let i = 0; i < N; i += 5) {
      const p = this.pts[i], q = Math.hypot(p.x - x, p.z - z);
      if (q < d) { d = q; y = p.y; }
      const k = 1 / (q ** 4 + 1); sum += p.y * k; ws += k;
    }
    return { d, y: d < WALL + 5 ? y : sum / ws };
  },

  landAt(x, z) {
    const r = this.nearRoad(x, z), k = THREE.MathUtils.smoothstep(r.d, WALL + 2, WALL + 34);
    const far = this.trackNo === 1 ? Math.sin(x * 0.045) * Math.cos(z * 0.05) * 4 + 2 : Math.sin(x * 0.04 + 1) * Math.cos(z * 0.035) * 4;
    const gorge = this.gorge ? Math.max(0, 1 - Math.abs((x - this.gorge.x) * this.gorge.tx + (z - this.gorge.z) * this.gorge.tz) / this.gorge.w) : 0; // the canyon the big jump crosses
    const cut = gorge && Math.abs((x - this.gorge.x) * this.gorge.tz - (z - this.gorge.z) * this.gorge.tx) < 48 ? Math.min(1, gorge * 2.4) * 16 : 0;
    return (r.y - 0.9) * (1 - k) + (far + r.y * 0.4) * k - cut;
  },

  buildLand(T) {
    const w = this.world, rand = seeded(61 + this.trackNo);
    this.gorge = null;
    if (T.gaps.length) { const [a, b] = T.gaps[0], i = Math.floor(((a + b) / 2) * N), p = this.pts[i], q = this.tan[i]; this.gorge = { x: p.x, z: p.z, tx: q.x, tz: q.z, w: ((b - a) / 2) * N * this.step + 2.5 }; }
    const g = new THREE.PlaneGeometry(420, 420, 150, 150).rotateX(-Math.PI / 2), pos = g.attributes.position, col = [], c = new THREE.Color(), base = new THREE.Color(T.land);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) + 10, y = this.landAt(x, z);
      pos.setXYZ(i, x, y, z);
      c.copy(base).offsetHSL(Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.012, 0, Math.sin(x * 0.13 + z * 0.07) * 0.025 + (y < -5 ? -0.14 : 0));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const land = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap }));
    land.receiveShadow = true;
    w.add(land);
    const spots = (n, min, put, size = 230) => { for (let k = 0, m = 0; k < n * 12 && m < n; k++) { const x = (rand() - 0.5) * size, z = (rand() - 0.5) * size + 10; if (this.nearRoad(x, z).d < min) continue; const y = this.landAt(x, z); if (y < -4) continue; put(x, y, z, m); m++; } };
    const place = (o, x, y, z) => { o.position.set(x, y, z); w.add(o); return o; };
    if (T.key === 'meadow') {
      spots(46, WALL + 4, (x, y, z) => place(makeTree(rand, 1.4 + rand() * 1.2), x, y - 0.1, z));
      spots(26, WALL + 2.5, (x, y, z) => place(makeBush(rand, 1.4), x, y, z));
      spots(50, WALL + 2.5, (x, y, z) => { const f = place(makeFlower(rand), x, y, z); f.scale.setScalar(2.4); });
      spots(3, WALL + 13, (x, y, z, i) => { // windmills
        const m = new THREE.Group(), tower = new THREE.Mesh(sharedGeo('kMill', () => new THREE.CylinderGeometry(1.5, 2.6, 9, 12)), toon(0xfff3dc)), cap = new THREE.Mesh(sharedGeo('kMillCap', () => new THREE.ConeGeometry(2, 2.2, 12)), toon([0xff5d73, 0x4cc9f0, 0xb79fd6][i]));
        tower.position.y = 4.5; cap.position.y = 10; tower.castShadow = cap.castShadow = true;
        const sails = new THREE.Group(); sails.position.set(0, 8.4, 2.1);
        for (let k = 0; k < 4; k++) { const b = box(0.9, 4.6, 0.12, 0xffffff, 0, 2.6, 0), arm = new THREE.Group(); arm.rotation.z = (k * Math.PI) / 2; arm.add(b); sails.add(arm); }
        m.add(tower, cap, sails); m.rotation.y = rand() * 6; place(m, x, y, z); this.spinners.push(sails);
      }, 170);
    } else {
      spots(30, WALL + 3, (x, y, z) => { // cactus
        const m = new THREE.Group(), s = 0.8 + rand() * 0.7, col = 0x4fa36b;
        const part = (r, h, px, py) => { const q = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 4, 10), toon(col)); q.position.set(px, py, 0); q.castShadow = true; m.add(q); };
        part(0.45, 2.6, 0, 1.6); part(0.28, 1, 0.95, 2.3); part(0.28, 0.8, -0.95, 1.9); part(0.2, 0.5, 0.55, 1.9); part(0.2, 0.5, -0.55, 1.5);
        m.scale.setScalar(s); m.rotation.y = rand() * 6; place(m, x, y, z);
      });
      spots(24, WALL + 2.5, (x, y, z) => { const r = place(makeRock(rand, 1.5 + rand() * 1.6), x, y, z); r.traverse((o) => { if (o.isMesh) o.material = toon(0xc9764a, { flat: true }); }); });
      const strata = [0xb5552f, 0xd9764a, 0xf0a868, 0xc9643c];
      spots(11, WALL + 17, (x, y, z) => { // mesas in layers
        const r = 6 + rand() * 6, m = new THREE.Group(); let h = 0;
        for (let k = 0; k < 3 + Math.floor(rand() * 2); k++) { const hh = 3 + rand() * 4, q = new THREE.Mesh(faceted(new THREE.CylinderGeometry(r * (1 - k * 0.09), r * (1.06 - k * 0.09), hh, 11)), toon(strata[k % 4], { flat: true })); q.position.y = h + hh / 2; q.rotation.y = k; h += hh; q.castShadow = true; m.add(q); }
        place(m, x, y - 1.5, z);
      }, 280);
      for (const f of [0.2, 0.66]) { // stone arches over the road
        const i = Math.floor(f * N), m = new THREE.Group();
        for (const s of [-1, 1]) { const q = new THREE.Mesh(faceted(new THREE.CylinderGeometry(1.7, 2.8, 11, 8)), toon(0xc9643c, { flat: true })); q.position.set(s * (WALL + 3.6), 4.6, 0); q.castShadow = true; m.add(q); }
        const top = new THREE.Mesh(faceted(new RoundedBoxGeometry(WALL * 2 + 11, 3, 4.4, 2, 0.8)), toon(0xd9764a, { flat: true })); top.position.y = 11; top.rotation.z = 0.05; top.castShadow = true; m.add(top);
        m.position.copy(this.pts[i]); m.rotation.y = Math.atan2(this.tan[i].x, this.tan[i].z); w.add(m);
      }
    }
    for (let i = 0; i < 12; i++) { const cl = makeCloud(rand, 4 + rand() * 3), a = rand() * 6.28; place(cl, Math.cos(a) * 150, 40 + rand() * 25, Math.sin(a) * 150); }
  },

  buildSky() {
    const w = this.world, rand = seeded(97), pos = [];
    for (let i = 0; i < 900; i++) { const a = rand() * 6.28, y = rand() * 1.7 - 0.7, r = Math.sqrt(1 - Math.min(1, y * y)); pos.push(Math.cos(a) * r * 290, y * 290, Math.sin(a) * r * 290); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    w.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6d8, size: 2.1, fog: false })));
    const planet = (r, color, x, y, z, ring) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), toon(color).clone()); m.material.fog = false; m.position.set(x, y, z); w.add(m);
      if (ring) { const q = new THREE.Mesh(new THREE.TorusGeometry(r * 1.6, r * 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: ring, fog: false })); q.position.copy(m.position); q.rotation.set(1.2, 0.4, 0); w.add(q); }
    };
    planet(24, 0xff9f6b, 170, 60, -120, 0xffe0a8); planet(14, 0x7ad6c8, -160, 50, 60); planet(9, 0xf28fc4, -60, 70, -190, 0xd8c2ff); planet(30, 0x7f6ad8, 40, -70, 60);
    for (let k = 0, m = 0; k < 200 && m < 16; k++) { // little islands floating next to the road
      const x = (rand() - 0.5) * 230, z = (rand() - 0.5) * 210 + 8, r = this.nearRoad(x, z);
      if (r.d < WALL + 7) continue;
      const s = 2.4 + rand() * 2.6, i = new THREE.Group(), top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.9, 0.9, 14), toon(0x7ee0b0)), rock = new THREE.Mesh(faceted(new THREE.ConeGeometry(s * 0.9, s * 1.7, 9).rotateX(Math.PI)), toon(0x7a5fae, { flat: true }));
      rock.position.y = -s * 0.85 - 0.4; i.add(top, rock);
      if (rand() < 0.7) { const q = makeTree(rand, 1.1 + rand() * 0.5, [0xff9fd0, 0x9ff0ff, 0xffe47a]); q.position.y = 0.4; i.add(q); }
      i.position.set(x, r.y - 3 + rand() * 6, z); w.add(i); m++;
    }
  },

  // ---------- what crosses the road ----------

  buildCrossers(T) {
    this.crossers = T.cross.map((c, n) => {
      const g = new THREE.Group(), i = Math.floor(c.f * N);
      if (c.kind === 'sheep') {
        const wool = new THREE.Mesh(sharedGeo('kWool', () => faceted(new THREE.IcosahedronGeometry(1, 1).scale(1, 0.85, 1.25))), toon(0xffffff, { flat: true })); wool.position.y = 1.25; wool.castShadow = true;
        const head = new THREE.Mesh(sharedGeo('kSheepHead', () => new THREE.SphereGeometry(0.5, 14, 10).scale(0.85, 1, 1.1)), toon(0x4a4358)); head.position.set(0, 1.6, 1.4);
        g.add(wool, head);
        for (const x of [-0.45, 0.45]) { for (const z of [-0.6, 0.6]) g.add(box(0.22, 0.8, 0.22, 0x4a4358, x, 0.4, z)); const e = new THREE.Mesh(sharedGeo('kSheepEye', () => new THREE.SphereGeometry(0.11, 8, 6)), toon(COLORS.white)); e.position.set(x * 0.5, 1.75, 1.86); g.add(e); }
      } else if (c.kind === 'boulder') {
        const b = new THREE.Mesh(sharedGeo('kBoulder', () => faceted(new THREE.IcosahedronGeometry(1.9, 1))), toon(0xa5502f, { flat: true })); b.position.y = 1.8; b.castShadow = true; g.add(b); g.userData.roll = b;
      } else {
        const b = new THREE.Mesh(sharedGeo('kComet', () => new THREE.SphereGeometry(1.2, 18, 12)), new THREE.MeshBasicMaterial({ color: 0xfff1a8 })), tail = new THREE.Mesh(sharedGeo('kCometTail', () => new THREE.ConeGeometry(1.1, 6, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -3)), new THREE.MeshBasicMaterial({ color: 0xff9ff3, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
        b.position.y = tail.position.y = 1.4; g.add(b, tail);
      }
      markA11y(g, 'enemy');
      this.world.add(g);
      return { ...c, g, i, phase: n * 0.37, x: 0, z: 0, y: 0, off: 0, dir: 1 };
    });
  },

  /** Where a crosser is (sideways from the middle of the road) at a time. */
  crossAt(c, time) {
    const u = (time / c.period + c.phase) % 1;
    if (c.kind === 'comet') return (u * 2 - 1) * 30; // straight across, always the same way
    return ((u < 0.5 ? u * 2 : 2 - u * 2) * 2 - 1) * (WALL - 1.8); // there and back
  },

  updateTrack(dt) {
    for (const s of this.spinners) s.rotation.z += dt * 0.8;
    this.pads.forEach((p, n) => p.chev.forEach((c, k) => { c.material.color.setHSL(0.43, 1, 0.45 + 0.25 * Math.sin(this.time * 6 - k * 1.2 + n)); }));
    for (const c of this.crossers) {
      const p = this.pts[c.i], s = this.side[c.i], before = c.off;
      c.off = this.crossAt(c, this.time);
      c.dir = (this.time / c.period + c.phase) % 1 < 0.5 ? 1 : -1;
      c.x = p.x + s.x * c.off; c.z = p.z + s.z * c.off; c.y = p.y;
      c.g.position.set(c.x, c.y + (c.kind === 'sheep' ? Math.abs(Math.sin(this.time * 7 + c.i)) * 0.25 : 0), c.z);
      const d = c.kind === 'comet' ? 1 : c.dir;
      c.g.rotation.y = Math.atan2(s.x * d, s.z * d);
      if (c.g.userData.roll) c.g.userData.roll.rotation.x += ((c.off - before) * d) / 1.9;
    }
  },
};
