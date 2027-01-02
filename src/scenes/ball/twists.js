import * as THREE from 'three';
import { Build, toonMesh } from '../room/build.js';
import { toon } from '../../core/palette.js';
import { markA11y } from '../../core/outline.js';

// What happens in the places of Mega Ball and Ice Hockey: a crab and the tide on the beach, little weight and two
// trampolines on the moon, two seal holes in the lake, and two turning ice stars in the castle.
// A twist: update(dt, playing), reset(), steer(e, out) keeps grumbles clear of it, without: surprises that do not fit.

const _v = new THREE.Vector3();
/** Away from a round thing: added to where a grumble is heading. */
const clearOf = (e, out, x, z, r, k = 1.5) => {
  const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz);
  if (d > r || d < 1e-4) return;
  const f = (k * (r - d)) / r;
  out.ix += (dx / d) * f; out.iz += (dz / d) * f;
};

class Beach {
  constructor(scene, g) {
    this.s = scene;
    this.without = ['mushrooms', 'moon'];
    // the crab walks sideways over the half-way line, and whatever it meets is sent off
    const b = new Build(), red = 0xf2604c;
    b.sph(0.85, red, 0, 0.62, 0, { seg: 18, s: [1.15, 0.62, 0.85] });
    for (const s of [-1, 1]) {
      b.cyl(0.06, 0.07, 0.4, red, s * 0.3, 0.95, 0.35, { seg: 8 }).sph(0.19, 0xffffff, s * 0.3, 1.42, 0.38, { seg: 12 }).sph(0.11, 0x2b2340, s * 0.3, 1.42, 0.53, { seg: 10 });
      for (let k = 0; k < 3; k++) b.cyl(0.07, 0.05, 0.75, 0xd94a38, s * (0.95 + k * 0.05), 0, -0.35 + k * 0.32, { seg: 6, r: [0, 0, s * 0.55] });
    }
    this.crab = new THREE.Group();
    this.crab.add(toonMesh(b));
    this.claws = [-1, 1].map((s) => {
      const c = new Build();
      c.cyl(0.1, 0.12, 0.6, red, 0, 0, 0, { seg: 8 }).sph(0.34, red, 0, 0.85, 0, { seg: 12, s: [0.8, 1, 0.6] }).cyl(0, 0.14, 0.4, 0xfff1e0, -0.1, 1.05, 0, { seg: 8 });
      const m = toonMesh(c); m.position.set(s * 0.95, 0.7, 0.3); m.rotation.z = -s * 0.7; this.crab.add(m); return m;
    });
    markA11y(this.crab, 'enemy');
    g.add(this.crab);
    const f = scene.field; // the tide: a sheet of water with foam in front
    this.w = f.hx * 2; this.edge = f.hz + 0.3;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), toon(0x46c3e6, { transparent: true, opacity: 0.55 }));
    this.water.rotation.x = -Math.PI / 2;
    const q = new Build();
    for (let i = 0; i < 20; i++) q.sph(0.75, 0xf7fdff, -f.hx + ((i + 0.5) * f.hx) / 10, 0, Math.sin(i * 2.1) * 0.22, { seg: 10, s: [1.5, 0.22, 0.5] });
    this.foam = toonMesh(q);
    this.foam.castShadow = false;
    g.add(this.water, this.foam);
    this.m = { x: 0, z: 0, bonk: 0 };
    this.tideT = 13; this.tide = null;
    this.reset();
  }

  reset() { this.walk = 0; this.place(); this.show(this.edge); this.tide = null; this.tideT = Math.max(7, this.tideT); }

  place() {
    const M = this.m, hz = this.s.field.hz - 2;
    M.z = -hz * Math.cos(this.walk * 0.42);
    this.crab.position.set(M.x, Math.abs(Math.sin(this.walk * 9)) * 0.08, M.z);
    this.crab.rotation.y = 0.55;
    this.crab.scale.set(1 + M.bonk * 0.2, 1 - M.bonk * 0.25, 1 + M.bonk * 0.2);
    this.claws.forEach((c, i) => { c.rotation.z = (i ? -1 : 1) * (0.7 - M.bonk * 0.9 + Math.sin(this.walk * 5 + i) * 0.12); });
  }

  show(z) {
    this.front = z;
    const d = Math.max(0.01, this.edge - z), on = d > 0.1;
    this.water.visible = this.foam.visible = on;
    this.water.scale.set(this.w, d, 1);
    this.water.position.set(0, 0.07, z + d / 2);
    this.foam.position.set(0, 0.06, z);
  }

  update(dt, playing) {
    const S = this.s, b = S.theBall, M = this.m;
    M.bonk = Math.max(0, M.bonk - dt * 3);
    if (playing) {
      this.walk += dt;
      if (b.y - S.field.r < 1.3) S.bounceOff(M, b, S.field.r);
      for (const e of S.ents) if (e.y < 1.1) S.bounceOff(M, e, S.field.pr);
      this.tideT -= dt;
      if (!this.tide && this.tideT < 0) { this.tide = { t: 0 }; this.tideT = 24; S.game.audio.play('whoosh'); if (!this.told) { this.told = true; S.game.ui.toast(S.word('tide'), 2200); } }
    }
    this.place();
    if (!this.tide) return;
    // in over the near half of the pitch, a moment of stillness, and out again; it takes along what stands or rolls in it
    const t = (this.tide.t += dt), IN = 2.3, STAY = 0.5, OUT = 2.6, far = -1.5, ease = (k) => k * k * (3 - 2 * k);
    const k = t < IN ? ease(t / IN) : t < IN + STAY ? 1 : 1 - ease(Math.min(1, (t - IN - STAY) / OUT));
    this.show(this.edge + (far - this.edge) * k);
    const pull = t < IN ? -1 : t > IN + STAY ? 0.7 : 0;
    const drag = (o, low) => { if (pull && low && o.z > this.front) o.vz += THREE.MathUtils.clamp(pull * 6 - o.vz, -20 * dt, 20 * dt); };
    if (playing) { drag(b, b.y < S.field.r + 0.5); for (const e of S.ents) drag(e, e.y < 0.5); }
    if (t > IN + STAY + OUT) { this.tide = null; this.show(this.edge); }
  }

  steer(e, out) { clearOf(e, out, this.m.x, this.m.z, 2.6); }
}

