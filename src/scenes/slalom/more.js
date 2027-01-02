import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { darken } from '../../core/character.js';

// Snow Slalom's long course, in three parts: the forest, the ice canyon (blue ice you slide on, logs to jump, penguins
// on their way across), and the avalanche, which comes down behind you. Also here: air tricks, rows of gates, the star
// rings over the ramps, and the rival you race when you are alone.

addStrings({
  en: {
    'slalom.h.jump': '[A]: jump!', 'slalom.h.trick': '[B]: a trick!', 'slalom.h.tuck': 'Up: crouch and go faster', 'slalom.h.push': '[B]: push off',
    'slalom.trickTip': '[B] in the air: a trick! Land it in time', 'slalom.ice': 'The ice canyon! Jump the logs', 'slalom.ava': 'Avalanche! Do not brake!',
    'slalom.row': '{n} in a row! +1', 'slalom.tumble': 'Oops!', 'slalom.rival': 'Rasmus Rush', 'slalom.beat': 'You beat {name}!', 'slalom.lost': '{name} was better this time',
    'slalom.trick.spin': 'Spin +{n}', 'slalom.trick.front': 'Front flip +{n}', 'slalom.trick.back': 'Back flip +{n}', 'slalom.trick.star': 'Star jump +{n}', 'slalom.combo': 'Double trick +{n}',
    'slalom.ring': 'Ring! +2', 'slalom.caught': 'Swept away!', 'slalom.detail2': '{place} · {g} gates · {k} tricks',
  },
  no: {
    'slalom.h.jump': '[A]: hopp!', 'slalom.h.trick': '[B]: et triks!', 'slalom.h.tuck': 'Opp: bøy deg og få fart', 'slalom.h.push': '[B]: stavtak',
    'slalom.trickTip': '[B] i lufta: et triks! Rekk å lande', 'slalom.ice': 'Iskløfta! Hopp over stokkene', 'slalom.ava': 'Snøskred! Ikke brems!',
    'slalom.row': '{n} på rad! +1', 'slalom.tumble': 'Oi!', 'slalom.rival': 'Rasmus Rask', 'slalom.beat': 'Du slo {name}!', 'slalom.lost': '{name} var bedre denne gangen',
    'slalom.trick.spin': 'Spinn +{n}', 'slalom.trick.front': 'Salto +{n}', 'slalom.trick.back': 'Baklengs salto +{n}', 'slalom.trick.star': 'Stjernehopp +{n}', 'slalom.combo': 'Dobbelttriks +{n}',
    'slalom.ring': 'Ring! +2', 'slalom.caught': 'Tatt av skredet!', 'slalom.detail2': '{place} · {g} porter · {k} triks',
  },
});

export const LONG = 920; // the long course; a story stage keeps the short one
export const PARTS = { ice: 0.34, ava: 0.67 };
export const TRICKS = {
  star: { dur: 0.36, pts: 1 }, spin: { dur: 0.5, pts: 2 }, front: { dur: 0.6, pts: 3 }, back: { dur: 0.6, pts: 3 },
};
const ROW = 5; // a bonus point for every fifth gate in a row
const AVA_SPEED = 13.4;

const HALF = 12; // the piste's half width, as in slalom.js
let warnMat = null;
const WARN = () => (warnMat ||= new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.32, depthWrite: false }));

const m4 = (geo, color, x, y, z, opts) => { const m = new THREE.Mesh(geo, toon(color, opts)); m.position.set(x, y, z); m.castShadow = true; return m; };

