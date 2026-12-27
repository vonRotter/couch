import * as THREE from 'three';
import { toon } from '../../core/palette.js';
import { t } from '../../core/i18n.js';
import { timingScale, calmOn, struggle, overcame } from '../../core/assist.js';
import { sph, mesh } from './models.js';
import './stringsdive.js';

// Tilda's six races (divefun.js starts them). Each course adds one thing to know about water, and the last one asks for
// all of it. The rules a swimmer can see:
//   Who is first through the last ring wins. There is no clock and no sum at the end.
//   A ring you pass gives a push and one breath back. A ring you miss gives Tilda the push.
//   A kick costs a breath (three at most; one comes back by itself now and then). Hammering empties you at once.
//   A stream carries you, a whirl holds you back: Tilda takes the good way every time, so you can learn by watching.
// Everybody races at the same speed (the scooter rests), so what you own never decides it.

export const RACE_SPEED = 5.4, RING_R = 1.45, BREATHS = 3;
const KICK = 6.4, RING_PUSH = 2.6, BREATH_BACK = 3.2;
const STREAM_V = 3.4, STREAM_R = 1.1, WHIRL_V = 4.2, WHIRL_R = 1.35;
const MISS_SECS = 1.1; // how far Tilda jumps ahead when you miss a ring (seconds of her swimming)
const clamp = THREE.MathUtils.clamp;

// Each ring: [metres from the start, depth, { back, bob, via }]. via: the good way to it (over a whirl, along a stream).
// secs: how long Tilda takes. Both directions work: the course is mirrored when it runs west.
export const RACES = [
  { id: 'rings', secs: 10.4, rings: [[5, -4.4], [10, -3.5], [15, -3.1], [20, -3.7], [25, -4.8], [30, -5.6], [35, -5.4], [40, -4.6], [44.5, -4.2]] },
  { id: 'breath', secs: 10.6, rings: [[5, -3.6], [10, -5.4], [15, -3.4], [20.5, -5.9], [26, -3.2], [31.5, -5.9], [35.5, -5.9], [40, -4], [44.5, -4.2]] },
  {
    id: 'stream', secs: 7.8,
    rings: [[5, -4.4], [17, -5, { via: [[8, -5.9], [11, -6.6], [14, -5.9]] }], [22, -3.6], [34, -3.2, { via: [[25, -2.4], [28, -2], [31, -2.5]] }], [39.5, -4.6], [44.5, -4.2]],
    streams: [[[5.5, -4.6], [8, -5.9], [11, -6.6], [14, -5.9], [17, -5], [19.5, -4.6]], [[22.5, -3.4], [25, -2.4], [28, -2], [31, -2.5], [34, -3.2], [36.5, -3.6]]],
  },
  {
    id: 'whirls', secs: 10.2,
    rings: [[4.5, -4], [13.5, -3.5, { via: [[9, -2.3]] }], [18.5, -5], [27.5, -5.6, { via: [[23, -6.9]] }], [32.5, -4.2], [41, -3.6, { via: [[37, -2.4]] }], [45, -4.2]],
    whirls: [[9, -4.2], [23, -5], [37, -4.3]],
  },
  {
    id: 'bob', secs: 7.4,
    rings: [[5, -4.2, { bob: 1.1 }], [10.5, -4.4, { bob: 1.3 }], [16, -4.6, { bob: 1.3 }], [28, -5.2, { via: [[19, -5.8], [22, -6.6], [25, -6]] }], [33.5, -4.2, { bob: 1.4 }], [39, -4.4, { bob: 1.5 }], [44.5, -4.2]],
    streams: [[[16.5, -4.9], [19, -6], [22, -6.6], [25, -6], [28, -5.2], [30.5, -4.8]]],
  },
  {
    id: 'back', secs: 8.7,
    rings: [[5, -3.8], [17, -3.2, { via: [[8, -2.6], [11, -2.1], [14, -2.4]] }], [23.5, -4], [29, -5.2],
      [25, -6.2, { back: true }], [12.5, -5.7, { back: true, via: [[21.5, -6.9], [18, -7.1], [15, -6.6]] }], [6, -4.6, { back: true, bob: 1.3 }], [0, -4.4, { back: true }]],
    streams: [[[5.5, -3.6], [8, -2.6], [11, -2.1], [14, -2.4], [17, -3.2], [19.5, -3.8]], [[24.5, -6.3], [21.5, -6.9], [18, -7.1], [15, -6.6], [12.5, -5.7], [10, -5]]],
    whirls: [[11, -4.6], [18.5, -4.9]],
  },
];
export const RACE_MAX = RACES.length;

