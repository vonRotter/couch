import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { makeTree, makeBush, makeFlower, makeRock, seeded } from '../../core/world.js';
import { timingScale } from '../../core/assist.js';
import { speak, shuffle } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { Finale } from './finale.js';
import { TILE_COLORS, textMaterial } from './common.js';
import { RHYMES, rhymes, wordsLike } from './rimord.js';

// Rimord's master test: the Rhyme Troll's river. He stands on the far bank and shouts a word, and only rafts with a word
// that rhymes carry you. The rafts sway on their ropes, so the right one is not always near: read ahead, wait for it, and
// hop in time; the raft under you sinks slowly. A raft that does not rhyme tips you into the water and is gone.
// Three rivers, each with a new word and more rafts to read. In the third grade the troll changes his word half way.

const S = {
  'river.title': 'Rimelva', 'river.hint': 'Hopp over elva på flåtene! Bare ord som rimer på trollets ord bærer deg.',
  'river.how': 'Pinnen velger flåte (den lyser), og hopp-knappen hopper. Flåten du står på synker sakte!',
  'river.ask': 'Rimer på {w}', 'river.hop': 'hopp!', 'river.no': '{a} rimer ikke på {w}!', 'river.sunk': 'Flåten sank!',
  'river.over': 'Over elva! ✓', 'river.new': 'Nytt ord: {w}!', 'river.lostNo': '{a} rimer ikke på {w}, men det gjør {b}.', 'river.lostSunk': 'Flåten sank. Hopp videre før den er under vann!',
  'river.wait': 'Vent på de andre!',
};
addStrings({ en: S, no: S });

export const RIVER = { time: [150, 125, 100], steps: 3, rows: [[2, 3, 4], [3, 3, 4], [3, 4, 4]], sink: [14, 11.5, 9.5] };
const COLX = [-8.4, -2.8, 2.8, 8.4]; // where the four rafts of a row are tied
const NEAR = 5.4, FAR = -6.2; // the banks' edges
const REACH = 4.4, HOP = 0.42;
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/**
 * The rafts of one river: rows of four { word, ok }, from the near bank. two: how many rhymes a row has. Every rhyme can be
 * hopped on from: the next row has a rhyme tied in the same or the neighbouring column. from: columns to be reached from.
 */
export function makeRiver(word, level, rows, two, from = null) {
  const good = shuffle(wordsLike(word));
  const bad = shuffle(RHYMES[level].flatMap((g) => g.words).filter((w) => w !== word && !rhymes(w, word)));
  // decoys that start or sound a little like the word come first: listening to the end of it is the point
  const near = (w) => (w[0] === word[0] ? 2 : 0) + (w.length === word.length ? 1 : 0) + Math.random() * 2;
  bad.sort((a, b) => near(b) - near(a));
  let gi = 0;
  const out = [];
  for (let r = 0; r < rows; r++) {
    const n = Math.min(two(r), good.length);
    let cols;
    const before = r ? out[r - 1].map((q, c) => (q.ok ? c : -1)).filter((c) => c >= 0) : from;
    do cols = shuffle([0, 1, 2, 3]).slice(0, n); while (Math.max(...cols) - Math.min(...cols) > 2 || (before && !before.every((c) => cols.some((d) => Math.abs(c - d) <= 1)))); // (two rhymes at most two columns apart, so one raft can follow both)
    const used = new Set();
    out.push([0, 1, 2, 3].map((c) => {
      if (cols.includes(c)) return { word: good[gi++ % good.length], ok: true };
      let w;
      do { w = bad.shift(); bad.push(w); } while (used.has(w) || out.some((row) => row.some((q) => q.word === w)) && bad.length > 14);
      used.add(w);
      return { word: w, ok: false };
    }));
  }
  return out;
}

/** The troll's word: one with at least two others that rhyme with it. */
export function trollWord(level, not = []) {
  const all = RHYMES[level].flatMap((g) => g.words);
  const ok = all.filter((w) => wordsLike(w).length >= 2 && !not.some((n) => n === w || rhymes(n, w)));
  return pick(ok);
}