function makePenguin() {
  const g = new THREE.Group();
  g.add(m4(sharedGeo('slPengB', () => new THREE.CapsuleGeometry(0.34, 0.42, 6, 14)), 0x3a3f5c, 0, 0.6, 0));
  const belly = m4(sharedGeo('slPengW', () => new THREE.SphereGeometry(0.3, 14, 10)), COLORS.white, 0, 0.52, 0.13);
  belly.scale.set(0.9, 1.25, 0.85);
  const beak = m4(sharedGeo('slPengN', () => new THREE.ConeGeometry(0.09, 0.24, 8)), 0xffa630, 0, 0.92, 0.4);
  beak.rotation.x = Math.PI / 2;
  g.add(belly, beak);
  for (const s of [-1, 1]) {
    g.add(m4(sharedGeo('slPengE', () => new THREE.SphereGeometry(0.05, 8, 6)), COLORS.ink, s * 0.13, 1.02, 0.29));
    const w = m4(sharedGeo('slPengF', () => new RoundedBoxGeometry(0.1, 0.5, 0.24, 1, 0.04)), 0x3a3f5c, s * 0.38, 0.6, 0);
    w.rotation.z = s * 0.3;
    g.add(w, m4(sharedGeo('slPengS', () => new RoundedBoxGeometry(0.2, 0.08, 0.3, 1, 0.03)), 0xffa630, s * 0.15, 0.05, 0.08));
  }
  return g;
}

