import * as THREE from 'three';
import { Build, picture, toonMesh } from '../room/build.js';
import { toon, basic, COLORS } from '../../core/palette.js';
import { makeTree, makeCloud, makeBush, seeded, skyTexture } from '../../core/world.js';
import { TEAM_COLORS } from '../../core/teams.js';
import { TWISTS } from './twists.js';

// The places of Mega Ball (the garden, the beach, the moon) and Ice Hockey (the village, the lake, the ice castle). Each
// looks like somewhere, and from the second on each has something of its own in the middle of play (twists.js).
// A cup goes through them in this order, one match in each.

export const PLACES = { ball: ['garden', 'beach', 'moon'], hockey: ['village', 'lake', 'castle'] };

const LOOKS = {
  garden: { sky: ['#8fd3ff', '#e9f7ff'], far: 0x5fae49, hemi: [0xffffff, 0x9ad48a, 1.5], sun: [0xfff2dd, 1.9], stand: 0xe7c08c, fan: 'animal' },
  beach: { sky: ['#8fdcff', '#fff3d9'], far: 0xf0d9a0, hemi: [0xffffff, 0xf0d6a0, 1.5], sun: [0xfff0d0, 1.9], stand: 0x6fc7e0, fan: 'animal' },
  moon: { sky: ['#0d1030', '#39326e'], far: 0x77719c, hemi: [0xd9dcff, 0x6a5f9c, 1.35], sun: [0xf4f2ff, 1.7], stand: 0x5a5490, fan: 'alien' },
  village: { sky: ['#5b6bb0', '#f2b8a8'], far: 0xd3e0fb, hemi: [0xe2ecff, 0xa9bff0, 1.5], sun: [0xffe6cc, 1.5], stand: 0xa9744f, fan: 'woolly' },
  lake: { sky: ['#a5dcf5', '#f4fbff'], far: 0xe9f3fb, hemi: [0xffffff, 0xb9dcee, 1.45], sun: [0xfff4e4, 1.8], stand: 0xd5eaf6, fan: 'penguin' },
  castle: { sky: ['#12173f', '#3b4b8f'], far: 0x8e9fd6, hemi: [0xcfd8ff, 0x7c86cc, 1.35], sun: [0xe4ecff, 1.5], stand: 0x7f8fd6, fan: 'penguin' },
};

const flat = (w, h, draw) => {
  const m = picture(w, h, draw, { px: 48 }), map = m.material.map;
  m.material.dispose();
  m.material = new THREE.MeshToonMaterial({ map, gradientMap: toon(0xffffff).gradientMap });
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
};

// ---------- those who watch ----------

const COATS = [0xffa65c, 0xb98bff, 0xff8fb1, 0x8fd06a, 0x7cc4f2, 0xf2e2c4, 0xc98b5a, 0xa9b2c8];
/** One of the crowd, as one mesh, with a flag in the colour of the team it is for. */
function makeFan(kind, rand, team) {
  const b = new Build(), c = COATS[Math.floor(rand() * COATS.length)], o = { seg: 14 }, flag = TEAM_COLORS[team];
  const eyes = (y, z, r = 0.1, w = 0.17) => { for (const s of [-1, 1]) b.sph(r, 0xffffff, s * w, y, z, { seg: 10 }).sph(r * 0.62, 0x2b2340, s * w, y, z + r * 0.55, { seg: 8 }); };
  if (kind === 'penguin') {
    b.sph(0.42, 0x39435f, 0, 0.52, 0, { ...o, s: [1, 1.25, 0.95] }).sph(0.34, 0xffffff, 0, 0.45, 0.14, { ...o, s: [0.95, 1.2, 0.85] });
    for (const s of [-1, 1]) b.sph(0.15, 0x39435f, s * 0.42, 0.55, 0, { seg: 10, s: [0.5, 1.7, 0.9], r: [0, 0, s * 0.35] });
    b.cyl(0, 0.1, 0.2, 0xffa53c, 0, 0.72, 0.5, { seg: 8, r: [Math.PI / 2, 0, 0] }).cyl(0.3, 0.33, 0.12, flag, 0, 0.5, 0.02, { seg: 14 });
    eyes(0.86, 0.34, 0.075, 0.13);
  } else {
    const alien = kind === 'alien', body = alien ? [0x8ef0b4, 0xc9a0ff, 0xffd36a][Math.floor(rand() * 3)] : c;
    b.sph(0.42, body, 0, 0.5, 0, { ...o, s: [1, 1.2, 0.95] });
    if (alien) { b.cyl(0.02, 0.02, 0.3, body, 0, 1.0, 0, { seg: 6 }).sph(0.09, 0xfff3a0, 0, 1.34, 0, { seg: 8 }).sph(0.19, 0xffffff, 0, 0.66, 0.32, { seg: 12 }).sph(0.11, 0x2b2340, 0, 0.66, 0.46, { seg: 10 }); } else {
      eyes(0.68, 0.33);
      const ears = Math.floor(rand() * 3);
      if (kind === 'woolly') b.sph(0.36, flag, 0, 0.86, -0.02, { ...o, s: [1.05, 0.75, 1.05] }).cyl(0.37, 0.39, 0.1, 0xffffff, 0, 0.8, -0.02, { seg: 14 }).sph(0.11, 0xffffff, 0, 1.2, -0.02, { seg: 8 });
      else for (const s of [-1, 1]) {
        if (ears === 0) b.sph(0.13, body, s * 0.27, 1.0, 0, { seg: 10 });
        if (ears === 1) b.cyl(0, 0.14, 0.26, body, s * 0.24, 0.9, 0, { seg: 8 });
        if (ears === 2) b.sph(0.11, body, s * 0.16, 1.16, 0, { seg: 10, s: [0.8, 2.3, 0.6] });
      }
    }
  }
  if (rand() < 0.5) b.cyl(0.025, 0.025, 0.9, 0xfff6e6, 0.46, 0.45, 0.1, { seg: 6 }).box(0.42, 0.28, 0.04, flag, 0.69, 1.05, 0.1, { round: 0.01 });
  return toonMesh(b);
}

