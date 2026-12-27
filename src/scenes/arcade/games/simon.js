import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { M, SPH, CYL, CONE, BOX, TOR, toon, sharedGeo } from './util.js';
import { SimonFinale } from './simonfinale.js';

// Echo Bells (a "repeat after me" memory game): four bells ring a little tune, then you ring the same bells in
// the same order. Every time you get it right the tune grows by one note. Teaches remembering a sequence. Each
// bell has its own colour, shape on top, place (up, right, down, left) and note, so it can be followed by
// colour, by shape, by place or by ear. Push the stick (or an arrow key) toward a bell, or click it. Three
// hearts: a wrong bell costs one and the tune plays again. Help me play: forgiving timing plays the tune slower
// and waits longer; "Reduce flashing" makes the bells glow softly instead of lighting up. Puzzle: repeat a
// tune of N notes.
// Every third round from six notes on has a twist, told before it: ring the tune from its end, bells that trade
// places after the tune (colour, shape, and sound go with the bell; the stick goes by place), or a quick tune.
// A twist done gives a lost heart back.
// A tune of eight notes wakes the mountain between the bells: the last act (simonfinale.js), won or lost.
const TWISTS = ['back', 'move', 'quick'];

export const BELLS = [
  { id: 'up', x: 0, z: -2.3, color: 0xffc93c, emissive: 0x806010, note: 79, mark: 'sun' },
  { id: 'right', x: 2.3, z: 0, color: 0x3ddc97, emissive: 0x106a40, note: 76, mark: 'leaf' },
  { id: 'down', x: 0, z: 2.3, color: 0x4cc9f0, emissive: 0x105a80, note: 67, mark: 'drop' },
  { id: 'left', x: -2.3, z: 0, color: 0xff5d73, emissive: 0x801030, note: 72, mark: 'heart' },
];

// a bell: a wide lip, a waist, and a round shoulder
const BELL = () => sharedGeo('arc-bell', () => new THREE.LatheGeometry([[0.86, 0.04], [1.0, 0], [1.02, 0.1], [0.9, 0.26], [0.76, 0.48], [0.7, 0.8], [0.62, 1.04], [0.44, 1.22], [0.2, 1.3], [0, 1.31]].map(([x, y]) => new THREE.Vector2(x, y)), 32));

function mark(kind) {
  const g = new THREE.Group();
  if (kind === 'sun') { g.add(M(SPH(0.22, 12, 8), 0xffffff)); for (let i = 0; i < 6; i++) { const r = M(CONE(0.07, 0.18, 4), 0xffffff, Math.cos(i * 1.05) * 0.33, 0, Math.sin(i * 1.05) * 0.33); r.rotation.z = -Math.PI / 2; r.rotation.y = -i * 1.05; g.add(r); } }
  else if (kind === 'leaf') { const l = M(SPH(0.3, 14, 10), 0xffffff); l.scale.set(0.62, 0.4, 1.15); g.add(l, M(BOX(0.07, 0.08, 0.3), 0xffffff, 0, 0, 0.4)); g.rotation.y = -0.6; }
  else if (kind === 'drop') { g.add(M(SPH(0.24, 14, 10), 0xffffff, 0, 0, 0.1), M(CONE(0.21, 0.42, 14), 0xffffff, 0, 0, -0.2).rotateX(-Math.PI / 2)); g.scale.y = 0.5; }
  else { g.add(M(SPH(0.18, 12, 8), 0xffffff, -0.14, 0, -0.08), M(SPH(0.18, 12, 8), 0xffffff, 0.14, 0, -0.08), M(CONE(0.27, 0.36, 14), 0xffffff, 0, 0, 0.16).rotateX(Math.PI / 2)); g.scale.y = 0.5; }
  return g;
}

export class SimonGame {
  constructor(kit) {
    this.kit = kit;
    this.goal = kit.puzzle?.goal?.notes || 0;
    this.w = 7.4; this.h = 7.4;
    const root = kit.root;
    this.tour = this.goal ? 0 : kit.tour || 0;
    this.score = 0;
    this.buildPlace(root);
    this.bells = BELLS.map((b) => {
      const g = new THREE.Group();
      g.add(M(CYL(1.06, 1.12, 0.1, 30), 0xd8d0e8, 0, -0.05, 0));
      const mat = toon(b.color, { emissive: 0x000000 }).clone(); // its own: the glow changes
      // it leans back, so its shape is seen from above, and swings when it rings; the clapper hangs out below
      const swing = new THREE.Group(), body = M(BELL(), mat);
      swing.add(body, M(TOR(0.8, 0.045), 0xffffff, 0, 0.42, 0).rotateX(Math.PI / 2), M(TOR(0.17, 0.06), 0xffe9a8, 0, 1.42, 0), M(SPH(0.24, 12, 9), 0x4a3f6a, 0, -0.08, 0.1));
      swing.rotation.x = -0.62;
      swing.position.set(0, 0.42, 0.42);
      g.add(swing);
      const m = mark(b.mark);
      m.position.set(0, 0.72, 0.74);
      m.rotation.x = Math.PI / 2 - 0.1;
      swing.add(m);
      g.position.set(b.x, 0, b.z);
      markA11y(g, 'target', [body]);
      root.add(g);
      return { ...b, g, mat, body, swing, sw: 9, lit: 0, dim: 0 };
    });
    this.reset();
  }

