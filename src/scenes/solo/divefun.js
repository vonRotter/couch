import * as THREE from 'three';
import { toon, basic } from '../../core/palette.js';
import { t, tFor } from '../../core/i18n.js';
import { timingScale, calmOn, shakeScale } from '../../core/assist.js';
import { mesh, sph, cone, cyl } from './models.js';
import { now } from './save.js';
import './stringsdive.js';

// Things that happen in the dive. Collecting is calm; these ask something of you:
//   Tilda's race     swim to the turtle and race her through nine rings. Every win makes her faster (six levels).
//   The ink thief    on every other dive an octopus comes for your bag. Net it on the way in or while it flees, or
//                    keep your eyes on the pot it hides in while the pots swap places. Lose track and it keeps the loot.
//   The gulper       in the trench (the big tank) a huge fish charges at you. Dodge, let it run its head into the rock,
//                    and tickle it with a bubble net while it is dizzy. Three times and it laughs up its treasure.
//   Air bubbles      rise from vents in the floor now and then: swim through one and the dive lasts longer.
// Nothing here ends the dive or takes what is already on the island. Progress: save.sea.fun.

export const RINGS = 9, GAP = 4.4, RACE_MAX = 6;
const RING_R = 1.45, MISS = 2;
const VENTS = [-38, -31, -23, -10, 10, 24, 33, 41, 1.6];
const DEEP = { half: 6.2, top: -23.2 };
const INK = 0x2b2340;
const ease = (k) => k * k * (3 - 2 * k);
const clamp = THREE.MathUtils.clamp;

/** The turtle's speed at a race level, as a share of the swimmer's own top speed. */
export const tildaPace = (level) => 0.62 + 0.085 * Math.min(level, RACE_MAX - 1);

/** The thief: a round head with a mask, and arms that curl. */
function makeThief() {
  const g = new THREE.Group(), skin = toon(0xe0607e), pale = toon(0xffb3c4), dark = toon(INK);
  const head = new THREE.Group();
  const dome = mesh(sph(0.5, 18, 14), skin, 0, 0.35, 0);
  dome.scale.set(1, 1.15, 0.95);
  head.add(dome);
  for (const [x, y, r] of [[-0.25, 0.75, 0.09], [0.05, 0.85, 0.07], [0.28, 0.68, 0.06]]) { const s = mesh(sph(r, 8, 6), pale, x, y, 0.34, false); s.scale.z = 0.4; head.add(s); }
  const mask = mesh(sph(0.47, 18, 10), dark, 0, 0.27, 0.07, false);
  mask.scale.set(1.04, 0.36, 1);
  head.add(mask);
  for (const s of [-1, 1]) {
    head.add(mesh(sph(0.13, 10, 8), toon(0xffffff), s * 0.19, 0.29, 0.45, false), mesh(sph(0.07, 8, 6), dark, s * 0.17, 0.28, 0.555, false));
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 5, 12, Math.PI), dark);
  smile.position.set(0.05, 0.07, 0.47);
  smile.rotation.z = Math.PI - 0.25;
  head.add(smile);
  g.add(head);
  const arms = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.4;
    let parent = new THREE.Group();
    parent.position.set(Math.sin(a) * 0.36, 0.02, 0.1 + Math.cos(a * 2) * 0.14);
    parent.rotation.z = a * 0.55;
    g.add(parent);
    const segs = [];
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Group();
      if (k) s.position.y = -0.17;
      const m = mesh(sph(0.115 - k * 0.013, 9, 7), k % 2 ? pale : skin, 0, -0.07, 0, false);
      m.scale.y = 1.35;
      s.add(m);
      parent.add(s);
      parent = s;
      segs.push(s);
    }
    arms.push(segs);
  }
  // your things in a sack (while it has them)
  const sack = new THREE.Group();
  const bag = mesh(sph(0.32, 12, 9), toon(0xd9a566), 0, 0, 0);
  bag.scale.set(1, 1.1, 0.9);
  sack.add(bag, mesh(cone(0.16, 0.26, 8), toon(0xc48f50), 0, 0.42, 0).rotateX(Math.PI));
  sack.position.set(-0.6, 0.05, 0.1);
  sack.visible = false;
  g.add(sack);
  g.scale.setScalar(1.15);
  g.userData = { arms, head, sack };
  return g;
}

function curlThief(g, tm, fast) {
  g.userData.arms.forEach((segs, i) => segs.forEach((s, k) => { s.rotation.z = Math.sin(tm * (fast ? 9 : 3.2) - k * 0.75 + i * 1.3) * (0.1 + k * 0.075); }));
  g.userData.head.scale.set(1 + Math.sin(tm * (fast ? 9 : 3.2)) * 0.05, 1 - Math.sin(tm * (fast ? 9 : 3.2)) * 0.05, 1);
}

/** A clay pot, big enough to hide in. */
function makePot() {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.34, 0.02], [0.56, 0.3], [0.62, 0.62], [0.5, 0.95], [0.33, 1.12], [0.33, 1.22], [0.44, 1.3], [0.4, 1.33], [0.28, 1.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), toon(0xc9764a));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.04, 6, 24), toon(0xffd9a0));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.66;
  const hole = mesh(cyl(0.29, 0.29, 0.02, 16), toon(INK), 0, 1.2, 0, false);
  g.add(pot, band, hole);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** The gulper: nearly all mouth, with a lamp on its forehead. Faces +x. */