// ---------- the ground you play on ----------

/** Mega Ball's pitch: { hx, hz, goalW }. */
function pitch(id, f) {
  const P = { garden: ['#6fcf55', '#7ad65a', 'rgba(255,255,255,.92)'], beach: ['#f3dca2', '#f7e4b2', 'rgba(255,255,255,.95)'], moon: ['#8d87b4', '#9791bd', 'rgba(255,240,150,.95)'] }[id];
  return flat(f.hx * 2, f.hz * 2, (g, w, h) => {
    const u = w / (f.hx * 2), rand = seeded(7);
    for (let i = 0; i < 12; i++) { g.fillStyle = P[i % 2]; g.fillRect((i * w) / 12, 0, w / 12 + 1, h); }
    if (id === 'beach') { // ripples in the sand, and darker wet sand by the sea
      g.strokeStyle = 'rgba(214,180,110,.35)'; g.lineWidth = u * 0.07;
      for (let i = 0; i < 70; i++) { const x = rand() * w, y = rand() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + u * 0.7, y - u * 0.25, x + u * 1.4, y); g.stroke(); }
      const wet = g.createLinearGradient(0, h * 0.72, 0, h); wet.addColorStop(0, 'rgba(190,150,95,0)'); wet.addColorStop(1, 'rgba(190,150,95,.55)'); g.fillStyle = wet; g.fillRect(0, h * 0.72, w, h * 0.28);
    }
    if (id === 'moon') for (let i = 0; i < 26; i++) { // craters, painted on
      const x = rand() * w, y = rand() * h, r = u * (0.3 + rand() * 1.1);
      g.fillStyle = 'rgba(70,62,112,.28)'; g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(180,174,214,.4)'; g.beginPath(); g.ellipse(x + r * 0.14, y + r * 0.16, r * 0.8, r * 0.7, 0, 0, 7); g.fill();
    }
    if (id === 'garden') { // daisies in the grass, away from the lines
      for (let i = 0; i < 46; i++) { const x = rand() * w, y = rand() * h; g.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * u * 0.08, y + Math.sin(k * 1.26) * u * 0.08, u * 0.055, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, u * 0.05, 0, 7); g.fill(); }
    }
    g.strokeStyle = P[2]; g.lineWidth = u * 0.24; g.lineJoin = 'round';
    g.strokeRect(u * 0.16, u * 0.16, w - u * 0.32, h - u * 0.32);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 4 * u, 0, 7); g.stroke();
    for (const side of [0, 1]) {
      g.globalAlpha = 0.22; g.fillStyle = `#${new THREE.Color(TEAM_COLORS[side]).getHexString()}`; g.fillRect(side ? w - 5 * u : 0, h / 2 - 6 * u, 5 * u, 12 * u); g.globalAlpha = 1;
      g.strokeRect(side ? w - 5 * u : 0, h / 2 - 6 * u, 5 * u, 12 * u);
    }
  });
}