  /** The twist of a tune of n notes (none in a puzzle). */
  twistAt(n) { return !this.goal && n >= 6 && n % 3 === 0 ? TWISTS[(n / 3 - 2) % 3] : null; }
  get twist() { return this.twistAt(this.seq.length); }
  /** The bell to ring as number k of the answer. */
  want(k) { return this.seq[this.twist === 'back' ? this.seq.length - 1 - k : k]; }
  /** Which bell stands up, right, down, or left (0 to 3) now. */
  bellAt(place) { return this.bells.findIndex((b) => b.place === place); }

  /** The bells trade places: all one step round, or two across from each other. */
  trade() {
    const by = this.kit.rng() < 0.5 ? 1 : 3, swap = this.kit.rng() < 0.4 ? Math.floor(this.kit.rng() * 2) : -1;
    this.bells.forEach((b, i) => { b.place = swap < 0 ? (i + by) % 4 : i % 2 === swap ? (i + 2) % 4 : i; });
    this.kit.sfx('whoosh');
  }

  reset() {
    this.bells.forEach((b, i) => { b.place = i; });
    this.seq = [];
    this.hearts = 3;
    this.score = 0;
    this.twistsDone = 0;
    this.fin = null;
    this.won = this.over = false;
    this.state = 'play';
    for (let i = 0; i < Math.min(1, this.tour) * 3; i++) this.add(); // (a next game starts further on)
    this.add();
    // the first tune waits for the tutorial's "watch and listen" step (so "Your turn" never shows under it)
    this.phase = 'ready';
    this.pt = 0;
  }

  add() { this.seq.push(Math.floor(this.kit.rng() * 4)); }

  /** The tune plays (after a short pause). */
  listen(delay = 0.6) {
    this.bells.forEach((b, i) => { b.place = i; });
    this.phase = 'listen';
    this.idx = 0;
    this.pt = -delay;
    this.kit.did('listen');
  }

  /** A note's time: the tune gets a little quicker as it grows, and a quick tune is quicker still. */
  get beat() { return Math.max(0.4, 0.62 - Math.max(0, this.seq.length - 4) * 0.015) * (this.twist === 'quick' ? 0.62 : 1) * this.slow; }
  get slow() { return this.kit.timing() > 1 ? 1.45 : 1; }

  ring(i, { mine = false } = {}) {
    const b = this.bells[i];
    b.lit = 1;
    b.sw = 0;
    this.wave(b);
    this.kit.tone(b.note, 0.42 * this.slow, { type: 'triangle', vol: 0.16 });
    this.kit.tone(b.note + 12, 0.25 * this.slow, { type: 'sine', vol: 0.05 });
    if (mine) b.g.position.y = -0.08;
  }

  /** The bell the stick or the mouse goes to (-1 none). */
  pick(I) {
    let pick = -1;
    if (I.stepY > 0) pick = 0; else if (I.stepX > 0) pick = 1; else if (I.stepY < 0) pick = 2; else if (I.stepX < 0) pick = 3;
    if (pick >= 0) pick = this.bellAt(pick);
    if (I.mouse?.pressed) {
      let best = 1.3;
      this.bells.forEach((b, i) => { const d = Math.hypot(I.mouse.x - b.g.position.x, I.mouse.z - b.g.position.z); if (d < best) { best = d; pick = i; } });
    }
    return pick;
  }

  update(dt, I) {
    if (this.fin) this.updateFinale(dt, this.pick(I));
    else if (this.phase === 'ready') {
      this.pt += dt;
      const k = this.kit.stepKey?.();
      if (!this.kit.teaching?.() || k === 'arc.simon.t1' || (k && k !== 'arc.simon.t1') || this.pt > 4) this.listen(k === 'arc.simon.t1' ? 0.6 : 1.0 - Math.min(1, this.pt));
    } else if (this.phase === 'listen') {
      this.pt += dt;
      const step = this.beat;
      if (this.idx < this.seq.length && this.pt >= this.idx * step) { this.ring(this.seq[this.idx]); this.idx++; }
      if (this.idx >= this.seq.length && this.pt > this.seq.length * step + 0.1) {
        if (this.twist === 'move') { this.trade(); this.phase = 'trade'; this.pt = -0.9; } else this.yourTurn();
      }
    } else if (this.phase === 'trade') {
      this.pt += dt;
      if (this.pt >= 0) this.yourTurn();
    } else if (this.phase === 'answer') {
      this.waitT += dt;
      const pick = this.pick(I);
      if (pick >= 0) this.answer(pick);
      else if (this.waitT > 8 * this.kit.timing()) { this.kit.sfx('select'); this.listen(0.4); } // waited long: hear it again
    } else if (this.phase === 'pause') {
      this.pt += dt;
      if (this.pt >= 0) this.listen(0);
    }
    this.draw(dt);
  }