class Moon {
  constructor(scene, g) {
    this.s = scene;
    this.low = true; // (little weight: football.js)
    this.without = ['mushrooms', 'moon', 'wind'];
    this.pads = [[-10.5, 6.6], [10.5, -6.6]].map(([x, z]) => {
      const q = new THREE.Group(), b = new Build();
      b.tor(1.5, 0.2, 0xffe37a, 0, 0.24, 0, { r: [Math.PI / 2, 0, 0] });
      for (let k = 0; k < 6; k++) b.cyl(0.09, 0.09, 0.26, 0xf4f4ff, Math.cos(k * 1.05) * 1.5, 0, Math.sin(k * 1.05) * 1.5, { seg: 8 });
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.06, 26), toon(0xff7eb6));
      top.position.y = 0.2;
      q.add(toonMesh(b), top); q.position.set(x, 0, z);
      markA11y(q, 'item');
      g.add(q);
      return { x, z, top, k: 0 };
    });
  }

  update(dt, playing) {
    const S = this.s, b = S.theBall, R = S.field.r;
    for (const p of this.pads) {
      p.k = Math.max(0, p.k - dt * 2.5);
      p.top.position.y = 0.2 + Math.sin(p.k * 14) * p.k * 0.16;
      if (!playing) continue;
      const on = (o) => Math.hypot(o.x - p.x, o.z - p.z) < 1.5;
      const up = () => { p.k = 1; S.game.audio.play('boing'); };
      if (on(b) && b.y < R + 0.06 && b.vy <= 0.01) { b.vy = 10.5; b.vx += p.x < 0 ? 2 : -2; b.vz += p.z < 0 ? 2 : -2; up(); }
      for (const e of S.ents) if (e.grounded && on(e)) { e.vy = 11; e.grounded = false; e.ch.squash(1.4); up(); }
    }
  }

  steer(e, out) { for (const p of this.pads) clearOf(e, out, p.x, p.z, 2.3, 1); }
}