/** Ice Hockey's ice, on a rounded shape: { hx, hz, goalX, shape }. */
function ice(id, f) {
  const P = { village: ['#bfe0ff', '#96c4f4'], lake: ['#a9dbe8', '#7fc3d8'], castle: ['#aebcf2', '#8fa0e6'] }[id];
  const pic = picture(f.hx * 2, f.hz * 2, (g, w, h) => {
    const u = w / (f.hx * 2), X = (x) => (x + f.hx) * u, Z = (z) => (z + f.hz) * u, rand = seeded(5);
    const grd = g.createRadialGradient(w / 2, h / 2, u, w / 2, h / 2, w * 0.6);
    grd.addColorStop(0, P[0]); grd.addColorStop(1, P[1]);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (id === 'lake') for (let i = 0; i < 11; i++) { // dark fish under the ice
      const x = rand() * w, y = rand() * h, s = u * (0.35 + rand() * 0.3), d = rand() < 0.5 ? -1 : 1;
      g.fillStyle = 'rgba(30,96,122,.22)'; g.beginPath(); g.ellipse(x, y, s, s * 0.42, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - d * s * 0.8, y); g.lineTo(x - d * s * 1.5, y - s * 0.4); g.lineTo(x - d * s * 1.5, y + s * 0.4); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = id === 'lake' ? u * 0.06 : u * 0.045;
    if (id === 'lake') for (let i = 0; i < 9; i++) { let x = rand() * w, y = rand() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rand() - 0.5) * u * 4; y += (rand() - 0.5) * u * 2.6; g.lineTo(x, y); } g.stroke(); }
    else for (let i = 0; i < 70; i++) { const x = rand() * w, y = rand() * h, a = rand() * 3.14; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * u * 1.6, y + Math.sin(a) * u * 0.5); g.stroke(); }
    const red = '#f0506a', blue = id === 'castle' ? '#5a4fd0' : '#3f86e0';
    g.fillStyle = red; g.fillRect(X(0) - u * 0.14, 0, u * 0.28, h);
    for (const x of [-f.goalX, f.goalX]) g.fillRect(X(x) - u * 0.07, 0, u * 0.14, h);
    g.fillStyle = blue; for (const x of [-4.5, 4.5]) g.fillRect(X(x) - u * 0.16, 0, u * 0.32, h);
    g.lineWidth = u * 0.15; g.strokeStyle = blue; g.beginPath(); g.arc(X(0), Z(0), 2.5 * u, 0, 7); g.stroke();
    if (id === 'castle') for (let k = 0; k < 6; k++) { // a snowflake in the middle
      g.save(); g.translate(X(0), Z(0)); g.rotate((k * Math.PI) / 3); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = u * 0.13; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 2 * u); g.moveTo(-0.5 * u, 1.7 * u); g.lineTo(0, 1.2 * u); g.lineTo(0.5 * u, 1.7 * u); g.stroke(); g.restore();
    }
    g.strokeStyle = red;
    for (const x of [-f.goalX + 4, f.goalX - 4]) for (const z of [-3.4, 3.4]) { g.beginPath(); g.arc(X(x), Z(z), 1.8 * u, 0, 7); g.stroke(); }
    for (const s of [-1, 1]) {
      g.globalAlpha = 0.5; g.fillStyle = `#${new THREE.Color(TEAM_COLORS[s < 0 ? 0 : 1]).getHexString()}`;
      g.beginPath(); g.arc(X(s * f.goalX), Z(0), 2.1 * u, s < 0 ? -Math.PI / 2 : Math.PI / 2, s < 0 ? Math.PI / 2 : Math.PI * 1.5); g.fill(); g.globalAlpha = 1;
    }
  }, { px: 48 });
  const geo = new THREE.ShapeGeometry(f.shape(0), 12), pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + f.hx) / (f.hx * 2), (pos.getY(i) + f.hz) / (f.hz * 2));
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: pic.material.map, gradientMap: toon(0xffffff).gradientMap }));
  pic.geometry.dispose(); pic.material.dispose();
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

// ---------- what stands round it ----------