/** Where a point of the course lies for a race that starts at x0 and runs in dir. */
const place = (R, d, y) => ({ x: R.x0 + R.dir * d, y });

export class TildaRace {
  constructor(fun, level) {
    const H = this.host = fun.host, T = H.turtle.position;
    this.fun = fun;
    this.level = level;
    this.def = RACES[level];
    this.dir = T.x < 0 ? 1 : -1;
    this.kickPower = KICK;
    this.x0 = clamp(T.x, -45, 45);
    this.z = T.z;
    this.t = -2.6;
    this.next = 0; this.miss = 0; this.over = 0; this.won = false;
    this.breath = BREATHS; this.back = 0;
    this.s = 0; this.jump = 0; this.whirlT = 0; this.streamT = 0; this.kicks = 0;
    this.px = H.diver.x; this.py = H.diver.y;
    this.g = new THREE.Group();
    H.scene.add(this.g);
    this.own = []; // (what this race made and frees again)
    this.buildRings();
    this.buildStreams();
    this.buildWhirls();
    this.buildBreath();
    // Tilda's way, as one length, so her pace is even
    const way = this.way = [{ x: T.x, y: T.y, ring: -1 }];
    this.def.rings.forEach(([d, y, o], i) => { for (const [vd, vy] of o?.via ?? []) way.push({ ...place(this, vd, vy), ring: i - 0.5 }); way.push({ ...place(this, d, y), ring: i }); });
    let len = way[0].at = 0;
    for (let i = 1; i < way.length; i++) way[i].at = len += Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y);
    this.len = len;
    // ("Help me play" with more time: Tilda takes it easier too)
    this.v = len / (this.def.secs * (1 + (timingScale(H.players[0], H.game) - 1) * 0.3));
    H.turtleDir = this.dir;
    fun.say(`df.race.tip.${this.def.id}`, null, 2600);
    fun.play('beep');
  }

  keep(o) { this.own.push(o); return o; }

  buildRings() {
    const n = this.def.rings.length, geo = this.keep(new THREE.TorusGeometry(RING_R, 0.15, 10, 38));
    this.rings = this.def.rings.map(([d, y, o = {}], i) => {
      const p = place(this, d, y), last = i === n - 1;
      const g = new THREE.Mesh(geo, this.keep(new THREE.MeshBasicMaterial({ color: last ? 0x8ff0c8 : 0xffd23f })));
      g.rotation.y = 1.02;
      g.position.set(p.x, p.y, 0);
      this.g.add(g);
      return { g, x: p.x, y: p.y, y0: p.y, bob: o.bob || 0, d: o.back ? -this.dir : this.dir, state: 0, last };
    });
  }

  buildStreams() {
    this.streams = (this.def.streams ?? []).map((pts) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([d, y]) => { const p = place(this, d, y); return new THREE.Vector3(p.x, p.y, -0.5); }));
      const len = curve.getLength(), at = [];
      for (let i = 0; i <= 60; i++) { const p = curve.getPointAt(i / 60), q = curve.getTangentAt(i / 60); at.push({ x: p.x, y: p.y, tx: q.x, ty: q.y }); }
      const tube = new THREE.Mesh(this.keep(new THREE.TubeGeometry(curve, 48, STREAM_R, 12)), this.keep(new THREE.MeshBasicMaterial({ color: 0xc8fff4, transparent: true, opacity: 0.2, depthWrite: false })));
      tube.scale.z = 0.3;
      // (round ends, not a cut pipe)
      const P = tube.geometry.attributes.position, row = 13;
      for (let i = 0; i < P.count; i++) {
        const u = Math.floor(i / row) / 48, k = Math.sqrt(clamp(Math.min(u, 1 - u) * len * 0.7, 0.0004, 1)), c = curve.getPointAt(u);
        P.setXYZ(i, c.x + (P.getX(i) - c.x) * k, c.y + (P.getY(i) - c.y) * k, c.z + (P.getZ(i) - c.z) * k);
      }
      tube.position.z = -0.35;
      this.g.add(tube);
      // arrowheads and bubbles that run along it: which way it goes is what you must see
      const n = Math.round(len / 1.5), arrows = new THREE.InstancedMesh(this.keep(new THREE.ConeGeometry(0.24, 0.62, 5)), this.keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), n);
      const dots = new THREE.InstancedMesh(this.keep(new THREE.SphereGeometry(0.1, 8, 6)), this.keep(new THREE.MeshBasicMaterial({ color: 0xe8fffb })), n * 2);
      arrows.frustumCulled = dots.frustumCulled = false;
      this.g.add(arrows, dots);
      return { curve, len, at, arrows, dots, n };
    });
  }

  buildWhirls() {
    this.whirls = (this.def.whirls ?? []).map(([d, y]) => {
      const p = place(this, d, y), g = new THREE.Group();
      g.add(new THREE.Mesh(this.keep(new THREE.CircleGeometry(WHIRL_R * 1.05, 34)), this.keep(new THREE.MeshBasicMaterial({ color: 0x3b2f8a, transparent: true, opacity: 0.55, depthWrite: false }))));
      const arm = this.keep(new THREE.MeshBasicMaterial({ color: 0xd9ccff }));
      for (let i = 0; i < 3; i++) {
        const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => { const a = i * 2.094 + k * 0.42, r = 0.12 + (k / 8) * WHIRL_R; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.06); }));
        g.add(new THREE.Mesh(this.keep(new THREE.TubeGeometry(c, 22, 0.075, 6)), arm));
      }
      g.position.set(p.x, p.y, -0.7);
      this.g.add(g);
      return { g, ...p };
    });
  }

  /** The breaths left, as bubbles over the diver's head (that is where you look). */
  buildBreath() {
    this.pips = Array.from({ length: BREATHS }, () => {
      const g = new THREE.Group();
      const edge = new THREE.Mesh(sph(0.225, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2b2340, side: THREE.BackSide }));
      this.keep(edge.material);
      g.add(edge, mesh(sph(0.18, 16, 12), toon(0xbdf6ff), 0, 0, 0, false), mesh(sph(0.06, 8, 6), toon(0xffffff), -0.07, 0.08, 0.14, false));
      this.g.add(g);
      return { g, k: 1 };
    });
  }

  /** A kick: a breath for a burst of speed. False when there is none (or it is not time yet). */
  takeKick() {
    if (this.t < 0 || this.over) return false;
    if (this.breath < 1) { if (!this.said) { this.said = true; this.fun.say('df.race.empty', null, 1300); } this.fun.play('land'); return false; }
    this.breath--;
    this.kicks++;
    return true;
  }

  /** What the water does at a point: [m/s right, m/s up]. */
  water(x, y, d) {
    let fx = 0, fy = 0, where = '';
    for (const s of this.streams) {
      let best = null, bd = STREAM_R + 0.25;
      for (const p of s.at) { const q = Math.hypot(p.x - x, p.y - y); if (q < bd) { bd = q; best = p; } }
      if (best) { fx += best.tx * STREAM_V; fy += best.ty * STREAM_V; where = 'stream'; }
    }
    for (const w of this.whirls) {
      const q = Math.hypot(w.x - x, w.y - y);
      if (q < WHIRL_R) { fx -= d * WHIRL_V; fy += Math.sin(this.host.time * 9) * 1.2; where = 'whirl'; }
    }
    return [fx, fy, where];
  }

  update(dt) {
    const H = this.host, F = this.fun, D = H.diver, T = H.turtle, was = this.t, tm = H.time;
    this.t += dt;
    if (H.ending && !this.over) { this.end(); return; }
    if (was < 0 && this.t >= 0) { F.say('df.race.go', null, 700); F.play('go'); }
    for (const at of [-1.6, -0.8]) if (was < at && this.t >= at) F.play('beep');
    // nobody starts early: the water holds you at the line
    if (this.t < 0) { D.vx *= 0.5; D.vy *= 0.5; }
    this.moveTilda(dt, T);
    this.draw(dt, tm, D);
    if (this.over) { if ((this.over -= dt) <= 0) this.end(); return; }
    if (this.t < 0) { this.px = D.x; this.py = D.y; return; }
    if (this.breath < BREATHS && (this.back += dt) > BREATH_BACK) { this.back = 0; this.breath++; }
    const ring = this.rings[this.next];
    const [fx, fy, where] = this.water(D.x, D.y, ring.d);
    D.x += fx * dt; D.y = Math.min(-0.7, D.y + fy * dt);
    if (where === 'whirl') { this.whirlT += dt; if (!this.inWhirl) { F.play('dizzy'); D.ch.squash(0.85); } }
    if (where === 'stream') { this.streamT += dt; if (!this.inStream) F.play('whoosh'); }
    this.inWhirl = where === 'whirl'; this.inStream = where === 'stream';
    if ((D.x - ring.x) * ring.d > 0) this.pass(ring, D);
    if (!this.over && this.s >= this.len) this.finish(false);
    this.px = D.x; this.py = D.y;
  }

  /** Over the ring's line: through it, or past it. */
  pass(ring, D) {
    const H = this.host, F = this.fun, u = clamp((ring.x - this.px) / (D.x - this.px || 1), 0, 1), y = this.py + (D.y - this.py) * u;
    const hit = Math.abs(y - ring.y) < RING_R * 1.02;
    ring.state = hit ? 1 : 2;
    this.next++;
    if (hit) {
      D.vx += ring.d * RING_PUSH;
      this.breath = Math.min(BREATHS, this.breath + 1);
      H.puffs.burst(new THREE.Vector3(ring.x, ring.y, 0.3), 0xffe47a, { count: 14, speed: 3, up: 0.6, size: 0.14, life: 0.7, gravity: 1 });
      H.game.audio.tone?.(440 * 2 ** (this.next / 12), 0.16, { type: 'triangle', vol: 0.12 });
      D.ch.squash(1.12);
    } else {
      this.miss++;
      this.jump += this.v * MISS_SECS;
      F.play('bump');
      F.say('df.race.miss', null, 1200);
      H.puffs.burst(H.turtle.position.clone().setZ(0.2), 0xffe47a, { count: 16, speed: 4, up: 0.6, size: 0.18, life: 0.7, gravity: 1 });
    }
    if (this.next === this.rings.length) this.finish(this.s + this.jump < this.len);
  }

  moveTilda(dt, T) {
    if (this.t > 0) {
      const j = Math.min(this.jump, this.v * 2.2 * dt); // (her push: a burst you can see, not a leap)
      this.jump -= j;
      this.s = Math.min(this.len, this.s + this.v * dt + j);
    }
    const W = this.way;
    let i = 1;
    while (i < W.length - 1 && W[i].at < this.s) i++;
    const a = W[i - 1], b = W[i], k = clamp((this.s - a.at) / (b.at - a.at || 1), 0, 1);
    const bob = Number.isInteger(b.ring) && b.ring >= 0 ? (this.rings[b.ring].y - this.rings[b.ring].y0) * k : 0;
    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * (k * k * (3 - 2 * k)) + bob, f = Math.min(1, dt * 12);
    if (this.t > 0 && Math.abs(b.x - a.x) > 0.5) this.host.turtleDir = Math.sign(b.x - a.x);
    T.position.x += (x - T.position.x) * f;
    T.position.y += (y - T.position.y) * f;
    this.z += (-1.3 - this.z) * Math.min(1, dt * 1.5);
    T.position.z = this.z;
  }

  draw(dt, tm, D) {
    const flow = calmOn() ? 0 : Math.sin(tm * 5) * 0.06, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    this.rings.forEach((r, j) => {
      const on = j === this.next && !this.over;
      r.g.scale.setScalar(r.state || this.over ? Math.max(0.01, r.g.scale.x - dt * 3) : on ? 1.05 + flow : 0.86);
      if (r.bob && !r.state) r.g.position.y = r.y = r.y0 + Math.sin(tm * 1.7 + j * 1.3) * r.bob;
      if (!r.state) r.g.material.color.setHex(on ? 0xffffff : r.last ? 0x8ff0c8 : 0xffd23f);
      r.g.visible = r.g.scale.x > 0.03;
    });
    for (const s of this.streams) {
      for (let i = 0; i < s.n; i++) {
        const u = (i / s.n + (tm * STREAM_V) / s.len) % 1, p = s.curve.getPointAt(u), g = s.curve.getTangentAt(u);
        q.setFromUnitVectors(up, g);
        const fade = Math.min(1, u * 8, (1 - u) * 8);
        s.arrows.setMatrixAt(i, m.compose(p.setZ(-0.45), q, one.setScalar(fade)));
        for (const o of [0, 1]) {
          const w = (u + (o + 0.5) / (s.n * 2)) % 1, b = s.curve.getPointAt(w), side = (o ? 1 : -1) * (0.45 + (i % 3) * 0.17);
          const e = s.curve.getTangentAt(w), f2 = Math.min(1, w * 8, (1 - w) * 8);
          s.dots.setMatrixAt(i * 2 + o, m.compose(new THREE.Vector3(b.x - e.y * side, b.y + e.x * side, -0.4), q, one.setScalar(f2)));
        }
        one.set(1, 1, 1);
      }
      s.arrows.instanceMatrix.needsUpdate = s.dots.instanceMatrix.needsUpdate = true;
    }
    for (const w of this.whirls) { w.g.rotation.z -= dt * (calmOn() ? 1 : 4.5); }
    this.pips.forEach((p, i) => {
      const on = !this.over && i < this.breath;
      p.k += ((on ? 1 : 0) - p.k) * Math.min(1, dt * 14);
      p.g.visible = p.k > 0.05;
      p.g.scale.setScalar(p.k);
      p.g.position.set(D.x + (i - 1) * 0.52, D.y + 1.4 + Math.sin(tm * 3 + i) * 0.04, 0.6);
    });
  }

  finish(won) {
    const H = this.host, F = this.fun, S = F.save;
    this.over = 1.4;
    this.won = won;
    if (!won) {
      const left = this.rings.length - this.next;
      F.say('df.race.lost', { why: t(this.why(), { n: this.miss }), left }, 4200);
      F.play('leave');
      struggle(H, H.players[0], 'timing', `dive.race${this.level}`);
      return;
    }
    const first = S.race <= this.level, n = first ? 20 + this.level * 15 : 15;
    if (first) S.race = this.level + 1;
    F.coins(n);
    F.did.push('race');
    F.showPennants();
    H.confetti.burst(new THREE.Vector3(H.diver.x, H.diver.y + 1, 0.5), 0, { count: 50, speed: 6, up: 4, life: 1.5, gravity: -3, colors: [0xffd23f, 0x8ff0c8, 0xffffff] });
    F.play('fanfare');
    if (first && S.race >= RACE_MAX) F.say('df.race.champ', { n }, 4000);
    else if (first) F.say('df.race.won', { n, next: t(`df.race.name.${RACES[S.race].id}`) }, 3400);
    else F.say('df.race.again', { n }, 2600);
    overcame(H, `dive.race${this.level}`);
    H.game.roster.save();
  }

  /** What cost the most: one thing to do better next time. */
  why() {
    const cost = { miss: this.miss * MISS_SECS, whirl: this.whirlT * 0.75, stream: this.streams.length ? Math.max(0, this.streams.reduce((s, q) => s + q.len, 0) / (RACE_SPEED + STREAM_V) - this.streamT) * 0.6 : 0, breath: this.kicks < this.next ? (this.next - this.kicks) * 0.16 : 0 };
    const [k, v] = Object.entries(cost).sort((a, b) => b[1] - a[1])[0];
    return v < 0.3 ? 'df.race.why.close' : k === 'miss' && this.miss === 1 ? 'df.race.why.miss1' : `df.race.why.${k}`;
  }

  end() {
    const H = this.host;
    this.g.removeFromParent();
    for (const o of this.own) o.dispose();
    for (const s of this.streams) { s.arrows.dispose(); s.dots.dispose(); }
    this.fun.raceEnded(this);
    H.turtleDir = H.turtle.position.x > 0 ? -1 : 1;
  }

  /** The bar under the air: you and Tilda on the way to the last ring. */
  hudHtml() {
    if (this.over) return '';
    const D = this.host.diver, W = this.way;
    // how far you are, along her way
    const i = Math.max(1, W.findIndex((p) => p.ring === this.next)), b = W[i];
    let from = i - 1;
    while (from > 0 && !Number.isInteger(W[from].ring)) from--;
    const a = W[from], k = clamp(1 - Math.abs(b.x - D.x) / (Math.abs(b.x - a.x) || 1), 0, 1), me = (a.at + (b.at - a.at) * k) / this.len, she = this.s / this.len;
    const ticks = W.filter((p) => p.ring >= 0 && Number.isInteger(p.ring)).map((p) => `<i style="left:${((p.at / this.len) * 100).toFixed(1)}%" class="${this.rings[p.ring].state === 1 ? 'on' : this.rings[p.ring].state === 2 ? 'no' : ''}"></i>`).join('');
    const css = this.host.players[0]?.css || '#4cc9f0';
    return `<div class="dv-race">${ticks}<b class="her" style="left:${(she * 100).toFixed(0)}%">🐢</b><b class="me" style="left:${(me * 100).toFixed(0)}%;background:${css}"></b></div>`;
  }
}