function makeGulper() {
  const g = new THREE.Group(), skin = toon(0x4a3f86), belly = toon(0x8f7fc8), fin = toon(0xff8fb0), tooth = toon(0xfff6e0);
  const body = new THREE.Group();
  const b = mesh(sph(1.2, 26, 20), skin, -1.0, 0.0, 0);
  b.scale.set(1.0, 0.98, 1);
  body.add(b);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, s = mesh(sph(0.13 + (i % 3) * 0.05, 8, 6), belly, -1.15 + Math.cos(a) * 0.6, 0.2 + Math.sin(a) * 0.5, 1.02, false); s.scale.z = 0.3; body.add(s); }
  // two jaws on a hinge: open for the charge
  const jaws = [];
  for (const s of [1, -1]) {
    const j = new THREE.Group();
    j.position.set(-0.35, -0.12, 0);
    const half = new THREE.Mesh(new THREE.SphereGeometry(1.42, 26, 10, 0, Math.PI * 2, s > 0 ? 0 : Math.PI * 0.5, Math.PI * 0.5), s > 0 ? skin : belly);
    half.scale.set(1.24, s > 0 ? 0.92 : 0.72, 0.98);
    const gum = new THREE.Mesh(new THREE.CircleGeometry(1.4, 26), basic(0x8a2a4e));
    gum.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    gum.scale.set(1.2, 0.95, 1);
    j.add(half, gum);
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.3;
      const c = mesh(cone(0.11, 0.3 + (i % 2) * 0.12, 6), tooth, Math.cos(a) * 1.56, -s * 0.12, Math.sin(a) * 1.28, false);
      if (s > 0) c.rotation.x = Math.PI;
      j.add(c);
    }
    body.add(j);
    jaws.push(j);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(0.5, 1.0, s * 0.78);
    e.add(mesh(sph(0.3, 14, 10), toon(0xfff3b0), 0, 0, 0, false), mesh(sph(0.14, 10, 8), toon(INK), 0.17, 0, s * 0.17, false));
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), skin);
    e.add(lid);
    jaws[0].add(e);
    e.position.add(new THREE.Vector3(0.35, 0.12, 0));
    eyes.push({ e, lid });
  }
  // the lamp on its stalk
  const lure = new THREE.Group();
  lure.position.set(0.7, 1.15, 0);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.15, 0.7, 0], [0.75, 1.05, 0], [1.25, 0.75, 0]].map((p) => new THREE.Vector3(...p)));
  lure.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.05, 6), skin));
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), bulbMat);
  bulb.position.set(1.28, 0.68, 0);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.22, depthWrite: false }));
  halo.position.copy(bulb.position);
  lure.add(bulb, halo);
  jaws[0].add(lure);
  const tail = new THREE.Group();
  tail.position.set(-2.05, 0.05, 0);
  for (const s of [-1, 1]) { const f = mesh(sph(0.5, 12, 8), fin, -0.35, s * 0.32, 0); f.scale.set(1.1, 0.62, 0.16); f.rotation.z = -s * 0.7; tail.add(f); }
  body.add(tail);
  const fins = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(-0.9, -0.3, s * 1.1); const f = mesh(sph(0.42, 12, 8), fin, -0.2, 0, s * 0.2); f.scale.set(1.15, 0.18, 0.75); p.add(f); body.add(p); return p; });
  const back = mesh(sph(0.6, 14, 8), fin, -0.75, 1.2, 0); back.scale.set(1.3, 0.6, 0.12); back.rotation.z = 0.3; body.add(back);
  // stars for when its head is spinning
  const stars = new THREE.Group();
  for (let i = 0; i < 4; i++) stars.add(mesh(new THREE.OctahedronGeometry(0.16), basic(0xffd23f), Math.cos(i * Math.PI / 2) * 0.95, 0, Math.sin(i * Math.PI / 2) * 0.95, false));
  stars.position.set(0.2, 1.95, 0);
  stars.visible = false;
  g.add(body, stars);
  g.userData = { body, jaws, eyes, lure, bulbMat, halo, tail, fins, stars };
  return g;
}

export class DiveFun {
  constructor(host, floorY) {
    this.host = host;
    this.floorY = floorY;
    const S = host.save.sea;
    this.save = S.fun = { race: 0, thief: 0, gulp: 0, day: 0, ...S.fun };
    this.race = null;
    this.slow = 1;
    this.push = 0;
    this.kick = 0;
    this.did = [];
    // the thief comes on every other dive, once there is something worth taking
    this.thief = { state: S.dives % 2 === 1 ? 'wait' : 'no' };
    this.inks = [];
    this.vents = VENTS.map((x, i) => ({ x, t: 3 + i * 1.7 }));
    this.airs = [];
    this.gulper = null;
    if (S.tank) this.buildGulper();
  }

  say(key, vars, ms = 2200) { this.host.game.ui.toast(t(key, vars), ms); }
  play(s) { this.host.game.audio.play(s); }
  coins(n) { this.host.coins += n; }
  get racing() { return !!this.race; }

  /** How fast the diver swims now (ink is thick, a ring gives a push). */
  pace() { return this.slow; }

  /** May the diver kick now? (a kick needs a moment: hammering the button gives nothing extra) */
  canKick() {
    if (this.kick > 0) return false;
    this.kick = 0.38;
    return true;
  }