/** What the ball bounces off at Mega Ball: hedges, driftwood with a rope of floats at the sea, or the moon base's rails. */
function pitchEdge(b, id, f) {
  const { hx, hz, goalW } = f, rand = seeded(3), L = hx * 2 + 1, end = hz - goalW;
  const lines = [[0, -hz - 0.5, L, 1], [0, hz + 0.5, L, 1], ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * (hx + 0.5), sz * (goalW + end / 2), 1, end]))];
  for (const [x, z, w, d] of lines) {
    const long = w > d, n = Math.max(w, d), near = z > hz, team = Math.abs(x) > 1 ? TEAM_COLORS[x < 0 ? 0 : 1] : null;
    if (id === 'garden') {
      b.box(w, near ? 0.7 : 1.1, d, team ? (x < 0 ? 0x8fb843 : 0x4fa37c) : 0x4f9e3c, x, 0, z, { round: 0.3 });
      for (let i = 0; i < n * 1.1; i++) { const k = (rand() - 0.5) * n * 0.94, c = team || [0xff8fb1, 0xffffff, 0xffd23f][Math.floor(rand() * 3)]; b.sph(0.13 + rand() * 0.07, c, x + (long ? k : (rand() - 0.5) * 0.7), (near ? 0.7 : 1.1) + 0.02, z + (long ? (rand() - 0.5) * 0.7 : k), { seg: 8 }); }
    } else if (id === 'beach') {
      if (near) { for (let i = 0; i <= 26; i++) b.sph(0.3, i % 2 ? 0xff6b5e : 0xffffff, -hx + (i * hx * 2) / 26, 0.22, z - 0.2, { seg: 12 }); b.cyl(0.07, 0.07, hx * 2, 0xe9dcc0, 0, 0.22 - hx, z - 0.2, { seg: 6, r: [0, 0, Math.PI / 2] }); } else {
        for (let i = 0; i < 2; i++) b.add(new THREE.CylinderGeometry(0.4 - i * 0.06, 0.4 - i * 0.06, n, 10), i ? 0xb78a5c : 0xa37748, x, 0.36 + i * 0.55, z, { r: long ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] });
        if (team) for (let i = 0; i < 3; i++) b.box(0.9, 0.14, 0.5, team, x, 1.22, z + (i - 1) * n * 0.33, { round: 0.06 });
      }
    } else {
      b.box(w, near ? 0.5 : 0.95, d, 0x5a5490, x, 0, z, { round: 0.18 });
      b.box(long ? n : 0.3, 0.1, long ? 0.3 : n, team || 0xffe37a, x, near ? 0.5 : 0.95, z, { round: 0.04 });
    }
  }
  for (const side of [-1, 1]) { // the goals: posts, and a floor in the team's colour
    for (const z of [-goalW, goalW]) b.cyl(0.19, 0.19, f.goalH, 0xffffff, side * hx, 0, z, { seg: 12 });
    b.add(new THREE.CylinderGeometry(0.19, 0.19, goalW * 2 + 0.38, 12), 0xffffff, side * hx, f.goalH, 0, { r: [Math.PI / 2, 0, 0] });
    b.box(f.goalD, 0.04, goalW * 2, TEAM_COLORS[side < 0 ? 0 : 1], side * (hx + f.goalD / 2), -0.02, 0, { round: 0 });
  }
}

/** A net: threads over a tint of the team's colour. */
function net(w, h, d, team, step = 0.55) {
  const g = new THREE.Group(), pts = [];
  const line = (...v) => pts.push(...v);
  for (let y = 0; y <= h + 0.01; y += step) { line(w / 2, y, -d / 2, w / 2, y, d / 2); for (const z of [-d / 2, d / 2]) line(-w / 2, y, z, w / 2, y, z); }
  for (let z = -d / 2; z <= d / 2 + 0.01; z += step) line(w / 2, 0, z, w / 2, h, z, -w / 2, h, z, w / 2, h, z);
  for (let x = -w / 2; x <= w / 2 + 0.01; x += step) { line(x, h, -d / 2, x, h, d / 2); for (const z of [-d / 2, d / 2]) line(x, 0, z, x, h, z); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })));
  const tint = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(TEAM_COLORS[team], { transparent: true, opacity: 0.2 }));
  tint.position.y = h / 2;
  g.add(tint);
  return g;
}

