import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { timingScale } from '../../core/assist.js';
import { COLORS, PLAYER_COLORS, toon, sharedGeo } from '../../core/palette.js';
import { LEVELS, speak, shuffle } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { WORDS } from '../edu-words.js';

// Bokstavballonger's extras: the crow that pops balloons on its way through (jump on it: a golden balloon that fits any
// gap), and the last act, the word airship: three crates, each held by one whole word that everybody spells together.
// A finished word drops its crate, and presents rain down.

const S = {
  'ship.crow': 'Kråka sprekker ballonger! Hopp på den!',
  'ship.joker': 'Gullballong! Den passer overalt',
  'ship.come': 'Ordskipet! Stav hele ordet sammen, så slipper det en kasse!',
  'ship.head': 'Alle sammen · kasse {n} av 3',
  'ship.won': 'Alle kassene er tømt!',
};
addStrings({ en: S, no: S });

/** The clock: a start, and time for every letter of each new word (long words get longer). */
const START = 12, PER_LETTER = 3.6;
const GIFT_COLORS = PLAYER_COLORS.map((c) => c.hex);

// ---------- the crow ----------

function makeCrow() {
  const g = new THREE.Group();
  const m = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, toon(c)); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const sph = (r) => sharedGeo(`wsSph${r}`, () => new THREE.SphereGeometry(r, 14, 10));
  m(sph(0.42), 0x3a3350, 0, 0, 0).scale.set(1.25, 0.95, 1);
  m(sph(0.27), 0x3a3350, 0.46, 0.26, 0);
  const beak = m(sharedGeo('wsBeak', () => new THREE.ConeGeometry(0.11, 0.36, 8)), 0xffa630, 0.82, 0.22, 0);
  beak.rotation.z = -Math.PI / 2;
  m(sph(0.09), 0xffffff, 0.55, 0.34, 0.2);
  m(sph(0.045), COLORS.ink, 0.6, 0.35, 0.27);
  const tail = m(sharedGeo('wsTail', () => new THREE.BoxGeometry(0.42, 0.08, 0.34)), 0x2b2340, -0.62, 0.06, 0);
  tail.rotation.z = 0.25;
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(-0.02, 0.14, s * 0.3);
    const f = new THREE.Mesh(sharedGeo('wsWing', () => new THREE.BoxGeometry(0.5, 0.07, 0.75).translate(0, 0, 0.36)), toon(0x4a4468));
    if (s < 0) f.rotation.y = Math.PI;
    w.add(f);
    g.add(w);
    return { w, s };
  });
  g.userData.wings = wings;
  g.scale.setScalar(1.25);
  return g;
}

export class Crow {
  constructor(scene) {
    this.s = scene;
    this.wait = 13;
    this.on = false;
    this.visits = 0;
    this.g = makeCrow();
    this.g.visible = false;
    scene.scene.add(this.g);
    this.time = 0;
  }

  stop() { this.on = false; this.g.visible = false; this.wait = Infinity; }

  enter() {
    const s = this.s;
    this.on = true;
    this.fall = 0;
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.x = -this.dir * (s.HALF_W + 2.5);
    this.base = s.LANES[1 + Math.floor(Math.random() * 2)] - 0.4;
    this.y = this.base;
    this.g.visible = true;
    this.visits++;
    s.game.audio.play('emoteLaugh');
    if (this.visits === 1) s.game.ui.toast(t('ship.crow'), 2600);
  }

  update(dt, playing) {
    const s = this.s;
    this.time += dt;
    if (!this.on) {
      if (playing) this.wait -= dt;
      if (this.wait <= 0) this.enter();
      return;
    }
    if (this.fall > 0) { // bonked: it tumbles out of the sky
      this.fall += dt;
      this.y -= dt * (4 + this.fall * 12);
      this.g.rotation.z += dt * 9;
    } else {
      this.x += this.dir * 3.9 * dt;
      this.y = this.base + Math.sin(this.time * 1.8) * 0.7;
      this.g.rotation.z = Math.cos(this.time * 1.8) * 0.12 * this.dir;
      if (playing) {
        for (const b of s.balloons) {
          if (b.joker || b.popped || Math.hypot(b.x - this.x - this.dir * 0.8, b.y - this.y) > 0.95) continue;
          b.popped = true;
          s.scene.remove(b.mesh);
          s.game.audio.play('pop');
          s.confetti.burst(new THREE.Vector3(b.x, b.y, 0.5), 0, { count: 8, speed: 4, colors: [COLORS.white, 0x3a3350] });
        }
        for (const e of s.ents) {
          const dx = e.body.x - this.x, dy = e.body.y - this.y;
          if (Math.abs(dx) > 0.95 || dy > 0.75 || dy < -1.3) continue;
          if (e.body.vy < 0 && dy > -0.35) { // from above
            this.fall = 0.01;
            e.body.vy = 12;
            e.ch.squash(1.35);
            s.game.audio.play('boing');
            s.confetti.burst(new THREE.Vector3(this.x, this.y, 0.5), 0, { count: 20, speed: 5, colors: [0x3a3350, 0x4a4468, COLORS.gold] });
            s.spawnJoker(THREE.MathUtils.clamp(this.x, -s.HALF_W + 3, s.HALF_W - 3), this.y);
            s.game.ui.toast(t('ship.joker'), 1800);
          } else if (e.hurtT <= 0) {
            e.hurtT = 0.45;
            e.body.vx = Math.sign(dx || -this.dir) * 7;
            e.body.vy = 5;
            s.game.audio.play('bump');
          }
          break;
        }
      }
    }
    if (this.y < -4 || Math.abs(this.x) > s.HALF_W + 3) { this.on = false; this.g.visible = false; this.wait = 12 + Math.random() * 8; return; }
    this.g.position.set(this.x, this.y, 0.7);
    this.g.scale.x = 1.25 * this.dir;
    for (const { w, s: side } of this.g.userData.wings) w.rotation.x = side * (this.fall > 0 ? 1.2 : Math.sin(this.time * 13) * 0.75);
  }
}

