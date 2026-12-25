import * as THREE from 'three';
import { timingScale } from '../../core/assist.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { glyphMaterial, shuffle } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeStripe } from './more.js';

// Mattejakt's last act: the Grumble King climbs up behind the fence with a number on a sign, and everybody works
// together to make exactly that number from the coins on the field: first with as many coins as you like, then with
// exactly two, then with exactly three. A coin that can not be part of the answer only bounces you off, so nobody
// gets stuck. He rolls balls across the field meanwhile: a red stripe shows where, and a hit makes you drop
// the coin taken last.

const S = {
  'sum.king': 'Grumlekongen!', 'sum.kingSub': 'Lag tallet på skiltet hans, alle sammen!',
  'sum.any': 'Lag {n}', 'sum.exact': 'Lag {n} med {k} mynter',
  'sum.big': 'For mye!', 'sum.small': 'For lite!', 'sum.lost': 'Mistet {n}!',
  'sum.hit': '{sum} ✓', 'sum.won': 'Grumlekongen ga seg!',
};
addStrings({ en: S, no: S });

export const BOSS_TIME = 50;
/** How the number is made at each level: the sign's range and the biggest coin. */
export const SUMS = {
  easy: { min: 6, max: 10, coin: 5 },
  medium: { min: 11, max: 20, coin: 9 },
  hard: { min: 30, max: 60, coin: 25 },
};

/** Can a coin of value v be the next one? left: what is missing, k: coins still to use (Infinity: any number). null: yes. */
export function coinFits(v, left, k, max) {
  if (k === Infinity) return v <= left ? null : 'big';
  if (k <= 1) return v === left ? null : v > left ? 'big' : 'small';
  if (left - v < k - 1) return 'big';
  if (left - v > (k - 1) * max) return 'small';
  return null;
}