export const HOLE = 0.85, DIVE = 0.9;
class Lake {
  constructor(scene, g) {
    this.s = scene;
    this.without = ['mushrooms'];
    this.holes = [-1, 1].map((s) => {
      const q = new THREE.Group(), b = new Build();
      b.cyl(HOLE, HOLE, 0.03, 0x1f6f92, 0, 0, 0, { seg: 26 }).cyl(HOLE * 0.72, HOLE * 0.72, 0.01, 0x2f8fb4, 0.05, 0.03, 0.06, { seg: 22 });
      for (let k = 0; k < 13; k++) b.ico(0.17 + (k % 3) * 0.05, k % 2 ? 0xffffff : 0xe2f2fb, Math.cos(k * 0.483) * (HOLE + 0.1), 0.05, Math.sin(k * 0.483) * (HOLE + 0.1), { s: [1, 0.55, 1] });
      q.add(toonMesh(b)); q.position.set(0, 0, s * 5);
      const a = new Build(); // the seal
      a.sph(0.5, 0x8c98b4, 0, 0.1, 0, { seg: 16, s: [1, 1.5, 0.95] }).sph(0.44, 0x9aa6c2, 0, 0.85, 0.05, { seg: 16 }).sph(0.2, 0xdfe6f2, -0.12, 0.76, 0.4, { seg: 10 }).sph(0.2, 0xdfe6f2, 0.12, 0.76, 0.4, { seg: 10 }).sph(0.09, 0x2b2340, 0, 0.88, 0.55, { seg: 8 });
      for (const e of [-1, 1]) a.sph(0.085, 0x2b2340, e * 0.2, 1.0, 0.37, { seg: 8 });
      const seal = toonMesh(a); seal.position.y = -1.5; seal.rotation.y = s > 0 ? Math.PI : 0; seal.visible = false;
      q.add(seal); markA11y(q, 'edge'); g.add(q);
      return { x: 0, z: s * 5, seal, up: 0 };
    });
  }

  other(h) { return this.holes[this.holes[0] === h ? 1 : 0]; }

  /** The seal comes up and throws the puck back onto the ice, towards the middle or along it. */
  toss(h) {
    const S = this.s, pk = S.puck, a = (h.z < 0 ? 1 : -1) * Math.PI / 2 + (Math.random() - 0.5) * 2;
    h.up = 1.3;
    Object.assign(pk, { x: h.x + Math.cos(a) * (HOLE + 0.5), z: h.z + Math.sin(a) * (HOLE + 0.5), vx: Math.cos(a) * 8, vz: Math.sin(a) * 8, carrier: null, under: 0 });
    this.splash(h);
  }

  splash(h) {
    this.s.game.audio.play('splat');
    this.s.puffs.burst(_v.set(h.x, 0.3, h.z).clone(), 0xdff6ff, { count: 14, size: 0.35, life: 0.6 });
  }

  update(dt, playing) {
    const S = this.s, pk = S.puck;
    for (const h of this.holes) {
      h.up = Math.max(0, h.up - dt);
      const k = Math.min(1, h.up * 4, (1.3 - h.up) * 7);
      h.seal.visible = h.up > 0;
      h.seal.position.y = -1.5 + k * 1.65;
    }
    if (pk.under > 0) { pk.under -= dt; if (pk.under <= 0) this.toss(pk.to); }
    for (const e of S.ents) if (e.dive > 0 && (e.dive -= dt) <= 0) this.rise(e);
    if (!playing) return;
    for (const h of this.holes) {
      if (!pk.carrier && !(pk.under > 0) && Math.hypot(pk.x - h.x, pk.z - h.z) < HOLE * 0.8) { Object.assign(pk, { under: 0.55, to: this.other(h), vx: 0, vz: 0, x: h.x, z: h.z }); this.splash(h); }
      for (const e of S.ents) {
        if (e.dive > 0 || e.dashT > 0 || Math.hypot(e.x - h.x, e.z - h.z) > HOLE * 0.75) continue; // (a dash carries you over)
        e.dive = DIVE; e.to = this.other(h); e.charge = -1;
        if (pk.carrier === e) Object.assign(pk, { carrier: null, under: 0.55, to: e.to, vx: 0, vz: 0, x: h.x, z: h.z });
        this.splash(h);
      }
    }
  }