// ---------- the airship ----------

function makeShip() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(sharedGeo('wsHull', () => new THREE.SphereGeometry(1, 28, 18)), toon(0xff8c42));
  hull.scale.set(5.2, 1.75, 1.75);
  hull.castShadow = true;
  g.add(hull);
  for (const [x, r] of [[-3, 1.45], [0, 1.78], [3, 1.45]]) {
    const band = new THREE.Mesh(sharedGeo(`wsBand${r}`, () => new THREE.TorusGeometry(r, 0.1, 8, 32)), toon(0xfff3dc));
    band.position.x = x;
    band.rotation.y = Math.PI / 2;
    g.add(band);
  }
  for (const [y, z, rx] of [[0.95, 0, 0], [-0.95, 0, 0], [0, 0.95, Math.PI / 2]]) {
    const fin = new THREE.Mesh(sharedGeo('wsFin', () => new RoundedBoxGeometry(1.5, 1.1, 0.16, 2, 0.07)), toon(0x4c8bd6));
    fin.position.set(-4.9, y, z);
    fin.rotation.x = rx;
    g.add(fin);
  }
  const prop = new THREE.Group();
  prop.position.set(-5.5, 0, 0);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(sharedGeo('wsProp', () => new THREE.BoxGeometry(0.06, 1.5, 0.24)), toon(0xffe47a)); b.rotation.x = (i * Math.PI) / 3; prop.add(b); }
  const cabin = new THREE.Mesh(sharedGeo('wsCabin', () => new RoundedBoxGeometry(5, 0.8, 1.2, 3, 0.2)), toon(COLORS.trunk));
  cabin.position.y = -2.05;
  g.add(prop, cabin);
  for (let i = -2; i <= 2; i++) {
    const w = new THREE.Mesh(sharedGeo('wsWin', () => new THREE.CircleGeometry(0.22, 16)), toon(0xffe47a, { emissive: 0x554400 }));
    w.position.set(i * 0.95, -2.0, 0.61);
    g.add(w);
  }
  g.userData.prop = prop;
  return g;
}

function makeCrate(color) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(sharedGeo('wsCrate', () => new RoundedBoxGeometry(1.15, 1.0, 1.0, 2, 0.08)), toon(color));
  b.castShadow = true;
  const r1 = new THREE.Mesh(sharedGeo('wsRib', () => new THREE.BoxGeometry(0.22, 1.03, 1.03)), toon(COLORS.white));
  const r2 = new THREE.Mesh(sharedGeo('wsRib2', () => new THREE.BoxGeometry(1.18, 0.22, 1.03)), toon(COLORS.white));
  const rope = new THREE.Mesh(sharedGeo('wsRope', () => new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6)), toon(COLORS.ink));
  rope.position.y = 0.85;
  g.add(b, r1, r2, rope);
  return g;
}

export class WordShip {
  constructor(scene) {
    this.s = scene;
    this.done = 0;
    this.won = false;
    this.time = 0;
    this.gifts = [];
    this.falling = [];
    this.wordT = 0;
    this.used = new Set();
    this.g = makeShip();
    this.x = -30;
    this.crates = [0xff5d73, 0x4cc9f0, 0x3ddc97].map((c, i) => { const k = makeCrate(c); k.position.set((i - 1) * 1.55, -3.55, 0); this.g.add(k); return k; });
    this.g.position.set(this.x, scene.TOP - 2.7, -2.6);
    scene.scene.add(this.g);
    scene.game.ui.toast(t('ship.come'), 3400);
    scene.game.audio.play('go');
    scene.timeLeft = START * timingScale();
    this.next();
  }

  head() { return t('ship.head', { n: Math.min(3, this.done + 1) }); }