function rinkEdge(g, b, id, f) {
  const C = { village: [0xb9825a, 0xffffff], lake: [0xf7fbff, 0xdcecf7], castle: [0x8fa0ea, 0xdfe6ff] }[id];
  const ring = (outer, inner, h, color, y) => {
    const shape = f.shape(outer);
    shape.holes.push(f.shape(inner));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 14 }), toon(color));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.castShadow = m.receiveShadow = true;
    g.add(m);
  };
  ring(0.5, 0, 0.72, C[0], 0);
  ring(0.62, -0.05, 0.16, C[1], 0.72);
  for (const s of [-1, 1]) {
    for (const z of [-f.goalW, f.goalW]) b.cyl(0.11, 0.11, f.goalH, 0xf0506a, s * f.goalX, 0, z, { seg: 10 });
    b.add(new THREE.CylinderGeometry(0.11, 0.11, f.goalW * 2 + 0.22, 10), 0xf0506a, s * f.goalX, f.goalH, 0, { r: [Math.PI / 2, 0, 0] });
  }
  const pole = (x, z, h, c) => b.cyl(0.07, 0.09, h, c, x, 0, z, { seg: 8 });
  if (id === 'village') for (const s of [-1, 1]) { // poles with coloured lamps along the far side
    const xs = [0.2, 1].map((k) => s * k * (f.hx + 0.6));
    for (const x of xs) pole(x, -f.hz - 0.9, 3.4, 0x6a4a36);
  }
  if (id === 'castle') for (const s of [-1, 1]) for (const z of [-f.hz - 0.5, f.hz + 0.4]) { const h = z < 0 ? 4.2 : 0.9; b.cyl(0.75, 0.9, h, 0x9fb0f2, s * (f.hx + 0.2), 0, z, { seg: 8 }); if (z < 0) b.cyl(0, 1.05, 1.7, 0x6f62d6, s * (f.hx + 0.2), h, z, { seg: 8 }); }
}

/** A string of lamps between two points. */
function lamps(g, from, to, n, colors) {
  for (let i = 1; i < n; i++) {
    const k = i / n, m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), basic(colors[i % colors.length]));
    m.position.lerpVectors(from, to, k); m.position.y -= Math.sin(k * Math.PI) * 0.7;
    g.add(m);
  }
}