  yourTurn() { this.phase = 'answer'; this.idx = 0; this.waitT = 0; this.kit.did('heard'); }

  answer(i) {
    this.ring(i, { mine: true });
    this.kit.did('ring');
    this.waitT = 0;
    if (i !== this.want(this.idx)) {
      this.hearts--;
      this.kit.sfx('bump');
      this.kit.shake(0.3);
      this.kit.fail('timing');
      if (this.hearts <= 0) { this.state = 'over'; return; }
      this.phase = 'pause';
      this.pt = -1.2;
      return;
    }
    this.idx++;
    if (this.idx >= this.seq.length) {
      this.score = this.seq.length;
      this.kit.did('round');
      if (this.goal && this.score >= this.goal) { this.state = 'won'; return; }
      this.kit.sfx('coin');
      if (!this.goal && this.score === this.finAt) { this.bells.forEach((b, i) => { b.place = i; }); this.wake(); return; }
      if (this.twist) {
        this.twistsDone++;
        this.kit.confetti(0, 0);
        if (this.hearts < 3) { this.hearts++; this.kit.sfx('emoteHeart'); this.kit.toast(t('arc.simon.heart')); }
      }
      this.add();
      this.phase = 'pause';
      this.pt = -1.0;
      if (this.twist) { this.pt = -2.4; this.kit.sfx('beep'); this.kit.toast(t(`arc.simon.tw.${this.twist}`)); }
    }
  }

  draw(dt) {
    const calm = this.kit.calm();
    for (const b of this.bells) {
      b.lit = Math.max(0, b.lit - dt * (calm ? 1.6 : 3));
      const k = calm ? b.lit * 0.6 : b.lit;
      b.mat.emissive.setHex(b.emissive).multiplyScalar(k * 2.2);
      b.body.scale.set(1 + k * 0.08, 1 + k * 0.08, 1 + k * 0.08);
      b.sw += dt;
      b.swing.rotation.z = Math.sin(b.sw * 13) * Math.exp(-b.sw * 3.2) * (calm ? 0.1 : 0.22);
      // (while you make a tune: a bell that cannot be next is dark)
      const dim = this.phase === 'make' && !this.mayRing(this.bells.indexOf(b)) ? 1 : 0;
      b.dim += (dim - b.dim) * Math.min(1, dt * 14);
      b.mat.color.setHex(b.color).multiplyScalar(1 - b.dim * 0.68);
      b.g.position.y += (0 - b.g.position.y) * Math.min(1, dt * 10);
      const to = BELLS[b.place], k2 = Math.min(1, dt * 7);
      b.g.position.x += (to.x - b.g.position.x) * k2;
      b.g.position.z += (to.z - b.g.position.z) * k2;
    }
    this.drawPlace(dt);
  }

  idle(dt) { this.draw(dt); }

  hud() {
    if (this.fin) return this.finHud();
    return [[t('arc.simon.tune'), this.goal ? this.seq.length : `${this.seq.length}/${this.finAt}`], ['❤', this.hearts], [this.phase !== 'answer' ? t('arc.simon.listen') : t(this.twist === 'back' ? 'arc.simon.backTurn' : 'arc.simon.yourTurn'), '']];
  }
  goalText() { return t('arc.simon.goal', { n: this.goal }); }
  keys() { return 'arc.simon.keys'; }
  overText() { return t('arc.simon.again'); }
  poorGame() { return this.score < 3; }
  overTitle() { return this.won ? t('arc.simon.fin.won') : null; }
  overSub() { return this.won ? t(this.tour ? 'arc.simon.fin.wonAgain' : 'arc.simon.fin.wonSub') : t(this.fin ? 'arc.simon.fin.lost' : 'arc.simon.fin.short', { n: this.finAt }); }
  /** Stars only for a game that is won. */
  stars() { return this.won ? 2 + Math.min(1, this.tour) : 0; }
  get nextTour() { return this.won ? this.tour + 1 : this.tour; }

  steps() {
    return [
      { key: 'arc.simon.t1', on: 'heard' }, // moves on when the tune has played: then it is your turn
      { key: 'arc.simon.t2', on: 'ring' },
      { key: 'arc.simon.t3', on: 'round' },
    ];
  }

  stats() {
    const s = this.score;
    const trials = [];
    if (s >= 8) trials.push('simon.eight');
    if (s >= 12) trials.push('simon.twelve');
    return { mastery: [5, 8, 12].filter((n) => s >= n).map((n) => `s${n}`), trials };
  }

  dispose() { for (const b of this.bells) b.mat.dispose(); this.disposePlace(); }
}
Object.defineProperties(SimonGame.prototype, Object.getOwnPropertyDescriptors(SimonFinale));