export const SlalomMore = {
  part(z) {
    const f = -z / this.len;
    return !this.long || f < PARTS.ice ? 0 : f < PARTS.ava ? 1 : 2;
  },

  /** Ice, logs, penguins, canyon walls, rings, and the snow front. Called when the gates and ramps are in place. */
  buildParts(rand) {
    const s = this.scene;
    this.ice = [];
    this.logs = [];
    this.penguins = [];
    this.rings = [];
    this.pops = [];
    if (!this.long) return;
    // a ring above every ramp: go through it in the air
    for (const r of this.ramps) {
      const ring = m4(sharedGeo('slRing', () => new THREE.TorusGeometry(1.25, 0.14, 10, 28)), COLORS.gold, r.x, this.gy(r.z - 7) + 2.7, r.z - 7, { emissive: 0x553300 });
      s.add(ring);
      this.rings.push({ x: r.x, z: r.z - 7, mesh: ring, got: new Set() });
    }
    const z0 = -this.len * PARTS.ice, z1 = -this.len * PARTS.ava;
    // tall ice on both sides
    const ices = [0x9fdcf5, 0xc2ecfb, 0x84c9ee];
    for (let z = z0 - 4; z > z1; z -= 5.5) for (const sx of [-1, 1]) {
      const h = 5 + rand() * 7, w = 3 + rand() * 2;
      const c = m4(sharedGeo('slIce', () => new THREE.CylinderGeometry(0.55, 1, 1, 6)), ices[Math.floor(rand() * 3)], sx * (17 + rand() * 1.5), this.gy(z) + h / 2 - 0.5, z);
      c.scale.set(w, h, w);
      c.rotation.set(rand() * 0.12, rand() * 6, -sx * rand() * 0.16);
      s.add(c);
    }
    const gates = this.gates.filter((g) => g.z < z0 && g.z > z1);
    gates.forEach((g, i) => {
      const next = this.gates[this.gates.indexOf(g) + 1];
      const mz = (g.z + next.z) / 2;
      if (i % 4 === 0) { // blue ice around the way to the next gate
        const p = new THREE.Mesh(sharedGeo('slPatch', () => new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2)), toon(0x8fdcff, { transparent: true, opacity: 0.85 }));
        const x = (g.x + next.x) / 2;
        p.scale.set(5.2, 1, 6.5);
        p.position.set(x, this.gy(mz) + 0.07, mz);
        p.rotation.x = -Math.atan(this.slope(mz));
        s.add(p);
        this.ice.push({ x, z: mz, rx: 5.2, rz: 6.5 });
      } else if (i % 4 === 2) { // a log across most of the piste
        const w = 13, x = (rand() < 0.5 ? -1 : 1) * 4;
        const log = new THREE.Group();
        const body = m4(sharedGeo('slLog', () => new THREE.CylinderGeometry(0.42, 0.42, 13, 12)), 0x9a6a44, 0, 0, 0);
        body.rotation.z = Math.PI / 2;
        const snow = m4(sharedGeo('slLogSnow', () => new RoundedBoxGeometry(12.4, 0.22, 0.55, 2, 0.1)), COLORS.white, 0, 0.38, 0);
        log.add(body, snow);
        for (const e of [-1, 1]) { const end = m4(sharedGeo('slLogEnd', () => new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12)), 0xe8c79a, e * 6.52, 0, 0); end.rotation.z = Math.PI / 2; log.add(end); }
        log.position.set(x, this.gy(mz) + 0.4, mz);
        s.add(log);
        this.logs.push({ x, z: mz, w: w / 2, hit: new Set(), group: log });
      } else if (i % 4 === 3) { // a family of penguins on their way across
        const dir = rand() < 0.5 ? 1 : -1;
        for (let k = 0; k < 3; k++) {
          const g2 = makePenguin();
          g2.scale.setScalar(k ? 0.8 : 1.15);
          s.add(g2);
          this.penguins.push({ g: g2, z: mz + (k - 1) * 0.5, off: k * 1.7 + rand(), dir, spin: 0, x: 0 });
        }
      }
    });
    // the front of the avalanche
    const front = (this.ava = { g: new THREE.Group(), z: 0, on: false, t: 0, balls: [] });
    for (let i = 0; i < 44; i++) {
      const r = 0.7 + rand() * 0.8;
      const b = m4(sharedGeo('slAva', () => new THREE.IcosahedronGeometry(1, 1)), i % 3 ? COLORS.white : 0xdcefff, -15.5 + i * 0.72, r * 0.6, rand() * 3);
      b.scale.setScalar(r);
      b.userData = { r, spin: 2 + rand() * 3, off: rand() * 6 };
      front.g.add(b);
      front.balls.push(b);
    }
    front.g.visible = false;
    s.add(front.g);
    this.boulders = [];
    this.boulderT = 2.5;
  },

  // ---------- the big snowballs in front of the avalanche ----------

  /** One bounds down past somebody: its lane turns red first. */
  rollBoulder() {
    const on = this.ents.filter((e) => e.state === 'ski' && !e.finished && !e.p.bot);
    if (!on.length) return;
    const e = on[Math.floor(Math.random() * on.length)];
    const x = THREE.MathUtils.clamp(e.x + e.vx * 0.6 + (Math.random() - 0.5) * 3, -HALF + 1.5, HALF - 1.5);
    const lane = Array.from({ length: 9 }, () => { const q = new THREE.Mesh(sharedGeo('slLane', () => new THREE.PlaneGeometry(2.1, 5.4).rotateX(-Math.PI / 2)), WARN()); this.scene.add(q); return q; });
    const mesh = m4(sharedGeo('slAva', () => new THREE.IcosahedronGeometry(1, 1)), 0xe6f4ff, 0, 0, 0);
    mesh.scale.setScalar(1.15);
    mesh.visible = false;
    this.scene.add(mesh);
    this.boulders.push({ x, z: 0, who: e, warn: 1.1, lane, mesh, hit: new Set(), t: 0 });
    this.game.audio.play('beep');
  },

  updateBoulders(dt) {
    if (this.state === 'play' && this.ava.on && (this.boulderT -= dt) <= 0 && this.ents[0].z > -this.len + 50) { this.rollBoulder(); this.boulderT = 1.9 + Math.random() * 1.2; }
    this.boulders = this.boulders.filter((b) => {
      const from = b.warn > 0 ? b.who.z + 6 : b.z;
      b.lane.forEach((q, i) => {
        const z = Math.floor(from / 6) * 6 - i * 6;
        q.position.set(b.x, this.gy(z) + 0.09, z);
        q.rotation.x = -Math.atan(this.slope(z));
        q.visible = z > -this.len;
      });
      if (b.warn > 0) {
        b.warn -= dt;
        if (b.warn <= 0) { b.z = b.who.z + 15; b.mesh.visible = true; this.game.audio.play('whoosh'); }
        return true;
      }
      b.t += dt;
      b.z -= 27 * dt;
      const h = Math.abs(Math.sin(b.t * 5.5)) * 0.9;
      b.mesh.position.set(b.x, this.gy(b.z) + 1.05 + h, b.z);
      b.mesh.rotation.x -= 20 * dt;
      for (const e of this.ents) {
        if (e.state !== 'ski' || b.hit.has(e) || e.h > 2.2 + h || Math.hypot(e.x - b.x, e.z - b.z) > 1.55) continue;
        b.hit.add(e);
        e.vx += Math.sign(e.x - b.x || 1) * 6;
        this.tumble(e);
        this.game.audio.play('thud');
      }
      if (b.t < 2.4 && b.z > -this.len - 4) return true;
      b.mesh.removeFromParent();
      for (const q of b.lane) q.removeFromParent();
      return false;
    });
  },

  popText(e, text, color = '#e0a000') {
    if (e.p.bot) return;
    const el = this.game.ui.label('label edu-pop');
    el.textContent = text;
    el.style.color = color;
    this.pops.push({ el, e, t: 0, up: this.pops.filter((p) => p.e === e && p.t < 0.8).length * 0.75 });
  },

  // ---------- tricks and rows ----------

  /** What somebody new to it needs now: over the log, a trick in the air, and then how to go faster. */
  hintFor(e) {
    if (this.state !== 'play' || e.state !== 'ski' || e.finished || e.tumbleT > 0) return null;
    if (this.long && !e.tricked && e.h > 0.4 && e.vy > 2) return 'slalom.h.trick';
    if (e.h > 0.001) return null;
    if (!e.jumped && this.logs?.some((l) => e.z > l.z && e.z - l.z < 13 && Math.abs(e.x - l.x) < l.w + 1)) return 'slalom.h.jump';
    if (e.gates < 2) return null;
    return !(e.tuckT > 1) ? 'slalom.h.tuck' : !e.pushed ? 'slalom.h.push' : null;
  },

  startTrick(e, inp) {
    const kind = Math.abs(inp.x) > 0.5 ? 'spin' : inp.y > 0.5 ? 'front' : inp.y < -0.5 ? 'back' : 'star';
    e.tricked = true;
    e.trick = { kind, t: 0, dir: Math.sign(inp.x) || 1 };
    this.game.audio.play('whoosh');
  },

  updateTrick(e, dt) {
    if (!e.trick) return;
    e.trick.t += dt;
    if (e.trick.t < TRICKS[e.trick.kind].dur) return;
    e.bank.push(e.trick.kind);
    e.trick = null;
    this.game.audio.play('coin');
  },

  /** Back on the snow: finished tricks count, a half-finished one is a tumble. */
  land(e) {
    if (e.trick) {
      e.trick = null;
      this.tumble(e);
    } else if (e.bank.length) {
      const pts = e.bank.reduce((n, k) => n + TRICKS[k].pts, 0) + (e.bank.length > 1 ? 2 : 0);
      e.style += pts;
      e.tricks += e.bank.length;
      e.speed = Math.min(21, e.speed + 1.5 + pts * 0.5);
      this.popText(e, t(e.bank.length > 1 ? 'slalom.combo' : `slalom.trick.${e.bank[0]}`, { n: pts }));
      this.game.audio.play('star');
      this.confetti.burst(new THREE.Vector3(e.x, this.gy(e.z) + 0.6, e.z), 0, { count: 16, speed: 5, colors: [e.p.color, COLORS.gold, COLORS.white] });
    }
    e.bank = [];
  },

  tumble(e, text = 'slalom.tumble') {
    if (e.tumbleT > 0 || e.finished) return;
    e.tumbleT = 0.85;
    e.speed *= 0.45;
    e.row = 0;
    e.bank = [];
    e.trick = null;
    this.popText(e, t(text), '#ff5d73');
    this.game.audio.play('dizzy');
    this.puffs.burst(new THREE.Vector3(e.x, this.gy(e.z) + 0.5, e.z), 0xffffff, { count: 12, size: 0.5 });
  },

  gatePassed(e) {
    e.row++;
    if (e.row % ROW === 0 && this.long) { e.style++; this.popText(e, t('slalom.row', { n: e.row })); this.game.audio.play('star'); }
  },

  /** Rows make you faster: up to 3 m/s. */
  rowSpeed(e) {
    return this.long ? Math.min(3, e.row * 0.3) : 0;
  },

  onIce(e) {
    return e.h <= 0.05 && this.ice.some((p) => ((e.x - p.x) / p.rx) ** 2 + ((e.z - p.z) / p.rz) ** 2 < 1);
  },

  // ---------- each frame ----------

  hazards(e, prevZ) {
    for (const l of this.logs) {
      if (l.hit.has(e) || !(prevZ > l.z && e.z <= l.z) || Math.abs(e.x - l.x) > l.w + 0.3) continue;
      l.hit.add(e);
      if (e.h > 0.55) continue;
      e.vy = 5;
      e.h = 0.7;
      this.tumble(e);
      this.game.audio.play('thud');
    }
    for (const p of this.penguins) {
      if (p.spin > 0 || e.h > 1.1 || Math.hypot(e.x - p.x, e.z - p.z) > 0.95) continue;
      p.spin = 1.4;
      e.speed *= 0.75;
      e.vx += Math.sign(e.x - p.x || 1) * 4;
      this.game.audio.play('emoteLaugh');
      this.game.audio.play('bump');
    }
    for (const r of this.rings) {
      if (r.got.has(e) || Math.abs(e.z - r.z) > 0.9 || Math.abs(e.x - r.x) > 1.3 || e.h < 1) continue;
      r.got.add(e);
      e.style += 2;
      this.popText(e, t('slalom.ring'));
      this.game.audio.play('star');
      this.confetti.burst(new THREE.Vector3(r.x, r.mesh.position.y, r.z), 0, { count: 20, speed: 6, colors: [COLORS.gold, COLORS.white] });
    }
  },

  updateParts(dt) {
    this.pops = this.pops.filter((p) => {
      p.t += dt;
      if (p.t > 1.1 || this.state === 'results') { p.el.remove(); return false; }
      this.game.ui.place(p.el, new THREE.Vector3(p.e.x, this.gy(p.e.z) + p.e.h + 2.3 + p.up + p.t * 0.8, p.e.z), this.camera);
      return true;
    });
    if (!this.long) return;
    for (const r of this.rings) r.mesh.rotation.y = Math.sin(this.time * 2 + r.z) * 0.25;
    for (const p of this.penguins) {
      // back and forth between the fences, waddling
      const w = 9.5, per = w * 4 / 1.7, u = (((this.time + p.off * 1.2) % per) / per) * 2, f = u < 1 ? u : 2 - u;
      if (p.spin <= 0) p.x = p.dir * (f * 2 - 1) * w;
      else p.spin -= dt;
      const face = (u < 1 ? 1 : -1) * p.dir;
      p.g.position.set(p.x, this.gy(p.z) + (p.spin > 0 ? Math.sin((1.4 - p.spin) / 1.4 * Math.PI) * 1.2 : 0), p.z);
      p.g.rotation.set(0, p.spin > 0 ? p.spin * 14 : face * Math.PI / 2, Math.sin(this.time * 9 + p.off) * 0.16);
    }
    const lead = this.camFocus();
    const part = this.part(lead?.z ?? 0);
    if (part > (this.shown || 0) && this.state === 'play') {
      this.shown = part;
      this.game.ui.toast(t(part === 1 ? 'slalom.ice' : 'slalom.ava'), 2600);
      if (part === 2) { this.ava.on = true; this.ava.t = 0; this.ava.z = Math.max(...this.ents.filter((e) => !e.finished).map((e) => e.z)) + 26; this.game.audio.play('thud'); }
    }
    this.updateBoulders(dt);
    const A = this.ava;
    if (!A.on) return;
    A.t += dt;
    A.g.visible = true;
    A.z -= (AVA_SPEED + Math.min(1.2, A.t * 0.06)) * dt;
    // it never falls out of sight, and it stops a little below the finish
    const back = Math.max(...this.ents.map((e) => e.z));
    A.z = Math.max(Math.min(A.z, back + 13), -this.len + 6);
    A.g.position.set(0, this.gy(A.z), A.z);
    for (const b of A.balls) { b.rotation.x -= b.userData.spin * dt; b.position.y = b.userData.r * 0.6 + Math.abs(Math.sin(this.time * 5 + b.userData.off)) * 0.8; }
    if (Math.random() < 0.7) this.puffs.burst(new THREE.Vector3((Math.random() - 0.5) * 24, this.gy(A.z - 2) + 0.5, A.z - 2), 0xffffff, { count: 1, speed: 3, size: 0.9, life: 0.6, gravity: -2 });
    if (this.state !== 'play') return;
    for (const e of this.ents) {
      if (e.state !== 'ski' || e.finished || e.z < A.z - 1.5) continue;
      this.popText(e, t('slalom.caught'), '#ff5d73');
      Object.assign(e, { state: 'bubble', t: 0, row: 0, swept: true, trick: null, bank: [], tumbleT: 0 });
      e.bubble.visible = true;
      this.game.audio.play('splat');
    }
  },

  // ---------- the rival ----------

  makeRival() {
    const color = 0x7b6cf6;
    const g = new THREE.Group(), body = makeGrumble(color);
    body.scale.setScalar(1.15);
    g.add(body);
    const scarf = m4(sharedGeo('slScarf', () => new THREE.TorusGeometry(0.42, 0.1, 8, 20)), 0xffd166, 0, 0.42, 0);
    scarf.rotation.x = Math.PI / 2;
    const gog = m4(sharedGeo('slGog', () => new RoundedBoxGeometry(0.62, 0.2, 0.16, 2, 0.06)), 0xff8c42, 0, 0.98, 0.36);
    g.add(scarf, gog);
    for (const sx of [-1, 1]) { const ski = m4(sharedGeo('ski', () => new RoundedBoxGeometry(0.16, 0.06, 1.7, 2, 0.03)), darken(color, 0.7), sx * 0.2, 0.03, 0.1); g.add(ski); }
    let yaw = Math.PI;
    return {
      p: { name: t('slalom.rival'), css: '#6a58e8', color, bot: true },
      ch: { group: g, spin: 0, squash() {}, face(x, z) { yaw = Math.atan2(x, z); }, update() { g.rotation.y = yaw + this.spin; } },
    };
  },

  /** It skis well, but not perfectly: now and then it aims beside a gate. It waits for no one, but it never flies off either. */
  rivalInput(e) {
    const gate = this.gates[e.nextGate], me = this.ents[0], ahead = me.z - e.z;
    if (!gate) return { x: -e.x * 0.1, y: 0 };
    if (e.aimFor !== e.nextGate) { e.aimFor = e.nextGate; e.miss = Math.random() < 0.16 ? (Math.random() < 0.5 ? -1 : 1) * 3.6 : (Math.random() - 0.5) * 2; }
    const log = this.logs.find((l) => e.z > l.z && e.z - l.z < 3.4 && Math.abs(e.x - l.x) < l.w + 0.5);
    const man = this.bumpers.find((b) => e.z > b.z && e.z - b.z < 7 && Math.abs(e.x - b.x) < 1.6);
    const dx = (man ? man.x + (e.x > man.x ? 2.6 : -2.6) : gate.x + e.miss) - e.x - e.vx * 0.22;
    return { x: THREE.MathUtils.clamp(dx * 0.7, -1, 1), y: ahead < -4 ? 1 : ahead > 14 ? -1 : ahead < 1.5 && e.nextGate % 3 === 0 ? 1 : 0, aPressed: !!log && e.h <= 0, bPressed: e.h > 1.2 && !e.trick && e.vy > 3 && !e.bank.length };
  },
};