function around(g, b, id, f) {
  const rand = seeded(id.length * 11 + 2), { hx, hz } = f, back = -hz - 6.2;
  const tree = (x, z, s, leaves) => { const t = makeTree(rand, s, leaves); t.position.set(x, -0.1, z); g.add(t); };
  const sides = (n, put) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) put(s * (hx + 5 + rand() * 7), -hz + ((i + rand()) * hz * 1.9) / n, s); };
  if (id === 'garden') { // you are small here: flowers as tall as trees, and somebody's watering can
    for (let i = 0; i < 13; i++) {
      const x = -hx - 4 + (i * (hx * 2 + 8)) / 12, z = back - rand() * 2.5, h = 3.4 + rand() * 2.4, c = [0xff8fb1, 0xffffff, 0xffb347, 0xb98bff][i % 4];
      b.cyl(0.13, 0.17, h, 0x4f9e3c, x, 0, z, { seg: 8 }).sph(0.62, 0xffd23f, x, h, z + 0.25, { seg: 12, s: [1, 1, 0.55] });
      for (let k = 0; k < 7; k++) b.sph(0.55, c, x + Math.cos(k * 0.9) * 0.95, h + Math.sin(k * 0.9) * 0.95, z, { seg: 10, s: [1, 1, 0.45] });
      b.sph(0.6, 0x62b548, x + 0.5, h * 0.4, z, { seg: 8, s: [1.3, 0.3, 0.6], r: [0, 0, 0.5] });
    }
    sides(4, (x, z) => { const q = makeBush(rand, 1.6 + rand()); q.position.set(x, 0, z); g.add(q); });
    b.cyl(1.9, 2.1, 3, 0x6fa8dc, -hx - 7.5, 0, -hz - 2.5, { seg: 20 }).cyl(0.3, 0.42, 3.4, 0x6fa8dc, -hx - 4.9, 0.4, -hz - 2.5, { seg: 10, r: [0, 0, -0.85] }).cyl(0.75, 0.4, 0.5, 0x5b94c9, -hx - 3.5, 2.9, -hz - 2.5, { seg: 14, r: [0, 0, -0.85] }).tor(1.2, 0.16, 0x5b94c9, -hx - 9.6, 1.8, -hz - 2.5);
  }
  if (id === 'beach') {
    const palm = (x, z, h) => { for (let k = 0; k < 6; k++) b.cyl(0.2, 0.26, h / 6 + 0.05, k % 2 ? 0xa9794b : 0xb9895a, x + k * k * 0.035, (k * h) / 6, z, { seg: 8 }); for (let k = 0; k < 7; k++) b.sph(1.25, k % 2 ? 0x4fae57 : 0x62c065, x + 1.1 + Math.cos(k * 0.9) * 1.1, h - 0.1, z + Math.sin(k * 0.9) * 1.1, { seg: 8, s: [1, 0.14, 0.36], r: [0, -k * 0.9, -0.35] }); };
    for (const x of [-20, -9.5, 8, 19.5]) palm(x, back - 1 - rand() * 2, 4.4 + rand());
    for (const [x, z, c] of [[-hx - 7, -5, 0xff6b5e], [hx + 7, -2, 0xffc93c], [hx + 8.5, 5.5, 0x9b82ff], [-hx - 8, 4, 0x3fb6d8]]) { // parasols and towels
      b.cyl(0.07, 0.07, 2.6, 0xfff6e6, x, 0, z, { seg: 8 });
      for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(1.9, 0.8, 3, 1, false, (k * Math.PI) / 4, Math.PI / 4), k % 2 ? c : 0xffffff, x, 2.7, z);
      b.box(1.3, 0.05, 2.4, c, x + (x < 0 ? -2 : 2), 0, z + 0.6, { round: 0.02, r: [0, 0.3, 0] });
    }
    const cx = -hx - 7.5, cz = -hz - 0.5; // a sandcastle
    b.cyl(1.9, 2.3, 1, 0xe8c982, cx, 0, cz, { seg: 16 });
    for (const [x, z, h] of [[-1.3, 0, 1.9], [1.3, 0, 1.9], [0, -1, 2.7]]) b.cyl(0.5, 0.6, h, 0xf0d596, cx + x, 0.6, cz + z, { seg: 12 }).cyl(0, 0.62, 0.8, 0xe0b968, cx + x, h + 0.6, cz + z, { seg: 12 });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(170, 40), toon(0x38b2d8)); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.03, hz + 21.6); g.add(sea);
    for (let i = 0; i < 24; i++) b.sph(0.9 + rand() * 0.5, 0xf4fdff, -hx - 16 + i * 2.95, -0.1, hz + 1.7 + Math.sin(i * 1.7) * 0.35, { seg: 10, s: [1.6, 0.16, 0.5] });
  }
  if (id === 'moon') {
    for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, r = 0.9 + rand() * 1.7, x = i < 9 ? s * (hx + 5 + rand() * 8) : (rand() - 0.5) * 50, z = i < 9 ? (rand() - 0.5) * 22 : back - 2 - rand() * 7; b.tor(r, r * 0.28, 0x8c86b6, x, 0.05, z, { r: [Math.PI / 2, 0, 0], seg: 18 }).cyl(r, r, 0.06, 0x605a8c, x, 0, z, { seg: 18 }); }
    const rx = hx + 7, rz = -6; // a rocket that has landed
    b.turn([[0.9, 0], [1.25, 1.2], [1.2, 3], [0.75, 4.6], [0, 5.9]], 0xf4f4ff, rx, 0.7, rz, { seg: 18 }).cyl(0.78, 1.0, 0.7, 0xff6b5e, rx, 4.6, rz, { seg: 18, s: [1, 1, 1] }).sph(0.42, 0x6fd3f2, rx - 0.55, 3, rz + 1.0, { seg: 12 });
    for (let k = 0; k < 3; k++) b.box(0.16, 1.9, 1.1, 0xff6b5e, rx + Math.cos(k * 2.1 + 0.5) * 1.35, 0, rz + Math.sin(k * 2.1 + 0.5) * 1.35, { round: 0.06, r: [0, -k * 2.1 - 0.5 + Math.PI / 2, 0] });
    b.sph(3.1, 0xbfe4f2, -hx - 8.5, 0, -6.5, { seg: 24 }).cyl(3.3, 3.4, 0.4, 0xf4f4ff, -hx - 8.5, 0, -6.5, { seg: 24 }); // the base
    const earth = new THREE.Group(), e = new Build().sph(4.6, 0x3f8fe0, 0, 0, 0, { seg: 30 });
    for (let i = 0; i < 9; i++) { const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, 0.2 + rand() * 0.6).normalize().multiplyScalar(4.05); e.sph(1.1 + rand() * 0.7, i % 3 ? 0x62c065 : 0xffffff, v.x, v.y, v.z, { seg: 12, s: [1, 0.75, 0.75] }); }
    earth.add(toonMesh(e)); earth.position.set(13, 3, -36); g.add(earth); g.userData.spin = earth;
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(rand() - 0.5) * 130, -14 + rand() * 46, -46 - rand() * 14], i * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6d8, size: 0.34 })));
  }
  if (id === 'village') {
    [[-13.5, 0xd9694f], [-5, 0xe8b04f], [4, 0x6f9fd0], [13, 0xc9788f]].forEach(([x, c], i) => { // houses with light in the windows
      const z = back - 2.4, w = 4.6, h = 2.4 + (i % 2) * 0.5;
      b.box(w, h, 3.4, c, x, 0, z, { round: 0.08 });
      for (const s of [-1, 1]) b.box(w + 0.7, 0.34, 2.7, 0xf7fbff, x, h + 0.55, z + s * 0.95, { round: 0.12, r: [s * 0.72, 0, 0] }).box(0.95, 0.95, 0.1, 0xffe9a8, x + s * 1.25, 0.9, z + 1.7, { round: 0.03 });
      b.box(0.8, 1.5, 0.12, 0x6a4a36, x, 0, z + 1.7, { round: 0.04 }).box(0.6, 1.5, 0.6, 0x8a5a48, x + 1.3, h + 0.5, z - 0.4, { round: 0.05 });
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), basic(0xffd873)); m.position.set(x + s * 1.25, 1.37, z + 1.77); g.add(m); }
    });
    sides(3, (x, z) => tree(x, z, 1.5 + rand() * 0.6, [0x7fa8a0, 0xe9f0ff]));
    const v = (x, y, z) => new THREE.Vector3(x, y, z), P = [-1, -0.2, 0.2, 1].map((k) => v(k * (hx + 0.6), 3.3, -hz - 0.9));
    for (let i = 0; i < 3; i++) lamps(g, P[i], P[i + 1], i === 1 ? 6 : 10, [0xffd873, 0xff8f6a, 0x9fd6ff, 0xffa6cf]);
  }
  if (id === 'lake') {
    for (let i = 0; i < 12; i++) { const x = -hx - 9 + i * 4.3, h = 3.6 + rand() * 3.2; b.ico(h, i % 2 ? 0xdcebf6 : 0xcfe2f1, x, -0.4, back - 7 - rand() * 3, { s: [1, 1.1, 0.7], r: [0, rand() * 3, 0] }); }
    sides(4, (x, z) => tree(x, z, 1.5 + rand() * 0.7, [0xdfeaf5, 0xf7fbff, 0x8fc0b4]));
    b.cyl(2, 2.1, 1.1, 0xf4faff, -hx - 6.5, 0, -5.5, { seg: 18 }).sph(2, 0xf4faff, -hx - 6.5, 1.1, -5.5, { seg: 20, s: [1, 0.75, 1] }).cyl(0.75, 0.75, 0.9, 0x5f8fae, -hx - 6.5, 0.72, -3.55, { seg: 14, r: [Math.PI / 2, 0, 0] }); // an igloo
  }
  if (id === 'castle') {
    for (let i = -3; i <= 3; i++) { const h = 5.5 - Math.abs(i) * 0.7 + (i % 2 ? 0 : 1.2), x = i * 5.2, z = back - 2; b.cyl(1.3, 1.5, h, i % 2 ? 0x8a9bea : 0x9fb0f2, x, 0, z, { seg: 10 }).cyl(0, 1.7, 2.6, 0x6f62d6, x, h, z, { seg: 10 }); if (i < 3) b.box(3.6, 3, 1, 0x7f8fe0, x + 2.6, 0, z, { round: 0.1 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.1), basic(0xffe08a)); m.position.set(x, h * 0.62, z + 1.48); g.add(m); }
    sides(3, (x, z) => { const h = 2 + rand() * 2.6; b.ico(1.2, 0xbfcbff, x, 0.4, z, { s: [0.8, h, 0.8], r: [0, rand() * 3, rand() * 0.3] }); });
    for (let i = 0; i < 3; i++) { // northern lights
      const geo = new THREE.PlaneGeometry(64, 9, 40, 1), p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 0.16 + i * 2) * 3);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: [0x6ff2c0, 0x8fd0ff, 0xc59bff][i], transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); m.position.set(0, 5 + i * 4, -30 - i * 3); g.add(m);
    }
  }
}