function makeRaft(word, i) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const log = new THREE.Mesh(sharedGeo('rvLog', () => new THREE.CylinderGeometry(0.27, 0.27, 3.9, 10)), toon(k % 2 ? 0xa0704a : 0xb5835a));
    log.rotation.z = Math.PI / 2;
    log.position.set((k % 2) * 0.12, 0, -0.78 + k * 0.52);
    log.castShadow = true;
    g.add(log);
  }
  for (const s of [-1, 1]) { const rope = new THREE.Mesh(sharedGeo('rvRope', () => new THREE.BoxGeometry(0.14, 0.16, 2.2)), toon(COLORS.icing)); rope.position.set(s * 1.55, 0.24, 0); g.add(rope); }
  const plate = new THREE.Mesh(sharedGeo('rvPlate', () => new THREE.BoxGeometry(3.1, 0.12, 1.45)), toon(TILE_COLORS[i % TILE_COLORS.length]));
  plate.position.y = 0.3;
  const face = new THREE.Mesh(sharedGeo('rvFace', () => new THREE.PlaneGeometry(3, 1.4)), textMaterial([word], { w: 512, h: 240 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.375;
  g.add(plate, face);
  return g;
}

export class RaftRiver extends Finale {
  static key = 'rimord';

  constructor(mix) {
    super(mix, { time: RIVER.time });
    this.steps = RIVER.steps;
    this.rows = [];
    this.words = [];
    this.splashes = [];
    this.build();
    for (const e of this.ents) {
      const ring = new THREE.Mesh(sharedGeo('rvMark', () => new THREE.BoxGeometry(4.5, 0.1, 2.7)), toon(e.p.color));
      const inner = new THREE.Mesh(sharedGeo('rvMarkIn', () => new THREE.BoxGeometry(4.15, 0.11, 2.35)), toon(COLORS.white));
      inner.position.y = 0.01;
      e.mark = new THREE.Group();
      e.mark.add(ring, inner);
      e.mark.visible = false;
      this.group.add(e.mark);
      e.row = -1;
      e.aim = 0;
    }
  }

  get title() { return t('river.title'); }
  get hint() { return t('river.hint'); }
  howto() { return `<div class="edu-word" style="margin:8px 0">SOL → STOL → FIOL</div><div class="party-hint" style="margin-top:4px">${esc(t('river.how'))}</div>`; }

  build() {
    const g = this.group;
    const plane = (w, d, c, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), toon(c)); m.position.set(0, y - 0.3, z); m.receiveShadow = true; g.add(m); return m; };
    plane(90, NEAR - FAR + 2, 0x4bb8ea, -0.12, (NEAR + FAR) / 2);
    this.stripes = [];
    const rand = seeded(61);
    for (let i = 0; i < 22; i++) {
      const s = new THREE.Mesh(sharedGeo('rvStripe', () => new THREE.PlaneGeometry(2.4, 0.12)), toon(0x9fe3ff, { transparent: true, opacity: 0.7 }));
      s.rotation.x = -Math.PI / 2;
      s.position.set((rand() - 0.5) * 40, -0.1, FAR + 0.6 + rand() * (NEAR - FAR - 1.2));
      g.add(s);
      this.stripes.push(s);
    }
    plane(90, 14, COLORS.grass, 0.3, NEAR + 7);
    plane(90, 40, COLORS.grass, 0.3, FAR - 20);
    plane(90, 0.6, COLORS.sand, 0.12, NEAR + 0.1);
    plane(90, 0.6, COLORS.sand, 0.12, FAR - 0.1);
    for (let i = 0; i < 20; i++) { const tr = makeTree(rand, 1.2 + rand() * 0.7); tr.position.set(-26 + i * 2.8 + rand(), 0.3, FAR - 6 - rand() * 7); g.add(tr); }
    for (let i = 0; i < 9; i++) { const b = makeBush(rand, 0.9 + rand() * 0.4); b.position.set((i % 2 ? 1 : -1) * (6 + rand() * 11), 0.3, FAR - 3 - rand() * 2); g.add(b); }
    for (let i = 0; i < 26; i++) { const f = makeFlower(rand); f.position.set((rand() - 0.5) * 36, 0.3, i % 2 ? NEAR + 0.7 + rand() * 2.4 : FAR - 0.8 - rand() * 2); g.add(f); }
    for (let i = 0; i < 8; i++) { const r = makeRock(rand, 0.5 + rand() * 0.4); r.position.set((i % 2 ? 1 : -1) * (13.4 + rand() * 4), -0.1, FAR + 1 + rand() * (NEAR - FAR - 2)); g.add(r); }
    // the Rhyme Troll with his sign
    const tr = (this.troll = new THREE.Group());
    const body = makeGrumble(0x5fae57);
    body.scale.setScalar(3.1);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; const h = new THREE.Mesh(sharedGeo('rvHair', () => new THREE.ConeGeometry(0.07, 0.34, 5)), toon(i % 2 ? 0x2f7d3b : 0x8fd05f)); h.position.set(Math.cos(a) * 0.2, 0.96, Math.sin(a) * 0.16); h.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); body.add(h); }
    const nose = new THREE.Mesh(sharedGeo('rvNose', () => new THREE.SphereGeometry(0.1, 10, 8)), toon(0x86c96a));
    nose.scale.set(1, 1, 1.9);
    nose.position.set(0, 0.42, 0.5);
    body.add(nose);
    this.trollBody = body;
    const sign = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 8), toon(COLORS.trunk));
    post.position.y = -1.3;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.9, 0.2), toon(0xffe47a));
    const edge = new THREE.Mesh(new THREE.BoxGeometry(5.9, 2.2, 0.14), toon(COLORS.white));
    edge.position.z = -0.05;
    this.signFace = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.8), textMaterial(['?']));
    this.signFace.position.z = 0.12;
    sign.add(post, edge, plate, this.signFace);
    sign.position.set(4.7, 2.4, 0.4);
    sign.rotation.x = -0.4;
    this.sign = sign;
    tr.add(body, sign);
    tr.position.set(-2.4, 0.3, FAR - 1.9);
    g.add(tr);
  }

  frame() {
    super.frame();
    const p = this.camera.position;
    this.camera.position.set(0, p.y * 1.04, p.z * 1.0);
    this.camera.lookAt(0, 0, 0.7);
  }

  prepare() { this.next(); }
  start() { this.started = true; speak(this.word); }

  next() {
    this.level = this.levelKey(this.turn);
    this.word = trollWord(this.level, this.words);
    this.words.push(this.word);
    this.halfway = false;
    this.layRafts();
    this.ents.forEach((e, i) => { e.row = -1; e.raft = null; e.hop = null; e.over = false; e.x = (i - (this.ents.length - 1) / 2) * 1.7; e.z = NEAR + 1.1; e.y = 0.3; e.dirX = 0; e.dirZ = -1; e.t = 0; });
    if (this.started) speak(this.word);
  }

  layRafts() {
    for (const row of this.rows) for (const q of row) this.group.remove(q.m);
    const n = RIVER.rows[this.grade - 1][this.step], one = this.step + this.grade;
    this.showWord();
    const plan = makeRiver(this.word, this.level, n, (r) => (r === 0 || one < 2 ? 2 : 1));
    this.rows = plan.map((row, r) => {
      const z = n === 2 ? 2.4 - r * 5.2 : NEAR - 1.75 - r * ((NEAR - FAR - 3.5) / (n - 1));
      // neighbouring rows sway against each other, so a raft in the next column comes near once in every sway
      const amp = 1.6 + 0.2 * this.step + 0.2 * this.grade, w = 0.8 + 0.06 * this.step + 0.06 * this.grade;
      return row.map((q, c) => {
        const m = makeRaft(q.word, r * 4 + c + this.step);
        m.position.set(COLX[c], -0.8, z);
        this.group.add(m);
        return { ...q, r, m, x0: COLX[c], z, amp, w, ph: r * Math.PI, gone: false, x: COLX[c], tilt: 0 };
      });
    });
  }

  showWord() { this.signFace.material = textMaterial([this.word], { w: 768, h: 256 }); }

  get sinkTime() { return RIVER.sink[this.grade - 1] * timingScale(); }

  /** The raft e would hop to: the nearest one in the next row to where the stick points, within reach. */
  target(e) {
    const row = this.rows[e.row + 1];
    if (!row) return null;
    const at = e.x + e.aim * 4.6;
    let best = null;
    for (const q of row) { if (q.gone || Math.abs(q.x - e.x) > REACH) continue; const d = Math.abs(q.x - at); if (!best || d < best.d) best = { q, d }; }
    return best?.q || null;
  }

  land(e, q) {
    if (!rhymes(q.word, this.word)) {
      this.why = t('river.lostNo', { a: q.word, w: this.word, b: this.rows[q.r].find((o) => rhymes(o.word, this.word))?.word || wordsLike(this.word)[0] });
      this.fall(e, q, t('river.no', { a: q.word, w: this.word }), this.why);
      return;
    }
    e.row = q.r;
    e.raft = q;
    e.t = 0;
    this.game.audio.play('land');
    this.game.audio.play('coin');
    speak(q.word);
    e.ch.squash(0.75);
    // the third grade: the troll changes his mind half way, once in a river (when everybody stands in the same row)
    if (this.grade >= 3 && !this.halfway && this.step > 0 && q.r > 0 && q.r < this.rows.length - 1 && this.ents.every((o) => o.row === q.r && !o.hop)) this.change(q.r + 1);
  }

  /** A new word from row `at` on. */
  change(at) {
    this.halfway = true;
    const word = trollWord(this.level, this.words);
    this.words.push(word);
    this.word = word;
    this.showWord();
    speak(word);
    this.game.audio.play('beep');
    this.game.ui.toast(t('river.new', { w: word }), 2200);
    const from = [...new Set(this.ents.map((e) => this.rows[e.row].indexOf(e.raft)))];
    const two = makeRiver(word, this.level, this.rows.length - at, () => 2, Math.max(...from) - Math.min(...from) > 2 ? null : from);
    // the rows ahead get new words
    this.rows.slice(at).forEach((row, i) => row.forEach((q, c) => {
      this.group.remove(q.m);
      const m = makeRaft(two[i][c].word, c + i);
      m.position.set(q.x, -0.8, q.z);
      this.group.add(m);
      Object.assign(q, two[i][c], { m, gone: false });
    }));
  }

  fall(e, q, text, why) {
    q.gone = q !== e.raft; // a wrong raft is gone; the one that sank under you comes up again
    q.tip = 1;
    const at = new THREE.Vector3(q.x, 0.2, q.z);
    this.game.audio.play('splat');
    this.mix.puffs.burst(at, 0xd8f6ff, { count: 16, size: 0.4, life: 0.6, speed: 4 });
    this.say(e, esc(text), 2.2);
    const last = this.wrong(why);
    e.wet = last ? 9 : 0.9;
    e.fallX = q.x;
    e.fallZ = q.z;
    e.hop = null;
  }

  dry(e) {
    // back where the hop started, with a fresh raft under you
    if (!e.raft) { e.row = -1; e.z = NEAR + 1.1; e.y = 0.3; } else e.t = 0;
    e.ch.squash(0.6);
    this.game.audio.play('boing');
  }

  updateEnt(e, dt, go) {
    const inp = this.input(e.p);
    if (e.wet > 0) {
      e.wet -= dt;
      e.x = e.fallX; e.z = e.fallZ; e.y = -0.4 - (1 - Math.max(0, e.wet)) * 0.8;
      if (e.wet <= 0) this.dry(e);
      return;
    }
    if (e.hop) {
      e.hop.t += dt / HOP;
      const k = Math.min(1, e.hop.t), q = e.hop.q, tx = q ? q.x : e.hop.x, tz = q ? q.z : FAR - 0.9;
      e.x = THREE.MathUtils.lerp(e.hop.x, tx, k);
      e.z = THREE.MathUtils.lerp(e.hop.z, tz, k);
      e.y = 0.35 + Math.sin(k * Math.PI) * 1.3;
      e.dirX = tx - e.hop.x; e.dirZ = tz - e.hop.z;
      if (k < 1) return;
      e.hop = null;
      if (q) { this.land(e, q); return; }
      e.over = true; e.raft = null; e.y = 0.3;
      this.game.audio.play('star');
      if (this.ents.every((o) => o.over)) this.crossed();
      else this.say(e, t('river.wait'), 2, '#16a46a');
      return;
    }
    if (e.over) return;
    const go2 = go && !this.pause;
    if (e.row < 0) {
      const ix = go2 ? inp.x : 0;
      e.vx += THREE.MathUtils.clamp(ix * 6.2 - e.vx, -45 * dt, 45 * dt);
      e.x = THREE.MathUtils.clamp(e.x + e.vx * dt, -11, 11);
      if (Math.abs(ix) > 0.2) { e.dirX = ix; e.dirZ = -0.3; } else { e.dirX = 0; e.dirZ = -1; }
      e.aim = 0;
    } else {
      e.x = e.raft.x; e.z = e.raft.z; e.y = e.raft.m.position.y + 0.38; e.vx = 0;
      if (Math.abs(inp.x) > 0.35) e.aim = Math.sign(inp.x); else if (inp.y > 0.5) e.aim = 0;
      e.dirX = e.aim * 0.8; e.dirZ = -1;
      if (go2) e.t += dt;
      if (e.t > this.sinkTime) {
        this.fall(e, e.raft, t('river.sunk'), t('river.lostSunk'));
        return;
      }
    }
    if (!go2 || !inp.aPressed) return;
    if (e.row === this.rows.length - 1) { e.hop = { t: 0, x: e.x, z: e.z, q: null }; this.game.audio.play('jump'); return; }
    const q = this.target(e);
    if (!q) { this.game.audio.play('bump'); return; }
    e.hop = { t: 0, x: e.x, z: e.z, q };
    e.aim = 0;
    e.ch.squash(1.25);
    this.game.audio.play('jump');
  }

  crossed() {
    this.flash = t('river.over');
    this.pause = 2;
    this.right(0, FAR - 1);
    this.hopT = 1.4;
    if (!this.won) this.later(1.9, () => { if (this.live) this.next(); });
  }

  update(dt, playing) {
    this.tick(dt, playing);
    const go = playing && this.live;
    this.pause = Math.max(0, (this.pause || 0) - dt);
    const rides = new Map();
    for (const e of this.ents) if (e.raft && !e.hop) rides.set(e.raft, Math.max(rides.get(e.raft) || 0, e.t / this.sinkTime));
    for (const row of this.rows) for (const q of row) {
      q.x = q.x0 + Math.sin(this.time * q.w + q.ph) * q.amp;
      q.tip = Math.max(0, (q.tip || 0) - dt * 1.4);
      const ride = rides.get(q) || 0;
      const y = q.gone ? -1.6 : 0.02 + Math.sin(this.time * 2 + q.x0) * 0.04 - ride * ride * 0.75;
      q.m.position.set(q.x, THREE.MathUtils.lerp(q.m.position.y, y, Math.min(1, dt * 5)), q.z);
      q.m.rotation.z = q.tip * 0.9 + (ride > 0.6 ? Math.sin(this.time * 9) * 0.04 : 0);
      if (ride > 0.6 && Math.random() < dt * 7) this.mix.puffs.burst(new THREE.Vector3(q.x + (Math.random() - 0.5) * 3.4, 0.1, q.z + 0.9), 0xe8fbff, { count: 1, size: 0.25, life: 0.5, speed: 0.5, up: 1 });
    }
    for (const e of this.ents) {
      this.updateEnt(e, dt, go);
      const q = go && !e.hop && !e.over && !(e.wet > 0) && !this.pause ? this.target(e) : null;
      e.mark.visible = !!q;
      // playing alone, the raft you point at is read aloud once it has stayed the same for a moment (for those who can not read yet)
      if (q !== e.heard && this.ents.length === 1) { e.heardT = q === e.maybe ? (e.heardT || 0) + dt : 0; e.maybe = q; if (q && e.heardT > 0.5) { e.heard = q; speak(q.word); } }
      if (q) { e.mark.position.set(q.x, q.m.position.y - 0.16, q.z); }
      e.ch.face(e.dirX, e.dirZ);
      const cheer = e.over || this.won ? Math.abs(Math.sin(this.time * 7 + e.i)) * 0.6 : 0;
      e.ch.group.position.set(e.x, e.y + cheer, e.z);
      e.ch.update(dt, { moving: Math.min(1, Math.abs(e.vx) / 6.2), grounded: !e.hop && !cheer, vy: e.hop ? (0.5 - e.hop.t) * 10 : 0 });
    }
    for (const s of this.stripes) { s.position.x += dt * 1.1; if (s.position.x > 21) s.position.x -= 42; }
    this.hopT = Math.max(0, (this.hopT || 0) - dt);
    this.trollBody.position.y = this.hopT > 0 || this.won ? Math.abs(Math.sin(this.time * 8)) * 0.7 : 0;
    this.trollBody.rotation.y = 0.15 + Math.sin(this.time * 1.4) * 0.12;
    this.sign.rotation.z = Math.sin(this.time * 1.7) * 0.03;
    if (this.quiet || !this.word) return;
    this.labelsNow(dt);
    this.hearted(esc(t('river.ask', { w: '' })), `<div class="edu-word math">${esc(this.pause > 0 && this.flash ? this.flash : this.word)}</div>`, this.pause > 0);
  }

  tag(e) {
    if (e.hop || e.over || e.wet > 0 || e.row < 0) return '';
    const u = 1 - e.t / this.sinkTime;
    return `<span class="fin-sink ${u < 0.4 ? 'low' : ''}"><i style="width:${Math.max(0, Math.round(u * 20) * 5)}%"></i></span>`;
  }
}