  // ---------- what [B] does here ----------

  nearest() {
    const D = this.host.diver, P = this.host.players[0];
    if (this.race) return null;
    const T = this.host.turtle.position;
    if (this.thief.state === 'pick') {
      const pot = this.thief.pots.filter((p) => !p.open).sort((a, b) => Math.abs(a.x - D.x) - Math.abs(b.x - D.x))[0];
      if (pot && Math.abs(pot.x - D.x) < 1.15 && Math.abs(D.y - pot.y - 1) < 2.4) return { text: tFor(P, 'df.thief.look'), fn: () => this.lookIn(pot) };
    }
    if (!['sneak', 'run', 'hide', 'shuffle', 'pick'].includes(this.thief.state) && Math.hypot(T.x - D.x, (T.y - D.y) * 1.2) < 3) return { text: tFor(P, 'df.race.ask'), fn: () => this.startRace() };
    return null;
  }

  // ---------- the race ----------

  startRace() {
    const H = this.host, T = H.turtle, dir = T.position.x < 0 ? 1 : -1, level = Math.min(this.save.race, RACE_MAX - 1);
    const rings = [], ph = H.rand() * 6, amp = 1.7 + level * 0.18;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe47a });
    for (let i = 0; i < RINGS; i++) {
      const x = T.position.x + dir * (3 + (i + 1) * GAP), y = clamp(-4.5 + Math.sin(ph + i * 1.25) * amp + Math.sin(ph * 2 + i * 2.3) * 0.7, -7.3, -1.9);
      const g = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.13, 8, 34), i === RINGS - 1 ? new THREE.MeshBasicMaterial({ color: 0x8ff0c8 }) : mat.clone());
      g.rotation.y = 1.02;
      g.position.set(x, y, 0);
      H.scene.add(g);
      rings.push({ g, x, y, state: 0 });
    }
    // she swims from ring to ring (her way as one length, so her pace is even)
    const way = [{ x: T.position.x, y: T.position.y }, ...rings.map((r) => ({ x: r.x, y: r.y }))];
    let len = 0;
    for (let i = 1; i < way.length; i++) way[i].at = len += Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y);
    way[0].at = 0;
    this.race = { rings, dir, level, way, len, next: 0, miss: 0, t: -1.7, s: 0, v: H.speed * tildaPace(level), px: H.diver.x, py: H.diver.y, over: 0, z: T.position.z };
    H.turtleDir = dir;
    this.say('df.race.ready', null, 1500);
    this.play('beep');
  }

  updateRace(dt) {
    const R = this.race, H = this.host, D = H.diver, T = H.turtle, was = R.t;
    R.t += dt;
    if (was < 0 && R.t >= 0) { this.say('df.race.go', null, 700); this.play('go'); }
    // nobody starts early: the water holds you at the line
    if (R.t < 0) { D.vx *= 0.5; D.vy *= 0.5; }
    if (R.t > 0 && !R.over) R.s = Math.min(R.len, R.s + R.v * dt);
    let i = 1;
    while (i < R.way.length - 1 && R.way[i].at < R.s) i++;
    const a = R.way[i - 1], b = R.way[i], k = clamp((R.s - a.at) / (b.at - a.at || 1), 0, 1);
    T.position.x += (a.x + (b.x - a.x) * k - T.position.x) * Math.min(1, dt * 12);
    T.position.y += (a.y + (b.y - a.y) * ease(k) - T.position.y) * Math.min(1, dt * 12);
    R.z += (-1.3 - R.z) * Math.min(1, dt * 1.5);
    T.position.z = R.z;
    const flow = calmOn() ? 0 : Math.sin(H.time * 5) * 0.06;
    for (const [j, r] of R.rings.entries()) {
      const on = j === R.next;
      r.g.scale.setScalar(r.state ? Math.max(0.01, r.g.scale.x - dt * 3) : on ? 1.05 + flow : 0.86);
      if (!r.state) r.g.material.color.setHex(on ? 0xffffff : j === RINGS - 1 ? 0x8ff0c8 : 0xffd23f);
      r.g.visible = r.g.scale.x > 0.03;
    }
    if (R.over) { if ((R.over -= dt) <= 0) this.endRace(); return; }
    const ring = R.rings[R.next];
    if (ring && (D.x - ring.x) * R.dir > 0) {
      // over its line: through it, or past it
      const u = clamp((ring.x - R.px) / (D.x - R.px || 1), 0, 1), y = R.py + (D.y - R.py) * u;
      const hit = Math.abs(y - ring.y) < RING_R * 0.98;
      ring.state = hit ? 1 : 2;
      R.next++;
      if (hit) {
        D.vx += R.dir * H.speed * 0.45;
        H.puffs.burst(new THREE.Vector3(ring.x, ring.y, 0.3), 0xffe47a, { count: 14, speed: 3, up: 0.6, size: 0.14, life: 0.7, gravity: 1 });
        H.game.audio.tone?.(440 * 2 ** (R.next / 12), 0.16, { type: 'triangle', vol: 0.12 });
        D.ch.squash(1.12);
      } else {
        R.miss++;
        this.play('bump');
        this.say('df.race.miss', null, 1100);
      }
      if (R.next === RINGS) {
        const mine = R.t + R.miss * MISS, hers = R.len / R.v;
        this.raceOver(mine < hers);
      }
    }
    // far behind her: she has won
    if (!R.over && R.s >= R.len && R.t > R.len / R.v + 6) this.raceOver(false);
    R.px = D.x; R.py = D.y;
  }

  raceOver(won) {
    const R = this.race, H = this.host;
    R.over = 1.2;
    R.won = won;
    if (!won) { this.say('df.race.lost', null, 2600); this.play('leave'); return; }
    const first = this.save.race <= R.level, n = first ? 20 + R.level * 15 : 15;
    if (first && this.save.race < RACE_MAX) this.save.race++;
    this.coins(n);
    this.did.push('race');
    H.confetti.burst(new THREE.Vector3(H.diver.x, H.diver.y + 1, 0.5), 0, { count: 50, speed: 6, up: 4, life: 1.5, gravity: -3, colors: [0xffd23f, 0x8ff0c8, 0xffffff] });
    this.play('fanfare');
    this.say(this.save.race >= RACE_MAX ? 'df.race.champ' : 'df.race.won', { n }, 3000);
    H.game.roster.save();
  }

  endRace() {
    const H = this.host, R = this.race;
    for (const r of R.rings) { r.g.removeFromParent(); r.g.geometry.dispose(); r.g.material.dispose(); }
    this.race = null;
    this.turtleZ = R.z;
    H.turtleDir = H.turtle.position.x > 0 ? -1 : 1;
  }

  // ---------- the ink thief ----------

  /** Things it may take: what the sea is full of (never the one-off finds). */
  loot() { return [...this.host.haul.entries()].filter(([id]) => !['seaChart', 'glowShard', 'goldcup', 'oldcoin', 'crystalShell'].includes(id)); }

  updateThief(dt) {
    const H = this.host, D = H.diver, K = this.thief, tm = H.time;
    if (K.state === 'no' || K.state === 'done') return;
    if (K.state === 'wait') {
      const n = this.loot().reduce((s, [, k]) => s + k, 0);
      if (this.race || n < 3 || H.ending || H.air < 24 || Math.abs(D.x) < 20 || Math.abs(D.x) > 43 || D.y < -12) return;
      K.g = makeThief();
      K.side = Math.sign(D.x);
      K.x = D.x + (Math.abs(D.x) > 32 ? -K.side : K.side) * 12; // (from off the screen, on the side with room)
      K.y = this.floorY(K.x) + 1.2;
      K.state = 'sneak';
      K.t = 0;
      K.took = [];
      K.dodges = 1 + Math.min(2, Math.floor(this.save.thief / 2)); // (it sees the first bubbles coming)
      K.jink = 0;
      H.scene.add(K.g);
      this.play('dizzy');
      return;
    }
    K.t += dt;
    const fast = K.state === 'run' || K.state === 'sneak';
    if (K.g.visible) curlThief(K.g, tm, fast);
    const go = (x, y, v) => {
      const dx = x - K.x, dy = y - K.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, v * dt);
      K.x += (dx / d) * m; K.y += (dy / d) * m;
      K.y = Math.max(K.y, this.floorY(K.x) + 0.7);
      K.g.rotation.z += (clamp(-dx / d, -1, 1) * 0.5 - K.g.rotation.z) * Math.min(1, dt * 6);
      return d;
    };
    if (K.state === 'sneak') {
      const b = K.dodges > 0 && K.jink <= 0 && H.bubbles.find((q) => Math.hypot(q.x - K.x, q.y - K.y) < 3 && (K.x - q.x) * q.vx + (K.y - q.y) * q.vy > 0);
      if (b) { K.dodges--; K.jink = 0.45; K.up = K.y - this.floorY(K.x) < 2.2 ? 1 : K.y > b.y ? 1 : -1; this.play('dash'); }
      if ((K.jink -= dt) > 0) K.y += K.up * 7.5 * dt;
      const d = go(D.x, D.y, K.jink > 0 ? 1.5 : 5.4 * (0.7 + 0.3 * Math.sin(K.t * 6)));
      if (d < 0.95) this.steal();
      else if (K.t > 9) { K.state = 'bye'; K.t = 0; }
    } else if (K.state === 'run') {
      const P = K.pots, home = P[K.at];
      const far = go(home.x, home.y + 1.7 + Math.sin(K.t * 3.2) * 1.5 * Math.min(1, Math.abs(home.x - K.x) / 4), Math.min(H.speed * 0.95, 7));
      if ((K.ink -= dt) <= 0) { K.ink = 1.5; this.puffInk(K.x, K.y); }
      if (far < 0.5) { K.state = 'hide'; K.t = 0; this.play('pop'); }
    } else if (K.state === 'hide') {
      const p = K.pots[K.at], k = Math.min(1, K.t / 0.45);
      K.x = p.x; K.y = p.y + 1.9 - 1.5 * ease(k);
      K.g.scale.setScalar(1.15 * (1 - 0.75 * k));
      if (k >= 1 && K.g.visible) { K.g.visible = false; p.g.scale.set(1.12, 0.9, 1.12); }
      // it waits until you are there to see it
      if (K.t > 0.9 && (Math.abs(D.x - K.mid) < 7.5 || K.t > 7)) { K.state = 'shuffle'; K.t = 0; K.n = 0; this.nextSwap(); }
    } else if (K.state === 'shuffle') {
      K.st += dt;
      const s = K.swap, k = Math.min(1, K.st / s.secs), a = ease(k) * Math.PI;
      const m = (s.ax + s.bx) / 2, r = (s.bx - s.ax) / 2;
      s.a.g.position.set(m - Math.cos(a) * r, s.a.y, Math.sin(a) * 1.05);
      s.b.g.position.set(m + Math.cos(a) * r, s.b.y, -Math.sin(a) * 1.05);
      if (k >= 1) {
        s.a.x = s.bx; s.b.x = s.ax;
        this.play('zap');
        if (++K.n >= K.swaps) { K.state = 'pick'; K.t = 0; } else this.nextSwap();
      }
    } else if (K.state === 'pick') {
      if (K.t > 16) this.escape();
    } else if (K.state === 'bye') {
      K.y += dt * 2; K.x += dt * 7 * (K.x > D.x ? 1 : -1);
      if (K.t > 2.5) this.clearThief();
    }
    if (!K.g) return;
    K.g.position.set(K.x, K.y, K.state === 'hide' ? 0.35 : 0.25);
    for (const p of K.pots ?? []) {
      p.g.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 7));
      if (K.state === 'pick' && !p.open && p.i === K.in && Math.sin(tm * 1.9) > 0.995) p.g.rotation.z = 0.03; else p.g.rotation.z *= 0.9;
    }
    if (H.ending && K.state !== 'bye' && K.state !== 'done') this.escape();
  }

  steal() {
    const H = this.host, D = H.diver, K = this.thief;
    // up to three things, one of each kind first
    const have = this.loot().map(([id, n]) => ({ id, n }));
    while (K.took.length < 3 && have.some((h) => h.n > 0)) for (const h of have) if (h.n > 0 && K.took.length < 3) { h.n--; K.took.push(h.id); }
    for (const id of K.took) { const n = H.haul.get(id) - 1; if (n > 0) H.haul.set(id, n); else H.haul.delete(id); }
    K.g.userData.sack.visible = true;
    // three pots on the sand, a way off (they stood there all along, out of sight)
    const s = K.side, x = clamp(Math.abs(D.x) > 31 ? Math.abs(D.x) - 11.5 : Math.abs(D.x) + 11.5, 21.5, 41) * s;
    K.mid = x;
    K.pots = [-1, 0, 1].map((i) => {
      const g = makePot(), px = x + i * 2.5, y = this.floorY(px) - 0.06;
      g.position.set(px, y, 0);
      H.scene.add(g);
      return { g, x: px, y, i, open: false };
    });
    K.at = Math.floor(H.rand() * 3);
    K.in = K.pots[K.at].i;
    K.tries = this.save.thief >= 2 ? 1 : 2;
    K.swaps = Math.min(8, 3 + this.save.thief);
    K.state = 'run';
    K.t = 0;
    K.ink = 0.15;
    D.vx *= -0.6; D.ch.squash(0.8);
    this.play('trap');
  }

  nextSwap() {
    const K = this.thief, by = [...K.pots].sort((p, q) => p.x - q.x), i = Math.floor(this.host.rand() * 3);
    const [a, b] = i === 2 ? [by[0], by[2]] : [by[i], by[i + 1]];
    const secs = Math.max(0.34, 0.68 - this.save.thief * 0.05) * (i === 2 ? 1.25 : 1) * timingScale(this.host.players[0], this.host.game);
    K.swap = { a, b, ax: a.x, bx: b.x, secs };
    K.st = 0;
  }

  lookIn(pot) {
    const K = this.thief, H = this.host;
    pot.open = true;
    pot.g.scale.set(0.85, 1.25, 0.85);
    H.puffs.burst(new THREE.Vector3(pot.x, pot.y + 1.4, 0.4), 0xffffff, { count: 12, speed: 2, up: 2, size: 0.16, life: 0.8, gravity: 2 });
    if (pot.i === K.in) { K.x = pot.x; K.y = pot.y + 1.9; K.g.visible = true; K.g.scale.setScalar(1.15); return this.caught('df.thief.got'); }
    this.play('bump');
    this.say('df.thief.wrong', null, 1500);
    if (--K.tries <= 0) this.escape();
  }

  /** Caught: everything back, and a little for the trouble. */
  caught(key) {
    const K = this.thief, H = this.host, n = 25 + Math.min(5, this.save.thief) * 5;
    for (const id of K.took) H.bag(id);
    K.took = [];
    K.g.userData.sack.visible = false;
    this.save.thief++;
    this.coins(n);
    this.breathe(15);
    this.did.push('thief');
    H.confetti.burst(new THREE.Vector3(K.x, K.y + 0.6, 0.5), 0, { count: 36, speed: 5, up: 3, life: 1.3, gravity: -3, colors: [0xffb3c4, 0xffd23f, 0xffffff] });
    this.play('fanfare');
    this.say(key, { n }, 2600);
    K.state = 'bye';
    K.t = 0;
    H.game.roster.save();
  }

  escape() {
    const K = this.thief;
    if (K.took.length) { this.say('df.thief.away', null, 2400); this.play('emoteLaugh'); }
    if (K.pots) { const p = K.pots.find((q) => q.i === K.in); K.x = p.x; K.y = p.y + 1.8; K.g.visible = true; K.g.scale.setScalar(1.15); this.puffInk(K.x, K.y); }
    K.state = 'bye';
    K.t = 0;
  }

  clearThief() {
    const K = this.thief;
    K.g.removeFromParent();
    for (const p of K.pots ?? []) p.g.removeFromParent();
    K.g = null; K.pots = null;
    K.state = 'done';
  }

  puffInk(x, y) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x1b1430, transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.55 + (i % 3) * 0.16, 12, 9), mat); m.position.set(Math.cos(i * 2.4) * 0.6, Math.sin(i * 2.4) * 0.5, 0.5 + (i % 2) * 0.2); g.add(m); }
    g.position.set(x, y, 0.2);
    g.scale.setScalar(0.3);
    this.host.scene.add(g);
    this.inks.push({ g, mat, x, y, t: 0 });
    this.play('splat');
  }

  // ---------- the gulper ----------

  buildGulper() {
    const g = makeGulper();
    this.gulper = { g, state: 'sleep', t: 0, x: 2.6, y: -28.6, dir: -1, tickles: 0, open: 0, lid: 1, spin: 0, seen: false, vx: 0, vy: 0, calm: false };
    g.position.set(2.6, -28.6, -0.6);
    this.host.scene.add(g);
  }

  updateGulper(dt) {
    const G = this.gulper, H = this.host, D = H.diver;
    if (!G) return;
    const u = G.g.userData, tm = H.time, down = Math.abs(D.x) < 9 && D.y < DEEP.top + 0.6 && !H.ending;
    G.t += dt;
    let jaw = 0.06 + Math.sin(tm * 1.4) * 0.04, lid = G.state === 'sleep' ? 1 : 0.25, lamp = 0xfff0a0, behind = -0.35;
    const to = (st) => { G.state = st; G.t = 0; };
    const face = () => { if (Math.abs(D.x - G.x) > 0.5) G.dir = Math.sign(D.x - G.x); };
    const scale = timingScale(H.players[0], H.game);
    if (G.calm) {
      // friends now: it drifts about and lights the trench for you
      G.x = Math.sin(tm * 0.35) * 2.6; G.y = -27.6 + Math.sin(tm * 0.6) * 0.8; G.dir = Math.cos(tm * 0.35) > 0 ? 1 : -1;
      lid = 0.05; jaw = 0.12 + Math.max(0, Math.sin(tm * 0.9)) * 0.1; lamp = 0x8ff0c8;
    } else if (G.state === 'sleep') {
      G.y += (-28.6 + Math.sin(tm * 0.9) * 0.2 - G.y) * Math.min(1, dt * 2);
      G.x += ((G.x > 0 ? 2.6 : -2.6) - G.x) * Math.min(1, dt);
      if (Math.random() < dt * 0.8) H.puffs.burst(new THREE.Vector3(G.x + G.dir * 1.4, G.y + 0.2, 0.4), 0xffffff, { count: 2, speed: 0.4, up: 1.6, size: 0.16, life: 1.4, gravity: 2 });
      if (down && Math.hypot(D.x - G.x, D.y - G.y) < 6.4) { to('stalk'); this.play('thud'); }
    } else if (G.state === 'stalk') {
      face();
      // it takes a run-up from the side with room (it swims round behind you to get there)
      const side = Math.abs(D.x) > 1 ? -Math.sign(D.x) : G.x > D.x ? 1 : -1, back = clamp(D.x + side * 6, -DEEP.half + 1.2, DEEP.half - 1.2);
      G.x += clamp(back - G.x, -1, 1) * dt * 4.2;
      behind = -2.6;
      G.y += clamp(D.y - G.y, -1, 1) * dt * 2.4;
      if (G.t > 1.5 - Math.min(0.5, this.save.gulp * 0.08) && (Math.abs(back - G.x) < 0.6 || G.t > 4)) { to('aim'); G.seen = true; this.play('beep'); }
    } else if (G.state === 'aim') {
      face();
      jaw = 0.75; lid = 0; lamp = 0xff5d73;
      const k = (1.15 - Math.min(0.3, this.save.gulp * 0.05)) * scale;
      if (G.t < k * 0.5) { G.ax = D.x; G.ay = D.y; } // (it makes up its mind just before it goes: that is when to move)
      G.x -= G.dir * dt * 0.9;
      if (G.t > k) {
        const d = Math.hypot(G.ax - G.x, G.ay - G.y) || 1, v = 12.5;
        G.vx = ((G.ax - G.x) / d) * v; G.vy = ((G.ay - G.y) / d) * v;
        if (Math.abs(G.vx) < 4) G.vx = 4 * G.dir;
        to('dash'); this.play('whoosh');
      }
    } else if (G.state === 'dash') {
      jaw = 0.95; lid = 0; lamp = 0xff5d73;
      G.x += G.vx * dt; G.y += G.vy * dt;
      if (Math.random() < 0.7) H.puffs.burst(new THREE.Vector3(G.x - G.dir * 1.4, G.y + (Math.random() - 0.5) * 1.6, 0.4), 0xffffff, { count: 2, speed: 1, up: 1, size: 0.16, life: 0.7, gravity: 2 });
      if (down && !(this.eaten > 0) && Math.hypot(D.x - (G.x + G.dir * 0.7), (D.y - G.y) * 1.05) < 1.3) this.gulp();
      const wall = Math.abs(G.x) > DEEP.half || G.y < this.floorY(G.x) + 1.35 || G.y > DEEP.top || G.t > 1.3;
      if (G.state === 'dash' && wall) {
        G.x = clamp(G.x, -DEEP.half, DEEP.half); G.y = clamp(G.y, this.floorY(G.x) + 1.35, DEEP.top);
        to('dizzy'); this.play('thud'); H.shake?.(0.25 * shakeScale());
        H.puffs.burst(new THREE.Vector3(G.x + G.dir * 1.6, G.y, 0.5), 0xc8b8e8, { count: 18, speed: 4, up: 1.5, size: 0.26, life: 0.9, gravity: 1 });
      }
    } else if (G.state === 'dizzy') {
      jaw = 0.3 + Math.sin(tm * 6) * 0.08; lid = 0.6; lamp = 0xffd23f;
      G.y += Math.sin(tm * 3) * dt * 0.3;
      if (G.t > 3.1 * scale) to('stalk');
    } else if (G.state === 'giggle' || G.state === 'burp') {
      jaw = G.state === 'burp' ? 0.9 * Math.max(0, 1 - G.t) : 0.4 + Math.sin(tm * 16) * 0.2; lid = 1;
      if (G.t > 1.3) to(down ? 'stalk' : 'sleep');
    }
    if (!G.calm && !down && !['sleep', 'dash', 'burp', 'giggle'].includes(G.state) && D.y > DEEP.top + 2) to('sleep'); // (it remembers how often you made it laugh)
    // inside it for a moment, then up and out
    if (this.eaten > 0) {
      this.eaten -= dt;
      D.x = G.x; D.y = G.y; D.vx = D.vy = 0;
      D.ch.group.visible = false;
      if (this.eaten <= 0) {
        D.ch.group.visible = true;
        D.x = G.x - Math.sign(G.x || 1) * 2; D.y = G.y + 1.4; D.vy = 9; D.vx = -Math.sign(G.x || 1) * 5; // (spat back toward the middle)
        G.dir = -Math.sign(G.x || 1);
        to('burp');
        this.play('bubble'); this.play('emoteLaugh');
        H.puffs.burst(new THREE.Vector3(D.x, D.y, 0.4), 0xffffff, { count: 30, speed: 5, up: 4, size: 0.24, life: 1.2, gravity: 2 });
        this.say('df.gulp.ate', null, 1600);
      }
    }
    // how it looks
    G.open += (jaw - G.open) * Math.min(1, dt * 11);
    G.lid += (lid - G.lid) * Math.min(1, dt * 9);
    u.jaws[0].rotation.z = G.open * 0.7; u.jaws[1].rotation.z = -G.open * 0.62;
    for (const { lid: l } of u.eyes) { l.rotation.z = -1.5 + G.lid * 1.5; }
    G.yaw = (G.yaw ?? 0) + ((G.dir > 0 ? -0.32 : Math.PI + 0.32) - (G.yaw ?? 0)) * Math.min(1, dt * 8);
    G.g.rotation.y = G.yaw;
    G.g.rotation.z = G.state === 'dizzy' ? Math.sin(tm * 5) * 0.16 : G.state === 'giggle' ? Math.sin(tm * 22) * 0.07 : 0;
    G.z = (G.z ?? behind) + (behind - (G.z ?? behind)) * Math.min(1, dt * 5);
    G.g.position.set(G.x, G.y, G.z);
    u.tail.rotation.y = Math.sin(tm * (G.state === 'dash' ? 26 : 4)) * 0.5;
    u.fins.forEach((f, i) => { f.rotation.x = (i ? -1 : 1) * Math.sin(tm * 3) * 0.3; });
    u.stars.visible = G.state === 'dizzy';
    u.stars.rotation.y = tm * 4;
    u.bulbMat.color.lerp(new THREE.Color(lamp), Math.min(1, dt * 8));
    u.halo.material.color.copy(u.bulbMat.color);
    u.halo.scale.setScalar(1 + (calmOn() ? 0 : Math.sin(tm * 3) * 0.08) + (G.calm ? 0.9 : 0));
  }

  gulp() {
    this.eaten = 0.95;
    this.host.air = Math.max(4, this.host.air - 6);
    this.play('trap');
  }

  /** A bubble net in the face of something: did it work? */
  hitBubble(b) {
    const G = this.gulper, K = this.thief;
    if ((K.state === 'sneak' || (K.state === 'run' && K.t > 0.8)) && Math.hypot(b.x - K.x, b.y - K.y) < 1.35) { this.caught(K.state === 'sneak' ? 'df.thief.foiled' : 'df.thief.got'); return true; }
    if (G && !G.calm && Math.hypot(b.x - G.x, b.y - G.y) < 2.1) {
      if (G.state !== 'dizzy') return true; // (it bounces off)
      G.tickles++;
      G.state = 'giggle'; G.t = 0; G.seen = true;
      this.play('emoteLaugh');
      this.breathe(6);
      if (G.tickles < 3) this.say('df.gulp.tickle', { n: G.tickles }, 1300);
      else this.befriend();
      return true;
    }
    return false;
  }

  befriend() {
    const G = this.gulper, H = this.host, day = Math.floor(now() / 864e5), n = this.save.day === day ? 30 : 100;
    this.save.day = day;
    this.save.gulp++;
    G.calm = true;
    this.coins(n);
    H.bag('pearl');
    H.air = H.airMax;
    this.did.push('gulp');
    H.confetti.burst(new THREE.Vector3(G.x + G.dir * 1.5, G.y, 0.6), 0, { count: 70, speed: 7, up: 5, life: 1.8, gravity: -3, colors: [0xffd23f, 0xffe47a, 0xc9a8ff, 0xffffff] });
    this.play('fanfare');
    this.say('df.gulp.friend', { n }, 3200);
    H.game.roster.save();
  }

  // ---------- air ----------

  breathe(n) { this.host.air = Math.min(this.host.airMax, this.host.air + n); }

  updateAir(dt) {
    const H = this.host, D = H.diver;
    for (const v of this.vents) {
      v.t -= dt;
      const fy = this.floorY(v.x) + 0.1;
      if (v.t < 1.4 && Math.random() < dt * 9 && Math.abs(v.x - D.x) < 14) H.puffs.burst(new THREE.Vector3(v.x + (Math.random() - 0.5) * 0.5, fy, 0.3), 0xffffff, { count: 1, speed: 0.3, up: 2.4, size: 0.12, life: 1.2, gravity: 2 });
      if (v.t > 0) continue;
      v.t = 11 + H.rand() * 5;
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 14), new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.42, depthWrite: false })),
        new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffffff })), mesh(sph(0.09, 8, 6), basic(0xffffff), -0.17, 0.19, 0.36, false));
      H.scene.add(g);
      this.airs.push({ g, x: v.x, y: fy, ph: H.rand() * 6 });
    }
    for (const a of [...this.airs]) {
      a.y += dt * 1.35;
      const x = a.x + Math.sin(H.time * 1.6 + a.ph) * 0.35;
      a.g.position.set(x, a.y, 0.2);
      a.g.scale.setScalar(1 + Math.sin(H.time * 5 + a.ph) * 0.05);
      const got = Math.hypot(D.x - x, D.y - a.y) < 1.05 && !H.ending;
      if (!got && a.y < -0.6) continue;
      if (got) {
        const n = Math.round(Math.min(7, H.airMax - H.air));
        this.breathe(7);
        this.play('bubble');
        if (n > 0) this.host.toasts.push(t('df.air', { n }), 700, { group: 'air' });
      }
      H.puffs.burst(new THREE.Vector3(x, a.y, 0.3), 0xffffff, { count: 8, speed: 2, up: 1, size: 0.14, life: 0.6, gravity: 2 });
      a.g.traverse((o) => { if (o.isMesh && o.material.transparent) o.material.dispose(); });
      a.g.removeFromParent();
      this.airs.splice(this.airs.indexOf(a), 1);
    }
  }

  // ---------- frame ----------

  update(dt) {
    const H = this.host, D = H.diver;
    this.kick = Math.max(0, this.kick - dt);
    if (this.race) this.updateRace(dt);
    else if (this.turtleZ !== undefined) { this.turtleZ += (-3 - this.turtleZ) * Math.min(1, dt); H.turtle.position.z = this.turtleZ; }
    this.updateThief(dt);
    this.updateGulper(dt);
    this.updateAir(dt);
    let thick = false;
    for (const k of [...this.inks]) {
      k.t += dt;
      k.g.scale.setScalar(Math.min(1.35, 0.3 + k.t * 2.4));
      k.g.rotation.z += dt * 0.3;
      k.mat.opacity = 0.72 * clamp((3.4 - k.t) / 1.2, 0, 1);
      if (k.t < 2.8 && Math.hypot(D.x - k.x, D.y - k.y) < 1.5) thick = true;
      if (k.t > 3.4) { k.g.removeFromParent(); k.g.traverse((o) => o.geometry?.dispose()); k.mat.dispose(); this.inks.splice(this.inks.indexOf(k), 1); }
    }
    this.slow += ((thick ? 0.5 : 1) - this.slow) * Math.min(1, dt * 6);
  }

  /** The line under the air bar. */
  hud() {
    const R = this.race;
    if (R && !R.over) return t('df.race.hud', { n: Math.min(RINGS, R.next + 1), all: RINGS });
    const K = this.thief, G = this.gulper;
    if (K.state === 'sneak') return `🐙 ${t('df.thief.come')}`;
    if (K.state === 'run' || K.state === 'hide') return `🐙 ${t(K.state === 'run' ? 'df.thief.took' : 'df.thief.watch', { n: K.took.length })}`;
    if (K.state === 'shuffle') return `🏺 ${t('df.thief.watch')}`;
    if (K.state === 'pick') return `🏺 ${t('df.thief.pick')}`;
    if (G && !G.calm && G.state !== 'sleep') {
      if (G.tickles) return `😂 ${G.tickles}/3`;
      return t(G.state === 'stalk' && !G.seen ? 'df.gulp.wake' : 'df.gulp.tip');
    }
    return '';
  }

  /** What the summary says about it. */
  lines() {
    const out = [];
    if (this.did.includes('race')) out.push(`🐢 ${t('df.sum.race', { n: this.save.race, all: RACE_MAX })}`);
    if (this.did.includes('thief')) out.push(`🐙 ${t('df.sum.thief')}`);
    if (this.did.includes('gulp')) out.push(`😂 ${t('df.sum.gulp')}`);
    return out;
  }
}