/** A place, built and ready: group in the scene, sky and light, the crowd, and what happens there. */
export class Place {
  constructor(scene, id) {
    this.id = id;
    this.scene = scene;
    const L = LOOKS[id], f = scene.field, g = this.group = new THREE.Group(), b = new Build(), rand = seeded(id.length * 5 + 9), ball = f.kind === 'ball';
    g.add(ball ? pitch(id, f) : ice(id, f));
    if (ball) pitchEdge(b, id, f); else rinkEdge(g, b, id, f);
    for (const s of [-1, 1]) { const n = net(f.goalD, f.goalH, f.goalW * 2, s < 0 ? 0 : 1, ball ? 0.6 : 0.3); n.rotation.y = s < 0 ? Math.PI : 0; n.position.set(s * (f.goalX + f.goalD / 2), 0, 0); g.add(n); }
    around(g, b, id, f);
    // two rows of benches on the far side, each with its own crowd: Team Sun's to the left, Team Sea's to the right
    const z0 = -f.hz - (ball ? 2.1 : 2.3), w = f.hx * 2 - 2;
    for (let r = 0; r < 2; r++) b.box(w, 0.5 + r * 0.7, 1.2, L.stand, 0, 0, z0 - r * 1.25, { round: 0.12 });
    g.add(toonMesh(b));
    this.fans = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 11; i++) {
      const x = -w / 2 + ((i + 0.5 + (r ? 0.3 : -0.1)) * w) / 11 + (rand() - 0.5) * 0.7;
      const m = makeFan(L.fan, rand, x < 0 ? 0 : 1);
      m.userData = { y: 0.5 + r * 0.7, phase: rand() * 6, team: x < 0 ? 0 : 1 };
      m.position.set(x, m.userData.y, z0 - r * 1.25);
      m.rotation.y = -x * 0.03;
      this.fans.push(m); g.add(m);
    }
    const far = new THREE.Mesh(new THREE.CircleGeometry(110, 40), toon(L.far));
    far.rotation.x = -Math.PI / 2; far.position.y = -0.07; far.receiveShadow = true;
    if (id === 'moon') { far.geometry.dispose(); far.geometry = new THREE.CircleGeometry(34, 48); }
    g.add(far);
    if (!ball || id !== 'moon') for (let i = 0; i < 6; i++) { if (id === 'castle') break; const c = makeCloud(rand, 2.5 + rand()); c.position.set(-45 + i * 18, 14 + rand() * 6, -38); g.add(c); }
    if (!ball) g.add(this.snow = snowfall(rand));
    scene.scene.add(g);
    scene.scene.background?.dispose?.();
    scene.scene.background = skyTexture(...L.sky);
    const { hemi, sun } = scene.lights;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
    this.twist = TWISTS[id] ? new TWISTS[id](scene, g) : null;
  }

  /** What the surprises leave out here (cup.js). */
  get without() { return this.twist?.without || []; }

  /** After a goal: everything starts from its own beginning. */
  reset() { this.twist?.reset?.(); }

  /** cheer: the team whose crowd is jumping, or -1. */
  update(dt, cheer, playing) {
    const T = this.scene.time;
    for (const m of this.fans) { const u = m.userData, up = cheer === u.team; m.position.y = u.y + Math.abs(Math.sin(T * (up ? 11 : 2.6) + u.phase)) * (up ? 0.75 : 0.08); }
    if (this.group.userData.spin) this.group.userData.spin.rotation.y = Math.sin(T * 0.05) * 0.5;
    if (this.snow) {
      const p = this.snow.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 1.2; if (y < -1) y += 20; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(T + i) * dt * 0.3); }
      p.needsUpdate = true;
    }
    this.twist?.update(dt, playing);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material && !o.material.userData.shared) { o.material.map?.dispose(); o.material.dispose(); }
    });
  }
}

function snowfall(rand) {
  const n = 300, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([(rand() - 0.5) * 60, rand() * 20, (rand() - 0.5) * 40 - 4], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: COLORS.white, size: 0.18, transparent: true, opacity: 0.85 }));
}