export class SumBoss {
  constructor(scene) {
    this.s = scene;
    this.hearts = this.maxHearts = scene.ents.length > 2 ? 4 : 3;
    this.round = 0;
    this.sum = 0;
    this.picks = [];
    this.pause = 1.6;
    this.rollT = 5;
    this.balls = [];
    this.won = false;
    this.time = 0;
    this.rise = 0;
    this.shake = 0;
    const g = (this.g = new THREE.Group());
    g.position.set(-11.4, -6, -scene.HD - 1.5);
    const king = (this.king = makeGrumble(0x9b5de5));
    king.scale.setScalar(4.2);
    const crown = new THREE.Group();
    crown.position.y = 0.92;
    crown.add(new THREE.Mesh(sharedGeo('sbCrown', () => new THREE.CylinderGeometry(0.26, 0.22, 0.14, 12)), toon(COLORS.gold)));
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(sharedGeo('sbSpike', () => new THREE.ConeGeometry(0.06, 0.18, 6)), toon(COLORS.gold));
      p.position.set(Math.cos(i * 1.047) * 0.22, 0.14, Math.sin(i * 1.047) * 0.22);
      crown.add(p);
    }
    king.add(crown);
    this.crown = crown;
    const sign = (this.sign = new THREE.Group());
    sign.position.set(3.4, 1.5, 0.9);
    const post = new THREE.Mesh(sharedGeo('sbPost', () => new THREE.CylinderGeometry(0.11, 0.11, 3, 8)), toon(COLORS.trunk));
    post.position.y = -1.2;
    const disc = new THREE.Mesh(sharedGeo('sbDisc', () => new THREE.CylinderGeometry(1.35, 1.35, 0.2, 32)), toon(0xffe47a));
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(sharedGeo('sbRim', () => new THREE.TorusGeometry(1.35, 0.12, 8, 32)), toon(COLORS.white));
    this.face = new THREE.Mesh(sharedGeo('sbFace', () => new THREE.PlaneGeometry(2.4, 2.4)), glyphMaterial('?'));
    this.face.position.z = 0.14;
    sign.add(post, disc, rim, this.face);
    sign.rotation.x = -0.45;
    g.add(king, sign);
    scene.scene.add(g);
    scene.game.ui.toast(`${t('sum.king')} ${t('sum.kingSub')}`, 3600);
    scene.game.audio.play('thud');
    this.next();
  }

  /** Each number belongs to one player's level, in turn, so big and small can play it together. */
  next() {
    const e = this.s.ents[this.round % this.s.ents.length];
    this.lv = SUMS[this.s.levelKey(e)];
    this.need = [Infinity, 2, 3, 3][this.round] ?? 3;
    const last = this.target;
    const top = Math.min(this.lv.max, this.need === Infinity ? this.lv.max : this.need * this.lv.coin);
    do this.target = this.lv.min + Math.floor(Math.random() * (top - this.lv.min + 1)); while (this.target === last);
    this.sum = 0;
    this.picks = [];
    this.face.material = glyphMaterial(String(this.target));
    // coins that fit the new number
    for (const c of [...this.s.coins]) this.s.removeCoin(c);
    const n = 11 + this.s.ents.length;
    for (let i = 0; i < n; i++) this.s.spawnCoin(this.value());
    this.ensure();
  }

  get left() { return this.target - this.sum; }
  get coinsLeft() { return this.need === Infinity ? Infinity : this.need - this.picks.length; }

  value() {
    return 1 + Math.floor(Math.random() * this.lv.coin);
  }

  fits(v) {
    return coinFits(v, this.left, this.coinsLeft, this.lv.coin);
  }

  /** There is always a coin that brings the number closer (among fresh ones, so it does not stand out). */
  ensure() {
    const s = this.s;
    const last = this.coinsLeft === 1 || (this.coinsLeft === Infinity && this.left <= this.lv.coin);
    const ok = last ? (c) => c.value === this.left : (c) => !this.fits(c.value);
    if (s.coins.some(ok)) return;
    const good = last ? [this.left] : Array.from({ length: this.lv.coin }, (_, i) => i + 1).filter((v) => !this.fits(v));
    for (const c of shuffle(s.coins).slice(0, 3)) s.removeCoin(c);
    for (const v of shuffle([good[Math.floor(Math.random() * good.length)], this.value(), this.value()])) s.spawnCoin(v);
  }

  touch(e, c) {
    const s = this.s;
    if (this.pause > 0 || this.won) return;
    const why = this.fits(c.value);
    if (why) {
      if (e.wrongCd > 0) return;
      s.bounce(e, c);
      s.pop(e, t(`sum.${why}`), '#ff5d73');
      return;
    }
    this.sum += c.value;
    this.picks.push(c.value);
    s.game.audio.play('coin');
    e.ch.squash(1.3);
    s.confetti.burst(new THREE.Vector3(c.x, 1, c.z), 0, { count: 12, speed: 4, colors: [e.p.color, COLORS.gold] });
    s.removeCoin(c);
    s.spawnCoin(this.value());
    if (this.left === 0 && (this.need === Infinity || this.coinsLeft === 0)) this.hit();
    else this.ensure();
  }

  hit() {
    const s = this.s;
    this.hearts--;
    this.round++;
    this.shake = 1;
    this.pause = 1.7;
    this.flash = `${this.picks.join(' + ')} = ${this.target} ✓`;
    s.speakSum?.(this.target);
    s.game.audio.play('star');
    s.game.audio.play('break');
    s.confetti.burst(new THREE.Vector3(-10, 3, -s.HD), 0, { count: 60, speed: 9, up: 5, colors: [COLORS.gold, COLORS.white, 0x9b5de5, 0xff9fd0] });
    if (this.hearts > 0) { s.later(1.5, () => { if (s.boss === this && s.state === 'play' && !this.won) { this.flash = null; this.next(); } }); return; }
    this.won = true;
    this.clearBalls();
    s.game.audio.play('fanfare');
    s.game.ui.toast(t('sum.won'), 2600);
    for (const e of s.ents) e.score += 3;
    s.teamScore += 3 * s.ents.length;
    s.later(2.6, () => { if (s.state === 'play') s.end(); });
  }

  // ---------- the rolling balls ----------

  roll() {
    const s = this.s, e = s.ents[Math.floor(Math.random() * s.ents.length)];
    const z = THREE.MathUtils.clamp(e.z, -s.HD + 1, s.HD - 1), dir = Math.random() < 0.5 ? 1 : -1;
    const stripe = makeStripe(s.HW * 2, 1.7);
    stripe.position.z = z;
    const mesh = new THREE.Group();
    const ball = new THREE.Mesh(sharedGeo('sbBall', () => new THREE.IcosahedronGeometry(0.85, 1)), toon(0xff5d73, { flat: true }));
    ball.castShadow = true;
    mesh.add(ball);
    for (let i = 0; i < 6; i++) {
      const dot = new THREE.Mesh(sharedGeo('sbDot', () => new THREE.SphereGeometry(0.2, 8, 6)), toon(COLORS.white));
      dot.position.setFromSphericalCoords(0.75, [0.1, 1.57, 1.57, 1.57, 1.57, 3.04][i], i * 1.57);
      mesh.add(dot);
    }
    mesh.position.set(-dir * (s.HW + 1.6), 0.85, z);
    s.scene.add(stripe, mesh);
    this.balls.push({ stripe, mesh, dir, z, x: -dir * (s.HW + 1.6), warn: 1.25, hit: new Set() });
    s.game.audio.play('beep');
  }

  clearBalls() {
    for (const b of this.balls) { b.stripe.removeFromParent(); b.mesh.removeFromParent(); b.stripe.geometry.dispose(); b.stripe.material.dispose(); }
    this.balls = [];
  }

  updateBalls(dt) {
    const s = this.s;
    for (const b of [...this.balls]) {
      if (b.warn > 0) { b.warn -= dt; b.stripe.material.opacity = 0.2 + Math.abs(Math.sin(b.warn * 9)) * 0.3; if (b.warn <= 0) s.game.audio.play('whoosh'); continue; }
      b.x += b.dir * 11 * dt;
      b.mesh.position.x = b.x;
      b.mesh.position.y = 0.85 + Math.abs(Math.sin(b.x * 0.9)) * 0.25;
      b.mesh.rotation.z -= b.dir * 13 * dt;
      b.stripe.material.opacity = 0.18;
      for (const e of s.ents) {
        if (b.hit.has(e) || Math.hypot(e.x - b.x, e.z - b.z) > 1.2) continue;
        b.hit.add(e);
        e.stun = 0.8;
        e.vx = b.dir * 6;
        e.vz = Math.sign(e.z - b.z || 1) * 6;
        s.game.audio.play('bump');
        s.game.audio.play('dizzy');
        if (this.picks.length && this.pause <= 0) { const v = this.picks.pop(); this.sum -= v; s.pop(e, t('sum.lost', { n: v }), '#ff5d73'); this.ensure(); }
      }
      if (Math.abs(b.x) > s.HW + 2.4) {
        b.stripe.removeFromParent(); b.mesh.removeFromParent();
        b.stripe.geometry.dispose(); b.stripe.material.dispose();
        this.balls = this.balls.filter((o) => o !== b);
      }
    }
  }

  // ---------- each frame ----------

  update(dt, playing) {
    this.time += dt;
    this.rise = Math.min(1, this.rise + dt * 1.1);
    this.shake = Math.max(0, this.shake - dt * 0.8);
    this.pause = Math.max(0, this.pause - dt);
    const down = this.won ? (this.sink = Math.min(1, (this.sink || 0) + dt * 0.5)) : 0;
    this.g.position.y = -6 + (1 - (1 - this.rise) ** 3) * 5.9 - down * 6.5;
    this.king.rotation.set(0.12, Math.sin(this.time * 1.3) * 0.18, Math.sin(this.shake * 30) * this.shake * 0.25);
    this.king.scale.set(4.2, 4.2 * (1 + Math.sin(this.time * 3) * 0.02 - this.shake * 0.12), 4.2);
    this.crown.rotation.z = Math.sin(this.time * 2) * 0.05 + this.shake * 0.5;
    this.sign.rotation.z = Math.sin(this.time * 1.7) * 0.05;
    this.sign.scale.setScalar(1 + Math.max(0, this.pause - 1) * 0.3);
    if (!playing || this.won) return;
    this.rollT -= dt;
    if (this.rollT <= 0) { this.roll(); this.rollT = 5.2 - Math.min(2.4, this.round * 0.9); }
    this.updateBalls(dt);
  }

  /** The shared card in the bottom bar. */
  card() {
    const hearts = Array.from({ length: this.maxHearts }, (_, i) => `<i class="${i < this.hearts ? 'on' : ''}">♥</i>`).join('');
    const want = this.need === Infinity ? t('sum.any', { n: this.target }) : t('sum.exact', { n: this.target, k: this.need });
    const blanks = this.need === Infinity ? 1 : this.coinsLeft;
    const line = this.flash || [...this.picks, ...Array(Math.max(0, blanks)).fill('?')].join(' + ') + ` = ${this.target}`;
    return `<div class="edu-card boss ${this.flash ? 'win' : ''}" style="--c:#9b5de5"><div class="edu-card-head">${want} <span class="edu-hearts">${hearts}</span></div>
      <div class="edu-word math">${line}</div></div>`;
  }
}

export const bossTime = () => BOSS_TIME * timingScale();