  /** A whole word, every letter hidden, from one player's level in turn. */
  next() {
    const s = this.s, e = s.ents[this.done % s.ents.length];
    const lv = LEVELS[e.p.eduLevel ?? 0].key;
    const [word, clue] = shuffle(WORDS[lv].filter(([w]) => !this.used.has(w) && !s.ents.some((o) => o.word?.word === w)))[0];
    this.used.add(word);
    this.word = { word, clue, letters: word.split(''), open: new Set([...word].map((_, i) => i)) };
    for (const o of s.ents) { o.word = this.word; o.doneT = 0; }
    s.timeLeft += PER_LETTER * word.length * timingScale();
  }

  assign(e) { e.word = this.word; e.doneT = 0; }

  /** Somebody popped the right letter. */
  filled(e) {
    const s = this.s;
    if (this.word.open.size > 0) return;
    e.words++;
    s.teamWords++;
    this.done++;
    for (const o of s.ents) o.doneT = 99; // everyone waits for the next word
    s.game.audio.play('star');
    s.game.audio.play('fanfare');
    speak(this.word.word);
    const crate = this.crates[this.done - 1];
    const p = crate.getWorldPosition(new THREE.Vector3());
    crate.removeFromParent();
    crate.position.copy(p);
    s.scene.add(crate);
    this.falling.push({ mesh: crate, vy: 0 });
    if (this.done >= 3) {
      this.won = true;
      s.game.ui.toast(t('ship.won'), 2600);
      s.later(7, () => { if (s.state === 'play') s.end(); });
    } else this.wordT = 1.8;
  }

  /** The crate bursts: presents for everyone to catch. */
  burst(x, y) {
    const s = this.s, n = this.won ? 16 : 9;
    s.game.audio.play('break');
    s.confetti.burst(new THREE.Vector3(x, y, 0.5), 0, { count: 50, speed: 8, up: 4, colors: GIFT_COLORS });
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      const c = GIFT_COLORS[i % GIFT_COLORS.length];
      g.add(new THREE.Mesh(sharedGeo('wsGift', () => new RoundedBoxGeometry(0.55, 0.5, 0.55, 2, 0.06)), toon(c)),
        new THREE.Mesh(sharedGeo('wsGiftR', () => new THREE.BoxGeometry(0.12, 0.52, 0.57)), toon(COLORS.white)),
        new THREE.Mesh(sharedGeo('wsGiftR2', () => new THREE.BoxGeometry(0.57, 0.52, 0.12)), toon(COLORS.white)));
      s.scene.add(g);
      this.gifts.push({ g, x, y, vx: (Math.random() - 0.5) * 17, vy: 3 + Math.random() * 6, t: 9, spin: (Math.random() - 0.5) * 6 });
    }
  }

  update(dt, playing) {
    const s = this.s;
    this.time += dt;
    this.x += ((this.won ? 40 : 0) - this.x) * Math.min(1, dt * (this.won ? 0.35 : 0.9));
    this.g.position.set(this.x + Math.sin(this.time * 0.6) * 0.8, s.TOP - 2.7 + Math.sin(this.time * 0.9) * 0.25, -2.6);
    this.g.rotation.z = Math.sin(this.time * 0.9) * 0.02;
    this.g.userData.prop.rotation.x += dt * 12;
    this.crates.forEach((c, i) => { if (c.parent === this.g) c.rotation.z = Math.sin(this.time * 2 + i) * 0.08; });
    if (this.wordT > 0 && playing) { this.wordT -= dt; if (this.wordT <= 0) this.next(); }
    for (const f of [...this.falling]) {
      f.vy += 16 * dt;
      f.mesh.position.y -= f.vy * dt;
      f.mesh.position.z = Math.min(0.4, f.mesh.position.z + dt * 4);
      if (f.mesh.position.y < 6) { this.burst(f.mesh.position.x, f.mesh.position.y); f.mesh.removeFromParent(); this.falling = this.falling.filter((o) => o !== f); }
    }
    this.gifts = this.gifts.filter((q) => {
      q.t -= dt;
      q.vy -= 9 * dt;
      if (q.vy < -3.4) q.vy = -3.4; // they float down
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= Math.max(0, 1 - 0.7 * dt);
      if (Math.abs(q.x) > s.HALF_W - 0.4) { q.x = Math.sign(q.x) * (s.HALF_W - 0.4); q.vx *= -0.6; }
      if (q.y < 0.3) { q.y = 0.3; q.vx *= Math.max(0, 1 - 6 * dt); }
      q.g.position.set(q.x, q.y, 0.7);
      q.g.rotation.y += q.spin * dt;
      q.g.scale.setScalar(Math.min(1, q.t * 2));
      let got = false;
      if (playing) for (const e of s.ents) if (Math.hypot(e.body.x - q.x, e.body.y + 0.6 - q.y) < 1) { e.gifts++; got = true; s.game.audio.play('coin'); e.ch.squash(1.15); s.confetti.burst(new THREE.Vector3(q.x, q.y, 0.7), 0, { count: 8, speed: 3, colors: GIFT_COLORS }); break; }
      if (got || q.t <= 0) { q.g.removeFromParent(); return false; }
      return true;
    });
  }
}