  /** Up again through the other hole, onto the ice. */
  rise(e) {
    const h = e.to, d = h.z < 0 ? 1 : -1, sx = e.team ? 0.5 : -0.5;
    Object.assign(e, { dive: 0, x: h.x + sx, z: h.z + d * (HOLE + 0.75), vx: sx * 4, vz: d * 6, dirX: sx, dirZ: d * 0.85, wobble: 0.15 });
    e.ch.squash(1.4);
    this.splash(h);
  }

  reset() { this.s.puck.under = 0; for (const e of this.s.ents) e.dive = 0; }

  steer(e, out) { for (const h of this.holes) clearOf(e, out, h.x, h.z, 2.2); }
}

const ARM = 1.75;
class Castle {
  constructor(scene, g) {
    this.s = scene;
    this.without = ['mushrooms'];
    this.stars = [-1, 1].map((s) => {
      const b = new Build();
      b.cyl(0.42, 0.5, 0.9, 0x6f62d6, 0, 0, 0, { seg: 12 }).sph(0.34, 0xffe37a, 0, 0.98, 0, { seg: 14 });
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2, at = (r) => [Math.cos(a) * r, 0.18, -Math.sin(a) * r];
        b.box(ARM, 0.5, 0.26, 0xeaf1ff, ...at(ARM / 2), { round: 0.1, r: [0, a, 0] }).sph(0.3, 0xffffff, ...at(ARM).map((v, i) => (i === 1 ? 0.42 : v)), { seg: 12 });
        for (const t of [-1, 1]) b.box(0.55, 0.36, 0.16, 0xcfdcff, Math.cos(a) * 1.15 + Math.sin(a) * t * 0.22, 0.22, -Math.sin(a) * 1.15 + Math.cos(a) * t * 0.22, { round: 0.06, r: [0, a - t * 0.8, 0] });
      }
      const m = toonMesh(b); m.position.set(0, 0, s * 4.7);
      markA11y(m, 'edge');
      g.add(m);
      return { x: 0, z: s * 4.7, m, a: 0, w: s * 1.5 };
    });
  }

  /** A round thing against the arms of a turning star. True when it was hit. */
  hit(st, o, r, bounce) {
    const dx = o.x - st.x, dz = o.z - st.z;
    if (Math.hypot(dx, dz) > ARM + 0.3 + r) return false;
    for (let k = 0; k < 4; k++) {
      const a = st.a + (k * Math.PI) / 2, ux = Math.cos(a), uz = -Math.sin(a), along = THREE.MathUtils.clamp(dx * ux + dz * uz, 0, ARM);
      const px = dx - ux * along, pz = dz - uz * along, d = Math.hypot(px, pz), min = 0.2 + r + (along < 0.4 ? 0.2 : 0);
      if (d >= min || d < 1e-5) continue;
      const nx = px / d, nz = pz / d, wx = st.w * uz * along, wz = -st.w * ux * along; // how fast the arm moves there
      o.x += nx * (min - d); o.z += nz * (min - d);
      const v = (o.vx - wx) * nx + (o.vz - wz) * nz;
      if (v < 0) { o.vx -= (1 + bounce) * v * nx; o.vz -= (1 + bounce) * v * nz; }
      return v < -2.5;
    }
    return false;
  }

  update(dt, playing) {
    const S = this.s, pk = S.puck;
    for (const st of this.stars) {
      st.a += st.w * dt; st.m.rotation.y = st.a;
      if (!playing) continue;
      if (!pk.carrier && this.hit(st, pk, S.field.r, 0.95)) S.game.audio.play('pop');
      for (const e of S.ents) if (this.hit(st, e, S.field.pr, 0.5)) { S.game.audio.play('bump'); e.ch.squash(0.85); }
    }
  }

  steer(e, out) { for (const s of this.stars) clearOf(e, out, s.x, s.z, 2.9); }
}

export const TWISTS = { beach: Beach, moon: Moon, lake: Lake, castle: Castle };
